# ExamThala — Final Full-Stack Test Matrix (Phase 8A)

Status legend:
- **PASS (Local)** — Executed and passed in this AI Studio workspace.
- **PENDING CI** — Configured in `.github/workflows/examthala-verification.yml` and ready to execute on GitHub Actions (`java`, `mvn`, `mysql`, and `tesseract` are not installed in this container).

---

## 1. Frontend Verification (Node.js 22 / Vite 8 / TypeScript)

| Suite / Check | Command | Count / Scope | Status |
|---|---|---|---|
| Phase 7A Auth, API Client, RBAC & Session | `npm test` (`tests/phase7a.test.ts`) | Included in 47 tests / 15 suites | **PASS (Local)** |
| Phase 7B Public & Admin Content API | `npm test` (`tests/phase7b.test.ts`) | Included in 47 tests / 15 suites | **PASS (Local)** |
| Phase 7C CBT Engine, Queue & PDF Upload | `npm test` (`tests/phase7c.test.ts`) | Included in 47 tests / 15 suites | **PASS (Local)** |
| Phase 7D SEO, Ads, Resource PDF, Audit & Mock Removal | `npm test` (`tests/phase7d.test.ts`) | Included in 47 tests / 15 suites | **PASS (Local)** |
| TypeScript Strict Type Check | `npm run lint` (`tsc --noEmit`) | Entire `src/` & `vite.config.ts` | **PASS (Local)** |
| Production Bundle Build | `npm run build` (`vite build`) | Full SPA bundle (`dist/`) | **PASS (Local)** |
| Runtime Dependency Security Audit | `npm audit --omit=dev --audit-level=high` | 0 high/critical vulnerabilities | **PASS (Local)** |
| Bundle Hygiene Check | Automated grep on `dist/` | Zero `backend/`, `references/`, secrets, `localhost:8080`, `ca-pub-`, `adsbygoogle` | **PASS (Local)** |

---

## 2. Backend Build, Unit & Security Tests (Java 21 / Spring Boot 4.2.1)

| Suite / Check | CI Job | Command | Status |
|---|---|---|---|
| Full Maven Build & Packaging | `backend-build-and-unit` | `./mvnw -B clean verify` (with `RUN_MYSQL_INTEGRATION_TESTS=false`) | **PENDING CI** |
| Unit, Validation, Mapper & Service Tests | `backend-build-and-unit` | Included in `clean verify` (34 non-MySQL test classes) | **PENDING CI** |
| Spring Security WebMvc Slice Tests (`AuthControllerSecurityTest`, `Phase3`–`Phase6SecurityWebMvcTest`) | `backend-build-and-unit` | Included in `clean verify` | **PENDING CI** |

---

## 3. MySQL 8.0 Integration & Live Startup Verification

| Test Class / Check | CI Job | Key Assertions | Status |
|---|---|---|---|
| Flyway `V1`–`V9` + Hibernate `ddl-auto=validate` | `mysql-integration-and-startup` | Clean utf8mb4 schema creation & strict entity validation | **PENDING CI** |
| `MySqlAuthIntegrationTest` | `mysql-integration-and-startup` | One-time Super Admin bootstrap & duplicate rejection (`TEST_BOOTSTRAP_PASSWORD`) | **PENDING CI** |
| `MySqlPhase3IntegrationTest` | `mysql-integration-and-startup` | Parent-chain visibility, Tamil UTF-8, unique slug constraints (`level="graduate"` fixed) | **PENDING CI** |
| `MySqlPhase4IntegrationTest` | `mysql-integration-and-startup` | Immutable snapshots, Tamil UTF-8, scoring, daily practice leak guard (`level="graduate"` fixed) | **PENDING CI** |
| `MySqlPhase5IntegrationTest` | `mysql-integration-and-startup` | PDF extracted Tamil UTF-8 & idempotent question promotion (`level="graduate"` fixed) | **PENDING CI** |
| `MySqlPhase6IntegrationTest` | `mysql-integration-and-startup` | V9 SEO (8 rows, noindex), 11 ad placements (no AdSense IDs), singleton settings, Tamil contact enquiry | **PENDING CI** |
| Live JAR Startup (`dev` profile) | `mysql-integration-and-startup` | `/api/v1/health` UP, `/actuator/health` UP, `/v3/api-docs` 200, `/api/v1/public/bootstrap` 200, unauth `/api/v1/admin/users` 401/403 | **PENDING CI** |
| Live JAR Startup (`prod` profile defaults) | `mysql-integration-and-startup` | Health UP, Swagger disabled (401/403/404), unauth admin rejected, `adsenseActive=false`, `effectiveAllowIndexing=false` | **PENDING CI** |

---

## 4. Full-Stack Playwright E2E Suite (Chromium + Live Spring Boot + MySQL 8 + Tesseract)

| Spec File | Scope Covered | Status |
|---|---|---|
| `e2e/auth-rbac.spec.ts` | Invalid login, unauth admin rejection, UI login, in-memory JWT check, CSRF rejection & rotation, invite/accept `CONTENT_EDITOR`, RBAC 403, suspension invalidation, logout | **PENDING CI** |
| `e2e/content-cms.spec.ts` | Draft isolation, bilingual Category / Recruiting Body / Exam (`graduate`) / Notification creation & approval, public display & reload persistence | **PENDING CI** |
| `e2e/cbt-engine.spec.ts` | Verified questions, mock test publish, anonymous attempt, answer-key omission during active attempt, save/clear, resume, negative marking (`1.50`), idempotent submit, authorized vs unauthorized result access | **PENDING CI** |
| `e2e/pdf-and-platform.spec.ts` | Local Tesseract `eng+tam` availability, digital PDF extract & promote, scanned bilingual PDF OCR run, study resource PDF upload & public download, contact enquiry submit & list, audit logs, website settings, SEO mandatory `noindex`, `adsenseActive=false` | **PENDING CI** |
