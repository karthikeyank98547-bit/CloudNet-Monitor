# CloudNet Monitor — Python Flask Backend

REST API, PostgreSQL ORM models, and safe infrastructure monitoring engine (`psutil`, ICMP/TCP, SNMPv2c read-only, AWS CloudWatch/EC2/S3).

## 1. Local Installation (Ubuntu / Linux / macOS)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and optional ADMIN_BOOTSTRAP_PASSWORD
python wsgi.py
```

By default, if `DATABASE_URL` is omitted during local testing, SQLAlchemy falls back to `sqlite:///cloudnet_dev.db`. In production and Docker Compose, configure `postgresql://user:password@host:5432/cloudnet_db`.

## 2. Docker & Docker Compose Execution

From the project root:

```bash
export POSTGRES_PASSWORD="choose_a_strong_db_password"
docker compose up --build
```

Services:
- `postgres`: PostgreSQL 16 on port `5432`
- `backend`: Flask + Gunicorn API on port `5000`
- `frontend`: React SPA served by Nginx on port `3000`

## 3. PostgreSQL Schema Tables

All tables are defined in `backend/app/models.py`:
- `users`
- `devices`
- `network_metrics`
- `cloud_metrics`
- `alerts`
- `incidents`
- `audit_logs`
- `system_settings`

## 4. REST API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Flask & PostgreSQL connectivity check |
| `GET` | `/api/auth/setup-status` | Public | Checks whether first-run admin setup is needed |
| `POST` | `/api/auth/setup-admin` | One-time | Initializes first administrator account (`scrypt` hashed) |
| `POST` | `/api/auth/login` | Public | Authenticates user and returns Bearer JWT |
| `GET` | `/api/auth/me` | Bearer | Returns active user profile |
| `POST` | `/api/auth/logout` | Bearer | Records sign-out audit event |
| `GET` | `/api/devices` | Public | Lists monitored network devices |
| `POST` | `/api/devices` | Bearer | Validates and creates a network device |
| `PUT` | `/api/devices/:id` | Bearer | Updates device configuration |
| `DELETE` | `/api/devices/:id` | Bearer | Removes device and cascades metrics |
| `GET` | `/api/metrics?range=24H` | Public | Returns time-series metrics (`1H`, `24H`, `7D`, `30D`) |
| `GET` | `/api/monitoring/live` | Public | Live `psutil` host metrics + device snapshot |
| `POST` | `/api/monitoring/poll` | Bearer | Runs safe ICMP/TCP & SNMPv2c probe sweep |
| `GET` | `/api/alerts` | Public | Lists alerts sorted by newest |
| `PATCH` | `/api/alerts/:id/acknowledge` | Bearer | Marks alert acknowledged by signed-in operator |
| `PATCH` | `/api/alerts/:id/resolve` | Bearer | Marks alert resolved |
| `GET` | `/api/cloud/status` | Public | AWS EC2, CloudWatch, and S3 metadata (or DEMO fallback) |
| `GET` | `/api/settings` | Public | Reads monitoring thresholds & AWS scope |
| `PUT` | `/api/settings` | Bearer | Updates monitoring thresholds |
| `GET` | `/api/security/audit-logs` | Bearer | Lists recent security & administrative audit events |
