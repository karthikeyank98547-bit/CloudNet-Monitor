# CloudNet Monitor — Python Flask Backend

REST API, PostgreSQL ORM models, Alembic migrations, and safe infrastructure monitoring engine (`psutil`, ICMP/TCP, SNMPv3/SNMPv2c, AWS CloudWatch/EC2/S3 via Boto3).

## 1. Local Installation (Ubuntu / Linux / macOS)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL and optional ADMIN_BOOTSTRAP_PASSWORD
flask db upgrade
python wsgi.py
```

By default, if `DATABASE_URL` is omitted during local testing, SQLAlchemy falls back to `sqlite:///cloudnet_dev.db`. In production and Docker Compose, configure `postgresql://user:password@host:5432/cloudnet_db`.

## 2. Testing

```bash
cd backend
pytest -v
python3 -m unittest tests/test_validators_and_probes.py -v
```

## 3. PostgreSQL Schema Tables (`backend/app/models.py`)

- `roles` (`Role`): RBAC definitions and capability lists
- `users` (`User`): Bcrypt-hashed credentials with `role_id` foreign key
- `devices` (`Device`): Network nodes, IP/MAC validation, probe flags, check constraints
- `network_metrics` (`NetworkMetric`): Time-series latency, loss, throughput, CPU/memory, `data_source` (`actual` vs `demo`)
- `monitoring_history` (`MonitoringHistory`): Immutable probe execution log
- `cloud_metrics` (`CloudMetric`): EC2/CloudWatch snapshot records
- `alerts` (`Alert`): Threshold violation records linked to `devices` & `users`
- `incidents` (`Incident`): Escalated incident records linked to `alerts` & `users`
- `audit_logs` (`AuditLog`): Security & operator activity trail
- `system_settings` (`SystemSetting`): Thresholds, polling intervals, and AWS scope

## 4. REST API Reference (`GET /api/docs`)

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Flask & PostgreSQL connectivity check |
| `GET` | `/api/docs` | Public | Structured JSON catalog of REST endpoints |
| `GET` | `/api/auth/setup-status` | Public | Checks whether first-run admin setup is needed |
| `POST` | `/api/auth/setup-admin` | One-time | Initializes first administrator account (`bcrypt` hashed) |
| `POST` | `/api/auth/register` | Public | Registers new operator (`SOC Analyst`, `Cloud Architect`, `Viewer`) |
| `POST` | `/api/auth/login` | Public | Authenticates user and returns Bearer JWT |
| `GET` | `/api/auth/me` | Bearer | Returns active user profile |
| `PUT` | `/api/auth/profile` | Bearer | Updates operator name and rotates password |
| `POST` | `/api/auth/logout` | Bearer | Records sign-out audit event |
| `GET` | `/api/roles` | Bearer | Lists configured RBAC roles |
| `GET` | `/api/devices` | Public | Lists monitored network devices |
| `POST` | `/api/devices` | Admin / Architect | Validates and creates a network device |
| `GET` | `/api/devices/:id` | Public | Fetches single device details |
| `PUT` | `/api/devices/:id` | Admin / Architect | Updates device configuration |
| `DELETE` | `/api/devices/:id` | Admin / Architect | Removes device and cascades metrics |
| `GET` | `/api/devices/:id/health` | Public | Device metrics, recent probe history, and optional `?probe=true` |
| `GET` | `/api/metrics?range=24H` | Public | Returns time-series metrics (`1H`, `24H`, `7D`, `30D`) |
| `GET` | `/api/monitoring/live` | Public | Live `psutil` host metrics + device snapshot |
| `GET` | `/api/monitoring/history` | Public | Recent ICMP/SNMPv3 check history |
| `POST` | `/api/monitoring/poll` | Admin / Architect / SOC | Runs safe ICMP/TCP & SNMPv3 probe sweep |
| `GET` | `/api/alerts` | Public | Lists alerts sorted by newest |
| `POST` | `/api/alerts` | Admin / Architect / SOC | Creates manual or telemetry alert |
| `PATCH` | `/api/alerts/:id/acknowledge` | Admin / Architect / SOC | Marks alert acknowledged by signed-in operator |
| `PATCH` | `/api/alerts/:id/resolve` | Admin / Architect / SOC | Marks alert resolved |
| `GET` | `/api/incidents` | Public | Lists tracked incident tickets |
| `POST` | `/api/incidents` | Admin / Architect / SOC | Escalates an alert into an incident |
| `PATCH` | `/api/incidents/:id` | Admin / Architect / SOC | Transitions incident (`Investigating`, `Mitigated`, `Resolved`) |
| `GET` | `/api/analytics/summary` | Public | Fleet health, alert, and incident analytics summary |
| `GET` | `/api/reports/export` | Bearer | Exports infrastructure report as JSON or `?format=csv` |
| `GET` | `/api/cloud/status` | Public | AWS EC2, CloudWatch, and S3 metadata (`awsConnected` + `DEMO DATA` fallback) |
| `GET` | `/api/settings` | Public | Reads monitoring thresholds & AWS scope |
| `PUT` | `/api/settings` | Admin / Architect | Updates monitoring thresholds |
| `GET` | `/api/security/audit-logs` | Admin / SOC | Lists recent security & administrative audit events |
