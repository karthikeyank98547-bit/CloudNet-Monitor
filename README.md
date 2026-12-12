# CloudNet Monitor — Cloud-Based Intelligent Network Monitoring & Management System

**CloudNet Monitor** is a full-stack Network Operations Center (NOC) and cloud infrastructure observability platform built with **React 19 + TypeScript + Tailwind CSS v4** on the frontend and a **Python 3.12 + Flask REST API + PostgreSQL + Boto3** monitoring engine on the backend.

When external database or AWS services are unavailable (such as standalone frontend preview mode), CloudNet Monitor automatically falls back to clearly labelled **`DEMO DATA`** telemetry without breaking navigation or interactive workflows.

---

## Architecture Overview

```
+-------------------------------------------------------------------+
|                   React 19 + TypeScript Frontend                  |
|   Dashboard | Devices | Monitoring | Topology | Analytics | Cloud  |
|   Alerts & Incidents | Security Center | Reports | Settings       |
|              (In-Memory JWT · Recharts · Tailwind v4)             |
+---------------------------------+---------------------------------+
                                  | HTTPS / JSON (Bearer JWT)
                                  v
+-------------------------------------------------------------------+
|                Python 3.12 + Flask REST API (Gunicorn)            |
|  Marshmallow Validation | Flask-JWT-Extended + Bcrypt RBAC        |
|  Background Polling Worker | /api/health & /api/docs              |
+------------------+------------------------------+-----------------+
                   |                              |
     +-------------v------------+   +-------------v------------+
     |  Safe Monitoring Engine  |   |   AWS Boto3 Collector    |
     |  psutil Host Telemetry   |   |  EC2 Inventory & State   |
     |  ICMP / TCP Reachability |   |  S3 Telemetry Buckets    |
     |  SNMPv3 USM / SNMPv2c    |   |  CloudWatch CPU Metrics  |
     +-------------+------------+   +--------------------------+
                   |
                   v
     +--------------------------+
     |   PostgreSQL 16 (ORM)    |
     |  SQLAlchemy + Alembic    |
     |  10 Relational Tables    |
     +--------------------------+
```

---

## Core Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts
- **Backend**: Python 3.12, Flask 3.1, Flask-SQLAlchemy, Flask-Migrate (Alembic), Flask-JWT-Extended, Flask-Bcrypt, Flask-CORS, Marshmallow, Gunicorn
- **Database**: PostgreSQL 16 (with SQLite fallback for isolated local testing)
- **Network Telemetry**: `psutil`, `icmplib` (+ non-privileged TCP fallback), `pysnmp-lextudio` (SNMPv3 USM SHA/AES + SNMPv2c fallback)
- **Cloud Observability**: AWS SDK for Python (`boto3` for EC2, S3, CloudWatch)
- **Deployment**: Docker, Docker Compose, Nginx reverse proxy, Ubuntu Linux

---

## Key Features

- **11 NOC & Operations Views**:
  - **Authentication**: First-run administrator initialization (`/api/auth/setup-admin`), operator registration (`/api/auth/register`), JWT login, and Demo Workspace fallback.
  - **Overview Dashboard**: KPI sparkline cards, multi-range latency/bandwidth charts, interactive network topology preview, and recent alert triage.
  - **Network Devices**: Full CRUD lifecycle with IPv4/FQDN/MAC validation, probe flags, and device health modal.
  - **Live Monitoring**: Real-time telemetry loop backed by `/api/monitoring/live` (`psutil` + device metrics) and manual sweep triggers (`POST /api/monitoring/poll`).
  - **Network Topology**: Interactive Core / Distribution / Compute / Edge SVG topology graph with node inspection.
  - **Traffic Analytics**: Bandwidth, latency, packet loss, and availability visualizations across `1H`, `24H`, `7D`, and `30D` ranges.
  - **Cloud Infrastructure**: Server-side AWS EC2, CloudWatch, and S3 observability with explicit `AWS Boto3 Connected` vs `AWS Unconfigured · DEMO DATA Fallback` badge.
  - **Alerts & Incident Management**: Alert acknowledgement/resolution, threshold alerts, escalation into Incidents (`POST /api/incidents`), and status tracking (`Investigating` -> `Mitigated` -> `Resolved`).
  - **Security Center**: Operator profile & password rotation (`PUT /api/auth/profile`), RBAC role cards, active session management, firewall rule posture, and live audit logs.
  - **Reports & Analytics**: Multi-format CSV/JSON telemetry report generator (`/api/reports/export`).
  - **Settings**: Configurable polling intervals, threshold rules, AWS scope, and live Flask `/api/health` connection tester.

---

## Project Structure

```
CloudNet-Monitor/
├── src/
│   ├── components/         # Reusable MetricCard, NetworkChart, TopologyGraph, AlertPanel, CloudMetrics, etc.
│   ├── data/               # Deterministic DEMO DATA telemetry & initial topology
│   ├── hooks/              # useTheme, useLiveTelemetry
│   ├── pages/              # 11 full-featured application views (Dashboard..Settings + Login)
│   ├── services/           # In-memory JWT client, deviceService, monitoringService, + unit tests
│   ├── types/              # Strict TypeScript interfaces
│   └── utils/              # Fleet KPIs, health evaluation, validators, CSV helpers, + unit tests
├── backend/
│   ├── app/
│   │   ├── monitoring/     # psutil, ICMP/TCP probe, SNMPv3/v2c probe, worker, AWS collector
│   │   ├── models.py       # 10 SQLAlchemy tables with FKs, indexes & check constraints
│   │   ├── routes.py       # REST API endpoints (/api/health, /api/docs, auth, devices, monitoring, incidents, cloud)
│   │   ├── schemas.py      # Marshmallow request validation schemas
│   │   ├── auth.py         # Flask-JWT-Extended + Flask-Bcrypt + RBAC decorators
│   │   └── seed.py         # Idempotent seed data for dev/demo environments
│   ├── migrations/         # Alembic configuration & initial schema migration (0001_initial_schema.py)
│   ├── tests/              # Pytest full-stack suite + standalone validator/safety tests
│   ├── Dockerfile          # Python 3.12 slim image + Gunicorn + auto-migration
│   └── requirements.txt
├── docker-compose.yml      # Production stack: PostgreSQL 16 + Flask/Gunicorn + Nginx React build
├── docker-compose.dev.yml  # Hot-reload development Compose stack
├── Dockerfile.frontend     # Multi-stage Node 22 build -> Nginx 1.27 SPA server
├── nginx.conf              # Frontend SPA routing + /api/ proxy to Flask
└── .env.example            # Root frontend environment template
```

---

## Prerequisites

- **Node.js 20+** and `npm`
- **Python 3.12+** (if running backend outside Docker)
- **PostgreSQL 16** (or Docker Desktop / Docker Engine + Docker Compose v2)

---

## Installation & Running Locally

### Option A: Docker Compose (Recommended Full Stack)

1. Set a PostgreSQL password and optionally configure AWS or SNMPv3 variables in your shell or `.env`:
   ```bash
   export POSTGRES_PASSWORD="change_me_strong_password"
   ```
2. Build and launch PostgreSQL, Flask API, and Nginx-served React frontend:
   ```bash
   docker compose up --build
   ```
   Or for hot-reload development:
   ```bash
   docker compose -f docker-compose.dev.yml up --build
   ```
3. Open `http://localhost:3000` (Frontend) and `http://localhost:5000/api/health` (Flask API).

### Option B: Manual Local Setup

#### 1. Frontend (Works Standalone with `DEMO DATA` Fallback)
```bash
npm install
npm run dev
```

#### 2. Backend + PostgreSQL
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL
flask db upgrade
python wsgi.py
```

To enable live backend connectivity in the frontend, copy `/.env.example` to `/.env` and set `VITE_API_BASE_URL=http://localhost:5000` (or enter `http://localhost:5000` inside **Settings -> API Configuration** and click **Test Backend Connection**).

---

## Environment Variables

### Frontend (`/.env.example`)
- `VITE_API_BASE_URL` — Base URL of the Flask backend (e.g., `http://localhost:5000`).
- `VITE_ENABLE_DEMO_DATA` — Keep `true` to enable clearly marked `DEMO DATA` fallback when offline.

### Backend (`/backend/.env.example`)
- `DATABASE_URL` — PostgreSQL connection string (`postgresql://user:pass@host:5432/cloudnet_db`).
- `FLASK_SECRET_KEY`, `JWT_SECRET_KEY`, `JWT_EXPIRES_HOURS` — Server-side cryptographic secrets and token lifetime.
- `CORS_ALLOWED_ORIGINS` — Comma-separated strict origin allowlist (`http://localhost:3000`).
- `ADMIN_BOOTSTRAP_PASSWORD` — Optional initial administrator password for automated seed; leave blank to use the UI first-run setup screen.
- `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (server-side only or EC2 IAM Instance Profile) — Enables live Boto3 EC2, S3, and CloudWatch queries. Never placed in `VITE_*`.
- `SNMP_V3_USER`, `SNMP_V3_AUTH_KEY`, `SNMP_V3_PRIV_KEY`, `SNMP_READ_COMMUNITY` — Server-side SNMP credentials.
- `ENABLE_ACTIVE_PROBES`, `ENABLE_BACKGROUND_WORKER`, `ALLOW_PRIVATE_NETWORK_PROBES`, `PROBE_TIMEOUT_SEC` — Safe probing guardrails (blocks loopback and cloud metadata `169.254.169.254`).

---

## API Endpoint Documentation

See [`backend/README.md`](backend/README.md) or query `GET /api/docs` at runtime for the full endpoint catalog covering:
- Authentication & Profile: `/api/auth/setup-status`, `/api/auth/setup-admin`, `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/profile`, `/api/auth/logout`, `/api/roles`
- Devices & Health: `/api/devices`, `/api/devices/:id`, `/api/devices/:id/health`
- Monitoring & Analytics: `/api/metrics`, `/api/monitoring/live`, `/api/monitoring/history`, `/api/monitoring/poll`, `/api/analytics/summary`, `/api/reports/export`
- Alerts & Incidents: `/api/alerts`, `/api/alerts/:id/acknowledge`, `/api/alerts/:id/resolve`, `/api/incidents`, `/api/incidents/:id`
- Cloud, Settings & Security: `/api/cloud/status`, `/api/settings`, `/api/security/audit-logs`, `/api/health`

---

## Running Tests & Verification

```bash
# Frontend TypeScript typecheck & production bundle
npm run lint
npm run build

# Frontend unit, API mock, and SSR component tests
npx --yes tsx --test src/utils/networkLogic.test.ts src/services/api.test.ts

# Backend safety & validation unit tests (zero external deps)
python3 -m unittest backend/tests/test_validators_and_probes.py -v

# Backend full-stack pytest suite (run inside backend virtualenv or Docker container)
cd backend && pytest -v
```

---

## UI Highlights (Rendered Views)

- **Operations Overview**: Dark navy NOC shell (`#080D19` / `#0D1424`) with sparkline KPI cards, bandwidth/latency Recharts views, inline topology map, and open alerts.
- **Alerts & Incident Queue**: Filterable alert list, detail inspector with escalation drawer, and stateful Incident workflow table.
- **Cloud Infrastructure**: Live AWS connection indicator contrasting real Boto3 EC2/CloudWatch/S3 data against clearly labelled `DEMO DATA` fallback.
- **Security Center**: Operator profile/password update form, RBAC role overview, session revocation, firewall rules, and live audit logs.

---

## Known Limitations & Future Improvements

- **SNMPv3 & Raw ICMP Privileges**: Unprivileged containers without `NET_RAW` fall back from raw ICMP sockets to safe TCP reachability checks cleanly; SNMPv3 polling requires `SNMP_V3_*` credentials configured in backend `.env`.
- **Token Persistence**: JWTs are stored strictly in browser memory (`src/services/api.ts`) for XSS safety, so a hard browser refresh returns to demo session until re-authenticated unless HttpOnly refresh cookies are added later.
- **Future Enhancements**: WebSocket streaming for sub-second telemetry push, automated AWS SNS/Slack alert webhooks, and scheduled PDF/email compliance report delivery.
