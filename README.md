<div align="center">
  <img src="public/icons/icon.svg" alt="NginxPulse Logo" width="72" height="72" />
  <h1>NginxPulse — VPS &amp; Nginx Admin Control Panel</h1>
  <p><strong>Graphical web control panel for Nginx reverse proxies, Let's Encrypt SSL certificates, VPS port discovery, and live log streaming</strong></p>
  <p>
    <img src="https://img.shields.io/badge/Next.js-14-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 14" />
    <img src="https://img.shields.io/badge/SQLite-better--sqlite3-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite" />
    <img src="https://img.shields.io/badge/Auth-JWT%20%2B%20WebAuthn%20Passkeys-10B981?style=flat-square" alt="JWT + Passkeys" />
    <img src="https://img.shields.io/badge/Target-Ubuntu%20%2F%20Debian%20VPS-E95420?style=flat-square&logo=ubuntu&logoColor=white" alt="Ubuntu/Debian" />
  </p>
</div>

**NginxPulse** provides a zero-downtime web interface for managing Nginx virtual hosts, reverse proxies, SSL/TLS certificates, and running VPS services without editing raw server files over SSH for routine deployments.

---

## Screenshots

| Control Dashboard | Virtual Hosts & Proxies |
| :---: | :---: |
| ![NginxPulse Dashboard](docs/screenshots/dashboard.png) | ![NginxPulse Virtual Hosts](docs/screenshots/hosts.png) |

| SSL & TLS Certificates | Safe Config Editor & Backups |
| :---: | :---: |
| ![SSL Certificates](docs/screenshots/ssl.png) | ![Config Editor](docs/screenshots/configs.png) |

---

## Key Features

- **Proxy & Virtual Host Wizard**: Graphically configure reverse proxies, static/SPA sites, and HTTP redirects with WebSocket support, HTTP/2, HSTS, basic auth, IP allowlists, and rate limiting.
- **VPS Process & Port Scanner**: Auto-discovers running PM2 processes and listening TCP ports so unproxied apps can be mapped to a domain in one click.
- **Zero-Downtime Safe Config Engine**: Every config change is written to `sites-available` and tested with `nginx -t` before symlinking or reloading (`systemctl reload nginx`). Syntax errors trigger an automatic rollback to the previous backup snapshot.
- **SSL & Let's Encrypt Hub**: 1-click Let's Encrypt provisioning via Certbot, custom certificate imports, and automated renewal status tracking.
- **Live Log Streamer**: Server-Sent Events (SSE) stream of `/var/log/nginx/access.log` and `error.log` with HTTP status filtering.
- **Raw Config Editor & Rollback History**: Edit `nginx.conf` or host blocks directly with pre-flight validation and timestamped backups.
- **Modern Auth**: Bcrypt password authentication, `jose` JWT sessions, and FIDO2/WebAuthn biometric passkey support (`@simplewebauthn/server`).

---

## Safe Config Pipeline

```mermaid
flowchart LR
  UI["NginxPulse Web UI"] -->|Generate .conf| Write["Write to sites-available/"]
  Write --> Test{"nginx -t\nPre-flight Check"}
  Test -->|Pass| Reload["Symlink to sites-enabled/\n& Graceful Reload"]
  Test -->|Fail| Rollback["Restore Backup Snapshot\n(Zero Downtime)"]
```

---

## Quick Start (Ubuntu / Debian VPS)

Run the automated installer to install Nginx/Certbot (if missing), build the Next.js bundle, and register the `nginxpulse.service` `systemd` unit on port `3005`:

```sh
git clone https://github.com/Kalindu-Sankalpa/nginix-admin-pannel.git /var/www/nginx-admin-panel
cd /var/www/nginx-admin-panel
sudo bash scripts/install-vps.sh
```

---

## Local Development & Sandbox Mode

You can run and test NginxPulse locally without root privileges or a system Nginx daemon by enabling `DEV_MODE_SIMULATE_NGINX=true` in `.env.local` (see `.env.example`):

```sh
# 1. Install dependencies
npm install

# 2. Copy environment template (adjust paths/secrets as needed)
cp .env.example .env.local

# 3. Initialize SQLite database (data/nginxpulse.db) & default admin account
npm run setup

# 4. Run unit tests
npm run test:unit

# 5. Start Next.js dev server on http://localhost:3005
npm run dev
```

### Default Admin Credentials (from `scripts/setup.js` / `.env.example`)
- **Email**: `admin@masteracademy.lk`
- **Password**: `admin123456`

*(Change credentials immediately after initial setup on any live server.)*

---

## Project Structure

```text
nginix-admin-pannel/
├── app/
│   ├── (auth)/login/         # Sign-in UI (password + WebAuthn passkeys)
│   ├── dashboard/            # Overview metrics, detected ports & active hosts
│   ├── hosts/                # Proxy / static / redirect virtual hosts table
│   ├── processes/            # VPS PM2 & listening port explorer
│   ├── ssl/                  # Certbot & custom SSL certificate manager
│   ├── configs/              # Raw Nginx config editor & backup rollbacks
│   ├── logs/                 # Real-time SSE access/error log viewer
│   ├── settings/             # Nginx paths & admin settings
│   └── api/                  # REST API routes (auth, hosts, nginx, ssl, configs, logs, processes)
├── components/               # Navbar, Sidebar, HostModal, SslModal, NginxEditor, LogViewer
├── lib/                      # db.js, auth.js, nginx-generator.js, nginx-service.js, process-scanner.js, ssl-service.js
└── scripts/                  # setup.js, test-unit.js, install-vps.sh, deploy-to-vps.sh, nginxpulse.service
```
