#!/usr/bin/env bash
# ==============================================================================
# NginxPulse — 1-Click Linux VPS Installer & Daemon Configurator
# Compatible with Ubuntu 20.04, 22.04, 24.04 and Debian 11/12
# ==============================================================================

set -e

echo "🚀 [1/6] Preparing VPS environment and checking dependencies..."

# Ensure running with sudo/root privileges
if [ "$EUID" -ne 0 ]; then
  echo "❌ Please run this script with sudo: sudo bash scripts/install-vps.sh"
  exit 1
fi

APP_DIR="$(pwd)"
CURRENT_USER="${SUDO_USER:-$USER}"

# 1. Install Nginx, Certbot & Essential tools if missing
echo "📦 [2/6] Installing Nginx, Certbot and system utilities..."
apt-get update -y
apt-get install -y nginx certbot python3-certbot-nginx curl git ufw

# Ensure sites-available and sites-enabled directories exist
mkdir -p /etc/nginx/sites-available /etc/nginx/sites-enabled /var/www/html /var/log/nginx

# Configure write permissions on Nginx configuration folders
chown -R "$CURRENT_USER":www-data /etc/nginx/sites-available /etc/nginx/sites-enabled 2>/dev/null || true
chmod -R 775 /etc/nginx/sites-available /etc/nginx/sites-enabled 2>/dev/null || true

# Ensure nginx.conf includes sites-enabled
if ! grep -q "include /etc/nginx/sites-enabled/\*;" /etc/nginx/nginx.conf; then
  echo "ℹ️ Adding sites-enabled include directive to /etc/nginx/nginx.conf..."
  sed -i '/http {/a \    include /etc/nginx/sites-enabled/*;' /etc/nginx/nginx.conf
fi

# 2. Configure passwordless sudo for Nginx reload and test commands for the current user
echo "🛡️ [3/6] Configuring secure sudoers permission for Nginx commands..."
SUDOERS_FILE="/etc/sudoers.d/nginxpulse"
cat <<EOF > "$SUDOERS_FILE"
# NginxPulse permission rules
$CURRENT_USER ALL=(ALL) NOPASSWD: /usr/sbin/nginx, /usr/sbin/nginx -t, /usr/sbin/nginx -s *, /bin/systemctl start nginx, /bin/systemctl stop nginx, /bin/systemctl reload nginx, /bin/systemctl restart nginx, /bin/systemctl is-active nginx, /usr/bin/systemctl start nginx, /usr/bin/systemctl stop nginx, /usr/bin/systemctl reload nginx, /usr/bin/systemctl restart nginx, /usr/bin/systemctl is-active nginx, /usr/bin/certbot, /bin/cp, /bin/ln, /bin/rm, /bin/mkdir, /bin/chmod, /usr/bin/cp, /usr/bin/ln, /usr/bin/rm, /usr/bin/mkdir, /usr/bin/chmod
EOF
chmod 0440 "$SUDOERS_FILE"


# 3. Install Node.js dependencies and build panel
echo "🏗️ [4/6] Installing NPM packages and building Next.js production bundle..."
sudo -u "$CURRENT_USER" npm install
sudo -u "$CURRENT_USER" npm run setup
sudo -u "$CURRENT_USER" npm run build

# 4. Create Systemd Service for NginxPulse
echo "⚙️ [5/6] Creating Systemd background service 'nginxpulse'..."
SERVICE_FILE="/etc/systemd/system/nginxpulse.service"
cat <<EOF > "$SERVICE_FILE"
[Unit]
Description=NginxPulse - Nginx & VPS Admin Control Panel
After=network.target nginx.service

[Service]
Type=simple
User=$CURRENT_USER
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=PORT=3005
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable nginxpulse
systemctl restart nginxpulse

echo "🎉 [6/6] NginxPulse is now LIVE on your VPS!"
echo "--------------------------------------------------------"
echo "👉 Access Control Panel: http://YOUR_VPS_IP:3005"
echo "👉 Default Email:       admin@masteracademy.lk"
echo "👉 Default Password:    admin123456"
echo "--------------------------------------------------------"
echo "💡 Tip: You can now deploy and manage Master Academy & Quiz apps with 1 click!"
