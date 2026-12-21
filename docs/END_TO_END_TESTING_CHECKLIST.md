# ExamThala — End-to-End Live Testing Checklist

Use this checklist when running the frontend together with a live Java Spring Boot backend and MySQL database. (Automated Node 22 unit tests and builds do not execute live Java/MySQL flows.)

## 1. Environment & Startup
- [ ] MySQL database initialized and Flyway migrations applied cleanly.
- [ ] Spring Boot backend running with explicit `CORS_ALLOWED_ORIGINS` (no wildcard `*`), strong `JWT_SECRET`, and `COOKIE_SECURE=true` in HTTPS environments.
- [ ] `SEO_PRODUCTION_INDEXING_ENABLED=false` and `ADSENSE_ENABLED=false` for staging/demo.
- [ ] Frontend started with `VITE_API_BASE_URL` unset (same-origin proxy) or pointing to the target API base URL.

## 2. Authentication, Session & RBAC (Phase 7A)
- [ ] Super Admin login succeeds via `POST /api/v1/auth/login` with CSRF cookie/header.
- [ ] Refresh token cookie rotates cleanly on reload (`POST /api/v1/auth/refresh` + `GET /api/v1/auth/me`).
- [ ] Logout clears in-memory access token, revokes session, and clears privileged admin caches.
- [ ] Content Editor / Mock Test Reviewer accounts receive HTTP 403 UI guard on unauthorized admin modules (e.g., `/admin/users`, `/admin/audit-logs`, `/admin/settings`).
- [ ] Staff invitation and password change workflows succeed with strong password validation.

## 3. Public Content & Editorial CMS (Phase 7B)
- [ ] Homepage loads live categories, featured exams, notifications, resources, roadmaps, and current affairs.
- [ ] Exam, notification, syllabus, resource, roadmap, strategy/cutoff, and current affairs directories and detail pages render published records only.
- [ ] Global search (`/search`) returns matching published records and enforces `noindex, nofollow`.
- [ ] Creating/editing/submitting/approving/publishing records in `/admin/*` updates public views after invalidation.
- [ ] Draft and archived items never appear on unauthenticated `/public/*` endpoints.

## 4. CBT Mock Tests, Question Bank & PDF Import (Phase 7C)
- [ ] Public mock-test directory and instructions show published tests only (no answer keys exposed).
- [ ] Starting a timed/untimed anonymous attempt stores `X-Attempt-Token` in `sessionStorage` only (not in URL).
- [ ] Selecting answers, marking for review, refreshing mid-attempt, and resuming restore server-side state cleanly.
- [ ] Submitting calculates score server-side and renders results review without exposing answers before submission.
- [ ] Learner question issue reports appear in `/admin/question-bank` for review.
- [ ] Uploading a question-import PDF, polling OCR status, verifying answer keys, and publishing a mock test succeed.

## 5. Governance, Settings, Contact Enquiries, Audit Logs & Study Resource PDFs (Phase 7D)
- [ ] `/admin/seo` updates meta title/description/OG/canonical path and refreshes public `<head>` tags; mandatory `noindex` routes cannot be set to indexable.
- [ ] `/admin/advertisements` lists all 11 placements, toggles enabled/desktop/mobile visibility, validates optional numeric slot codes, keeps AdSense disabled, and never renders ads inside `/admin*` or `/mock-tests/*/attempt`.
- [ ] `/admin/settings` persists site name, bilingual taglines, emails, location, visibility toggles, and non-blocking maintenance banner; existing user theme in `localStorage` is preserved.
- [ ] `/contact` submits enquiry to `POST /api/v1/public/contact-enquiries`, displays reference ID, honestly notes when email delivery is `not_configured`, and surfaces HTTP 429 cleanly on rapid repeat attempts.
- [ ] **Contact Enquiries** tab inside `/admin/settings` lists, filters, inspects, and updates enquiry status and admin notes.
- [ ] `/admin/audit-logs` filters by source (`all`/`editorial`/`security`), entity type, and search query; shows read-only entries with no secrets or tokens.
- [ ] Study resource PDF upload (`.pdf`, <=25 MB), metadata display, authenticated admin download, replace/delete, and public published-only download all succeed; temporary blob URLs are revoked.
- [ ] Draft/unpublished study resource PDFs cannot be downloaded via `/public/study-resources/{slug}/file`.

## 6. Legal & Production Readiness Gates
- [ ] Replace draft `/privacy-policy` and `/terms-and-disclaimer` text with counsel-approved copies before public launch.
- [ ] Only enable `SEO_PRODUCTION_INDEXING_ENABLED` and remove `X-Robots-Tag: noindex, nofollow` in `vercel.json` upon explicit production launch approval.
- [ ] Only enable `ADSENSE_ENABLED` after valid publisher ID, policy review, and approval are supplied.
