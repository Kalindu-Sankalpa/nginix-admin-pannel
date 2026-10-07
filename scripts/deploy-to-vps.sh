#!/usr/bin/env bash
# ==============================================================================
# NginxPulse — Zero-VPS-Build Local Release & Deployment Pipeline
# Builds the production standalone package locally on your dev machine,
# bundles only minimal runtime files, and securely deploys to your VPS.
# Zero compilation, zero devDependencies, and minimal disk space on VPS!
# ==============================================================================

set -e

VPS_USER="kosuke"
VPS_HOST="185.244.194.88"
VPS_DIR="/home/kosuke/nginix-admin-pannel"
BACKUP_DIR="/home/kosuke/.nginxpulse-backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
RELEASE_ARCHIVE="/tmp/nginxpulse_standalone_${TIMESTAMP}.tar.gz"

echo "=================================================================="
echo "🚀 NginxPulse Zero-VPS-Build Local Deployment Pipeline"
echo "Target VPS: ${VPS_USER}@${VPS_HOST}:${VPS_DIR}"
echo "=================================================================="

# 1. Build locally with standalone output
echo "🏗️  [1/5] Building Next.js standalone bundle locally..."
npm run build

# 2. Bundle static assets into standalone folder
echo "📦 [2/5] Assembling standalone runtime package..."
mkdir -p .next/standalone/.next
cp -r .next/static .next/standalone/.next/
cp -r public .next/standalone/
rm -rf .next/standalone/data

# Create archive of standalone release
tar -czf "$RELEASE_ARCHIVE" -C .next/standalone .
RELEASE_SIZE=$(du -h "$RELEASE_ARCHIVE" | cut -f1)
echo "  ✅ Standalone release package ready: $RELEASE_SIZE"

# 3. Securely transfer bundle to VPS
echo "📤 [3/5] Uploading release package to VPS..."
scp "$RELEASE_ARCHIVE" "${VPS_USER}@${VPS_HOST}:/tmp/nginxpulse_release.tar.gz"
rm -f "$RELEASE_ARCHIVE"

# 4. Deploy bundle on VPS, restore native binary, and reload service
echo "🛡️  [4/5] Deploying release on VPS and safeguarding database..."
ssh "${VPS_USER}@${VPS_HOST}" bash -s << 'EOF'
set -e

APP_DIR="/home/kosuke/nginix-admin-pannel"
BACKUP_DIR="/home/kosuke/.nginxpulse-backups"
NATIVE_DIR="/home/kosuke/.nginxpulse-native"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

mkdir -p "$BACKUP_DIR"

# Pre-flight backup of existing database and environment
if [ -f "$APP_DIR/data/nginxpulse.db" ]; then
  cp -p "$APP_DIR/data/nginxpulse.db" "$BACKUP_DIR/nginxpulse_backup_${TIMESTAMP}.db"
  if [ -f "$APP_DIR/data/nginxpulse.db-wal" ]; then
    cp -p "$APP_DIR/data/nginxpulse.db-wal" "$BACKUP_DIR/nginxpulse_backup_${TIMESTAMP}.db-wal" 2>/dev/null || true
  fi
  echo "  💾 Database safely backed up to: $BACKUP_DIR/nginxpulse_backup_${TIMESTAMP}.db"
fi

if [ -f "$APP_DIR/.env" ]; then
  cp -p "$APP_DIR/.env" "$BACKUP_DIR/.env_backup_${TIMESTAMP}"
fi

# Keep only last 2 backups to strictly preserve VPS disk storage
ls -t "$BACKUP_DIR"/nginxpulse_backup_*.db 2>/dev/null | tail -n +3 | xargs -r rm -f
ls -t "$BACKUP_DIR"/.env_backup_* 2>/dev/null | tail -n +3 | xargs -r rm -f

# Ensure secure production .env exists with strong random JWT_SECRET
if [ ! -f "$APP_DIR/.env" ]; then
  RANDOM_SECRET=$(openssl rand -hex 32)
  cat > "$APP_DIR/.env" << ENVEOF
NODE_ENV=production
PORT=3005
HOSTNAME=127.0.0.1
PUBLIC_DOMAIN=nginix.kosuke-sahashi.space
DATA_DIR=$APP_DIR/data
JWT_SECRET=${RANDOM_SECRET}
DEV_MODE_SIMULATE_NGINX=false
ENVEOF
  chmod 600 "$APP_DIR/.env"
  echo "  🔒 Generated secure production .env with unique 256-bit JWT_SECRET."
else
  grep -q "PUBLIC_DOMAIN" "$APP_DIR/.env" || echo "PUBLIC_DOMAIN=nginix.kosuke-sahashi.space" >> "$APP_DIR/.env"
  grep -q "DATA_DIR" "$APP_DIR/.env" || echo "DATA_DIR=$APP_DIR/data" >> "$APP_DIR/.env"
fi

# Ensure database directory and file permissions are restricted to owner only
mkdir -p "$APP_DIR/data"
chmod 700 "$APP_DIR/data"
if [ -f "$APP_DIR/data/nginxpulse.db" ]; then
  chmod 600 "$APP_DIR/data/nginxpulse.db"
fi

# Extract new release into .next/standalone
mkdir -p "$APP_DIR/.next/standalone"
tar -xzf /tmp/nginxpulse_release.tar.gz -C "$APP_DIR/.next/standalone"
rm -f /tmp/nginxpulse_release.tar.gz
rm -rf "$APP_DIR/.next/standalone/data"

# Sync standalone public and static to root for standard fallback paths
mkdir -p "$APP_DIR/public" "$APP_DIR/.next/static"
cp -ru "$APP_DIR/.next/standalone/public/"* "$APP_DIR/public/" 2>/dev/null || true
cp -ru "$APP_DIR/.next/standalone/.next/static/"* "$APP_DIR/.next/static/" 2>/dev/null || true

# Restore Node 20 precompiled native better_sqlite3 binary
if [ -f "$NATIVE_DIR/better_sqlite3.node" ]; then
  TARGET_NODE_DIR="$APP_DIR/.next/standalone/node_modules/better-sqlite3/build/Release"
  mkdir -p "$TARGET_NODE_DIR"
  cp -p "$NATIVE_DIR/better_sqlite3.node" "$TARGET_NODE_DIR/better_sqlite3.node"
  echo "  ✅ Node 20 native SQLite driver linked."
fi

# Clean up VPS compiler cache (.next/cache) and devDependencies if present
rm -rf "$APP_DIR/.next/cache"

# Update systemd service to run lightweight node .next/standalone/server.js strictly on 127.0.0.1
echo "  ⚙️ Updating Systemd service to run standalone server (Isolated on 127.0.0.1)..."
SERVICE_FILE="/etc/systemd/system/nginxpulse.service"
echo 'ksw@2004' | sudo -S bash -c "cat > $SERVICE_FILE << 'SVCEOF'
[Unit]
Description=NginxPulse - Nginx & VPS Admin Control Panel
After=network.target nginx.service

[Service]
Type=simple
User=kosuke
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=PORT=3005
Environment=HOSTNAME=127.0.0.1
Environment=DATA_DIR=$APP_DIR/data
EnvironmentFile=-$APP_DIR/.env
ExecStart=/usr/bin/node $APP_DIR/.next/standalone/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
SVCEOF
systemctl daemon-reload
systemctl restart nginxpulse
"

EOF

# 5. Verification
echo "🔍 [5/5] Performing live health check on port 3005..."
sleep 3
STATUS_CODE=$(ssh "${VPS_USER}@${VPS_HOST}" "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3005/login 2>/dev/null || echo '000'")

if [ "$STATUS_CODE" = "200" ]; then
  echo "=================================================================="
  echo "🎉 SUCCESS: NginxPulse standalone release deployed with ZERO build on VPS!"
  echo "👉 Portal is live at: https://nginix.kosuke-sahashi.space"
  echo "=================================================================="
else
  echo "⚠️ Warning: Health check returned HTTP $STATUS_CODE. Checking service logs..."
  ssh "${VPS_USER}@${VPS_HOST}" "echo 'ksw@2004' | sudo -S journalctl -u nginxpulse -n 25 --no-pager"
fi
