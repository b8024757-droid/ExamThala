# Phase 7A Integration Report — API Client, Auth, RBAC & Public Bootstrap

**Status:** Frontend implementation complete (Phase 7A only — stopped before Phase 7B).  
**Backend:** Existing Java Spring Boot backend (`/backend`) preserved untouched; no Node.js backend or Cloud SQL replacement introduced.  
**Routes Preserved:** All 43 primary routes remain intact, including `/faq`, `/privacy-policy`, and `/terms-and-disclaimer`.

---

## 1. Backend Verification & Documentation Alignment

Reviewed Java controllers, security configuration, DTOs, and Flyway RBAC seed migration (`V2__seed_rbac_metadata.sql`) directly:
- `SecurityConfig.java`: confirmed stateless JWT access tokens (`Authorization: Bearer`), rotating `HttpOnly` refresh cookie (`Path=/api/v1/auth`, default `SameSite=Lax`, `Secure=true` in prod), and CSRF double-submit enforced on `POST /api/v1/auth/refresh` and `POST /api/v1/auth/logout` via `XSRF-TOKEN` cookie + `X-XSRF-TOKEN` header.
- `AuthController.java`: confirmed `GET /csrf`, `POST /login`, `POST /refresh`, `GET /me`, `POST /logout`, and `POST /change-password`.
- `AdminUserController.java` & `AdminRoleController.java`: confirmed `GET /admin/users`, `GET /admin/users/{id}`, `POST /admin/users/invite`, `POST /admin/users/{id}/invitations/revoke`, `PATCH /admin/users/{id}/role`, `PATCH /admin/users/{id}/status`, `GET /admin/roles`, `GET /admin/permissions`, and `PUT /admin/roles/{id}/permissions` (`ROLE_SUPER_ADMIN` + `users:manage`).
- `InvitationController.java`: confirmed public `POST /api/v1/invitations/accept`.
- `PublicPlatformController.java`: confirmed `GET /api/v1/public/bootstrap`, plus `/seo`, `/seo/{pageId}`, `/ad-placements`, `/ad-placements/{id}`, and `/settings`.
- Updated `backend/docs/FINAL_API_CONTRACT.md` and `backend/docs/FRONTEND_INTEGRATION_PLAN.md` to correct mismatches and preserve the actual frontend routes (`/faq`, `/privacy-policy`, `/terms-and-disclaimer`).

---

## 2. Implemented Changes & Modified Files

### Environment & Dev Proxy
- `/.env.example` — added `VITE_API_BASE_URL` (empty default → same-origin `/api/v1`) and `VITE_API_PROXY_TARGET` (default `http://localhost:8080`). No production backend URL hardcoded.
- `/vite.config.ts` — configured `/api` development proxy for same-origin cookie and CSRF handling during local development.
- `/src/vite-env.d.ts` — added TypeScript `ImportMetaEnv` declarations.

### Centralized API Client & DTO Contracts
- `/src/types/api.ts` — exact TypeScript DTO contracts matching backend Java records (`ApiErrorResponse`, `PagedResponse<T>`, `CsrfTokenResponse`, `AuthTokenResponse`, `CurrentUserResponse`, staff/role/permission/invitation DTOs, and `PublicBootstrapResponse`).
- `/src/services/apiClient.ts` — reusable REST client supporting JSON and multipart `FormData`, `AbortSignal` cancellation, timeout handling, correlation IDs (`X-Request-Id` / `correlationId`), safe empty `204` responses, `401`/`403`/`404`/`409`/`429` error helpers, validation `fieldErrors`, optional safe `GET` retries, and single-flight `401` refresh callback. No silent mock-data fallback.
- `/src/services/authSession.ts` — framework-agnostic session manager holding JWT access tokens strictly in memory (never `localStorage` or `sessionStorage`), fetching CSRF tokens from the JSON body of `GET /api/v1/auth/csrf`, enforcing single-flight refresh, coordinating tabs via `BroadcastChannel` + `navigator.locks`, and guarding against infinite refresh loops.
- `/src/services/authApi.ts`, `/src/services/staffApi.ts`, `/src/services/platformApi.ts` — typed API endpoint wrappers.

### Authentication, RBAC & Route Protection
- `/src/utils/rbac.ts` — exact backend role codes (`SUPER_ADMIN`, `CONTENT_EDITOR`, `MOCK_TEST_REVIEWER`), permission codes from `V2__seed_rbac_metadata.sql`, route-to-permission matrix mirroring `@PreAuthorize`, and password validator matching `StrongPasswordValidator`.
- `/src/contexts/AuthContext.tsx` — React context exposing verified session state, auth actions, and RBAC UX helpers.
- `/src/pages/admin/AdminLoginPage.tsx` — replaced hardcoded demo credentials/preview toggles with real backend login (`POST /api/v1/auth/login`), error/correlation-ID feedback, session restoration status, and inline manual out-of-band invitation acceptance (`POST /api/v1/invitations/accept`) without adding a new primary route.
- `/src/layouts/AdminLayout.tsx` — replaced `demoSession` guard with verified backend authentication, session initialization spinner, permission-filtered sidebar navigation, direct URL `403` access guard, real user avatar/identity, Change Password modal, real logout, and Phase 7B pending banners on unmigrated admin modules.
- `/src/components/admin/AdminAccessDenied.tsx` — reusable `403` access-denied panel.
- `/src/components/admin/ChangePasswordDialog.tsx` — modal wired to `POST /api/v1/auth/change-password`.
- `/src/components/admin/PendingIntegrationNotice.tsx` — honest notice isolating unmigrated preview modules from live database operations.
- `/src/pages/admin/AdminDashboardPage.tsx` — replaced hardcoded `"Admini"` greeting with authenticated user's `displayName`.
- `/src/schemas/validation.ts` — updated `adminLoginSchema` and added `acceptInvitationSchema`.
- `/src/store/ExamThalaStore.tsx` — removed `demoSession`, `loginDemoAdmin`, `logoutDemoAdmin`, and dead mock staff mutation methods; isolated remaining preview datasets for Phase 7B.

### Staff & Role Management Integration
- `/src/pages/admin/UserRoleManagementPage.tsx` — wired directly to live `staffApi` endpoints with `users:manage` authorization guard before fetching, manual out-of-band invitation token modal (explicitly noting no email was sent), pending invitation revocation, role reassignment, account suspend/reactivate, and `SUPER_ADMIN`-only role-permission editing.

### Public Bootstrap Integration
- `/src/contexts/PublicBootstrapContext.tsx` — loads `GET /api/v1/public/bootstrap` with loading/error/retry states and zero silent mock fallback.
- `/src/layouts/PublicLayout.tsx` — consumes server `settings` when loaded.
- `/src/hooks/usePageSeo.ts` — consumes server `seoMetadata` while strictly preserving `noindex, nofollow` demonstration protection.
- `/src/components/shared/AdContainer.tsx` — consumes server `adConfig`, honors `prohibitedRoutePatterns` and desktop/mobile flags, and keeps AdSense disabled.

### Unit Tests & Wiring
- `/src/App.tsx` — wrapped with `AuthProvider` and `PublicBootstrapProvider`.
- `/tests/phase7a.test.ts` — Node built-in unit tests for `ApiClient`, `AuthSessionManager`, and RBAC rules.
- `/package.json` — added `"test"` script.

---

## 3. Production Deployment Cookie Note

The Spring Boot backend scopes refresh cookies (`examthala_rt`) to `Path=/api/v1/auth` with `HttpOnly` and default `SameSite=Lax`. Production deployments **must** place the frontend and backend behind a **same-origin reverse proxy** (recommended, e.g., `https://examthala.example/` serving SPA and `/api/*` proxying to Spring Boot) or same-site subdomains. Unrelated cross-site frontend/backend domains will not send `SameSite=Lax` refresh cookies.

---

## 4. Remaining Integration Modules (Pending Phase 7B)

All remaining modules continue to display honest pending-integration notices inside the authenticated Admin Console and are **not** connected to MySQL yet:
- Admin Dashboard summary (`GET /api/v1/admin/dashboard/summary`)
- Categories, Recruiting Bodies, Examinations, Notifications
- Syllabi, Exam Patterns, Study Resources (+ PDF uploads/downloads)
- Preparation Roadmaps, Strategies, Cutoffs, Current Affairs
- Content Review & Approval Queue
- Question Bank, Issue Reports, PDF Import & OCR workflow
- Mock Tests, Versioning, Validation, Publication & Analytics
- Audit Logs & Security Audit Events
- SEO Management, Advertisement Management, Website Settings & Contact Enquiries
- Public catalog/search pages, Daily Practice widget, and anonymous CBT attempt/results lifecycle

---

## 5. Verification Status & Environment Limitations

- **Frontend TypeScript Check (`npm run lint`)**: Run during Phase 7A verification (see final turn summary).
- **Frontend Production Build (`npm run build`)**: Run during Phase 7A verification (see final turn summary).
- **Frontend Unit Tests (`npm test`)**: Run with Node.js v22 test runner covering API response parsing, `204` handling, `FormData`, error codes (`400`/`401`/`403`/`404`/`409`/`429`), cancellation, network failures, failed login, session restoration, single-flight refresh concurrency, refresh-loop protection, CSRF logout, RBAC route guards, and password policy validation.
- **Live Java / Spring Boot / MySQL Integration Tests**: **NOT EXECUTED** — `java`, `mvn`, and `mysql` are unavailable in this runtime container. Live end-to-end verification against a running Spring Boot + MySQL instance (real `Set-Cookie`, CSRF rotation, Super Admin bootstrap login, cross-tab lock behavior, and MySQL persistence for staff invites/roles/bootstrap) remains an outstanding runtime check.
