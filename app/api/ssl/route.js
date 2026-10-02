import { NextResponse } from 'next/server';
import { listCertificates, saveCustomCertificate } from '@/lib/ssl-service';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const certificates = await listCertificates();
    return NextResponse.json({ certificates });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { domain, cert, key } = await request.json();

    if (!domain || !cert || !key) {
      return NextResponse.json({ error: 'Domain, Certificate (.crt/.pem), and Private Key (.key) are required' }, { status: 400 });
    }

    const certificate = await saveCustomCertificate(domain, cert, key);

    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'upload_ssl', ?)
    `).run(user.email, `Uploaded custom SSL certificate for ${domain}`);

    return NextResponse.json({ success: true, certificate });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to save custom certificate' }, { status: 500 });
  }
}
