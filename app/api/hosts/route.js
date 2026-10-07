import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { applyHostConfig } from '@/lib/nginx-service';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getDb();
  const hosts = db.prepare(`
    SELECT h.*, 
           s.domain as ssl_domain, 
           s.provider as ssl_provider, 
           s.status as ssl_status,
           s.expires_at as ssl_expires_at
    FROM hosts h
    LEFT JOIN ssl_certificates s ON h.ssl_certificate_id = s.id
    ORDER BY h.id DESC
  `).all();

  const formattedHosts = hosts.map(h => {
    let parsedDomains = [];
    try {
      parsedDomains = typeof h.domain_names === 'string' ? JSON.parse(h.domain_names) : h.domain_names;
    } catch (e) {
      parsedDomains = [h.domain_names];
    }
    return {
      ...h,
      domain_names: parsedDomains,
      enabled: Boolean(h.enabled),
      websocket_support: Boolean(h.websocket_support),
      ssl_enabled: Boolean(h.ssl_enabled),
      ssl_forced: Boolean(h.ssl_forced),
      spa_mode: Boolean(h.spa_mode),
      hsts_enabled: Boolean(h.hsts_enabled),
      http2_enabled: Boolean(h.http2_enabled),
      basic_auth_enabled: Boolean(h.basic_auth_enabled),
      rate_limit_enabled: Boolean(h.rate_limit_enabled),
    };
  });

  return NextResponse.json({ hosts: formattedHosts });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const data = await request.json();

    if (!data.name || !data.domain_names || (Array.isArray(data.domain_names) && data.domain_names.length === 0)) {
      return NextResponse.json({ error: 'Host Name and at least one Domain Name are required' }, { status: 400 });
    }

    const db = getDb();

    let domainsArray = Array.isArray(data.domain_names)
      ? data.domain_names
      : String(data.domain_names).split(/[\s,]+/).filter(Boolean);

    // Validate domain names to prevent Nginx directive injection
    const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z0-9]{2,}$|^(?:localhost)$/;
    for (const d of domainsArray) {
      if (!DOMAIN_REGEX.test(d)) {
        return NextResponse.json({ error: `Invalid domain syntax: '${d}'. Only valid domain names or localhost are permitted.` }, { status: 400 });
      }
    }

    // Validate forward host and port
    if (data.type === 'proxy') {
      const fHost = String(data.forward_host || '127.0.0.1').trim();
      const HOST_REGEX = /^(?:(?:[0-9]{1,3}\.){3}[0-9]{1,3}|[a-zA-Z0-9.-]+)$/;
      if (!HOST_REGEX.test(fHost)) {
        return NextResponse.json({ error: 'Invalid forward host syntax.' }, { status: 400 });
      }
      const fPort = Number(data.forward_port || 3000);
      if (isNaN(fPort) || fPort < 1 || fPort > 65535) {
        return NextResponse.json({ error: 'Forward port must be an integer between 1 and 65535.' }, { status: 400 });
      }
    }

    let sslCert = null;
    if (data.ssl_enabled && data.ssl_certificate_id) {
      sslCert = db.prepare('SELECT * FROM ssl_certificates WHERE id = ?').get(data.ssl_certificate_id);
    }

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
      name: data.name,
      domain_names: JSON.stringify(domainsArray),
      type: data.type || 'proxy',
      enabled: data.enabled !== false ? 1 : 0,
      forward_scheme: data.forward_scheme || 'http',
      forward_host: data.forward_host || '127.0.0.1',
      forward_port: data.forward_port ? Number(data.forward_port) : 3000,
      static_path: data.static_path || '',
      spa_mode: data.spa_mode !== false ? 1 : 0,
      redirect_url: data.redirect_url || '',
      redirect_code: data.redirect_code ? Number(data.redirect_code) : 301,
      websocket_support: data.websocket_support !== false ? 1 : 0,
      ssl_enabled: data.ssl_enabled ? 1 : 0,
      ssl_forced: data.ssl_forced ? 1 : 0,
      ssl_certificate_id: data.ssl_certificate_id || null,
      hsts_enabled: data.hsts_enabled ? 1 : 0,
      http2_enabled: data.http2_enabled !== false ? 1 : 0,
      client_max_body_size: data.client_max_body_size || '50M',
      custom_locations: typeof data.custom_locations === 'string' ? data.custom_locations : JSON.stringify(data.custom_locations || []),
      custom_nginx_config: data.custom_nginx_config || '',
      basic_auth_enabled: data.basic_auth_enabled ? 1 : 0,
      basic_auth_user: data.basic_auth_user || '',
      basic_auth_pass: data.basic_auth_pass || '',
      ip_whitelist: data.ip_whitelist || '',
      rate_limit_enabled: data.rate_limit_enabled ? 1 : 0,
      rate_limit_rate: data.rate_limit_rate || '10r/s',
      rate_limit_burst: data.rate_limit_burst ? Number(data.rate_limit_burst) : 20,
    };

    const result = insertStmt.run(hostRecord);
    const newHostId = result.lastInsertRowid;
    const fullHost = { id: newHostId, ...hostRecord, domain_names: domainsArray };

    // Apply to Nginx and test syntax
    try {
      await applyHostConfig(fullHost, sslCert);
    } catch (nginxErr) {
      // Rollback database insertion if Nginx configuration fails
      db.prepare('DELETE FROM hosts WHERE id = ?').run(newHostId);
      return NextResponse.json({ error: nginxErr.message }, { status: 422 });
    }

    // Record audit log
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'create_host', ?)
    `).run(user.email, `Created host block '${data.name}' for ${domainsArray.join(', ')}`);

    return NextResponse.json({ success: true, host: fullHost });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to create host' }, { status: 500 });
  }
}
