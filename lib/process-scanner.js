import { exec } from 'child_process';
import util from 'util';
import { getDb } from './db';

const execPromise = util.promisify(exec);

/**
 * Scans the VPS for running PM2 services, Docker containers, and active listening network ports.
 */
export async function scanVpsProcesses() {
  const db = getDb();
  
  // Fetch existing configured ports from SQLite database to indicate which apps are already proxied
  const configuredHosts = db.prepare('SELECT id, name, domain_names, forward_port, enabled FROM hosts').all();
  const configuredPortMap = new Map();
  configuredHosts.forEach(h => {
    let domains = [];
    try {
      domains = typeof h.domain_names === 'string' ? JSON.parse(h.domain_names) : h.domain_names;
    } catch (e) {
      domains = [h.domain_names];
    }
    configuredPortMap.set(Number(h.forward_port), {
      hostId: h.id,
      hostName: h.name,
      domain: domains[0] || 'Unknown',
      enabled: Boolean(h.enabled)
    });
  });

  const results = {
    pm2Processes: [],
    listeningPorts: [],
    dockerContainers: [],
    recommendedApps: []
  };

  // 1. Scan PM2 Processes
  try {
    const { stdout } = await execPromise('pm2 jlist 2>/dev/null || true', { timeout: 4000 });
    if (stdout && stdout.trim().startsWith('[')) {
      const pm2List = JSON.parse(stdout.trim());
      results.pm2Processes = pm2List.map(proc => {
        const memoryMb = proc.monit ? Math.round((proc.monit.memory || 0) / (1024 * 1024)) : 0;
        const cpu = proc.monit ? proc.monit.cpu : 0;
        const uptimeSeconds = proc.pm2_env?.pm_uptime ? Math.floor((Date.now() - proc.pm2_env.pm_uptime) / 1000) : 0;
        const port = proc.pm2_env?.env?.PORT || proc.pm2_env?.PORT || null;

        return {
          id: proc.pm_id,
          name: proc.name,
          pid: proc.pid,
          status: proc.pm2_env?.status || 'unknown',
          memoryMb,
          cpu,
          uptimeSeconds,
          port: port ? Number(port) : null,
          restartCount: proc.pm2_env?.restart_time || 0,
          cwd: proc.pm2_env?.pm_cwd || ''
        };
      });
    }
  } catch (e) {
    // PM2 not found or failed, ignore
  }

  // 2. Scan Listening Ports via ss or lsof or netstat
  try {
    const { stdout } = await execPromise('ss -tulpn 2>/dev/null || lsof -i -P -n -sTCP:LISTEN 2>/dev/null || netstat -tuln 2>/dev/null || true', { timeout: 4000 });
    const lines = stdout.split('\n');
    const portSet = new Set();

    for (const line of lines) {
      // Parse ss format (e.g. LISTEN 0 511 127.0.0.1:3000 users:(("node",pid=1234,fd=19)))
      const portMatch = line.match(/(?:127\.0\.0\.1|0\.0\.0\.0|::|\[::\]|\*):(\d+)/);
      if (portMatch) {
        const port = parseInt(portMatch[1], 10);
        // Exclude internal/system standard ports that shouldn't be proxied directly
        if ([22, 53, 68].includes(port)) continue;

        if (!portSet.has(port)) {
          portSet.add(port);
          
          let procName = 'Unknown';
          const procMatch = line.match(/users:\(\("([^"]+)",pid=(\d+)/) || line.match(/(\S+)\s+(\d+)\s+\S+\s+IPv/);
          if (procMatch) {
            procName = procMatch[1];
          }

          // Check if this port is linked to a PM2 process
          const matchingPm2 = results.pm2Processes.find(p => p.port === port);
          const alreadyProxied = configuredPortMap.get(port);

          results.listeningPorts.push({
            port,
            protocol: line.includes('tcp') || line.includes('LISTEN') ? 'TCP' : 'UDP',
            processName: matchingPm2 ? matchingPm2.name : procName,
            isPm2: Boolean(matchingPm2),
            pm2Status: matchingPm2 ? matchingPm2.status : null,
            alreadyProxied: Boolean(alreadyProxied),
            proxiedHost: alreadyProxied || null
          });
        }
      }
    }
  } catch (e) {
    // Port scan failed
  }

  // Sort listening ports ascending
  results.listeningPorts.sort((a, b) => a.port - b.port);

  // 3. Scan Docker Containers (if available)
  try {
    const { stdout } = await execPromise('docker ps --format "{{json .}}" 2>/dev/null || true', { timeout: 4000 });
    if (stdout && stdout.trim()) {
      const containerLines = stdout.trim().split('\n');
      results.dockerContainers = containerLines.map(line => {
        try {
          const c = JSON.parse(line);
          return {
            id: c.ID,
            image: c.Image,
            name: c.Names,
            status: c.Status,
            ports: c.Ports
          };
        } catch (err) {
          return null;
        }
      }).filter(Boolean);
    }
  } catch (e) {
    // Docker not found
  }

  // 4. Generate intelligent 1-click deployment recommendations
  results.listeningPorts.forEach(lp => {
    if (!lp.alreadyProxied && lp.port !== 80 && lp.port !== 443 && lp.port !== 3005) {
      const suggestedName = lp.isPm2 
        ? lp.processName.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
        : `Service Port ${lp.port}`;

      const suggestedDomain = lp.isPm2
        ? `${lp.processName.toLowerCase()}.yourdomain.com`
        : `app-${lp.port}.yourdomain.com`;

      results.recommendedApps.push({
        name: suggestedName,
        suggestedDomain,
        port: lp.port,
        processName: lp.processName,
        isPm2: lp.isPm2
      });
    }
  });

  return results;
}
