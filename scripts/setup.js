const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'nginxpulse.db');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

console.log('🚀 Initializing NginxPulse Database & Administrator Account...');

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// Ensure tables exist
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT DEFAULT 'admin',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS hosts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    domain_names TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'proxy',
    enabled INTEGER DEFAULT 1,
    forward_scheme TEXT DEFAULT 'http',
    forward_host TEXT DEFAULT '127.0.0.1',
    forward_port INTEGER DEFAULT 3000,
    static_path TEXT DEFAULT '',
    spa_mode INTEGER DEFAULT 1,
    redirect_url TEXT DEFAULT '',
    redirect_code INTEGER DEFAULT 301,
    websocket_support INTEGER DEFAULT 1,
    ssl_enabled INTEGER DEFAULT 0,
    ssl_forced INTEGER DEFAULT 0,
    ssl_certificate_id INTEGER,
    hsts_enabled INTEGER DEFAULT 0,
    http2_enabled INTEGER DEFAULT 1,
    client_max_body_size TEXT DEFAULT '50M',
    custom_locations TEXT DEFAULT '[]',
    custom_nginx_config TEXT DEFAULT '',
    basic_auth_enabled INTEGER DEFAULT 0,
    basic_auth_user TEXT DEFAULT '',
    basic_auth_pass TEXT DEFAULT '',
    ip_whitelist TEXT DEFAULT '',
    rate_limit_enabled INTEGER DEFAULT 0,
    rate_limit_rate TEXT DEFAULT '10r/s',
    rate_limit_burst INTEGER DEFAULT 20,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ssl_certificates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT 'letsencrypt',
    cert_path TEXT NOT NULL,
    key_path TEXT NOT NULL,
    expires_at DATETIME,
    auto_renew INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS config_backups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL,
    filepath TEXT NOT NULL,
    content TEXT NOT NULL,
    action TEXT NOT NULL,
    host_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_email TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS passkeys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    credential_id TEXT UNIQUE NOT NULL,
    public_key TEXT NOT NULL,
    counter INTEGER DEFAULT 0,
    device_name TEXT DEFAULT 'Biometric Device',
    transports TEXT DEFAULT '["internal"]',
    aaguid TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_used_at DATETIME,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS passkey_challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    challenge TEXT NOT NULL,
    user_id INTEGER,
    type TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Create Admin Account
const adminEmail = process.env.INITIAL_ADMIN_EMAIL || 'admin@masteracademy.lk';
const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'admin123456';
const adminName = process.env.INITIAL_ADMIN_NAME || 'Kalindu Sankalpa';

const hashedPassword = bcrypt.hashSync(adminPassword, 10);

const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(adminEmail);
if (!existingUser) {
  db.prepare(`
    INSERT INTO users (email, password, name, role)
    VALUES (?, ?, ?, 'admin')
  `).run(adminEmail, hashedPassword, adminName);
  console.log(`✅ Root Admin created: ${adminEmail} (Password: ${adminPassword})`);
} else {
  console.log(`ℹ️ Admin user ${adminEmail} already exists.`);
}

console.log('✅ Clean production slate initialized (0 mock hosts).');
console.log('🎉 Setup successfully completed!');

