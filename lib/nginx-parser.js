/**
 * Intelligent Nginx Configuration Parser / Reverse-Engineering Engine
 * Converts raw Nginx server block text into structured GUI Host objects.
 */

function extractBalancedLocationBlocks(text) {
  const blocks = [];
  let i = 0;

  while (i < text.length) {
    const locIndex = text.indexOf('location', i);
    if (locIndex === -1) break;

    // Ensure 'location' is a standalone directive, not part of another word
    const prevChar = locIndex > 0 ? text[locIndex - 1] : ' ';
    if (/[a-zA-Z0-9_-]/.test(prevChar)) {
      i = locIndex + 8;
      continue;
    }

    // Find the opening brace of this location
    const openBrace = text.indexOf('{', locIndex);
    if (openBrace === -1) break;

    let depth = 1;
    let curr = openBrace + 1;
    while (curr < text.length && depth > 0) {
      if (text[curr] === '{') depth++;
      else if (text[curr] === '}') depth--;
      curr++;
    }

    if (depth === 0) {
      const fullBlock = text.substring(locIndex, curr).trim();
      blocks.push(fullBlock);
      i = curr;
    } else {
      i = openBrace + 1;
    }
  }

  return blocks;
}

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

  // 5. Extract Root directory (prioritize actual document root over Let's Encrypt acme-challenge root)
  const contentExcludingAcme = configContent.replace(/location\s+\/\.well-known\/acme-challenge\/[^{]*\{[^}]*\}/gi, '');
  const rootMatch = contentExcludingAcme.match(/root\s+["']?([^"';]+)["']?;/i);
  if (rootMatch) {
    host.static_path = rootMatch[1].trim();
  } else {
    const fallbackRoot = configContent.match(/root\s+["']?([^"';]+)["']?;/i);
    if (fallbackRoot) {
      host.static_path = fallbackRoot[1].trim();
    }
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

  // 12. Accurately extract all balanced custom location blocks (nested PHP, aliases, quizzes, etc.)
  const allLocationBlocks = extractBalancedLocationBlocks(configContent);
  const customBlocks = [];
  const parsedCustomLocs = [];

  for (const block of allLocationBlocks) {
    // Check if this block is the root location / that only does standard try_files or proxy_pass
    const isBasicRootLocation = /^location\s+\/\s*\{[\s\S]*try_files\s+\$uri\s+\$uri\/\s+=(?:404|403);?[\s\S]*\}$/i.test(block) ||
      /^location\s+\/\s*\{[\s\S]*proxy_pass[\s\S]*\}$/i.test(block);

    if (isBasicRootLocation) {
      continue;
    }

    // Check if this is an alias / subfolder block (e.g. /ict-master-quiz/)
    const aliasMatch = block.match(/alias\s+["']?([^"';]+)["']?;/i);
    const pathMatch = block.match(/location\s+(?:\^~|~|\*~|=|@)?\s*([^{]+)\{/i);

    if (aliasMatch && pathMatch) {
      const locPath = pathMatch[1].trim();
      const aliasPath = aliasMatch[1].trim();
      const hasPhp = /fastcgi_pass/i.test(block);
      const socketMatch = block.match(/fastcgi_pass\s+([^;]+);/i);

      parsedCustomLocs.push({
        path: locPath,
        type: 'alias',
        alias_path: aliasPath,
        php_enabled: hasPhp,
        php_socket: socketMatch ? socketMatch[1].trim() : 'unix:/var/run/php/php8.4-fpm.sock'
      });
    } else {
      customBlocks.push(block);
    }
  }

  if (parsedCustomLocs.length > 0) {
    host.custom_locations = parsedCustomLocs;
  }
  if (customBlocks.length > 0) {
    host.custom_nginx_config = customBlocks.join('\n\n');
  }

  return host;
}

