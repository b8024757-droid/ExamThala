# ExamThala Frontend Handover & Backend Integration Guide

## 1. Architecture & Framework Fallback Decision

The runtime environment operates a Vite React SPA container on port `3000`. Accordingly, the application uses the documented **React + Vite + TypeScript + React Router DOM** fallback architecture (`src/App.tsx`, `vite.config.ts`) rather than Next.js App Router, while preserving full code splitting (`React.lazy` + `Suspense`), centralized SEO meta management (`usePageSeo`), and clean separation between `PublicLayout`, the distraction-free CBT attempt interface, and `AdminLayout`.

The original `/references/` directory containing the Google Stitch HTML designs and Markdown design systems is preserved completely untouched. The temporary Express preview script (`server.js`) was removed.

## 2. Official Design System Tokens

All styling is driven by centralized Tailwind CSS v4 tokens and CSS variables in `src/index.css`:

- **Light Mode**: Warm Cream (`#F5F1E8`), Soft Ivory (`#FAF7F0`), Natural Beige (`#E8E0D0`), Deep Forest (`#051F20`), Midnight Green (`#0B2B26`), Forest Green (`#163832`), Emerald Forest (`#235347`), Sage Green (`#8EB69B`), Soft Mint (`#DAF1DE`).
- **Dark Mode**: Midnight Black (`#0A0A0A`), Charcoal Black (`#141414`), Sage Green (`#8EB69B`), Soft Mint (`#DAF1DE`).
- **Typography**: `Plus Jakarta Sans` (headings), `Inter` (body/UI), `Noto Sans Tamil` (`.font-tamil`), and `tabular-nums` for timers, marks, and dates.
- **Persistence**: Only the non-sensitive theme preference (`light | dark | system`) is stored in `localStorage` under `examthala-theme`.

## 3. Frontend-Only Demo Boundaries (Requires Backend in Production)

The current build is strictly frontend-only (`ExamThalaStore.tsx`) with illustrative data (`src/data/mockDatasets.ts`). Before production deployment, replace the in-memory store adapters with authenticated API endpoints:

1. **Authentication & RBAC (`/admin/login`, `/admin/users`)**:
   - Currently demonstrates UI validation and signs in as `Admini` (`A`).
   - Replace with server-side session/JWT authentication, password hashing, and route-level RBAC enforcement.
2. **Database Persistence (`publicAdapter` & `adminAdapter`)**:
   - Edits in the Admin Console immediately update the Public Website within the active browser session, but reset on full page reload.
   - Connect CRUD mutations and editorial status workflows (`draft` → `pending_review` → `approved` → `published`) to PostgreSQL / Django or Node APIs.
3. **Authoritative Mock Test Scoring & Answer Key Protection**:
   - `stripAnswerKeysForPublicAttempt()` prevents the active exam UI from reading `correctOptionId`, and `evaluateTestAttempt()` scores responses in memory.
   - In production, keep `correctOptionId` and `explanationEn` exclusively on the server during active attempts and compute official scores server-side.
4. **PDF Upload & OCR Extraction (`/admin/question-bank`)**:
   - `PdfImportWorkflowPanel` simulates file validation, progress, OCR failure/retry, and manual answer verification (`correctOptionId` starts `null`).
   - Wire upload to object storage (S3/GCS) and an asynchronous PDF/OCR worker queue.
5. **Legal & Advertisement Integrations**:
   - `/privacy-policy` and `/terms-and-disclaimer` are marked as draft policies requiring legal review.
   - `AdContainer.tsx` renders configurable preview slots; integrate your production ad network tags while preserving the strict prohibition on ads inside `/admin*` and `/mock-tests/:slug/attempt`.

## 4. Final Content Cleanup & Frontend Verification

The following cleanup and verification checks were completed on the frontend-only build while preserving all 23 public pages, 20 admin pages, 4 supporting mock test interfaces, the Stitch visual identity, and the untouched `/references/` directory:

1. **Content & Data Cleanup**:
   - Removed fabricated statistics and placeholder labels: reset the seeded `ver-tnpsc-g2-01-v2` attempt baseline from `1482` to `0` (preserving `isLockedByAttempts: true`), cleared fabricated `duplicateSimilarityPercent` (`84` → `null`), removed `Sample Baseline Attempts` and `—%` from `MockTestAnalyticsPage`, and fixed `mt-daily-polity` description from `4-question` to `3-question`.
   - Replaced unintended duplicate questions in the PDF import workflow with unique items (`Tolkappiyam` grammar, SI unit of electrical resistance, and 73rd Amendment Panchayati Raj), all starting with `correctOptionId: null`.
   - Cleaned internal/sample suffixes from user-facing titles and filenames (`TNPSC_Group2_2025_GS_Paper.pdf`, `TNPSC_Polity_Question_Set.pdf`, draft mock test #14 title/description, draft notification title, audit log entry, `Add Staff Member`, literal backticks in `AboutPage`, and `Draft Policy` wording in `PrivacyPolicyPage`).
   - Maintained `Admini` as administrator name and `A` as avatar initial; aligned preview contact/login emails to `editorial@examthala.example` and `admini@examthala.example`; resolved admin role labels dynamically from `state.adminRoles` in `AdminLayout` and audit logs.
   - Added a discreet illustrative preview data notice in the public footer.
   - Added dynamic `Exams` counts in `CategoryManagementPage`, `Archived` filter in `NotificationManagementPage`, `Syllabi` filter and empty states in `SearchResultsPage`, empty states in `PreparationStrategiesPage` and `MockTestAnalyticsPage`, filter reset in `ExamDirectoryPage`, route-registry SEO defaults in `usePageSeo`, and `noindex, nofollow` on `NotFoundPage`.
   - Enforced unique slugs via `ensureUniqueSlug` across all store upserts and mock test saves, aligned SEO record IDs (`home`, `exams`), guarded `finalizePdfJobToBank` against duplicate re-imports, kept published mock test versions (`v2.1`) live on the public site while draft revisions (`v2.2`) are edited, and relabeled shuffled options sequentially (`A`–`E`) in `evaluateTestAttempt` answer review.

2. **Public Navigation Cleanup**:
   - Removed the `Admin` button from the public desktop header and the `Admin Console` item from the public mobile navigation drawer.
   - Preserved the dedicated `/admin/login` and `/admin` routes (and the discreet footer link to `/admin/login`). This is strictly a navigation cleanup, not a security or authentication mechanism.

3. **Automated Route & Workflow Verification**:
   - **Route Registry Audit**: `docs/ROUTE_MAP.md`, `src/routes/routeRegistry.ts`, and `src/App.tsx` all align on 23 public and 20 admin primary routes (43 total). No prior Playwright report file or `.git` history was present in the repository to confirm which two routes were omitted in an earlier run; both commonly omitted non-standard/gated routes (`/mock-tests/:slug/results` and `/admin/login`) and all other 41 routes were verified here.
   - **Playwright Route Coverage**: 23/23 public primary routes, 20/20 admin primary routes, and 8/8 invalid dynamic/404 routes rendered cleanly with 0 console/page errors, expected `meta[name="robots"]` values, 0 ads on `/admin*` and `/mock-tests/:slug/attempt`, 65/65 discovered internal links matching valid routes, and zero horizontal overflow at `320px`, `768px`, `1280px`, and `1920px`.
   - **Playwright Mock Test & Editorial Workflows**: 40/40 end-to-end assertions passed with 0 runtime errors, covering all 4 supporting interfaces (Manual Question Entry Editor, PDF Upload & Extraction Progress, 5-Step Mock Test Creation Wizard, and Validation & Publication) and all 16 core mock test behaviors (manual creation, mandatory answer selection, PDF extraction + failure/retry, side-by-side verification, manual answer assignment, hybrid creation, question bank management, publication blocking/validation, published version lock & revision, timed & untimed modes, question & option shuffling, palette & multi-section navigation, automatic timeout submission, negative marking & exact score calculation, results & answer review with outcome filters, and question issue reporting to the admin queue).

