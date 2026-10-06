import { NextResponse } from 'next/server';
import { verifyUserAuthentication } from '@/lib/passkey';
import { signToken, getSessionCookieOptions } from '@/lib/auth';
import { getDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const { response } = await request.json();
    if (!response || !response.id) {
      return NextResponse.json({ error: 'Missing assertion response or ID' }, { status: 400 });
    }

    const result = await verifyUserAuthentication(response, request);

    if (result.notFound) {
      return NextResponse.json(
        { error: 'Passkey credential not recognized on this server' },
        { status: 404 }
      );
    }

    if (!result.verified || !result.user) {
      return NextResponse.json(
        { error: result.error || 'Authentication verification failed' },
        { status: 401 }
      );
    }

    const { user } = result;

    const token = await signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    const res = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });

    const cookieOptions = getSessionCookieOptions();
    res.cookies.set(cookieOptions.name, token, cookieOptions);

    // Audit log
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'passkey_login', 'User authenticated via Passkey biometric/FIDO2')
    `).run(user.email);

    return res;
  } catch (error) {
    console.error('Passkey auth verify error:', error);
    return NextResponse.json(
      { error: error.message || 'Passkey verification failed' },
      { status: 400 }
    );
  }
}
