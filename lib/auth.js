import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

import crypto from 'crypto';

function resolveJwtSecret() {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret !== 'nginxpulse_default_jwt_secret_change_in_production_key') {
    return new TextEncoder().encode(envSecret);
  }

  if (process.env.NODE_ENV === 'production') {
    if (!globalThis.__nginxpulse_jwt_secret) {
      globalThis.__nginxpulse_jwt_secret = crypto.randomBytes(32).toString('hex');
      console.warn('⚠️ [SECURITY WARNING] JWT_SECRET not found in .env! Generated cryptographically secure secret.');
    }
    return new TextEncoder().encode(globalThis.__nginxpulse_jwt_secret);
  }

  return new TextEncoder().encode('nginxpulse_default_jwt_secret_change_in_production_key');
}

const JWT_SECRET = resolveJwtSecret();

const TOKEN_COOKIE_NAME = 'nginxpulse_session';

export async function hashPassword(password) {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

export async function signToken(payload) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET);
}

export async function verifyToken(token) {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload;
  } catch (err) {
    return null;
  }
}

export async function getSessionUser() {
  const cookieStore = cookies();
  const token = cookieStore.get(TOKEN_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifyToken(token);
}

export function getSessionCookieOptions() {
  return {
    name: TOKEN_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  };
}

export { TOKEN_COOKIE_NAME };
