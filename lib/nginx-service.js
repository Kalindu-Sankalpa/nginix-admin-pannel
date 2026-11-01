import { exec } from 'child_process';
import util from 'util';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { getDb, getDataDir } from './db';
import { generateNginxConfig, sanitizeHostFileName } from './nginx-generator';

const execPromise = util.promisify(exec);

/**
 * Robust command execution helper with strict timeout to prevent indefinite hangs
 */
export async function execCmd(command, timeoutMs = 7000) {
  return execPromise(command, {
    timeout: timeoutMs,
    maxBuffer: 10 * 1024 * 1024,
    env: { ...process.env, SUDO_ASKPASS: '/bin/false' }
  });
}

/**
 * Robust file writer that handles standard writes and sudo fallback for system directories like /etc/nginx/
 */
export async function safeWriteSystemFile(filePath, content) {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      try {
        fs.mkdirSync(dir, { recursive: true });
      } catch (e) {
        await execCmd(`sudo mkdir -p "${dir}" 2>/dev/null || true`);
      }
    }
    fs.writeFileSync(filePath, content, 'utf8');
  } catch (err) {
    // If standard write fails due to permissions, write to tmp and sudo copy
    const tmpFile = path.join('/tmp', `nginxpulse_${Date.now()}_${path.basename(filePath)}`);
    fs.writeFileSync(tmpFile, content, 'utf8');
    await execCmd(`sudo cp "${tmpFile}" "${filePath}" && sudo chmod 644 "${filePath}"`);
    try { fs.unlinkSync(tmpFile); } catch (e) {}
  }
}

/**
 * Robust symlink creator with sudo fallback
 */
export async function safeSymlinkSystemFile(sourcePath, targetPath) {
  try {
    if (fs.existsSync(targetPath)) {
      try {
        fs.unlinkSync(targetPath);
      } catch (e) {
        await execCmd(`sudo rm -f "${targetPath}" 2>/dev/null || true`);
      }
    }
    fs.symlinkSync(sourcePath, targetPath);
  } catch (err) {
    await execCmd(`sudo ln -sf "${sourcePath}" "${targetPath}" 2>/dev/null || true`);
  }
}

/**
 * Robust file remover with sudo fallback
 */
export async function safeRemoveSystemFile(filePath) {
  try {
    const stat = fs.lstatSync(filePath, { throwIfNoEntry: false });
    if (stat) {
      try {
        fs.unlinkSync(filePath);
      } catch (err) {
        await execCmd(`sudo rm -f "${filePath}" 2>/dev/null || true`);
      }
    }
  } catch (e) {
    await execCmd(`sudo rm -f "${filePath}" 2>/dev/null || true`);
  }
}

export function getNginxPaths() {
  const db = getDb();
  const getSetting = (key, fallback) => {
    try {
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
      return row ? row.value : fallback;
    } catch (e) {
      return fallback;
    }
  };

  const isDevSimulate = process.env.DEV_MODE_SIMULATE_NGINX === 'true' || !fs.existsSync('/etc/nginx');

  if (isDevSimulate) {
    const localDir = path.join(getDataDir(), 'nginx-test');
    return {
      confDir: localDir,
      sitesAvailable: path.join(localDir, 'sites-available'),
      sitesEnabled: path.join(localDir, 'sites-enabled'),
      confD: path.join(localDir, 'conf.d'),
      logDir: path.join(localDir, 'logs'),
      isSimulated: true
    };
  }

  const confDir = getSetting('nginx_conf_dir', '/etc/nginx');
  return {
    confDir,
    sitesAvailable: getSetting('nginx_sites_available', '/etc/nginx/sites-available'),
    sitesEnabled: getSetting('nginx_sites_enabled', '/etc/nginx/sites-enabled'),
    confD: path.join(confDir, 'conf.d'),
    logDir: getSetting('nginx_log_dir', '/var/log/nginx'),
    isSimulated: false
  };
}

/**
 * Ensures shared memory zone definition exists in conf.d for rate limiting
 */
export async function ensureRateLimitZone(paths) {
  const confDDir = paths.confD;
  const targetConf = path.join(confDDir, 'nginxpulse_rate_limit.conf');
  if (!fs.existsSync(targetConf)) {
    const content = `# ==============================================================================
# Managed by NginxPulse Control Panel - Anti-DDoS Rate Limiting Zone
# ==============================================================================
limit_req_zone $binary_remote_addr zone=one:10m rate=10r/s;
`;
    await safeWriteSystemFile(targetConf, content);
  }
}

/**
 * Automatically creates or removes htpasswd file for Basic Authentication
 */
export async function ensureBasicAuthFile(host, paths) {
  const htpasswdPath = path.join(paths.confDir, `.htpasswd_host_${host.id}`);
  if (host.basic_auth_enabled && host.basic_auth_user && host.basic_auth_pass) {
    const salt = bcrypt.genSaltSync(10);
    const hash = bcrypt.hashSync(host.basic_auth_pass, salt);
    const content = `${host.basic_auth_user}:${hash}\n`;
    await safeWriteSystemFile(htpasswdPath, content);
  } else if (fs.existsSync(htpasswdPath)) {
    await safeRemoveSystemFile(htpasswdPath);
  }
}

/**
 * Runs 'nginx -t' to validate configuration syntax on the real Nginx server
 */
export async function testNginxConfig() {
  const { isSimulated } = getNginxPaths();
  if (isSimulated) {
    return {
      success: true,
      output: 'nginx: configuration file syntax is ok (Simulated Sandbox Mode)\nnginx: configuration test is successful'
    };
  }

  try {
    const { stdout, stderr } = await execCmd('sudo nginx -t 2>&1 || nginx -t 2>&1');
    const output = (stderr || stdout || '').toString();
    const success = output.includes('successful') || output.includes('syntax is ok');
    return { success, output };
  } catch (error) {
    return {
      success: false,
      output: error.stderr || error.stdout || error.message || 'Syntax test failed'
    };
  }
}

/**
 * Gracefully reloads Nginx worker processes on the real VPS (zero-downtime)
 * If Nginx is stopped, it automatically starts the daemon so configuration goes live.
 */
export async function reloadNginx() {
  const { isSimulated } = getNginxPaths();
  if (isSimulated) {
    return { success: true, message: 'Nginx reloaded successfully (Simulated Sandbox)' };
  }

  try {
    let isActive = false;
    try {
      const { stdout } = await execCmd('systemctl is-active nginx 2>&1 || pgrep nginx 2>&1');
      isActive = stdout.trim() === 'active' || (stdout.trim().length > 0 && !stdout.includes('inactive'));
    } catch (e) {
      isActive = false;
    }

    if (isActive) {
      await execCmd('sudo systemctl reload nginx 2>&1 || sudo nginx -s reload 2>&1 || nginx -s reload 2>&1');
      return { success: true, message: 'Nginx reloaded successfully (Zero Downtime)' };
    } else {
      await execCmd('sudo systemctl start nginx 2>&1 || sudo service nginx start 2>&1 || sudo nginx 2>&1');
      return { success: true, message: 'Nginx started and reloaded successfully' };
    }
  } catch (error) {
    throw new Error(`Failed to reload/start Nginx daemon: ${error.message}`);
  }
}

/**
 * Restarts Nginx service on the real VPS
 */
export async function restartNginx() {
  const { isSimulated } = getNginxPaths();
  if (isSimulated) {
    return { success: true, message: 'Nginx restarted successfully (Simulated Sandbox)' };
  }

  try {
    await execCmd('sudo systemctl restart nginx 2>&1 || sudo service nginx restart 2>&1 || sudo systemctl start nginx 2>&1 || sudo nginx 2>&1');
    return { success: true, message: 'Nginx service restarted successfully' };
  } catch (error) {
    throw new Error(`Failed to restart Nginx daemon: ${error.message}`);
  }
}

/**
 * Retrieves live Nginx daemon status, version, and worker metrics
 */
export async function getNginxStatus() {
  const { isSimulated } = getNginxPaths();
  const db = getDb();

  let isRunning = false;
  let version = 'nginx/1.24 (Simulated)';
  let uptime = 'Online';
  let activeWorkers = 1;

  if (!isSimulated) {
    try {
      const { stdout } = await execCmd('systemctl is-active nginx 2>&1 || pgrep nginx 2>&1');
      isRunning = stdout.trim() === 'active' || Boolean(stdout.trim() && !stdout.includes('inactive'));
    } catch (e) {
      isRunning = false;
    }

    try {
      const { stderr, stdout } = await execCmd('nginx -v 2>&1');
      version = (stderr || stdout || 'nginx').trim();
    } catch (e) {
      version = 'Unknown';
    }

    try {
      const { stdout } = await execCmd('pgrep -c nginx 2>&1');
      activeWorkers = parseInt(stdout.trim(), 10) || 1;
    } catch (e) {
      activeWorkers = 1;
    }
  } else {
    isRunning = true;
    version = 'nginx/1.24.0 (Development Sandbox)';
  }

  const hostsCount = db.prepare('SELECT COUNT(*) as count FROM hosts').get().count;
  const activeHostsCount = db.prepare('SELECT COUNT(*) as count FROM hosts WHERE enabled = 1').get().count;
  const sslCount = db.prepare('SELECT COUNT(*) as count FROM ssl_certificates').get().count;

  return {
    isRunning,
    version,
    uptime,
    activeWorkers,
    hostsCount,
    activeHostsCount,
    sslCount,
    isSimulated
  };
}

/**
 * Applies a host configuration safely with automated backup and rollback on the real VPS
 */
export async function applyHostConfig(host, sslCert = null, previousHost = null) {
  const paths = getNginxPaths();
  const filename = sanitizeHostFileName(host);
  const targetAvailablePath = path.join(paths.sitesAvailable, filename);
  const targetEnabledPath = path.join(paths.sitesEnabled, filename);

  // If host was renamed, clean up old file to avoid orphaned active server blocks
  if (previousHost) {
    const oldFilename = sanitizeHostFileName(previousHost);
    if (oldFilename !== filename) {
      const oldAvailablePath = path.join(paths.sitesAvailable, oldFilename);
      const oldEnabledPath = path.join(paths.sitesEnabled, oldFilename);
      await safeRemoveSystemFile(oldEnabledPath);
      await safeRemoveSystemFile(oldAvailablePath);
    }
  }

  // Ensure rate limiting zone is configured if enabled
  if (host.rate_limit_enabled) {
    await ensureRateLimitZone(paths);
  }

  // Ensure htpasswd file is created or updated if basic auth enabled
  await ensureBasicAuthFile(host, paths);

  // Generate real Nginx configuration
  const newConfigContent = generateNginxConfig(host, sslCert, { confDir: paths.confDir });

  // Backup existing file if it exists
  let previousContent = null;
  if (fs.existsSync(targetAvailablePath)) {
    previousContent = fs.readFileSync(targetAvailablePath, 'utf8');
  }

  // Record backup in database
  const db = getDb();
  if (previousContent) {
    db.prepare(`
      INSERT INTO config_backups (filename, filepath, content, action, host_id)
      VALUES (?, ?, ?, 'update_pre_save', ?)
    `).run(filename, targetAvailablePath, previousContent, host.id || null);
  }

  try {
    // 1. Write the new configuration to sites-available
    await safeWriteSystemFile(targetAvailablePath, newConfigContent);

    // 2. Manage symlink in sites-enabled
    if (host.enabled) {
      await safeSymlinkSystemFile(targetAvailablePath, targetEnabledPath);
    } else {
      await safeRemoveSystemFile(targetEnabledPath);
    }

    // 3. Run real Nginx syntax test
    const testResult = await testNginxConfig();
    if (!testResult.success) {
      // Rollback to previous configuration
      if (previousContent !== null) {
        await safeWriteSystemFile(targetAvailablePath, previousContent);
      } else {
        await safeRemoveSystemFile(targetAvailablePath);
        await safeRemoveSystemFile(targetEnabledPath);
      }
      throw new Error(`Nginx syntax check failed:\n${testResult.output}`);
    }

    // 4. Gracefully reload real Nginx daemon
    await reloadNginx();

    return {
      success: true,
      filename,
      message: `Successfully configured and deployed ${host.name} on Nginx`
    };
  } catch (error) {
    // Attempt rollback if error occurred during reload
    if (previousContent !== null) {
      try {
        await safeWriteSystemFile(targetAvailablePath, previousContent);
        await reloadNginx();
      } catch (rollbackErr) {
        // Silent catch on secondary rollback
      }
    }
    throw error;
  }
}

/**
 * Removes a host's real Nginx configuration from the VPS
 */
export async function removeHostConfig(host) {
  const paths = getNginxPaths();
  const filename = sanitizeHostFileName(host);
  const targetAvailablePath = path.join(paths.sitesAvailable, filename);
  const targetEnabledPath = path.join(paths.sitesEnabled, filename);
  const htpasswdPath = path.join(paths.confDir, `.htpasswd_host_${host.id}`);

  if (fs.existsSync(htpasswdPath)) {
    await safeRemoveSystemFile(htpasswdPath);
  }

  if (fs.existsSync(targetEnabledPath)) {
    await safeRemoveSystemFile(targetEnabledPath);
  }
  if (fs.existsSync(targetAvailablePath)) {
    // Save backup before deletion
    const content = fs.readFileSync(targetAvailablePath, 'utf8');
    const db = getDb();
    db.prepare(`
      INSERT INTO config_backups (filename, filepath, content, action, host_id)
      VALUES (?, ?, ?, 'deleted', ?)
    `).run(filename, targetAvailablePath, content, host.id || null);

    await safeRemoveSystemFile(targetAvailablePath);
  }

  await reloadNginx();
  return { success: true };
}
