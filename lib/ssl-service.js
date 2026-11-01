import { exec } from 'child_process';
import util from 'util';
import fs from 'fs';
import path from 'path';
import { getDb, getDataDir } from './db';
import { getNginxPaths, safeWriteSystemFile, safeRemoveSystemFile } from './nginx-service';

const execPromise = util.promisify(exec);

export async function listCertificates() {
  const db = getDb();
  const certs = db.prepare('SELECT * FROM ssl_certificates ORDER BY created_at DESC').all();

  // Check live expiry dates using openssl
  for (const cert of certs) {
    if (fs.existsSync(cert.cert_path)) {
      try {
        const { stdout } = await execPromise(`openssl x509 -enddate -noout -in "${cert.cert_path}" 2>/dev/null || true`, { timeout: 4000 });
        const match = stdout.match(/notAfter=(.+)/);
        if (match) {
          const expiryDate = new Date(match[1]);
          cert.expires_at = expiryDate.toISOString();
          
          const daysRemaining = Math.round((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          cert.days_remaining = daysRemaining;
          cert.status = daysRemaining <= 0 ? 'expired' : (daysRemaining <= 15 ? 'expiring' : 'active');
        }
      } catch (e) {
        cert.status = 'unknown';
      }
    }
  }

  return certs;
}

export async function issueLetsEncryptCert(domain, email) {
  const cleanDomain = String(domain || '').trim().toLowerCase();
  const cleanEmail = String(email || '').trim().toLowerCase();

  // Strict domain syntax validation (prevents command injection and malformed hostnames)
  const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
  if (!DOMAIN_REGEX.test(cleanDomain)) {
    throw new Error('Invalid domain name syntax. Only valid Fully Qualified Domain Names (FQDN) are allowed.');
  }

  // Strict email syntax validation if email is provided
  if (cleanEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
    throw new Error('Invalid email address format for Let\'s Encrypt registration.');
  }

  const { isSimulated } = getNginxPaths();
  const db = getDb();

  const sslBaseDir = isSimulated 
    ? path.join(getDataDir(), 'ssl')
    : '/etc/letsencrypt/live';

  const certDir = path.join(sslBaseDir, cleanDomain);
  if (!fs.existsSync(certDir)) {
    fs.mkdirSync(certDir, { recursive: true });
  }

  const certPath = path.join(certDir, 'fullchain.pem');
  const keyPath = path.join(certDir, 'privkey.pem');

  if (isSimulated) {
    // Generate self-signed certificate for local development simulation
    try {
      await execPromise(`openssl req -x509 -nodes -days 90 -newkey rsa:2048 -keyout "${keyPath}" -out "${certPath}" -subj "/CN=${cleanDomain}" 2>/dev/null || true`, { timeout: 5000 });
    } catch (e) {
      fs.writeFileSync(certPath, `-----BEGIN CERTIFICATE-----\nMOCK_CERT_FOR_${cleanDomain}\n-----END CERTIFICATE-----`);
      fs.writeFileSync(keyPath, `-----BEGIN PRIVATE KEY-----\nMOCK_KEY_FOR_${cleanDomain}\n-----END PRIVATE KEY-----`);
    }
  } else {
    // Run certbot on production Linux VPS
    try {
      const emailFlag = cleanEmail ? `--email ${cleanEmail}` : '--register-unsafely-without-email';
      const cmd = `sudo certbot certonly --webroot -w /var/www/html -d ${cleanDomain} --non-interactive --agree-tos ${emailFlag} 2>&1`;
      const { stdout } = await execPromise(cmd, { timeout: 30000 });
    } catch (error) {
      throw new Error(`Certbot SSL issuance failed: ${error.message}`);
    }
  }

  // Calculate 90 days expiration
  const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

  // Save in database
  const insert = db.prepare(`
    INSERT INTO ssl_certificates (domain, provider, cert_path, key_path, expires_at, auto_renew, status)
    VALUES (?, 'letsencrypt', ?, ?, ?, 1, 'active')
  `);
  const result = insert.run(cleanDomain, certPath, keyPath, expiresAt);

  return {
    id: result.lastInsertRowid,
    domain: cleanDomain,
    provider: 'letsencrypt',
    cert_path: certPath,
    key_path: keyPath,
    expires_at: expiresAt,
    status: 'active'
  };
}

export async function saveCustomCertificate(domain, certContent, keyContent) {
  const { isSimulated } = getNginxPaths();
  const db = getDb();

  const sslBaseDir = isSimulated 
    ? path.join(getDataDir(), 'ssl', 'custom')
    : '/etc/nginx/ssl/custom';

  const certDir = path.join(sslBaseDir, domain.replace(/[^a-zA-Z0-9.-]/g, '_'));
  const certPath = path.join(certDir, 'cert.pem');
  const keyPath = path.join(certDir, 'key.pem');

  // Use safeWriteSystemFile for elevated permissions when saving to /etc/nginx/ssl/
  await safeWriteSystemFile(certPath, certContent.trim());
  await safeWriteSystemFile(keyPath, keyContent.trim());

  // Calculate expiration via openssl if possible
  let expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  try {
    const { stdout } = await execPromise(`openssl x509 -enddate -noout -in "${certPath}" 2>/dev/null || true`);
    const match = stdout.match(/notAfter=(.+)/);
    if (match) {
      expiresAt = new Date(match[1]).toISOString();
    }
  } catch (e) {
    // openssl inspection failed
  }

  const insert = db.prepare(`
    INSERT INTO ssl_certificates (domain, provider, cert_path, key_path, expires_at, auto_renew, status)
    VALUES (?, 'custom', ?, ?, ?, 0, 'active')
  `);
  const result = insert.run(domain, certPath, keyPath, expiresAt);

  return {
    id: result.lastInsertRowid,
    domain,
    provider: 'custom',
    cert_path: certPath,
    key_path: keyPath,
    expires_at: expiresAt,
    status: 'active'
  };
}

export async function deleteCertificate(id) {
  const db = getDb();
  const cert = db.prepare('SELECT * FROM ssl_certificates WHERE id = ?').get(id);
  if (!cert) {
    throw new Error('Certificate not found');
  }

  // Remove files if custom
  if (cert.provider === 'custom') {
    if (cert.cert_path) await safeRemoveSystemFile(cert.cert_path);
    if (cert.key_path) await safeRemoveSystemFile(cert.key_path);
  }

  // Set any host referencing this certificate to null
  db.prepare('UPDATE hosts SET ssl_certificate_id = NULL WHERE ssl_certificate_id = ?').run(id);

  // Delete certificate record
  db.prepare('DELETE FROM ssl_certificates WHERE id = ?').run(id);
  return { success: true };
}
