# Phase 6 Report — Platform Administration & Supporting Backend Modules

## 1. Scope Completed

Phase 6 completes the remaining ExamThala Spring Boot 4.2.1 backend modules while preserving all Phase 1–5 functionality, migrations `V1`–`V8`, frontend source files, all 43 routes, and all 63 untouched design reference files.

### Implemented Modules
1. **SEO Management** (`AdminSeoController`, `PublicPlatformController`, `PlatformConfigService`, `seo_metadata`):
   - Stores route-level meta title, meta description, canonical path, Open Graph title/description, `allow_indexing`, and `mandatory_noindex`.
   - Validates canonical paths as safe relative paths (`^/[A-Za-z0-9/_-]*$`), rejecting protocol-relative (`//`), absolute (`https://`), traversal (`..`), backslashes, and query/fragment injection.
   - Enforces `mandatory_noindex` both in application logic and via MySQL check constraint (`chk_seo_mandatory_noindex`) on `admin-console`, `mock-test-attempt`, `mock-test-results`, and `search`.
   - Enforces deployment safety gate `SEO_PRODUCTION_INDEXING_ENABLED=false` so `effectiveAllowIndexing` stays `false` and `robotsDirective` stays `noindex, nofollow` until production launch.
2. **Advertisement Placement Management** (`AdminAdPlacementController`, `PublicPlatformController`, `PlatformConfigService`, `advertisement_placements`):
   - Manages the exact 11 predefined frontend placements: `home-banner`, `exam-directory-inline`, `exam-details-sidebar`, `notifications-inline`, `study-resources-inline`, `resource-details-sidebar`, `current-affairs-inline`, `article-inline`, `mock-directory-inline`, `mock-instructions-banner`, `mock-results-inline`.
   - Exposes desktop/mobile visibility, sponsor labels, and `prohibitedRoutePatterns` (`/admin`, `/admin/**`, `/mock-tests/*/attempt`, `/mock-tests/*/attempt/**`).
   - Future Google AdSense integration is disabled by default (`ADSENSE_ENABLED=false`, `ADSENSE_AUTO_ADS_ENABLED=false`, `ADSENSE_PUBLISHER_ID=`, all `adsense_slot_code=NULL`). Publisher IDs must match `^ca-pub-\d{16}$` to activate; inactive public responses omit publisher IDs and slot codes.
3. **Website Settings** (`AdminWebsiteSettingsController`, `PublicPlatformController`, `PlatformConfigService`, `website_settings`):
   - Singleton row (`id = 1`) holding approved public fields only (site name, English/Tamil taglines, support/editorial emails, city location, default theme, widget visibility flags, maintenance notice). Zero secrets or environment variables exposed.
4. **Unified Audit Log Management** (`AdminAuditLogController`, `AuditLogService`):
   - Read-only, append-only endpoint merging editorial `audit_logs` and `security_audit_events`.
   - Supports `source` (`all`, `editorial`, `security`), `entityType`, `action`, `actorRole`, `q`, `from`/`to` date range, and pagination.
   - Redacts sensitive credential patterns (`password`, `secret`, `token`, `authorization`, `cookie`, `bearer`, `api_key`, `invite_code`) and intentionally omits raw IP addresses, user-agents, and token hashes.
5. **Contact Enquiries** (`PublicPlatformController`, `AdminContactEnquiryController`, `ContactEnquiryService`, `ContactEnquiryRateLimiter`, `contact_enquiries`):
   - Public `POST /api/v1/public/contact-enquiries` matches `contactFormSchema` in `src/schemas/validation.ts`.
   - Includes hidden honeypot spam field (`website`), sliding-window 10-minute rate limiting by IP and email (`TooManyRequestsException` -> HTTP 429), SHA-256 hashed IP storage, and honest `emailDeliveryStatus='not_configured'` when outbound SMTP is absent.
   - Admin triage queue restricted to `hasAuthority('settings:write')` (least privilege; prevents exposing submitter PII to editors/reviewers).
6. **Study Resource File Storage** (`StudyResourceStorageService`, `LocalStudyResourceStorageService`, `StudyResourceFileService`, `AdminStudyResourceController`, `PublicPlatformController`, `study_resource_files`):
   - Isolated root directory `STUDY_RESOURCE_STORAGE_BASE_DIR` explicitly verified not to equal or overlap `PDF_STORAGE_BASE_DIR`; fails closed in `prod` if unconfigured.
   - Opaque storage keys (`resources/yyyy/MM/<resourceId>/<fileId>.pdf`) with canonical path containment and symlink rejection.
   - Validates `.pdf` extension, allowed MIME type, configured size limit, `%PDF-` magic header, non-encrypted parseability via Apache PDFBox 3.0.8, and positive page count.
   - Public downloads (`GET /api/v1/public/study-resources/{slug}/file`) enforce the full published parent chain (`study_resource`, `examination`, and `category` all `published`) and return `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store`.
7. **Complete Dashboard Statistics** (`ApprovalAndDashboardService`, `AdminDashboardController`, `DashboardSummaryResponse`):
   - Real DB-backed counts across examinations, notifications, study resources, published content, pending reviews, mock tests, question bank (total & verified), open issue reports, test attempts (submitted & in-progress), PDF import jobs (total/active/ready/failed/completed), and new contact enquiries.
   - Masks `approvalHighlights`, `recentActivities`, and `newContactEnquiries` based on caller permissions (`approvals:manage`, `audit_logs:read`, `settings:write`). Zero fabricated metrics.

## 2. Database Migration

- Added `backend/src/main/resources/db/migration/V9__seo_ads_settings_enquiries_and_resource_files.sql`.
- Contains structural configuration only: 8 SEO route definitions (`allow_indexing=0`), 11 exact ad placements (`adsense_slot_code=NULL`), singleton `website_settings` row (`id=1`). Zero fake enquiries, metrics, or content records.
- Migrations `V1`–`V8` remain untouched.

## 3. Environment Variables Added

- `SEO_PRODUCTION_INDEXING_ENABLED=false`
- `ADSENSE_ENABLED=false`
- `ADSENSE_PUBLISHER_ID=`
- `ADSENSE_AUTO_ADS_ENABLED=false`
- `STUDY_RESOURCE_MAX_SIZE_MB=25`
- `STUDY_RESOURCE_STORAGE_BASE_DIR=`
- `CONTACT_RATE_LIMIT_PER_IP_10M=5`
- `CONTACT_RATE_LIMIT_PER_EMAIL_10M=3`
- `CONTACT_EMAIL_NOTIFICATIONS_ENABLED=false`

## 4. Compatibility & Automated Tests Added

- Updated `AppProperties` with `@ConstructorBinding` canonical 8-arg constructor plus a 4-arg delegating constructor so all Phase 2 and Phase 5 unit tests remain source-compatible.
- Updated `Phase3SecurityWebMvcTest` to mock `StudyResourceFileService` and verify the expanded masked reviewer dashboard summary contract.
- Added 8 Phase 6 test classes:
  - `PlatformConfigServiceTest`
  - `ContactEnquiryServiceTest`
  - `AuditLogServiceTest`
  - `LocalStudyResourceStorageServiceTest`
  - `StudyResourceFileServiceTest`
  - `ApprovalAndDashboardServiceTest`
  - `Phase6SecurityWebMvcTest`
  - `MySqlPhase6IntegrationTest` (conditional on `RUN_MYSQL_INTEGRATION_TESTS=true`)

## 5. Verification Status in This Container

This container does **not** have `java`, `mvn`, `mysql`, or `tesseract` installed. Therefore:
- Java compilation, Spring Boot startup, Flyway `V1`–`V9` execution against MySQL, JUnit/MockMvc/integration tests, and Tesseract OCR runtime verification were **not** executed here.
- Static Python verification (syntax/lexer balance, imports, record arities, migration hygiene, `@PreAuthorize` coverage, DTO secret/path exposure scan, and untouched frontend/reference checks) is executed at the end of Phase 6.
- Run local verification on a Java 21 + MySQL 8.0+ machine using `backend/docs/BACKEND_VERIFICATION_CHECKLIST.md`.
