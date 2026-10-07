/**
 * In-memory & IP-aware Rate Limiter for Authentication & Sensitive Operations
 * Mitigates dictionary attacks, brute-force guessing, and denial-of-service.
 */

const failedAttemptsMap = new Map(); // key -> { count, firstAttempt, lockedUntil }

const MAX_FAILED_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes window
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes lockout

export function getClientIp(request) {
  // Cloudflare header (highest trust on Cloudflare Tunnel/Proxy)
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();

  // Standard reverse proxy headers
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0].trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();

  return '127.0.0.1';
}

export function checkLoginRateLimit(ip) {
  const now = Date.now();
  const record = failedAttemptsMap.get(ip);

  if (!record) {
    return { allowed: true, remaining: MAX_FAILED_ATTEMPTS };
  }

  // Active lockout check
  if (record.lockedUntil && now < record.lockedUntil) {
    const remainingSeconds = Math.ceil((record.lockedUntil - now) / 1000);
    const minutesLeft = Math.ceil(remainingSeconds / 60);
    return {
      allowed: false,
      locked: true,
      remainingSeconds,
      error: `Too many failed login attempts from this IP. Temporarily locked for ${minutesLeft} more minute${minutesLeft > 1 ? 's' : ''}.`
    };
  }

  // Expired window cleanup
  if (now - record.firstAttempt > WINDOW_MS) {
    failedAttemptsMap.delete(ip);
    return { allowed: true, remaining: MAX_FAILED_ATTEMPTS };
  }

  // Exceeded max attempts check
  if (record.count >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
    return {
      allowed: false,
      locked: true,
      remainingSeconds: Math.ceil(LOCKOUT_MS / 1000),
      error: 'Too many failed login attempts. Temporarily locked for 15 minutes.'
    };
  }

  return { allowed: true, remaining: MAX_FAILED_ATTEMPTS - record.count };
}

export function recordFailedLogin(ip) {
  const now = Date.now();
  const record = failedAttemptsMap.get(ip) || { count: 0, firstAttempt: now, lockedUntil: 0 };

  if (now - record.firstAttempt > WINDOW_MS) {
    record.count = 1;
    record.firstAttempt = now;
    record.lockedUntil = 0;
  } else {
    record.count += 1;
  }

  if (record.count >= MAX_FAILED_ATTEMPTS) {
    record.lockedUntil = now + LOCKOUT_MS;
  }

  failedAttemptsMap.set(ip, record);
  return record.count;
}

export function resetLoginAttempts(ip) {
  failedAttemptsMap.delete(ip);
}
