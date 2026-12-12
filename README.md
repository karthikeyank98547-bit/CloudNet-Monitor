# CloudNet Monitor

Cloud-Based Intelligent Network Monitoring and Management System.

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide React, Recharts
- **Backend Target**: Python Flask REST API (`GET /api/devices`, `POST /api/devices`, `GET /api/metrics`, `GET /api/alerts`, `PATCH /api/alerts/:id/acknowledge`, `GET /api/cloud/status`, `GET /api/health`)
- **Database Target**: PostgreSQL (`users`, `devices`, `network_metrics`, `cloud_metrics`, `alerts`, `incidents`, `audit_logs`, `system_settings`)
- **Cloud & Telemetry**: AWS EC2, S3, CloudWatch, IAM (server-side credentials only), Python `psutil`, SNMPv3, ICMP

## Local Frontend Setup

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` and set `VITE_API_BASE_URL` when connecting to your Python Flask server (e.g., `http://localhost:5000`). When the Flask API is offline, the interface operates in **DEMO DATA** mode with deterministic simulated telemetry.

## Production Build & Unit Tests

```bash
npm run lint
npm run build
npx --yes tsx --test src/utils/networkLogic.test.ts
```
