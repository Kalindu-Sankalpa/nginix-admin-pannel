/**
 * Intelligent Nginx Configuration Parser / Reverse-Engineering Engine
 * Converts raw Nginx server block text into structured GUI Host objects.
 */

export function parseNginxConfig(configContent, filename = 'imported_host') {
  if (!configContent || typeof configContent !== 'string') {
    throw new Error('Config content must be a valid string');
  }

  // Basic structure defaults
  const host = {
    name: '',
    domain_names: [],
    type: 'proxy', // 'proxy' | 'static' | 'redirect'
    enabled: true,
    forward_scheme: 'http',
    forward_host: '127.0.0.1',
    forward_port: 3000,
    static_path: '/var/www/html',
    spa_mode: false,
    redirect_url: '',
    redirect_code: 301,
    websocket_support: false,
    ssl_enabled: false,
    ssl_forced: false,
    ssl_cert_path: '',
    ssl_key_path: '',
    hsts_enabled: false,
    http2_enabled: false,
    client_max_body_size: '50M',
    custom_locations: [],
    custom_nginx_config: '',
    basic_auth_enabled: false,
    basic_auth_user: '',
    basic_auth_pass: '',
    ip_whitelist: '',
    rate_limit_enabled: false,
    rate_limit_rate: '10r/s',
    rate_limit_burst: 20
  };

  // 1. Extract Domain Names (server_name)
  const serverNameMatch = configContent.match(/server_name\s+([^;]+);/i);
  if (serverNameMatch) {
    const domains = serverNameMatch[1].trim().split(/\s+/).filter(Boolean);
    host.domain_names = domains;
    // Set a friendly name based on primary domain or filename
    const primary = domains[0] || filename.replace(/\.conf$/, '');
    host.name = primary.replace(/\b\w/g, l => l.toUpperCase());
  } else {
    host.name = filename.replace(/\.conf$/, '');
    host.domain_names = ['localhost'];
  }

  // 2. Extract Client Max Body Size
  const bodySizeMatch = configContent.match(/client_max_body_size\s+([^;]+);/i);
  if (bodySizeMatch) {
    host.client_max_body_size = bodySizeMatch[1].trim();
  }

  // 3. Extract Listen & SSL directives
  if (/listen\s+443/i.test(configContent) || /ssl_certificate\s+/i.test(configContent)) {
    host.ssl_enabled = true;
    if (/http2/i.test(configContent)) {
      host.http2_enabled = true;
    }
    if (/Strict-Transport-Security/i.test(configContent)) {
      host.hsts_enabled = true;
    }

    const certMatch = configContent.match(/ssl_certificate\s+([^;]+);/i);
    if (certMatch) host.ssl_cert_path = certMatch[1].trim();

    const keyMatch = configContent.match(/ssl_certificate_key\s+([^;]+);/i);
    if (keyMatch) host.ssl_key_path = keyMatch[1].trim();

    // Check if HTTP block forces redirect to HTTPS
    if (/return\s+301\s+https:\/\//i.test(configContent)) {
      host.ssl_forced = true;
    }
  }

  // 4. Extract WebSockets support
  if (/proxy_set_header\s+Upgrade\s+\$http_upgrade/i.test(configContent)) {
    host.websocket_support = true;
  }

  // 5. Extract Root directory
  const rootMatch = configContent.match(/root\s+["']?([^"';]+)["']?;/i);
  if (rootMatch) {
    host.static_path = rootMatch[1].trim();
  }

  // 6. Extract Proxy Pass
  const proxyPassMatch = configContent.match(/proxy_pass\s+(https?):\/\/([^:/]+)(?::(\d+))?/i);
  if (proxyPassMatch) {
    host.type = 'proxy';
    host.forward_scheme = proxyPassMatch[1] || 'http';
    host.forward_host = proxyPassMatch[2] || '127.0.0.1';
    host.forward_port = proxyPassMatch[3] ? parseInt(proxyPassMatch[3], 10) : (proxyPassMatch[1] === 'https' ? 443 : 80);
  }

  // 7. Extract Redirection
  const redirectMatch = configContent.match(/return\s+(301|302)\s+(https?:\/\/[^;]+);/i);
  if (redirectMatch && !host.ssl_forced) {
    host.type = 'redirect';
    host.redirect_code = parseInt(redirectMatch[1], 10);
    host.redirect_url = redirectMatch[2].replace(/\$request_uri.*$/, '').trim();
  }

  // 8. Determine if type is Static
  if (!proxyPassMatch && !redirectMatch && rootMatch) {
    host.type = 'static';
    if (/try_files\s+[^;]*\/index\.html/i.test(configContent)) {
      host.spa_mode = true;
    }
  }

  // 9. Extract Basic Auth
  if (/auth_basic\s+/i.test(configContent)) {
    host.basic_auth_enabled = true;
  }

  // 10. Extract IP Whitelist
  const allowMatches = [...configContent.matchAll(/allow\s+([^;]+);/gi)];
  if (allowMatches.length > 0) {
    const ips = allowMatches.map(m => m[1].trim()).filter(ip => ip !== 'all');
    if (ips.length > 0) {
      host.ip_whitelist = ips.join(', ');
    }
  }

  // 11. Extract Rate Limiting
  const limitReqMatch = configContent.match(/limit_req\s+zone=(\S+)(?:\s+burst=(\d+))?/i);
  if (limitReqMatch) {
    host.rate_limit_enabled = true;
    if (limitReqMatch[2]) {
      host.rate_limit_burst = parseInt(limitReqMatch[2], 10);
    }
  }

  // 12. Extract Custom Subpaths & PHP / FastCGI / Special Directives into custom_nginx_config
  // We collect all location blocks other than root proxy/static location /
  const locationBlocksRegex = /location\s+(?:(?:\^~|~|\*~|=|@)\s+)?([^{]+)\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/gi;
  const customDirectives = [];

  let match;
  while ((match = locationBlocksRegex.exec(configContent)) !== null) {
    const locPattern = match[0].trim();
    const locPath = match[1].trim();

    // If it's a basic location / that only does standard proxy_pass or standard try_files, skip it since GUI handles it
    if (locPath === '/' && (locPattern.includes('proxy_pass') || locPattern.includes('try_files $uri $uri/ =404;'))) {
      continue;
    }

    // Keep PHP handlers, aliases, subpaths, fastcgi, static cache, custom locations
    customDirectives.push(locPattern);
  }

  if (customDirectives.length > 0) {
    host.custom_nginx_config = customDirectives.join('\n\n');
  }

  return host;
}
