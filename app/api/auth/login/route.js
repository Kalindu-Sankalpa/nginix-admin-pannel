import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyPassword, signToken, getSessionCookieOptions } from '@/lib/auth';
import { getClientIp, checkLoginRateLimit, recordFailedLogin, resetLoginAttempts } from '@/lib/rate-limiter';

export async function POST(request) {
  const clientIp = getClientIp(request);
  const db = getDb();

  // 1. Check rate limit before processing credentials
  const rateLimitStatus = checkLoginRateLimit(clientIp);
  if (!rateLimitStatus.allowed) {
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'lockout', ?)
    `).run('system', `Brute force blocked from IP: ${clientIp}. Rate limit triggered.`);

    return NextResponse.json(
      { error: rateLimitStatus.error },
      { status: 429 }
    );
  }

  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(cleanEmail);

    let isValid = false;
    if (user) {
      isValid = await verifyPassword(password, user.password);
    }

    if (!user || !isValid) {
      // Record failed attempt
      const failCount = recordFailedLogin(clientIp);

      db.prepare(`
        INSERT INTO audit_logs (user_email, action, details)
        VALUES (?, 'failed_login', ?)
      `).run(cleanEmail, `Failed login attempt (#${failCount}) from IP: ${clientIp}`);

      // Artificial throttling delay to slow down automated dictionary attacks
      await new Promise(resolve => setTimeout(resolve, 400));

      const remaining = Math.max(0, 5 - failCount);
      const remainingMsg = remaining > 0 
        ? ` (${remaining} attempt${remaining > 1 ? 's' : ''} remaining before temporary lockout)`
        : ' (Account temporarily locked)';

      return NextResponse.json(
        { error: `Invalid credentials${remainingMsg}` },
        { status: 401 }
      );
    }

    // Reset failed attempts upon successful authentication
    resetLoginAttempts(clientIp);

    const token = await signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });

    const cookieOptions = getSessionCookieOptions();
    response.cookies.set(cookieOptions.name, token, cookieOptions);

    // Record audit log
    db.prepare(`
      INSERT INTO audit_logs (user_email, action, details)
      VALUES (?, 'login', ?)
    `).run(user.email, `User logged in successfully from IP: ${clientIp}`);

    return response;
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
