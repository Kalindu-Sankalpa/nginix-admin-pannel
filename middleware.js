import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';

const PUBLIC_PATHS = [
  '/login',
  '/offline',
  '/api/auth/login',
  '/api/auth/passkey/auth-options',
  '/api/auth/passkey/auth-verify',
  '/manifest.json',
  '/favicon.ico',
];

function resolveJwtSecret() {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret !== 'nginxpulse_default_jwt_secret_change_in_production_key') {
    return new TextEncoder().encode(envSecret);
  }

  if (process.env.NODE_ENV === 'production') {
    if (!globalThis.__nginxpulse_jwt_secret) {
      const array = new Uint8Array(32);
      crypto.getRandomValues(array);
      globalThis.__nginxpulse_jwt_secret = Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
    }
    return new TextEncoder().encode(globalThis.__nginxpulse_jwt_secret);
  }

  return new TextEncoder().encode('nginxpulse_default_jwt_secret_change_in_production_key');
}

const JWT_SECRET = resolveJwtSecret();

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  // 1. Allow internal Next.js requests, static files, and PWA icons
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/icons') ||
    pathname.startsWith('/static') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // 2. Check session token from cookie
  const token = request.cookies.get('nginxpulse_session')?.value;
  let isAuthenticated = false;

  if (token) {
    try {
      await jwtVerify(token, JWT_SECRET);
      isAuthenticated = true;
    } catch (e) {
      isAuthenticated = false;
    }
  }

  // 3. Handle root path redirect
  if (pathname === '/') {
    return NextResponse.redirect(
      new URL(isAuthenticated ? '/dashboard' : '/login', request.url)
    );
  }

  // 4. If visiting login page while already authenticated, go to dashboard
  if (pathname === '/login') {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  // 5. Allow remaining public paths
  const isPublic = PUBLIC_PATHS.some(
    p => pathname === p || pathname.startsWith(p + '/')
  );
  if (isPublic) {
    return NextResponse.next();
  }

  // 6. Block or redirect unauthenticated requests to protected resources
  if (!isAuthenticated) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
