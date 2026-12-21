# Frontend Integration Plan (Phase 7 — Not Yet Started)

This plan prepares the React + TypeScript + Vite frontend to replace in-memory mock data with the completed ExamThala Spring Boot API **without** altering the 43 routes, visual design system, or reference files.

## Step 1 — API Client & Auth Session Plumbing
- Add `VITE_API_BASE_URL` in frontend `.env.example` (default `http://localhost:8080/api/v1` in local dev, or Vite proxy `/api` → `http://localhost:8080`).
- Build `src/services/apiClient.ts`:
  - Attaches `Authorization: Bearer <accessToken>` kept in memory (never `localStorage`).
  - Fetches CSRF cookie once via `GET /api/v1/auth/csrf` and attaches `X-XSRF-TOKEN` on cookie-authenticated auth endpoints (`POST /auth/refresh`, `POST /auth/logout`).
  - Sends `credentials: 'include'` only on auth cookie routes.
  - Handles single-flight silent token refresh on `401`, avoiding refresh loops.
  - Parses `ApiErrorResponse` (`message`, `code`, `fieldErrors`, `correlationId`).

## Step 2 — Replace `publicAdapter` & `adminAdapter` in `ExamThalaStore`
- Keep existing route URLs and UI components intact; swap store read/write handlers to call backend REST endpoints per `backend/docs/FINAL_API_CONTRACT.md`.
- Bootstrap public layout using `GET /api/v1/public/bootstrap` (`settings`, `adConfig`, `seoMetadata`).
- Enforce **zero mock-data fallback**: surface clear loading, empty, and error states instead of silently falling back to `mockDatasets.ts`.
- Move `mockDatasets.ts` out of runtime imports (retain only if needed for offline unit test fixtures, clearly isolated).

## Step 3 — CBT Mock Test Attempt Session Integration
- On `MockTestInstructionsPage`, start attempt via `POST /api/v1/public/mock-tests/{mockTestId}/attempts`.
- Store `{ attemptId, attemptToken }` in `sessionStorage` keyed by mock test slug; attach `X-Attempt-Token` on resume, save response, mark visited, submit, results, and issue-report calls.
- Synchronize countdown timer strictly with server `deadlineAt` and handle `409 Conflict` auto-submitted responses gracefully.
- Wire homepage Daily Practice widget to `GET /api/v1/public/daily-practice` and `POST /api/v1/public/daily-practice/{id}/check`.

## Step 4 — Phase 5 PDF Import & OCR Workflow Integration
- Replace simulated progress logic in `PdfImportWorkflowPanel.tsx` with multipart upload to `POST /api/v1/admin/pdf-imports`.
- Poll `GET /api/v1/admin/pdf-imports/{jobId}/progress` while status is `uploading` or `extracting`.
- Display local OCR availability warning using `GET /api/v1/admin/pdf-imports/ocr-status?language=...`.
- Wire inline verification edits (`PATCH .../extracted/{extractedId}`), retry, cancel, authorized PDF preview/download, and idempotent finalize.

## Step 5 — Phase 6 Platform Admin & Public Wiring
- `SeoManagementPage` → `GET/PUT /api/v1/admin/seo`; `usePageSeo` → `seoMetadata` from bootstrap using `robotsDirective`.
- `AdvertisementManagementPage` → `GET/PUT /api/v1/admin/ad-placements`; `AdContainer` → honor `adsenseActive`, `prohibitedRoutePatterns`, desktop/mobile flags, and sponsor labels.
- `WebsiteSettingsPage` → `GET/PUT /api/v1/admin/settings` plus a new Contact Enquiries triage tab wired to `/api/v1/admin/contact-enquiries`.
- `ContactPage` → `POST /api/v1/public/contact-enquiries` including empty hidden `website` honeypot input and honest receipt notice when `emailDeliveryStatus === 'not_configured'`.
- `StudyResourceDetailsPage` & admin editor → upload/metadata/download/delete PDFs using `/study-resources/{id}/file` (admin) and `/public/study-resources/{slug}/file` (public).
- `AuditLogsPage` → `GET /api/v1/admin/audit-logs` with source/action/entity/role/date-range filters.
- `AdminDashboardPage` → `GET /api/v1/admin/dashboard/summary` displaying real database counts only.

## Step 6 — End-to-End Verification
- Verify public browsing (English + Tamil UTF-8), `/search` (parallel call to `/public/mock-tests` if desired), anonymous CBT attempt lifecycle, admin RBAC permissions (`SUPER_ADMIN`, `CONTENT_EDITOR`, `MOCK_TEST_REVIEWER`), CSRF refresh/logout, PDF import/OCR, study resource upload/download, contact enquiry submission/rate limit, and production build (`npm run build`).
