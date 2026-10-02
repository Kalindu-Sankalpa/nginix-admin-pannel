# 🛡️ NginxPulse — VPS & Nginx Admin Control Panel

> **Modern, high-performance Graphical Web Management Panel for Nginx reverse proxies, Let's Encrypt SSL certificates, PM2 application deployments, and live log streaming on Ubuntu/Debian VPS.**

---

## 🌟 Key Features

- ⚡ **1-Click Application & Quiz Deployer**: Graphically configure reverse proxies for Next.js, Node.js, PM2, Python, or static websites with custom domains (e.g., `quiz.masteracademy.lk` $\rightarrow$ `127.0.0.1:3000`).
- 🔍 **VPS Process & Port Detective**: Auto-discovers running PM2 applications and open TCP listening ports (`:3000`, `:3001`, `:5000`) and provides 1-click proxy deployment.
- 🛡️ **Zero-Downtime Safe Config Engine**: Every configuration update is pre-validated with `nginx -t` in a sandbox before applying. If syntax errors occur, the panel automatically restores the previous working snapshot with 0 downtime.
- 🔒 **SSL & Let's Encrypt Hub**: Free automated 1-click Let's Encrypt SSL provisioning via Certbot, HTTPS auto-redirect toggles, HTTP/2, and custom SSL certificate uploads.
- 📜 **Real-Time Live Log Streamer**: Live SSE streaming of `/var/log/nginx/access.log` and `error.log` with status code filtering (2xx, 3xx, 4xx, 5xx, 502 Bad Gateway diagnosis).
- 📝 **Raw Nginx Config Editor & Rollback Timeline**: Built-in syntax editor for `nginx.conf` and virtual hosts with snapshot history and 1-click rollback.
- 🚀 **1-Click VPS Installer**: Ready-to-run setup script (`install-vps.sh`) and Systemd service unit.

---

## 🚀 Quick Start on Linux VPS (Ubuntu / Debian)

### Step 1: Clone or Copy to your VPS
```bash
git clone <your-repo-url> /var/www/nginx-admin-panel
cd /var/www/nginx-admin-panel
```

### Step 2: Run the 1-Click Installer
```bash
sudo bash scripts/install-vps.sh
```

The installer will:
1. Install Nginx, Certbot, and build tools if missing.
2. Configure passwordless sudo for `nginx -t` and `systemctl reload nginx`.
3. Build the Next.js production bundle.
4. Install and start the `nginxpulse.service` Systemd background daemon on port `3005`.

---

## 💻 Manual Setup & Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database & Admin Account
```bash
npm run setup
```
*Creates SQLite database in `data/nginxpulse.db` and the root admin account.*

### 3. Run Development Server
```bash
npm run dev
```
Open **`http://localhost:3005`** in your browser.

**Default Login Credentials:**
- **Email**: `admin@masteracademy.lk`
- **Password**: `admin123456`

---

## 📁 Project Architecture

```
├── app/
│   ├── (auth)/login/             # Admin Authentication Portal
│   ├── api/                      # REST API Route Handlers
│   │   ├── auth/                 # Login, session validation, logout
│   │   ├── configs/              # Raw config reader, syntax testing, backups
│   │   ├── hosts/                # Proxy / Static / Redirect hosts CRUD
│   │   ├── logs/                 # Server-Sent Events live log streamer
│   │   ├── nginx/                # Status, syntax test, reload & restart
│   │   ├── processes/            # VPS PM2 and port discovery
│   │   ├── settings/             # System paths & credentials
│   │   └── ssl/                  # Certbot & SSL manager
│   ├── configs/                  # Raw Config Editor UI
│   ├── dashboard/                # Main Overview Dashboard
│   ├── hosts/                    # Virtual Hosts Management Table
│   ├── logs/                     # Live Terminal Log Viewer
│   ├── processes/                # VPS App & Port Explorer
│   ├── settings/                 # Admin Profile & Path Settings
│   └── ssl/                      # SSL Certificates Management
├── components/                   # Reusable UI Component Library
│   ├── HostModal.jsx             # Comprehensive 4-tab host wizard
│   ├── LogViewer.jsx             # Streaming terminal console
│   ├── Navbar.jsx                # Top app bar with live status & reload
│   ├── NginxEditor.jsx           # Syntax editor with pre-flight check
│   ├── ProcessList.jsx           # Discovered VPS applications
│   ├── Sidebar.jsx               # Navigation drawer
│   ├── SslModal.jsx              # SSL issuance & upload modal
│   └── StatusCard.jsx            # Metric cards
├── lib/
│   ├── auth.js                   # JWT & Bcrypt password helpers
│   ├── db.js                     # SQLite database client & schema migrations
│   ├── nginx-generator.js        # Production-grade Nginx .conf template builder
│   ├── nginx-service.js          # Pre-flight tests, sandbox writes & reloads
│   ├── process-scanner.js        # PM2 & network port discovery
│   └── ssl-service.js            # Certbot & SSL certificate manager
├── scripts/
│   ├── install-vps.sh            # 1-Click Ubuntu/Debian VPS installer
│   ├── nginxpulse.service        # Systemd background service daemon
│   ├── setup.js                  # Database initializer
│   └── test-unit.js              # Automated engine validation tests
```

---

## 🔒 Security & Safe Operations

1. **Sandboxed Configuration Writes**: Configs are written to `sites-available` and verified with `nginx -t` before creating symlinks in `sites-enabled`.
2. **Automatic Rollbacks**: If `nginx -t` fails, the configuration is immediately reverted to the previous backup snapshot.
3. **Graceful Zero-Downtime Reloads**: Reloads use `systemctl reload nginx` (or `nginx -s reload`), keeping existing connections alive.

---

*© NginxPulse. Built for Master Academy & VPS microservice hosting.*
