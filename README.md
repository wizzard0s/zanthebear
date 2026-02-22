# ZantheBear Gym Management System

A full-stack gym and personal training management platform. Built with **Next.js** (static export) on the frontend and **PHP/MariaDB** on the backend, hosted on shared LiteSpeed hosting.

---

## Features

### Public Site
- Landing page with Contact Us form
- Location: Table View, Cape Town, South Africa

### Authentication
- Username/password login with bcrypt password hashing
- Bearer token sessions (30-day expiry)
- **Google Authenticator 2FA** for admin, manager, and trainer roles
  - First login: QR code setup screen with manual key fallback
  - Subsequent logins: 6-digit TOTP code prompt
  - Dedicated `user_totp` and `auth_pending` tables (no ALTER TABLE required)

### Roles
| Role | Access |
|---|---|
| `admin` / `manager` | Full admin dashboard, user management, packages, commissions |
| `trainer` | Trainer dashboard, leads, availability, affiliate management, payments, stats |
| `affiliate` | Affiliate dashboard and stats |
| `member` | Standard login (no dashboard) |

### Admin Panel
- **Dashboard** — overview stats
- **Package Manager** — create/edit training packages and pricing
- **Trainer Management** — assign packages to trainers
- **Commissions** — view and manage commission payments
- **Users** — create/edit users, manage 2FA (reset QR codes)

### Trainer Panel
- Dashboard with sales summary
- Leads and prospects
- Availability scheduling
- Affiliate management
- Payment history
- Stats and revenue reports (with affiliate breakdown)

### Affiliate Panel
- Sales dashboard and commission stats

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (`output: 'export'`), React 18 |
| Styling | CSS Modules, custom dark theme |
| Backend | PHP 8+, PDO/MariaDB |
| Database | MariaDB (MySQL compatible) |
| Auth | Bearer tokens + pure-PHP TOTP (RFC 6238, no Composer) |
| Hosting | LiteSpeed shared hosting (FTP deploy) |
| Deploy | PowerShell FTP script (`deploy.ps1`) |

---

## Project Structure

```
zanthebear/
├── api/                    # PHP backend
│   ├── config.example.php  # ← copy to config.php and fill in credentials
│   ├── auth_helper.php     # Token validation + 2FA pending token blocking
│   ├── login.php           # Login + 2FA branching
│   ├── logout.php
│   ├── 2fa.php             # TOTP generation, QR, verification
│   ├── users.php           # User CRUD
│   ├── packages.php        # Package CRUD
│   ├── sales.php           # Package sales
│   ├── commissions.php     # Commission management
│   ├── trainers.php        # Trainer CRUD
│   ├── affiliates.php      # Affiliate data
│   └── availability.php    # Trainer availability
├── components/
│   └── Navbar.js           # Navigation bar (role-aware)
├── context/
│   └── AuthContext.js      # Auth state provider
├── pages/                  # Next.js pages
│   ├── index.js            # Public landing page
│   ├── login.js            # Login + 2FA flow
│   ├── admin.js            # Admin dashboard
│   ├── package-manager.js
│   ├── trainer-management.js
│   ├── commissions.js
│   ├── users.js
│   ├── trainer-dashboard.js
│   ├── trainer-leads.js
│   ├── trainer-availability.js
│   ├── trainer-affiliate-mgmt.js
│   ├── trainer-payments.js
│   ├── trainer-stats.js
│   ├── affiliate.js
│   └── affiliate-stats.js
├── utils/
│   └── api.js              # Frontend API helper functions
├── styles/                 # Global styles
├── public/                 # Static assets (images, etc.)
├── db_setup.sql            # Database schema (run once to initialise)
├── deploy.example.ps1      # ← copy to deploy.ps1 and fill in FTP credentials
└── next.config.js
```

---

## Database Schema

Run `db_setup.sql` once on your MariaDB instance to create all tables.

### Core tables
| Table | Description |
|---|---|
| `users` | All user accounts (admin, manager, trainer, affiliate, member) |
| `user_sessions` | Active auth tokens (30-day expiry) |
| `user_totp` | TOTP secrets per user (auto-created on first login) |
| `auth_pending` | Short-lived tokens during 2FA flow (auto-created on first login) |
| `packages` | Training packages with pricing |
| `trainer_package_assignments` | Which packages each trainer offers |
| `package_sales` | Sales records with commission tracking |
| `commissions` | Commission payout records |

---

## Local Development Setup

### Prerequisites
- Node.js 18+
- PHP 8.1+ (for local API testing)
- MariaDB / MySQL

### 1. Clone and install

```bash
git clone https://github.com/wizzard0s/zathebear.git
cd zathebear
npm install
```

### 2. Configure the backend

```bash
cp api/config.example.php api/config.php
# Edit api/config.php with your database credentials
```

### 3. Initialise the database

```sql
mysql -u your_user -p your_database < db_setup.sql
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Deployment (Shared Hosting via FTP)

```bash
# 1. Build static export
npm run build

# 2. Copy and configure the deploy script
cp deploy.example.ps1 deploy.ps1
# Edit deploy.ps1 with your FTP credentials

# 3. Deploy
powershell -ExecutionPolicy Bypass -File deploy.ps1
```

The script uploads:
- `out/` → web root (`public_html/`)
- `api/` → `public_html/api/`

> ⚠️ `deploy.ps1` and `api/config.php` are excluded from version control via `.gitignore` — never commit these files.

---

## 2FA Notes

- 2FA is **mandatory** for `admin`, `manager`, and `trainer` roles
- `affiliate` and `member` accounts log in without 2FA
- First login for a 2FA-required account shows a QR code to scan with Google Authenticator
- A manual text key is shown as a fallback under the QR code
- Admin/manager can reset a user's 2FA via the 🔑 button in the Users page

---

## License

Private project. All rights reserved — © ZantheBear.
