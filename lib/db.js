import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

export function getDataDir() {
  if (process.env.DATA_DIR) {
    return path.resolve(process.env.DATA_DIR);
  }
  // When running inside .next/standalone, parent of .next is the actual app root
  const cwd = process.cwd();
  if (cwd.includes(path.join('.next', 'standalone'))) {
    const parentRoot = path.resolve(cwd.replace(new RegExp(`(\\/|\\\\)\\.next(\\/|\\\\)standalone.*$`), ''));
    return path.join(parentRoot, 'data');
  }
  return path.join(cwd, 'data');
}

const DB_DIR = getDataDir();
const DB_PATH = path.join(DB_DIR, 'nginxpulse.db');
const BACKUPS_DIR = path.join(DB_DIR, 'backups');
const TEST_NGINX_DIR = path.join(DB_DIR, 'nginx-test');

// Ensure required runtime directories exist
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}
if (!fs.existsSync(TEST_NGINX_DIR)) {
  fs.mkdirSync(path.join(TEST_NGINX_DIR, 'sites-available'), { recursive: true });
  fs.mkdirSync(path.join(TEST_NGINX_DIR, 'sites-enabled'), { recursive: true });
  fs.mkdirSync(path.join(TEST_NGINX_DIR, 'conf.d'), { recursive: true });
}

let dbInstance = null;

export function getDb() {
  if (!dbInstance) {
    dbInstance = new Database(DB_PATH);
    dbInstance.pragma('journal_mode = WAL');
    dbInstance.pragma('foreign_keys = ON');
    initTables(dbInstance);
  }
  return dbInstance;
}

function initTables(db) {
  // Users table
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
  `);

  // Hosts / Server Blocks table
  db.exec(`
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
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ssl_certificate_id) REFERENCES ssl_certificates (id) ON DELETE SET NULL
    );
  `);

  // SSL Certificates table
  db.exec(`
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
  `);

  // Config Backups table
  db.exec(`
    CREATE TABLE IF NOT EXISTS config_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      filepath TEXT NOT NULL,
      content TEXT NOT NULL,
      action TEXT NOT NULL,
      host_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Audit Logs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_email TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // System Settings table
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Passkeys / WebAuthn Credentials table
  db.exec(`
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
  `);

  // Ephemeral Passkey challenges table
  db.exec(`
    CREATE TABLE IF NOT EXISTS passkey_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challenge TEXT NOT NULL,
      user_id INTEGER,
      type TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed default settings if empty
  const defaultSettings = [
    { key: 'nginx_conf_dir', value: process.env.NGINX_CONF_DIR || '/etc/nginx' },
    { key: 'nginx_sites_available', value: process.env.NGINX_SITES_AVAILABLE || '/etc/nginx/sites-available' },
    { key: 'nginx_sites_enabled', value: process.env.NGINX_SITES_ENABLED || '/etc/nginx/sites-enabled' },
    { key: 'nginx_log_dir', value: process.env.NGINX_LOG_DIR || '/var/log/nginx' },
    { key: 'letsencrypt_dir', value: process.env.LETSENCRYPT_DIR || '/etc/letsencrypt' },
    { key: 'app_title', value: 'NginxPulse Control Panel' },
    { key: 'auto_backup_enabled', value: '1' }
  ];

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO settings (key, value) VALUES (@key, @value)
  `);

  for (const s of defaultSettings) {
    insertSetting.run(s);
  }
}

export default getDb;
