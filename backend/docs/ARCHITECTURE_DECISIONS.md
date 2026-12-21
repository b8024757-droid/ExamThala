# ExamThala Backend — Approved Architectural Decisions (ADR Log)

These decisions are formally approved before entering **Phase 2** and govern all subsequent backend modules.

## ADR-001: Secure One-Time Super Admin Provisioning (No Default Passwords)

- **Decision**: Never seed administrator users or default/hardcoded passwords in Flyway migrations, source code, or `application*.yml`.
- **Implementation Plan (Phase 2)**:
  - Provide a one-time bootstrap mechanism executed only when the `users` table contains zero `SUPER_ADMIN` accounts.
  - Read `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_NAME`, and `BOOTSTRAP_ADMIN_PASSWORD` strictly from runtime environment variables (never committed to source control).
  - Validate password strength (minimum length, complexity), hash with `BCryptPasswordEncoder(12)`, mark the user `active`, assign `SUPER_ADMIN`, record an audit log entry, and permanently lock itself once any `SUPER_ADMIN` exists (even if env vars remain set).
  - Operators must unset `BOOTSTRAP_ADMIN_*` variables after initial provisioning.

## ADR-002: Short-Lived JWT Access Tokens + Rotating Refresh Cookies with CSRF Protection

- **Decision**:
  - **Access token**: Short-lived signed JWT (default `15 minutes`), sent in `Authorization: Bearer <token>` and held in frontend memory only (never stored in `localStorage` or `sessionStorage`).
  - **Refresh token**: Opaque cryptographically random token (`256-bit`), stored strictly as a SHA-256 hash inside `refresh_tokens` (planned `V3`/`V8`), delivered via **`HttpOnly; Secure; SameSite=Lax`** cookie (`COOKIE_SECURE=false` allowed *only* in local HTTP `dev` profile; forced `true` in `prod`).
  - **Rotation & Reuse Detection**: Every `/api/v1/auth/refresh` call rotates the refresh token, marks the previous token revoked (`replaced_by_id`), and revokes the entire token family if a previously rotated token is replayed.
  - **CSRF Protection**: Enabled for cookie-authenticated routes (`/api/v1/auth/refresh`, `/api/v1/auth/logout`) using a double-submit CSRF token (`X-XSRF-TOKEN` header matching non-HttpOnly `XSRF-TOKEN` cookie) plus strict `Origin` header allowlist verification.
  - **CORS**: `allow-credentials: true` with explicit origin allowlist via `CORS_ALLOWED_ORIGINS` (wildcard `*` rejected at startup).

## ADR-003: Anonymous Mock-Test Attempts with Attempt-Specific Credentials & Server-Side Scoring

- **Decision**: Learners may take public mock tests without creating an account initially.
- **Implementation Plan (Phase 5)**:
  - Starting an attempt generates a high-entropy attempt-specific credential (returned once and stored hashed as `attempt_session_token_hash` on `test_attempts`), required via `X-Attempt-Token` header on all attempt reads, response saves, visits, submissions, and result fetches.
  - Active-attempt payloads (`PublicQuestionPayload`) **never** include `correctOptionId`, `explanationEn`, or `explanationTa`.
  - Fixed server-side `deadline_at` is enforced on every timed-mode write; late writes are rejected and finalized as `timeout`.
  - All scoring, negative marking, accuracy percentages, section/subject breakdowns, and result snapshots are computed exclusively inside a server-side `@Transactional` operation.
  - First attempt locks `test_versions` (`is_locked_by_attempts = 1`, `attempt_count++`), rejecting in-place admin edits with HTTP `409 Conflict`.

## ADR-004: Configurable Persistent PDF Storage

- **Decision**: PDF uploads for Apache PDFBox extraction are persisted outside the web root and outside ephemeral source directories via `PDF_STORAGE_BASE_DIR` (configured per environment; local persistent volume in dev/single-node, or swappable object storage adapter in cloud deployments).
- **Security Controls (Phase 4)**:
  - Validate MIME type, PDF magic bytes (`%PDF-`), and size limit (`PDF_UPLOAD_MAX_SIZE_MB`).
  - Store files using server-generated UUID object keys (never trust client `fileName` as a filesystem path) and enforce canonical path-confinement checks (`resolvedPath.startsWith(baseDir + File.separator)`).
  - Extracted questions always start with `correct_option_id = NULL` until manually verified by an authorized reviewer.

## ADR-005: Secrets & Production Credentials Outside Source Control

- **Decision**: All database credentials, JWT signing keys, bootstrap admin credentials, and environment-specific origins must reside exclusively in runtime environment variables or a managed secret store.
- **Enforcement**:
  - `.env` and local secret files are excluded via `backend/.gitignore`.
  - `backend/.env.example` contains placeholder keys only.
  - Production profile (`application-prod.yml`) enforces `DB_SSL_MODE=REQUIRED`, disables Flyway `clean`, disables Swagger/OpenAPI by default, forces `cookie.secure: true`, and requires explicit `CORS_ALLOWED_ORIGINS`.

## ADR-006: Platform Stack Baseline (Spring Boot 4.2.1 + Java 21 LTS)

- **Decision**: Standardize on **Java 21 LTS**, **Spring Boot 4.2.1** (Spring Framework 7.1, Spring Security 7.2, Hibernate 7, Jackson 3), **Flyway** as the sole authoritative schema migration tool (`hibernate.ddl-auto: validate`), **Springdoc 3.3.0**, **JJWT 0.13.0**, and **Apache PDFBox 3.0.8**.
- **Jackson Note**: Application JSON uses Spring Boot 4's Jackson 3 (`tools.jackson.databind.json.JsonMapper`). `jjwt-jackson:0.13.0` uses Jackson 2 (`com.fasterxml.jackson.*`) internally in a separate package namespace without conflict; re-evaluate upgrading to JJWT `0.14+` once native Jackson 3 support ships.
