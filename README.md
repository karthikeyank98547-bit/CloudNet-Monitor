# CloudNet Monitor

Cloud-Based Intelligent Network Monitoring and Management System.

## Stack & Project Layout

- **Frontend (`/src`)**: React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **Backend (`/backend`)**: Python 3.11, Flask REST API, SQLAlchemy, PostgreSQL, `psutil`, `icmplib`, `pysnmp`, `boto3`
- **Containers**: `docker-compose.yml`, `Dockerfile.frontend`, `backend/Dockerfile`, `nginx.conf`

## Quick Start (Frontend Only — DEMO DATA Mode)

```bash
npm install
npm run dev
```

When the Flask backend is not running, the React application clearly displays **DEMO DATA** and remains fully interactive with deterministic demonstration telemetry.

## Full-Stack Quick Start (Docker Compose)

```bash
export POSTGRES_PASSWORD="choose_a_strong_db_password"
docker compose up --build
```

- Frontend UI: `http://localhost:3000`
- Flask API: `http://localhost:5000/api/health`
- Detailed backend installation & API reference: [`backend/README.md`](backend/README.md)

## Verification Commands

```bash
npm run lint
npm run build
npx --yes tsx --test src/utils/networkLogic.test.ts
python3 -m unittest discover -s backend/tests -v
```
