import { NextResponse } from 'next/server';
import { listCertificates, saveCustomCertificate, deleteCertificate } from '@/lib/ssl-service';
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
    const body = await request.json();
    const domain = (body.domain || '').trim();
    const cert = (body.cert || body.certContent || '').trim();
    const key = (body.key || body.keyContent || '').trim();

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

export async function DELETE(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');

    if (!id) {
      const body = await request.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return NextResponse.json({ error: 'Certificate ID is required' }, { status: 400 });
    }

    await deleteCertificate(Number(id));

    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'delete_ssl', ?)
    `).run(user.email, `Deleted SSL certificate (ID: ${id})`);

    return NextResponse.json({ success: true, message: 'Certificate removed successfully' });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Failed to delete certificate' }, { status: 500 });
  }
}
