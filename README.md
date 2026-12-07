# PulseTrace — Real-Time Observability, Error Tracking & Zero-Dep Browser SDK

[![Live Demo](https://img.shields.io/badge/Live_Demo-pulse.iranmatrixhub.online-10B981?style=for-the-badge)](https://pulse.iranmatrixhub.online)
[![API Docs](https://img.shields.io/badge/API_Docs-Swagger_UI-2563EB?style=for-the-badge)](https://pulse.iranmatrixhub.online/api/docs)

> **Live Demo:** [https://pulse.iranmatrixhub.online](https://pulse.iranmatrixhub.online) | **API Docs:** [https://pulse.iranmatrixhub.online/api/docs](https://pulse.iranmatrixhub.online/api/docs)

Self-hosted observability platform (inspired by Sentry + BetterStack) built with **NestJS**, **Next.js 15**, **PostgreSQL (Prisma)**, **Redis**, and a **Zero-Dependency TypeScript Browser SDK (< 4 KB)**.

## Core Engineering Highlights
- **Zero-Dependency Browser Telemetry SDK (`/api/sdk/pulsetrace.js`):** Captures unhandled JS exceptions, promise rejections, Core Web Vitals (TTFB/FCP/LCP), and a rolling **20-event User Breadcrumb Timeline** (clicks, routes, API latencies).
- **Live VPS Ecosystem Dogfooding:** Actively probes all 5 portfolio services (`NabzBazar`, `LedgerCore`, `SyncBoard`, `FlowEngine`, `PulseTrace`) every 30s and publishes real-time uptime & latency metrics.
- **Deterministic Error Fingerprinting:** Groups identical stack traces via SHA-256 fingerprinting with occurrence counters.
- **Disk-Safe TTL Retention:** Automatically prunes old checks and telemetry events (48h / 500-row cap) so VPS storage never grows unbounded.

## Quick Start (Docker)
```bash
cp .env.example .env
docker compose up --build -d
```
- **Observability Dashboard:** `http://localhost:3023`
- **API & Swagger Docs:** `http://localhost:4023/api/docs`
- **Embeddable Browser SDK:** `http://localhost:3023/api/sdk/pulsetrace.js`
