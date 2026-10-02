import { NextResponse } from 'next/server';
import { issueLetsEncryptCert } from '@/lib/ssl-service';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { domain, email } = await request.json();

    if (!domain) {
      return NextResponse.json({ error: 'Domain name is required' }, { status: 400 });
    }

    const certificate = await issueLetsEncryptCert(domain, email || user.email);

    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'issue_letsencrypt', ?)
    `).run(user.email, `Issued Let's Encrypt SSL certificate for ${domain}`);

    return NextResponse.json({ success: true, certificate });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to issue SSL certificate' }, { status: 500 });
  }
}
