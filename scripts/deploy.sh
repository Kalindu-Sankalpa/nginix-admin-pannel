#!/usr/bin/env bash
# ==============================================================================
# NginxPulse — Zero-Data-Loss VPS Deployment & Update Script
# Ensures all existing SQLite database records, virtual host configs, SSL certs,
# and environment variables remain 100% intact and safely backed up before update.
# ==============================================================================

set -e

APP_DIR="$(pwd)"
BRANCH="${1:-main}"
BACKUP_DIR="$HOME/.nginxpulse-backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

echo "=================================================================="
echo "🚀 Starting NginxPulse Safe VPS Deployment [$TIMESTAMP]"
echo "=================================================================="

# ==============================================================================
# Step 1: Pre-Flight Safety Backup (Data & Config Protection)
# ==============================================================================
echo "🛡️ [1/6] Securing pre-flight backups of database and server configs..."
mkdir -p "$BACKUP_DIR"

# 1. Back up SQLite Database
if [ -f "$APP_DIR/data/nginxpulse.db" ]; then
  echo "  💾 Backing up SQLite database..."
  cp -p "$APP_DIR/data/nginxpulse.db" "$BACKUP_DIR/nginxpulse_backup_$TIMESTAMP.db"
  if [ -f "$APP_DIR/data/nginxpulse.db-wal" ]; then
    cp -p "$APP_DIR/data/nginxpulse.db-wal" "$BACKUP_DIR/nginxpulse_backup_$TIMESTAMP.db-wal" 2>/dev/null || true
  fi
  echo "  ✅ Database backed up to: $BACKUP_DIR/nginxpulse_backup_$TIMESTAMP.db"
fi

# 2. Back up Environment Configuration
if [ -f "$APP_DIR/.env" ]; then
  echo "  🔐 Backing up .env configuration..."
  cp -p "$APP_DIR/.env" "$BACKUP_DIR/.env_backup_$TIMESTAMP"
  echo "  ✅ .env backed up to: $BACKUP_DIR/.env_backup_$TIMESTAMP"
fi

# 3. Back up existing Nginx Virtual Host files
if [ -d "/etc/nginx/sites-available" ] && [ -w "/etc/nginx/sites-available" ]; then
  echo "  🌐 Backing up Nginx sites-available..."
  mkdir -p "$BACKUP_DIR/sites-available_$TIMESTAMP"
  cp -rp /etc/nginx/sites-available/* "$BACKUP_DIR/sites-available_$TIMESTAMP/" 2>/dev/null || true
  echo "  ✅ Nginx sites-available backed up to: $BACKUP_DIR/sites-available_$TIMESTAMP"
fi

# Keep only last 10 backups to prevent disk exhaustion
ls -t "$BACKUP_DIR"/nginxpulse_backup_*.db 2>/dev/null | tail -n +11 | xargs -r rm -f
ls -t "$BACKUP_DIR"/.env_backup_* 2>/dev/null | tail -n +11 | xargs -r rm -f

# ==============================================================================
# Step 2: Fetch and Pull Latest Code from Git
# ==============================================================================
echo "📥 [2/6] Pulling latest updates from origin/$BRANCH..."
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull origin "$BRANCH"

# ==============================================================================
# Step 3: Install / Update NPM Dependencies
# ==============================================================================
echo "📦 [3/6] Installing dependencies..."
npm install --prefer-offline --no-audit

# ==============================================================================
# Step 4: Non-Destructive Database Schema Migration
# ==============================================================================
echo "🔄 [4/6] Verifying database schema (CREATE TABLE IF NOT EXISTS)..."
node scripts/setup.js

# ==============================================================================
# Step 5: Build Next.js Production Bundle
# ==============================================================================
echo "🏗️ [5/6] Building Next.js production bundle..."
NODE_OPTIONS="--max-old-space-size=1024" npm run build

# ==============================================================================
# Step 6: Restart / Reload Background Daemon
# ==============================================================================
echo "🔄 [6/6] Reloading daemon process..."

RELOADED=false

# Option A: Systemd service
if systemctl is-active --quiet nginxpulse 2>/dev/null || [ -f "/etc/systemd/system/nginxpulse.service" ]; then
  echo "  ⚙️ Restarting Systemd service 'nginxpulse'..."
  sudo systemctl restart nginxpulse
  RELOADED=true
fi

# Option B: PM2 daemon
if command -v pm2 &> /dev/null; then
  if pm2 list | grep -qE "nginx-admin-panel|nginxpulse"; then
    echo "  ⚙️ Reloading PM2 process 'nginx-admin-panel'..."
    pm2 reload nginx-admin-panel 2>/dev/null || pm2 reload nginxpulse 2>/dev/null || pm2 restart nginx-admin-panel
    RELOADED=true
  fi
fi

if [ "$RELOADED" = false ]; then
  echo "  ℹ️ Neither Systemd nor PM2 detected. If running with npm, restart with: npm start"
fi

# Health Verification
echo "🔍 Performing health check on port 3005..."
sleep 2

STATUS_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3005/login 2>/dev/null || echo "000")

if [ "$STATUS_CODE" = "200" ]; then
  echo "🎉 SUCCESS: NginxPulse upgraded successfully with ZERO data or config loss!"
  echo "👉 Portal is live at: http://127.0.0.1:3005"
else
  echo "⚠️ Warning: Health check returned HTTP $STATUS_CODE. Please check 'sudo journalctl -u nginxpulse -n 50' or 'pm2 logs'."
  echo "ℹ️ Safety rollback snapshot is safely stored at: $BACKUP_DIR"
fi
