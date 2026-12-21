# ExamThala — Unified Public Portal & Admin Console

ExamThala is a bilingual (English + Tamil) Indian government examination preparation platform featuring a **Public Website (23 primary routes)** and an **Internal Admin Console (20 primary routes + 4 supporting mock test workflow interfaces)** connected exclusively to the real **Spring Boot 4.2.1 + MySQL 8.0+** backend.

> **Client Handover & Production Deployment**: See [`CLIENT_HANDOVER.md`](CLIENT_HANDOVER.md) for complete Docker Compose instructions, manual server deployment, environment variable templates, one-time Super Admin bootstrap, English + Tamil Tesseract OCR setup, backup/restore procedures, and the production launch checklist.

## Verified Tech Stack

- **Frontend**: React 19 + TypeScript + Vite 8 + React Router DOM + Tailwind CSS v4 (served via unprivileged Nginx in production)
- **Backend**: Java 21 LTS + Spring Boot 4.2.1 + Spring Security (in-memory JWT + HttpOnly refresh cookie + CSRF) + Apache PDFBox + local Tesseract OCR (`eng+tam`)
- **Database**: MySQL 8.0+ (`utf8mb4` / `utf8mb4_unicode_ci`, UTC) managed by Flyway migrations `V1`–`V9`
- **Verification**: 47 frontend unit/contract tests, backend unit/security/MySQL integration tests, and 6 Playwright full-stack E2E tests (verified passing in GitHub Actions run #7 at commit `1c3b0bf`)

## Quick Start (Docker Compose)

```bash
cp .env.example .env
# Populate MYSQL_ROOT_PASSWORD, DB_USERNAME, DB_PASSWORD, JWT_SECRET, CORS_ALLOWED_ORIGINS
docker compose up -d --build mysql backend
# Follow CLIENT_HANDOVER.md Section 5 to run the one-time Super Admin bootstrap
docker compose up -d --build frontend
```

## Local Development

```bash
# 1. Start MySQL 8 and the Spring Boot backend (see backend/README.md)
# 2. Install locked frontend dependencies and start Vite proxying /api -> localhost:8080
npm ci
VITE_API_PROXY_TARGET=http://localhost:8080 npm run dev

# Verification commands
npm test         # Runs 47 Node unit & contract tests
npm run lint     # Runs TypeScript type-checking (tsc --noEmit)
npm run build    # Creates production bundle in dist/
```

## Key Documentation

- [`CLIENT_HANDOVER.md`](CLIENT_HANDOVER.md) — Complete client handover, Docker/manual deployment, OCR, backups & audit summary
- [`backend/README.md`](backend/README.md) — Spring Boot backend setup (Windows & Linux/macOS)
- [`backend/docs/SUPER_ADMIN_BOOTSTRAP.md`](backend/docs/SUPER_ADMIN_BOOTSTRAP.md) — One-time Super Admin provisioning guide
- [`docs/ROUTE_MAP.md`](docs/ROUTE_MAP.md) — Complete 43-route directory (23 public + 20 admin)
- [`docs/SHARED_DATA_CONTRACT.md`](docs/SHARED_DATA_CONTRACT.md) — Shared entity schemas and editorial workflow rules
- [`docs/GITHUB_ACTIONS_VERIFICATION_GUIDE.md`](docs/GITHUB_ACTIONS_VERIFICATION_GUIDE.md) — Running the 4-job CI verification workflow

> **Note**: `/references/` preserves the 63 original design reference files unmodified and is excluded from `dist/` and Docker build contexts.
