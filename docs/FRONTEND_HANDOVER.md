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
   - `/privacy-policy` and `/terms-and-disclaimer` are marked as draft templates requiring legal review.
   - `AdContainer.tsx` renders configurable preview slots; integrate your production ad network tags while preserving the strict prohibition on ads inside `/admin*` and `/mock-tests/:slug/attempt`.
