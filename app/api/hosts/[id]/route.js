import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { applyHostConfig, removeHostConfig } from '@/lib/nginx-service';

export async function GET(request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const db = getDb();
  const host = db.prepare('SELECT * FROM hosts WHERE id = ?').get(id);

  if (!host) {
    return NextResponse.json({ error: 'Host not found' }, { status: 404 });
  }

  try {
    host.domain_names = typeof host.domain_names === 'string' ? JSON.parse(host.domain_names) : host.domain_names;
  } catch (e) {
    host.domain_names = [host.domain_names];
  }

  return NextResponse.json({ host });
}

export async function PUT(request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const db = getDb();
  const existing = db.prepare('SELECT * FROM hosts WHERE id = ?').get(id);

  if (!existing) {
    return NextResponse.json({ error: 'Host not found' }, { status: 404 });
  }

  try {
    const data = await request.json();
    let domainsArray = Array.isArray(data.domain_names)
      ? data.domain_names
      : String(data.domain_names || '').split(/[\s,]+/).filter(Boolean);

    // Validate domain names to prevent Nginx directive injection
    const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z0-9]{2,}$|^(?:localhost)$/;
    for (const d of domainsArray) {
      if (!DOMAIN_REGEX.test(d)) {
        return NextResponse.json({ error: `Invalid domain syntax: '${d}'. Only valid domain names or localhost are permitted.` }, { status: 400 });
      }
    }

    // Validate forward host and port
    const hostType = data.type || existing.type;
    if (hostType === 'proxy') {
      const fHost = String(data.forward_host !== undefined ? data.forward_host : existing.forward_host).trim();
      const HOST_REGEX = /^(?:(?:[0-9]{1,3}\.){3}[0-9]{1,3}|[a-zA-Z0-9.-]+)$/;
      if (!HOST_REGEX.test(fHost)) {
        return NextResponse.json({ error: 'Invalid forward host syntax.' }, { status: 400 });
      }
      const fPort = Number(data.forward_port !== undefined ? data.forward_port : existing.forward_port);
      if (isNaN(fPort) || fPort < 1 || fPort > 65535) {
        return NextResponse.json({ error: 'Forward port must be an integer between 1 and 65535.' }, { status: 400 });
      }
    }

    let sslCert = null;
    if (data.ssl_enabled && data.ssl_certificate_id) {
      sslCert = db.prepare('SELECT * FROM ssl_certificates WHERE id = ?').get(data.ssl_certificate_id);
    }

    const updatedRecord = {
      id: Number(id),
      name: data.name || existing.name,
      domain_names: JSON.stringify(domainsArray),
      type: data.type || existing.type,
      enabled: data.enabled !== undefined ? (data.enabled ? 1 : 0) : existing.enabled,
      forward_scheme: data.forward_scheme || existing.forward_scheme,
      forward_host: data.forward_host || existing.forward_host,
      forward_port: data.forward_port ? Number(data.forward_port) : existing.forward_port,
      static_path: data.static_path !== undefined ? data.static_path : existing.static_path,
      spa_mode: data.spa_mode !== undefined ? (data.spa_mode ? 1 : 0) : existing.spa_mode,
      redirect_url: data.redirect_url !== undefined ? data.redirect_url : existing.redirect_url,
      redirect_code: data.redirect_code ? Number(data.redirect_code) : existing.redirect_code,
      websocket_support: data.websocket_support !== undefined ? (data.websocket_support ? 1 : 0) : existing.websocket_support,
      ssl_enabled: data.ssl_enabled !== undefined ? (data.ssl_enabled ? 1 : 0) : existing.ssl_enabled,
      ssl_forced: data.ssl_forced !== undefined ? (data.ssl_forced ? 1 : 0) : existing.ssl_forced,
      ssl_certificate_id: data.ssl_certificate_id !== undefined ? data.ssl_certificate_id : existing.ssl_certificate_id,
      hsts_enabled: data.hsts_enabled !== undefined ? (data.hsts_enabled ? 1 : 0) : existing.hsts_enabled,
      http2_enabled: data.http2_enabled !== undefined ? (data.http2_enabled ? 1 : 0) : existing.http2_enabled,
      client_max_body_size: data.client_max_body_size || existing.client_max_body_size,
      custom_locations: typeof data.custom_locations === 'string' ? data.custom_locations : JSON.stringify(data.custom_locations || []),
      custom_nginx_config: data.custom_nginx_config !== undefined ? data.custom_nginx_config : existing.custom_nginx_config,
      basic_auth_enabled: data.basic_auth_enabled !== undefined ? (data.basic_auth_enabled ? 1 : 0) : existing.basic_auth_enabled,
      basic_auth_user: data.basic_auth_user !== undefined ? data.basic_auth_user : existing.basic_auth_user,
      basic_auth_pass: data.basic_auth_pass !== undefined ? data.basic_auth_pass : existing.basic_auth_pass,
      ip_whitelist: data.ip_whitelist !== undefined ? data.ip_whitelist : existing.ip_whitelist,
      rate_limit_enabled: data.rate_limit_enabled !== undefined ? (data.rate_limit_enabled ? 1 : 0) : existing.rate_limit_enabled,
      rate_limit_rate: data.rate_limit_rate || existing.rate_limit_rate,
      rate_limit_burst: data.rate_limit_burst ? Number(data.rate_limit_burst) : existing.rate_limit_burst,
    };

    // Apply to Nginx (passing existing host to handle domain rename cleanup)
    await applyHostConfig({ ...updatedRecord, domain_names: domainsArray }, sslCert, existing);

    // Update database
    db.prepare(`
      UPDATE hosts SET
        name = @name,
        domain_names = @domain_names,
        type = @type,
        enabled = @enabled,
        forward_scheme = @forward_scheme,
        forward_host = @forward_host,
        forward_port = @forward_port,
        static_path = @static_path,
        spa_mode = @spa_mode,
        redirect_url = @redirect_url,
        redirect_code = @redirect_code,
        websocket_support = @websocket_support,
        ssl_enabled = @ssl_enabled,
        ssl_forced = @ssl_forced,
        ssl_certificate_id = @ssl_certificate_id,
        hsts_enabled = @hsts_enabled,
        http2_enabled = @http2_enabled,
        client_max_body_size = @client_max_body_size,
        custom_locations = @custom_locations,
        custom_nginx_config = @custom_nginx_config,
        basic_auth_enabled = @basic_auth_enabled,
        basic_auth_user = @basic_auth_user,
        basic_auth_pass = @basic_auth_pass,
        ip_whitelist = @ip_whitelist,
        rate_limit_enabled = @rate_limit_enabled,
        rate_limit_rate = @rate_limit_rate,
        rate_limit_burst = @rate_limit_burst,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = @id
    `).run(updatedRecord);

    // Audit log
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'update_host', ?)
    `).run(user.email, `Updated host '${updatedRecord.name}' (ID: ${id})`);

    return NextResponse.json({ success: true, host: { ...updatedRecord, domain_names: domainsArray } });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to update host' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const db = getDb();
  const existing = db.prepare('SELECT * FROM hosts WHERE id = ?').get(id);

  if (!existing) {
    return NextResponse.json({ error: 'Host not found' }, { status: 404 });
  }

  try {
    await removeHostConfig(existing);
    db.prepare('DELETE FROM hosts WHERE id = ?').run(id);

    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'delete_host', ?)
    `).run(user.email, `Deleted host block '${existing.name}' (ID: ${id})`);

    return NextResponse.json({ success: true, message: 'Host deleted successfully' });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to delete host' }, { status: 500 });
  }
}
