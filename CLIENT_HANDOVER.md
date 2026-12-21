# ExamThala — Client Handover & Production Deployment Guide

Welcome to the final source-code handover for **ExamThala**, a bilingual (English + Tamil) Indian government examination preparation platform consisting of:

- **Frontend SPA**: React 19 + TypeScript + Vite + Tailwind CSS v4 (43 primary routes: 23 public pages + 20 admin console modules)
- **Backend REST API**: Java 21 LTS + Spring Boot 4.2.1 + Spring Security + Flyway + Apache PDFBox + local Tesseract OCR (`eng+tam`)
- **Database**: MySQL 8.0+ (`utf8mb4` / `utf8mb4_unicode_ci`, UTC) with authoritative Flyway migrations `V1`–`V9`
- **Design References**: 63 unmodified reference files preserved in `/references/` (never bundled into production builds)

> **Verified Baseline**: GitHub Actions full-stack verification run **#7** passed all four jobs at commit **`1c3b0bf`** (frontend test/lint/build, backend build & unit/security tests, MySQL 8 integration tests & live dev/prod JAR startup checks, and full-stack Playwright E2E with real English + Tamil Tesseract OCR).
>
> **Important Handover Scope**: No hosting, database, domain, SSL certificate, or real administrator account has been provisioned. The AI Studio preview mock API (`server.ts`, `server/mockApi.ts`), `DEMO_ADMIN_PASSWORD`, and stale `bun.lock` have been removed so the application connects **exclusively** to the real Spring Boot backend.

---

## Table of Contents

1. [Repository Structure & What Is Included](#1-repository-structure--what-is-included)
2. [Environment Configuration](#2-environment-configuration)
3. [Option A — Docker Compose Deployment (Recommended)](#3-option-a--docker-compose-deployment-recommended)
4. [Option B — Manual Deployment (Without Docker)](#4-option-b--manual-deployment-without-docker)
5. [One-Time Super Admin Bootstrap Procedure](#5-one-time-super-admin-bootstrap-procedure)
6. [English & Tamil Tesseract OCR Setup](#6-english--tamil-tesseract-ocr-setup)
7. [Persistent PDF Storage & Isolation](#7-persistent-pdf-storage--isolation)
8. [Backups, Restoration & Ongoing Maintenance](#8-backups-restoration--ongoing-maintenance)
9. [Production Launch & Security Checklist](#9-production-launch--security-checklist)
10. [Handover Audit Summary](#10-handover-audit-summary)
11. [Documentation Index](#11-documentation-index)

---

## 1. Repository Structure & What Is Included

| Path | Purpose |
| :--- | :--- |
| `src/` | React 19 frontend source (23 public pages, 20 admin pages, typed API clients, zero mock runtime imports) |
| `backend/` | Spring Boot 4.2.1 / Java 21 API, Maven Wrapper (`mvnw` / `mvnw.cmd`), unit & MySQL integration tests |
| `backend/src/main/resources/db/migration/` | Flyway SQL migrations `V1` through `V9` (schema, RBAC seeds, auth, syllabus, content, CBT, PDF/OCR, SEO/ads/resources) |
| `Dockerfile` & `docker/nginx.conf` | Multi-stage frontend build served by unprivileged Nginx with `/api/` reverse proxy and SPA fallback |
| `backend/Dockerfile` | Multi-stage Java 21 backend build with local `tesseract-ocr`, `eng` & `tam` packs, and non-root user |
| `docker-compose.yml` | Complete stack wiring MySQL 8 (TLS + `utf8mb4`), Spring Boot backend (isolated PDF volumes), and Nginx frontend |
| `.env.example` & `backend/.env.example` | Complete environment variable templates with placeholders and descriptions (zero secrets) |
| `tests/` & `e2e/` | 47 Node unit/contract tests and 6 Playwright full-stack E2E scenarios |
| `.github/workflows/examthala-verification.yml` | Intact 4-job GitHub Actions verification workflow |
| `references/` | 63 preserved design reference files (excluded from `dist/` and Docker images) |
| `docs/` & `backend/docs/` | Architecture, API contracts, route map, phase reports, and testing guides |

---

## 2. Environment Configuration

1. Copy the root template for Docker Compose (or `backend/.env.example` for manual backend runs):
   ```bash
   cp .env.example .env
   chmod 600 .env
   ```
2. Generate a strong `JWT_SECRET` (minimum 32 random bytes / 256 bits):
   ```bash
   openssl rand -base64 48
   ```
3. Populate at minimum:
   - `MYSQL_ROOT_PASSWORD`, `DB_USERNAME`, `DB_PASSWORD` (unique strong passwords)
   - `JWT_SECRET`
   - `CORS_ALLOWED_ORIGINS` (exact HTTPS origin, e.g. `https://your-domain.example`, no trailing slash)
   - `PDF_STORAGE_BASE_DIR` and `STUDY_RESOURCE_STORAGE_BASE_DIR` (two distinct non-overlapping paths)
4. Keep `VITE_API_BASE_URL` **empty** when serving the frontend and `/api/` from the same domain via Nginx (recommended). Only set it if hosting the frontend and backend on separate origins.
5. Keep these safe defaults until ready for launch:
   - `SPRING_PROFILES_ACTIVE=prod`
   - `BOOTSTRAP_SUPER_ADMIN_ENABLED=false`
   - `SPRINGDOC_API_DOCS_ENABLED=false` and `SPRINGDOC_SWAGGER_UI_ENABLED=false`
   - `SEO_PRODUCTION_INDEXING_ENABLED=false`
   - `ADSENSE_ENABLED=false`

> **HTTPS & Cookies Note**: `application-prod.yml` enforces `COOKIE_SECURE=true` so refresh and CSRF cookies travel only over HTTPS. Place your TLS terminator (Caddy, Traefik, host Nginx with Let's Encrypt, Cloudflare, or cloud load balancer) in front of the `frontend` service and forward `X-Forwarded-Proto: https`.

---

## 3. Option A — Docker Compose Deployment (Recommended)

### Prerequisites
- Docker Engine 24+ and Docker Compose v2 (`docker compose version`)
- A domain and TLS reverse proxy pointing to the host port configured by `FRONTEND_PORT` (default `80`)

### Step-by-Step Startup

1. **Create `.env`** from `.env.example` and populate all required values.
2. **Build and start MySQL 8 and the Spring Boot backend**:
   ```bash
   docker compose up -d --build mysql backend
   ```
   - MySQL starts with `utf8mb4` / `utf8mb4_unicode_ci`, UTC timezone, and `--require-secure-transport=ON`.
   - Flyway automatically executes migrations `V1`–`V9` on backend startup.
   - Hibernate runs with `ddl-auto: validate` to verify the schema matches the codebase.
3. **Wait for healthy status**:
   ```bash
   docker compose ps
   ```
   Confirm both `mysql` and `backend` show `(healthy)`.
4. **Run the one-time Super Admin bootstrap** (see [Section 5](#5-one-time-super-admin-bootstrap-procedure)).
5. **Build and start the Nginx frontend**:
   ```bash
   docker compose up -d --build frontend
   ```
   - The frontend container serves the compiled Vite bundle (`dist/`) on container port `8080` (mapped to `${FRONTEND_PORT:-80}` on the host).
   - All `/api/` and `/actuator/health` requests proxy directly to `http://backend:8080`.
   - All 43 SPA routes fall back to `/index.html`.
6. **Verify live health (through Nginx and backend)**:
   ```bash
   curl -sf http://127.0.0.1:${FRONTEND_PORT:-80}/api/v1/health
   # Expected: {"status":"UP",...}
   ```
   Port `3306` (MySQL) and port `8080` (backend) remain private inside Docker networks by default.

---

## 4. Option B — Manual Deployment (Without Docker)

### Prerequisites
- **Java 21 LTS** (Eclipse Temurin JDK 21)
- **MySQL 8.0.16+** (required for `CHECK` constraints)
- **Node.js 22 LTS** (Vite 8 requires `^20.19.0` or `>=22.12.0`)
- **Tesseract OCR** with `eng` and `tam` language packs (see [Section 6](#6-english--tamil-tesseract-ocr-setup))
- **Reverse Proxy** (Nginx, Caddy, Apache, or cloud load balancer) with TLS termination

### 4.1 Create Database & Least-Privilege User

Connect to MySQL 8 as an administrator and run:

```sql
CREATE DATABASE examthala
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER 'examthala_app'@'%' IDENTIFIED BY '<REPLACE_WITH_STRONG_PASSWORD>';
GRANT ALL PRIVILEGES ON examthala.* TO 'examthala_app'@'%';
FLUSH PRIVILEGES;
```

*(Restrict `'examthala_app'@'%'` to your backend server's exact host/subnet in production. For managed MySQL, enable TLS and set `DB_SSL_MODE=REQUIRED` or `VERIFY_CA` / `VERIFY_IDENTITY`.)*

### 4.2 Prepare Isolated Storage Directories

```bash
sudo mkdir -p /var/lib/examthala/pdf-imports /var/lib/examthala/study-resources
sudo chown -R examthala:examthala /var/lib/examthala
sudo chmod 750 /var/lib/examthala /var/lib/examthala/pdf-imports /var/lib/examthala/study-resources
```

### 4.3 Build & Run the Spring Boot Backend

```bash
cd backend
chmod +x mvnw
./mvnw -B clean package -DskipTests
```

Configure environment variables from `backend/.env.example` (via systemd `EnvironmentFile`, cloud secrets manager, or Kubernetes Secret), ensuring `BOOTSTRAP_SUPER_ADMIN_ENABLED=false` for normal operation.

On first startup, **Flyway automatically applies `V1`–`V9`** in order and Hibernate validates the schema (`ddl-auto: validate`). `flyway.clean-disabled=true` is enforced under the `prod` profile.

Run with Java 21:
```bash
java -XX:MaxRAMPercentage=75.0 -Dfile.encoding=UTF-8 -Duser.timezone=UTC \
  -jar target/examthala-backend-0.1.0-SNAPSHOT.jar
```

Verify:
```bash
curl -sf http://127.0.0.1:8080/api/v1/health
curl -sf http://127.0.0.1:8080/actuator/health
```

> **Note**: In `prod`, `GET /v3/api-docs` and `/swagger-ui.html` are disabled by default, and unauthenticated requests to `/api/v1/admin/**` return HTTP `401`/`403`.

### 4.4 Build & Serve the Frontend

```bash
npm ci
npm run lint
npm run build
```

Deploy the generated `dist/` directory behind Nginx (use `docker/nginx.conf` as your template, updating `proxy_pass http://127.0.0.1:8080;` for a non-Docker host backend and adding your TLS certificates). Ensure:
- `/api/` proxies to the Spring Boot backend with `X-Forwarded-Proto https` and `client_max_body_size 26m;`
- All routes fall back to `/index.html` so direct visits and reloads work on all 43 routes
- `dist/` contains no `backend/`, `references/`, or secrets

For local development with the real Spring Boot backend running on port `8080`:
```bash
VITE_API_PROXY_TARGET=http://localhost:8080 npm run dev
```

---

## 5. One-Time Super Admin Bootstrap Procedure

ExamThala ships with **no default admin account, no hardcoded password, and no public admin registration endpoint**. A MySQL pessimistic lock (`bootstrap_locks` row seeded by `V3`) ensures provisioning executes **exactly once**.

Password requirements: **12–128 characters**, containing uppercase, lowercase, digit, and special character (stored exclusively as a BCrypt cost-12 hash).

### With Docker Compose (Non-Interactive, Single Execution)

```bash
# 1. Run a one-off backend container with transient credentials (do NOT add to .env)
read -rp  "Super Admin Display Name: " BOOT_NAME
read -rp  "Super Admin Email: "        BOOT_EMAIL
read -rsp "Super Admin Password: "     BOOT_PASS; echo

docker compose run --rm --no-deps \
  -e BOOTSTRAP_SUPER_ADMIN_ENABLED=true \
  -e BOOTSTRAP_ADMIN_NAME="$BOOT_NAME" \
  -e BOOTSTRAP_ADMIN_EMAIL="$BOOT_EMAIL" \
  -e BOOTSTRAP_ADMIN_PASSWORD="$BOOT_PASS" \
  backend

unset BOOT_NAME BOOT_EMAIL BOOT_PASS
```

Wait until logs confirm `Initial Super Admin provisioning completed`, then stop the one-off container (`Ctrl+C` if it stays running after bootstrapping). The regular `backend` service remains configured with `BOOTSTRAP_SUPER_ADMIN_ENABLED=false`.

### Manual JAR / Interactive Terminal Option

See [`backend/docs/SUPER_ADMIN_BOOTSTRAP.md`](backend/docs/SUPER_ADMIN_BOOTSTRAP.md) for the interactive masked-password terminal workflow (`System.console().readPassword()`), Windows PowerShell commands, and post-bootstrap verification steps.

### Mandatory Post-Bootstrap Cleanup
1. Confirm `BOOTSTRAP_SUPER_ADMIN_ENABLED=false` in all running services.
2. Unset `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD` from shell history/secrets.
3. Verify subsequent attempts with `BOOTSTRAP_SUPER_ADMIN_ENABLED=true` fail with `BOOTSTRAP_ALREADY_COMPLETED` (`409 Conflict`).
4. Sign in at `/admin/login` and invite additional staff using **Users & Roles** (`POST /api/v1/admin/users/invite`).

---

## 6. English & Tamil Tesseract OCR Setup

Scanned PDF question papers are processed **locally** with zero paid or cloud OCR services.

- **Docker Compose**: `backend/Dockerfile` automatically installs `tesseract-ocr`, `tesseract-ocr-eng`, and `tesseract-ocr-tam`, and verifies both models exist at build time.
- **Ubuntu / Debian (manual)**:
  ```bash
  sudo apt-get update
  sudo apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-eng tesseract-ocr-tam
  ```
- **Verify installation**:
  ```bash
  tesseract --version
  tesseract --list-langs   # Must list both `eng` and `tam`
  ```
- **Windows / RHEL**: Install Tesseract 5.x with English (`eng`) and Tamil (`tam`) traineddata files, and either add `tesseract` to `PATH` or set `PDF_OCR_EXECUTABLE` to its full executable path.
- **In-App Check**: As a signed-in admin, call `GET /api/v1/admin/pdf-imports/ocr-status?language=bilingual` and confirm `"available": true`.

Key tuning variables: `PDF_OCR_ENABLED`, `PDF_OCR_LANGUAGES=eng+tam`, `PDF_OCR_DPI=200`, `PDF_OCR_MAX_PAGES=25`, `PDF_OCR_PAGE_TIMEOUT_SECONDS=30`.

---

## 7. Persistent PDF Storage & Isolation

The backend **enforces strict isolation** between two separate directories in production (it will refuse to start if either is unset or if one overlaps the other):

| Variable | Docker Volume | Contents | Access |
| :--- | :--- | :--- | :--- |
| `PDF_STORAGE_BASE_DIR` | `examthala_pdf_imports` → `/var/lib/examthala/pdf-imports` | Uploaded raw question papers awaiting extraction/verification | Private staff only; retention governed by `PDF_RETENTION_DAYS` (default `30`) |
| `STUDY_RESOURCE_STORAGE_BASE_DIR` | `examthala_study_resources` → `/var/lib/examthala/study-resources` | Verified downloadable study resource PDFs | Served publicly only after parent resource reaches `published` editorial status |

Both directories protect against path traversal and enforce a `%PDF-` magic-byte check plus upload size limit (`PDF_UPLOAD_MAX_SIZE_MB`, `STUDY_RESOURCE_MAX_SIZE_MB`).

---

## 8. Backups, Restoration & Ongoing Maintenance

### 8.1 Database Backup (MySQL 8)

Use consistent transactional snapshots with UTF-8 preservation (store encrypted off-host):

```bash
# Docker Compose
docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump \
  --single-transaction --routines --triggers --default-character-set=utf8mb4 \
  -u"$MYSQL_USER" "$MYSQL_DATABASE"' | gzip > "backup-examthala-db-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"

# Manual host
mysqldump --single-transaction --routines --triggers --default-character-set=utf8mb4 \
  -h 127.0.0.1 -u examthala_app -p examthala | gzip > "backup-examthala-db-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
```

### 8.2 Persistent PDF File Backups

Back up both isolated volumes alongside each database snapshot:

```bash
# Docker Compose named volumes (replace <project> with your Compose project prefix)
BACKUP_TS="$(date -u +%Y%m%dT%H%M%SZ)"
for vol in examthala_pdf_imports examthala_study_resources; do
  docker run --rm \
    -v "${COMPOSE_PROJECT_NAME:-examthala}_${vol}:/data:ro" \
    -v "$PWD:/backup" \
    alpine:3.20 tar czf "/backup/backup-${vol}-${BACKUP_TS}.tar.gz" -C /data .
done
```

### 8.3 Restoration Procedure (Test Periodically on Staging)

1. Stop `backend` and `frontend` so no writes occur during restore:
   ```bash
   docker compose stop frontend backend
   ```
2. Restore the MySQL dump into an empty `utf8mb4_unicode_ci` database:
   ```bash
   gunzip -c backup-examthala-db-<TIMESTAMP>.sql.gz | \
     docker compose exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE"'
   ```
3. Restore both PDF storage volumes to matching paths (preserving UID/GID `10001:10001` ownership):
   ```bash
   docker run --rm -v "${COMPOSE_PROJECT_NAME:-examthala}_examthala_study_resources:/data" -v "$PWD:/backup:ro" \
     alpine:3.20 sh -c 'rm -rf /data/* && tar xzf /backup/backup-examthala_study_resources-<TIMESTAMP>.tar.gz -C /data && chown -R 10001:10001 /data'
   ```
   *(Repeat for `examthala_pdf_imports`.)*
4. Restart `backend` and `frontend`, verify `/api/v1/health`, and test signing in and downloading a published study resource PDF.

### 8.4 Routine Maintenance
- **Upgrades**: Back up DB + both PDF volumes first. Rebuild with `docker compose up -d --build`. Flyway applies any new versioned migrations automatically; **never edit or delete applied `V1`–`V9` SQL files**.
- **Logs**: Monitor container logs (`docker compose logs -f --tail=100 backend frontend`) and configure Docker log rotation (`max-size`, `max-file`) on the host daemon.
- **Disk monitoring**: Track disk usage on MySQL data, `pdf-imports`, and `study-resources`. Expired PDF import files are purged according to `PDF_RETENTION_DAYS`.
- **Security patching**: Periodically rebuild Docker images to pull OS, Temurin JDK 21, Tesseract, Nginx, and dependency security updates. Rotate `JWT_SECRET` if compromise is suspected (invalidates active sessions cleanly).
- **Automated verification**: Run the intact GitHub Actions workflow (`.github/workflows/examthala-verification.yml`) via `workflow_dispatch` on any future fork/repository updates.

---

## 9. Production Launch & Security Checklist

- [ ] TLS/HTTPS active on your public domain with `X-Forwarded-Proto: https` forwarded to Nginx
- [ ] `SPRING_PROFILES_ACTIVE=prod` and `COOKIE_SECURE=true`
- [ ] Unique, high-entropy `JWT_SECRET` (32+ bytes) and DB passwords stored only in secret manager / restricted `.env` (`chmod 600`)
- [ ] `CORS_ALLOWED_ORIGINS` restricted strictly to your production HTTPS origin(s)
- [ ] MySQL port `3306` and backend port `8080` **not** exposed to the public internet
- [ ] `BOOTSTRAP_SUPER_ADMIN_ENABLED=false` and `BOOTSTRAP_ADMIN_*` variables cleared after initial setup
- [ ] `SPRINGDOC_API_DOCS_ENABLED=false` and `SPRINGDOC_SWAGGER_UI_ENABLED=false`
- [ ] Automated off-host backups scheduled and a staging restore tested
- [ ] **SEO**: Keep `SEO_PRODUCTION_INDEXING_ENABLED=false` and `X-Robots-Tag: noindex, nofollow` (in `docker/nginx.conf` / `vercel.json`) until content and legal pages are approved; note `/admin`, `/search`, active attempts, and results always remain `noindex`
- [ ] **AdSense**: Remains disabled (`ADSENSE_ENABLED=false`) with zero live ad scripts until client enables and supplies their own publisher ID

---

## 10. Handover Audit Summary

| Audit Check | Result |
| :--- | :--- |
| **Hardcoded credentials / API keys / personal emails** | None found in application source or config (synthetic test fixture `ca-pub-1234567890123456` exists only in unit test `PlatformConfigServiceTest.java`) |
| **AI Studio mock API fallback** | Removed `server.ts`, `server/mockApi.ts`, `bun.lock`, and `DEMO_ADMIN_PASSWORD`; updated `package.json` `dev`/`start` scripts to Vite directly |
| **Unimported legacy files** | `src/data/mockDatasets.ts` and `src/utils/mockTestEngine.ts` have zero runtime imports in `src/` (verified by `tests/phase7d.test.ts`) and are excluded from `dist/` |
| **Generated outputs & test artifacts** | Root `.gitignore`, `.dockerignore`, and `backend/.dockerignore` added; verify `dist/`, `node_modules/`, `target/`, `playwright-report/`, and any local `.env` are excluded from the handover ZIP |
| **Routes & references preserved** | All 43 primary routes (23 public + 20 admin) and all 63 files under `/references/` preserved unmodified |
| **Migrations & tests preserved** | Flyway `V1`–`V9`, all 47 frontend unit/contract tests, backend unit/security/MySQL integration tests, 6 Playwright E2E specs, and `.github/workflows/examthala-verification.yml` preserved intact |

---

## 11. Documentation Index

- [`README.md`](README.md) — Project overview and quick start
- [`backend/README.md`](backend/README.md) — Backend stack details and Windows/Linux setup
- [`backend/docs/SUPER_ADMIN_BOOTSTRAP.md`](backend/docs/SUPER_ADMIN_BOOTSTRAP.md) — Detailed interactive & automated Super Admin bootstrap procedure
- [`backend/docs/DATABASE_BLUEPRINT.md`](backend/docs/DATABASE_BLUEPRINT.md) — Relational schema blueprint and invariants
- [`backend/docs/FINAL_API_CONTRACT.md`](backend/docs/FINAL_API_CONTRACT.md) — Complete REST API contract
- [`docs/ROUTE_MAP.md`](docs/ROUTE_MAP.md) — Full 43-route directory (23 public + 20 admin)
- [`docs/SHARED_DATA_CONTRACT.md`](docs/SHARED_DATA_CONTRACT.md) — Shared frontend/backend entity & workflow rules
- [`docs/GITHUB_ACTIONS_VERIFICATION_GUIDE.md`](docs/GITHUB_ACTIONS_VERIFICATION_GUIDE.md) — Running the 4-job GitHub Actions verification suite
- [`docs/FINAL_TEST_MATRIX.md`](docs/FINAL_TEST_MATRIX.md) — Test matrix across frontend, backend, MySQL, and Playwright E2E
