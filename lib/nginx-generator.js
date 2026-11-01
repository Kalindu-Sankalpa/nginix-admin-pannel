/**
 * Production-grade Nginx Configuration Generator
 * Produces clean, highly-optimized, and syntax-valid Nginx server blocks.
 */

export function generateNginxConfig(host, sslCert = null, options = {}) {
  const domains = Array.isArray(host.domain_names) 
    ? host.domain_names.join(' ') 
    : (typeof host.domain_names === 'string' ? JSON.parse(host.domain_names || '[]').join(' ') : 'localhost');

  const rawServerName = domains.trim() || 'localhost';
  const serverName = rawServerName.replace(/[^a-zA-Z0-9.\- ]/g, '').trim() || 'localhost';
  const maxBodySize = String(host.client_max_body_size || '50M').replace(/[^0-9a-zA-Z]/g, '') || '50M';
  const sslEnabled = Boolean(host.ssl_enabled && sslCert && sslCert.cert_path && sslCert.key_path);
  const sslForced = Boolean(sslEnabled && host.ssl_forced);
  const http2Enabled = Boolean(host.http2_enabled !== 0);
  const hstsEnabled = Boolean(host.hsts_enabled);

  let parsedCustomLocations = [];
  try {
    if (typeof host.custom_locations === 'string') {
      parsedCustomLocations = JSON.parse(host.custom_locations || '[]');
    } else if (Array.isArray(host.custom_locations)) {
      parsedCustomLocations = host.custom_locations;
    }
  } catch (e) {
    parsedCustomLocations = [];
  }

  const generatedComment = `# ==============================================================================
# Managed by NginxPulse Control Panel
# Host ID: ${host.id || 'new'} | Name: ${host.name}
# Generated at: ${new Date().toISOString()}
# ==============================================================================
`;

  // Build security & access rules block
  let accessRules = '';
  if (host.ip_whitelist && host.ip_whitelist.trim()) {
    const ips = host.ip_whitelist.split(',').map(s => s.trim()).filter(Boolean);
    if (ips.length > 0) {
      accessRules += '\n    # IP Access Control\n';
      ips.forEach(ip => {
        accessRules += `    allow ${ip};\n`;
      });
      accessRules += '    deny all;\n';
    }
  }

  // Rate limiting definition (if enabled)
  let rateLimitDirective = '';
  if (host.rate_limit_enabled) {
    rateLimitDirective = `\n    # Rate Limiting\n    limit_req zone=one burst=${host.rate_limit_burst || 20} nodelay;\n`;
  }

  // Basic auth
  let basicAuthDirective = '';
  if (host.basic_auth_enabled && host.basic_auth_user && host.basic_auth_pass) {
    const confDir = options?.confDir || host?._confDir || '/etc/nginx';
    basicAuthDirective = `\n    # HTTP Basic Authentication\n    auth_basic "Restricted Access";\n    auth_basic_user_file ${confDir}/.htpasswd_host_${host.id};\n`;
  }

  // Build the main location block content depending on host type
  let mainLocationBlock = '';

  if (host.type === 'redirect') {
    const redirectCode = host.redirect_code || 301;
    const redirectUrl = host.redirect_url || 'https://example.com';
    mainLocationBlock = `
    location / {
        return ${redirectCode} ${redirectUrl}$request_uri;
    }
`;
  } else if (host.type === 'static') {
    const staticPath = host.static_path || '/var/www/html';
    const spaMode = host.spa_mode !== 0;
    mainLocationBlock = `
    root ${staticPath};
    index index.php index.html index.htm;

    location / {
        ${accessRules.trim()}
        ${rateLimitDirective.trim()}
        ${basicAuthDirective.trim()}
        ${spaMode ? 'try_files $uri $uri/ /index.html;' : 'try_files $uri $uri/ =404;'}
    }
`;

  } else {
    // Standard Reverse Proxy (e.g. Next.js, Node.js, PM2 apps, Python, etc.)
    const forwardScheme = host.forward_scheme || 'http';
    const forwardHost = host.forward_host || '127.0.0.1';
    const forwardPort = host.forward_port || 3000;
    const wsSupport = host.websocket_support !== 0;

    mainLocationBlock = `
    location / {
        ${accessRules.trim()}
        ${rateLimitDirective.trim()}
        ${basicAuthDirective.trim()}

        proxy_pass ${forwardScheme}://${forwardHost}:${forwardPort};
        proxy_http_version 1.1;

        # Standard Proxy Headers
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
${wsSupport ? `
        # WebSocket Support
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
` : ''}
        # Timeouts & Buffering
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        proxy_buffering on;
        proxy_buffer_size 128k;
        proxy_buffers 4 256k;
        proxy_busy_buffers_size 256k;
    }
`;
  }

  // Custom Locations Blocks
  let customLocationsOutput = '';
  if (parsedCustomLocations.length > 0) {
    customLocationsOutput += '\n    # Custom Location & Quiz Subpath Overrides\n';
    parsedCustomLocations.forEach(loc => {
      let locPath = loc.path ? (loc.path.startsWith('/') ? loc.path : `/${loc.path}`) : '/';
      const isAlias = loc.type === 'alias' || Boolean(loc.alias_path);

      if (!locPath.endsWith('/') && isAlias) {
        locPath += '/';
      }

      if (isAlias) {
        let cleanAlias = (loc.alias_path || '').trim();
        if (!cleanAlias && host.static_path) {
          const parentDir = host.static_path.replace(/\/+$/, '').split('/').slice(0, -1).join('/');
          const subDirName = locPath.replace(/^\/+|\/+$/g, '');
          cleanAlias = `${parentDir}/${subDirName}`;
        }
        if (cleanAlias) {
          if (!cleanAlias.endsWith('/')) cleanAlias += '/';
          const phpSocket = loc.php_socket || 'unix:/var/run/php/php8.4-fpm.sock';
          const phpEnabled = loc.php_enabled !== false;

          customLocationsOutput += `    location ^~ ${locPath} {
        alias "${cleanAlias}";
        index index.php index.html;
        try_files $uri $uri/ =404;
${phpEnabled ? `
        location ~ \\.php$ {
            include snippets/fastcgi-php.conf;
            fastcgi_pass ${phpSocket};
            fastcgi_param SCRIPT_FILENAME $request_filename;
        }` : ''}
    }\n\n`;
        }
      } else if (loc.proxy_pass || (loc.forward_host && loc.forward_port)) {
        const targetPass = loc.proxy_pass ? loc.proxy_pass.trim() : `${loc.forward_scheme || 'http'}://${loc.forward_host}:${loc.forward_port}`;
        if (targetPass) {
          customLocationsOutput += `    location ${locPath} {
        proxy_pass ${targetPass};
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
${loc.websocket ? `        proxy_set_header Upgrade $http_upgrade;\n        proxy_set_header Connection "upgrade";\n` : ''}
        ${loc.custom_config || ''}
    }\n\n`;
        }
      } else if (loc.custom_config) {
        customLocationsOutput += `    location ${locPath} {
        ${loc.custom_config}
    }\n\n`;
      }
    });
  }


  // Custom Raw Nginx Directives
  let rawCustomDirectives = '';
  if (host.custom_nginx_config && host.custom_nginx_config.trim()) {
    rawCustomDirectives = `\n    # Advanced Custom Directives\n    ${host.custom_nginx_config.trim()}\n`;
  }

  // Server blocks construction
  let config = generatedComment;

  if (sslEnabled) {
    // If SSL is forced, HTTP block redirects everything to HTTPS
    if (sslForced) {
      config += `
server {
    listen 80;
    listen [::]:80;
    server_name ${serverName};

    # Let's Encrypt ACME Challenge
    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}
`;
    } else {
      // HTTP block with regular handler
      config += `
server {
    listen 80;
    listen [::]:80;
    server_name ${serverName};
    client_max_body_size ${maxBodySize};

    # Let's Encrypt ACME Challenge
    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }
${mainLocationBlock}
${customLocationsOutput}
${rawCustomDirectives}
}
`;
    }

    // HTTPS Server Block
    const listenDirective = http2Enabled ? 'listen 443 ssl http2;' : 'listen 443 ssl;';
    const listenIpv6Directive = http2Enabled ? 'listen [::]:443 ssl http2;' : 'listen [::]:443 ssl;';

    config += `
server {
    ${listenDirective}
    ${listenIpv6Directive}
    server_name ${serverName};
    client_max_body_size ${maxBodySize};

    # SSL Certificates
    ssl_certificate ${sslCert.cert_path};
    ssl_certificate_key ${sslCert.key_path};

    # Modern SSL Protocols & Ciphers
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:DHE-RSA-AES128-GCM-SHA256:DHE-RSA-AES256-GCM-SHA384;
    ssl_session_timeout 1d;
    ssl_session_cache shared:SSL:10m;
    ssl_session_tickets off;

    # Security Headers
    add_header X-Content-Type-Options nosniff always;
    add_header X-XSS-Protection "1; mode=block" always;
${hstsEnabled ? '    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;\n' : ''}
${mainLocationBlock}
${customLocationsOutput}
${rawCustomDirectives}
}
`;
  } else {
    // Non-SSL (HTTP only) Server Block
    config += `
server {
    listen 80;
    listen [::]:80;
    server_name ${serverName};
    client_max_body_size ${maxBodySize};

    # Security Headers
    add_header X-Content-Type-Options nosniff always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Let's Encrypt ACME Challenge
    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }
${mainLocationBlock}
${customLocationsOutput}
${rawCustomDirectives}
}
`;
  }

  return config;
}

export function sanitizeHostFileName(host) {
  let domain = 'host';
  try {
    const parsed = Array.isArray(host.domain_names) ? host.domain_names : JSON.parse(host.domain_names || '[]');
    if (parsed && parsed.length > 0) {
      domain = parsed[0];
    }
  } catch (e) {
    if (typeof host.domain_names === 'string' && host.domain_names.trim()) {
      domain = host.domain_names.split(/[\s,]+/)[0];
    }
  }

  // Remove invalid filename characters
  const cleanDomain = domain.toLowerCase().replace(/[^a-z0-9.-]/g, '_');
  return `${cleanDomain}.conf`;
}
