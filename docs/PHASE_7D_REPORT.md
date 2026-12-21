# Phase 7D Integration Report — Platform Governance, Enquiries, Audit Logs, Study Resource PDFs & Final Mock-Data Removal

## Summary
Phase 7D completes frontend-backend integration against the existing Java Spring Boot REST API (`/api/v1/**`). All remaining administrative governance modules, public configuration consumers, contact enquiries, read-only audit logs, and isolated study-resource PDF attachments are wired to live endpoints. The temporary in-memory `ExamThalaStore` and `PendingIntegrationNotice` have been removed from runtime code.

## Modules Integrated

### 1. SEO Management
- **Files**: `src/types/platformApi.ts`, `src/services/platformApi.ts`, `src/services/platformPolicy.ts`, `src/contexts/PublicBootstrapContext.tsx`, `src/hooks/usePageSeo.ts`, `src/pages/admin/SeoManagementPage.tsx`
- **Endpoints**: `GET /api/v1/admin/seo`, `GET /api/v1/admin/seo/{pageId}`, `PUT /api/v1/admin/seo/{id}`, `GET /api/v1/public/bootstrap`
- **Safeguards**:
  - Defaults to `noindex, nofollow` whenever backend SEO config is unavailable or `effectiveAllowIndexing` is `false`.
  - Enforces mandatory `noindex, nofollow` on `/admin*`, `/search`, `/mock-tests/:slug/attempt`, `/mock-tests/:slug/results`, and invalid routes.
  - Locks the indexing checkbox on `mandatoryNoindex` routes in the admin UI.
  - Preserves `X-Robots-Tag: noindex, nofollow` in `vercel.json`. Production indexing is never enabled automatically.

### 2. Advertisement Management
- **Files**: `src/components/shared/AdContainer.tsx`, `src/pages/admin/AdvertisementManagementPage.tsx`, `src/services/platformPolicy.ts`
- **Endpoints**: `GET /api/v1/admin/ad-placements`, `PUT /api/v1/admin/ad-placements/{id}`, `GET /api/v1/public/ad-placements`
- **Safeguards**:
  - Covers all 11 predefined placements with enable/disable, desktop/mobile visibility, sponsor label, and optional numeric AdSense slot code (6–20 digits).
  - Strictly blocks rendering on `/admin`, `/admin/**`, `/mock-tests/*/attempt`, and backend-provided `prohibitedRoutePatterns`.
  - Google AdSense remains disabled by default; no ad scripts, publisher IDs, impressions, or revenue figures are fabricated or injected.

### 3. Website Settings & Theme Behavior
- **Files**: `src/pages/admin/WebsiteSettingsPage.tsx`, `src/pages/public/AboutPage.tsx`, `src/contexts/ThemeContext.tsx`, `src/contexts/PublicBootstrapContext.tsx`, `src/layouts/PublicLayout.tsx`
- **Endpoints**: `GET /api/v1/admin/settings`, `PUT /api/v1/admin/settings`, `GET /api/v1/public/settings`
- **Behavior**:
  - Applies saved site name, English/Tamil taglines, support/editorial emails, location, notification strip toggle, daily practice widget toggle, roadmap section toggle, and non-blocking maintenance notice banner.
  - Preserves explicit user theme choices in `localStorage` (`examthala-theme`) independently of the server's `defaultTheme`.
  - Refreshes public bootstrap configuration immediately after saving settings.

### 4. Contact Enquiries (Public Form + Admin Triage Tab)
- **Files**: `src/pages/public/ContactPage.tsx`, `src/pages/admin/WebsiteSettingsPage.tsx`
- **Endpoints**: `POST /api/v1/public/contact-enquiries`, `GET /api/v1/admin/contact-enquiries`, `GET /api/v1/admin/contact-enquiries/{id}`, `PATCH /api/v1/admin/contact-enquiries/{id}/status`
- **Safeguards**:
  - No new primary route was added; admin triage lives inside an authorized **Contact Enquiries** tab on `/admin/settings` gated by `settings:write`.
  - Includes hidden `website` honeypot field, Zod + backend field-level validation, loading state, duplicate-submit guard, and dedicated HTTP 429 rate-limit messaging.
  - Displays confirmation only after backend persistence and honestly reports `emailDeliveryStatus === 'not_configured'` when SMTP is absent.

### 5. Audit Logs (Read-Only)
- **Files**: `src/pages/admin/AuditLogsPage.tsx`
- **Endpoints**: `GET /api/v1/admin/audit-logs`
- **Safeguards**:
  - Gated by `audit_logs:read`.
  - Supports backend `source` (`all` / `editorial` / `security`), `entityType`, text search `q`, and pagination.
  - Applies defense-in-depth client-side redaction (`redactAuditSummary`) alongside backend redaction.

### 6. Study Resource PDF Attachments
- **Files**: `src/pages/admin/StudyResourceManagementPage.tsx`, `src/pages/public/StudyResourceDetailsPage.tsx`, `src/services/platformApi.ts`, `src/services/platformPolicy.ts`
- **Endpoints**:
  - Admin: `POST /api/v1/admin/study-resources/{id}/file` (multipart `FormData`), `GET .../file/metadata`, `GET .../file` (`blob`), `DELETE .../file`
  - Public (published-only): `GET /api/v1/public/study-resources/{slug}/file/metadata`, `GET .../file` (`blob`)
- **Safeguards**:
  - Kept strictly isolated from question-import PDFs.
  - Client-side pre-validation checks `.pdf` extension, allowed MIME types, non-empty file, and 25 MB limit without replacing backend signature/PDFBox validation.
  - Blob downloads sanitize filenames and revoke temporary Object URLs after triggering download.

### 7. Complete Mock-Data Removal
- Deleted `src/store/ExamThalaStore.tsx` and `src/components/admin/PendingIntegrationNotice.tsx`.
- Removed `ExamThalaStoreProvider` from `src/App.tsx` and `PendingIntegrationNotice` from `src/layouts/AdminLayout.tsx`.
- Marked all 19 protected admin routes integrated in `src/utils/rbac.ts`.
- Updated `src/layouts/PublicLayout.tsx` footer and `src/pages/public/PrivacyPolicyPage.tsx` (retaining explicit draft legal-review notices on Privacy Policy and Terms & Disclaimer).
- `src/data/mockDatasets.ts` has zero runtime imports from `src/`.

## Verification Limits
- `java`, `mvn`, and `mysql` are not installed in this container, so live Spring Boot + MySQL end-to-end runtime tests were **not** executed here. Use `docs/END_TO_END_TESTING_CHECKLIST.md` when running against a live backend environment.
