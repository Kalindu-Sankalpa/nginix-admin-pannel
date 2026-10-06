import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { verifyUserRegistration } from '@/lib/passkey';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { response, deviceName } = await request.json();
    if (!response) {
      return NextResponse.json({ error: 'Missing credential response' }, { status: 400 });
    }

    const result = await verifyUserRegistration(user, response, request, deviceName);

    // Audit log
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'passkey_register', ?)
    `).run(user.email, `Enrolled new Passkey: ${deviceName || 'Biometric Authenticator'}`);

    return NextResponse.json({ success: true, credentialId: result.credentialId });
  } catch (error) {
    console.error('Passkey register verification error:', error);
    return NextResponse.json(
      { error: error.message || 'Passkey registration verification failed' },
      { status: 400 }
    );
  }
}
