import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { getNginxPaths } from '@/lib/nginx-service';
import { parseNginxConfig } from '@/lib/nginx-parser';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const paths = getNginxPaths();
  const db = getDb();

  // Fetch already configured hosts
  const existingHosts = db.prepare('SELECT name, domain_names FROM hosts').all();
  const existingDomains = new Set();
  existingHosts.forEach(h => {
    try {
      const parsed = typeof h.domain_names === 'string' ? JSON.parse(h.domain_names) : h.domain_names;
      parsed.forEach(d => existingDomains.add(d.toLowerCase()));
    } catch (e) {}
  });

  const availableFiles = [];

  if (fs.existsSync(paths.sitesAvailable)) {
    try {
      const files = fs.readdirSync(paths.sitesAvailable);
      for (const f of files) {
        if (f.endsWith('.conf') || !f.startsWith('.')) {
          const filePath = path.join(paths.sitesAvailable, f);
          const enabledPath = path.join(paths.sitesEnabled, f);
          const isEnabled = fs.existsSync(enabledPath);
          const content = fs.readFileSync(filePath, 'utf8');

          try {
            const parsed = parseNginxConfig(content, f);
            const isAlreadyImported = parsed.domain_names.some(d => existingDomains.has(d.toLowerCase()));

            availableFiles.push({
              filename: f,
              path: filePath,
              isEnabled,
              isAlreadyImported,
              parsed
            });
          } catch (err) {
            // Ignore parse failures on non-server files
          }
        }
      }
    } catch (e) {}
  }

  return NextResponse.json({ availableFiles });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { filename, rawConfig } = await request.json();
    const paths = getNginxPaths();
    const db = getDb();

    let contentToParse = rawConfig;
    let fileNameRef = filename || 'imported_site.conf';
    let isEnabledOnSystem = true;

    if (filename && !rawConfig) {
      const safeFilename = path.basename(filename);
      const filePath = path.join(paths.sitesAvailable, safeFilename);
      if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: `File '${safeFilename}' not found in sites-available` }, { status: 404 });
      }
      contentToParse = fs.readFileSync(filePath, 'utf8');
      const enabledPath = path.join(paths.sitesEnabled, safeFilename);
      isEnabledOnSystem = fs.existsSync(enabledPath);
      fileNameRef = safeFilename;
    }

    if (!contentToParse) {
      return NextResponse.json({ error: 'No configuration content provided' }, { status: 400 });
    }

    // Parse the Nginx config into a structured host object
    const parsed = parseNginxConfig(contentToParse, fileNameRef);
    parsed.enabled = isEnabledOnSystem ? 1 : 0;

    // Check if SSL certs can be linked
    let sslCertId = null;
    if (parsed.ssl_enabled && (parsed.ssl_cert_path || parsed.domain_names.length > 0)) {
      const domain = parsed.domain_names[0];
      const existingCert = db.prepare('SELECT id FROM ssl_certificates WHERE domain = ?').get(domain);
      if (existingCert) {
        sslCertId = existingCert.id;
      } else if (parsed.ssl_cert_path && parsed.ssl_key_path) {
        const insertCert = db.prepare(`
          INSERT INTO ssl_certificates (domain, provider, cert_path, key_path, expires_at, status)
          VALUES (?, 'letsencrypt', ?, ?, datetime('now', '+90 days'), 'active')
        `);
        const certRes = insertCert.run(domain, parsed.ssl_cert_path, parsed.ssl_key_path);
        sslCertId = certRes.lastInsertRowid;
      }
    }

    // Insert parsed host into the database
    const insertStmt = db.prepare(`
      INSERT INTO hosts (
        name, domain_names, type, enabled, forward_scheme, forward_host, forward_port,
        static_path, spa_mode, redirect_url, redirect_code, websocket_support,
        ssl_enabled, ssl_forced, ssl_certificate_id, hsts_enabled, http2_enabled,
        client_max_body_size, custom_locations, custom_nginx_config,
        basic_auth_enabled, basic_auth_user, basic_auth_pass, ip_whitelist,
        rate_limit_enabled, rate_limit_rate, rate_limit_burst
      ) VALUES (
        @name, @domain_names, @type, @enabled, @forward_scheme, @forward_host, @forward_port,
        @static_path, @spa_mode, @redirect_url, @redirect_code, @websocket_support,
        @ssl_enabled, @ssl_forced, @ssl_certificate_id, @hsts_enabled, @http2_enabled,
        @client_max_body_size, @custom_locations, @custom_nginx_config,
        @basic_auth_enabled, @basic_auth_user, @basic_auth_pass, @ip_whitelist,
        @rate_limit_enabled, @rate_limit_rate, @rate_limit_burst
      )
    `);

    const hostRecord = {
      name: parsed.name,
      domain_names: JSON.stringify(parsed.domain_names),
      type: parsed.type,
      enabled: parsed.enabled ? 1 : 0,
      forward_scheme: parsed.forward_scheme,
      forward_host: parsed.forward_host,
      forward_port: parsed.forward_port,
      static_path: parsed.static_path,
      spa_mode: parsed.spa_mode ? 1 : 0,
      redirect_url: parsed.redirect_url,
      redirect_code: parsed.redirect_code,
      websocket_support: parsed.websocket_support ? 1 : 0,
      ssl_enabled: parsed.ssl_enabled ? 1 : 0,
      ssl_forced: parsed.ssl_forced ? 1 : 0,
      ssl_certificate_id: sslCertId,
      hsts_enabled: parsed.hsts_enabled ? 1 : 0,
      http2_enabled: parsed.http2_enabled ? 1 : 0,
      client_max_body_size: parsed.client_max_body_size || '50M',
      custom_locations: JSON.stringify(parsed.custom_locations || []),
      custom_nginx_config: parsed.custom_nginx_config || '',
      basic_auth_enabled: parsed.basic_auth_enabled ? 1 : 0,
      basic_auth_user: '',
      basic_auth_pass: '',
      ip_whitelist: parsed.ip_whitelist || '',
      rate_limit_enabled: parsed.rate_limit_enabled ? 1 : 0,
      rate_limit_rate: parsed.rate_limit_rate || '10r/s',
      rate_limit_burst: parsed.rate_limit_burst || 20,
    };

    // Check if host already exists in database
    const domainStr = parsed.domain_names && parsed.domain_names[0] ? parsed.domain_names[0] : '';
    let existingHost = null;
    if (domainStr) {
      existingHost = db.prepare('SELECT id FROM hosts WHERE domain_names LIKE ? OR name = ?').get(`%"${domainStr}"%`, parsed.name);
    } else {
      existingHost = db.prepare('SELECT id FROM hosts WHERE name = ?').get(parsed.name);
    }

    let finalHostId;
    if (existingHost) {
      const updateStmt = db.prepare(`
        UPDATE hosts SET
          name = @name, domain_names = @domain_names, type = @type, enabled = @enabled,
          forward_scheme = @forward_scheme, forward_host = @forward_host, forward_port = @forward_port,
          static_path = @static_path, spa_mode = @spa_mode, redirect_url = @redirect_url,
          redirect_code = @redirect_code, websocket_support = @websocket_support,
          ssl_enabled = @ssl_enabled, ssl_forced = @ssl_forced, ssl_certificate_id = @ssl_certificate_id,
          hsts_enabled = @hsts_enabled, http2_enabled = @http2_enabled,
          client_max_body_size = @client_max_body_size, custom_locations = @custom_locations,
          custom_nginx_config = @custom_nginx_config, basic_auth_enabled = @basic_auth_enabled,
          ip_whitelist = @ip_whitelist, rate_limit_enabled = @rate_limit_enabled,
          rate_limit_rate = @rate_limit_rate, rate_limit_burst = @rate_limit_burst,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = @id
      `);
      updateStmt.run({ ...hostRecord, id: existingHost.id });
      finalHostId = existingHost.id;
    } else {
      const res = insertStmt.run(hostRecord);
      finalHostId = res.lastInsertRowid;
    }

    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'import_host', ?)
    `).run(user.email, `${existingHost ? 'Re-synced' : 'Imported'} Nginx configuration for '${parsed.name}' (${parsed.domain_names.join(', ')})`);

    return NextResponse.json({
      success: true,
      message: `Successfully ${existingHost ? 'synced' : 'imported'} '${parsed.name}' into GUI dashboard!`,
      host: { id: finalHostId, ...hostRecord, domain_names: parsed.domain_names }
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Import failed' }, { status: 500 });
  }
}
