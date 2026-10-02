import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { applyHostConfig } from '@/lib/nginx-service';

export async function POST(request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const db = getDb();
  const host = db.prepare('SELECT * FROM hosts WHERE id = ?').get(id);

  if (!host) {
    return NextResponse.json({ error: 'Host not found' }, { status: 404 });
  }

  try {
    const newStatus = host.enabled === 1 ? 0 : 1;
    host.enabled = newStatus;

    let sslCert = null;
    if (host.ssl_enabled && host.ssl_certificate_id) {
      sslCert = db.prepare('SELECT * FROM ssl_certificates WHERE id = ?').get(host.ssl_certificate_id);
    }

    // Apply config (symlinks or unlinks from sites-enabled)
    await applyHostConfig(host, sslCert);

    db.prepare('UPDATE hosts SET enabled = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newStatus, id);

    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'toggle_host', ?)
    `).run(user.email, `${newStatus === 1 ? 'Enabled' : 'Disabled'} host block '${host.name}'`);

    return NextResponse.json({
      success: true,
      enabled: Boolean(newStatus),
      message: `Host ${host.name} is now ${newStatus === 1 ? 'Active' : 'Disabled'}`
    });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to toggle host' }, { status: 500 });
  }
}
