# Backend Verification Checklist (Local Machine — Java 21 + MySQL 8.0+)

Run these checks on your local Windows or Linux workstation where Java 21 LTS, MySQL 8.0+, and (optionally) Tesseract OCR are installed.

## 1. Prerequisites
- [ ] Java 21 LTS (`java -version` reports `21.x`)
- [ ] MySQL 8.0+ running with `utf8mb4` database (`CREATE DATABASE examthala CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`)
- [ ] Optional for scanned PDFs: Tesseract OCR with `eng` and `tam` traineddata (`tesseract --list-langs`)
- [ ] Dedicated isolated directories created outside any web-served folder:
  - `PDF_STORAGE_BASE_DIR` (private imported question-paper PDFs)
  - `STUDY_RESOURCE_STORAGE_BASE_DIR` (verified study resource PDFs — must **not** equal or overlap `PDF_STORAGE_BASE_DIR`)

## 2. Environment Configuration
Copy `backend/.env.example` to your shell/service environment and configure required values (no hardcoded secrets):
- [ ] `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`
- [ ] `JWT_SECRET` (minimum 32 random bytes, Base64 or strong random string)
- [ ] `BOOTSTRAP_SUPER_ADMIN_EMAIL` & `BOOTSTRAP_SUPER_ADMIN_PASSWORD` (one-time startup provisioning only; remove after first login)
- [ ] `CORS_ALLOWED_ORIGINS` (e.g., `http://localhost:3000` in dev)
- [ ] `PDF_STORAGE_BASE_DIR` and `STUDY_RESOURCE_STORAGE_BASE_DIR`
- [ ] Confirm Phase 6 safety defaults:
  - `SEO_PRODUCTION_INDEXING_ENABLED=false`
  - `ADSENSE_ENABLED=false`
  - `ADSENSE_AUTO_ADS_ENABLED=false`
  - `CONTACT_EMAIL_NOTIFICATIONS_ENABLED=false`

## 3. Compile & Unit/WebMvc Tests
Linux/macOS:
```bash
cd backend
./mvnw test
```
Windows (PowerShell/CMD):
```cmd
cd backend
mvnw.cmd test
```
Verify:
- [ ] `BUILD SUCCESS` with Spring Boot 4.2.1, Spring Security 7, Hibernate 7, Jackson 3, PDFBox 3.0.8
- [ ] All unit tests pass (including `PlatformConfigServiceTest`, `ContactEnquiryServiceTest`, `AuditLogServiceTest`, `LocalStudyResourceStorageServiceTest`, `StudyResourceFileServiceTest`, `ApprovalAndDashboardServiceTest`)
- [ ] All `@WebMvcTest` suites pass (`Phase3SecurityWebMvcTest`, `Phase6SecurityWebMvcTest`, plus Phase 2/4/5 WebMvc tests)

## 4. Flyway V1–V9 & MySQL Integration Tests
Linux/macOS:
```bash
RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest="MySql*IntegrationTest"
```
Windows PowerShell:
```powershell
$env:RUN_MYSQL_INTEGRATION_TESTS="true"
.\mvnw.cmd test -Dtest="MySql*IntegrationTest"
```
Verify:
- [ ] Flyway applies `V1` through `V9` cleanly and Hibernate `ddl-auto: validate` passes with zero schema mismatches
- [ ] `seo_metadata` contains 8 rows, all with `allow_indexing = 0`, and mandatory `noindex` enforced on `admin-console`, `mock-test-attempt`, `mock-test-results`, and `search`
- [ ] `advertisement_placements` contains all 11 frontend placement IDs with `adsense_slot_code IS NULL`
- [ ] `website_settings` contains singleton row `id = 1`
- [ ] Tamil UTF-8 round-trip passes for examinations, questions, website tagline, and contact enquiries

## 5. Runtime Smoke Checks (Dev Profile)
Start backend with `SPRING_PROFILES_ACTIVE=dev`:
- [ ] `GET /api/v1/health` returns `200 OK`
- [ ] `GET /swagger-ui.html` loads cleanly in `dev` (and is disabled in `prod`)
- [ ] `GET /api/v1/public/bootstrap` returns `settings`, `adConfig` (`adsenseActive: false`), and `seoMetadata` (`effectiveAllowIndexing: false`)
- [ ] `POST /api/v1/public/contact-enquiries` returns `201` with `emailDeliveryStatus: "not_configured"`; honeypot `website: "spam"` returns `400`; repeated bursts return `429`
- [ ] Unauthenticated requests to `/api/v1/admin/seo`, `/ad-placements`, `/settings`, `/contact-enquiries`, `/audit-logs`, `/study-resources/{id}/file` return `401`
- [ ] `POST /api/v1/auth/refresh` and `/logout` without `X-XSRF-TOKEN` return `403`
- [ ] Study resource PDF upload rejects non-PDF/encrypted files; public download returns `404` when resource, exam, or category is not `published`
- [ ] `GET /api/v1/admin/audit-logs` merges editorial + security events without exposing raw IP, user-agent, or secrets
- [ ] `GET /api/v1/admin/dashboard/summary` returns real database counts only

## 6. Production Hardening Checklist (Before Deployment)
- [ ] Run with `SPRING_PROFILES_ACTIVE=prod` (`springdoc.swagger-ui.enabled=false`, `api-docs.enabled=false`)
- [ ] Serve exclusively over HTTPS (`COOKIE_SECURE=true`, `COOKIE_SAME_SITE=Lax` or `None` with strict CORS allowlist)
- [ ] Unset `BOOTSTRAP_SUPER_ADMIN_PASSWORD` after initial Super Admin account provisioning
- [ ] Configure dedicated backups for MySQL, `PDF_STORAGE_BASE_DIR`, and `STUDY_RESOURCE_STORAGE_BASE_DIR`
- [ ] Only set `SEO_PRODUCTION_INDEXING_ENABLED=true` and `ADSENSE_ENABLED=true` (with verified `ca-pub-XXXXXXXXXXXXXXXX`) after formal production review
