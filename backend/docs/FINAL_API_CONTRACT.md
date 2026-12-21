# Final Backend API Contract (Phases 1–6)

All endpoints are served under `/api/v1` (except Actuator health probes). Error responses conform to `ApiErrorResponse` with `correlationId` and `fieldErrors`.

## 1. Public Portal Route Matrix (23 Routes)

| # | Public Route | Primary Backend Endpoints | Auth | Notes |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `/` | `GET /public/homepage`, `GET /public/bootstrap`, `GET /public/daily-practice` | Public | Published-only data; up to 3 standalone daily practice questions |
| 2 | `/exams` | `GET /public/categories`, `GET /public/recruiting-bodies`, `GET /public/examinations` | Public | Pagination & filters |
| 3 | `/exams/:slug` | `GET /public/examinations/{slug}`, `GET /public/syllabi`, `GET /public/exam-patterns`, `GET /public/notifications`, `GET /public/study-resources` | Public | 404 if exam or parent unpublished |
| 4 | `/notifications` | `GET /public/notifications`, `GET /public/recruiting-bodies`, `GET /public/categories` | Public | Sorted by `publishedDate DESC` |
| 5 | `/notifications/:slug` | `GET /public/notifications/{slug}` | Public | Includes ordered `importantLinks` |
| 6 | `/exam-calendar` | `GET /public/exam-calendar` | Public | Published notifications with published parent chain |
| 7 | `/syllabus` | `GET /public/syllabi`, `GET /public/syllabi/{slug}`, `GET /public/exam-patterns` | Public | Ordered units, topics, papers |
| 8 | `/study-resources` | `GET /public/study-resources` | Public | Filters: `q`, `examinationId`, `categoryId`, `resourceType` |
| 9 | `/study-resources/:slug` | `GET /public/study-resources/{slug}`, `GET /public/study-resources/{slug}/file/metadata`, `GET /public/study-resources/{slug}/file` | Public | File download requires full published parent chain |
| 10 | `/preparation-roadmaps` | `GET /public/roadmaps`, `GET /public/roadmaps/{slug}` | Public | Ordered phases, objectives, recommended resources |
| 11 | `/preparation-strategies` | `GET /public/strategies`, `GET /public/strategies/{slug}`, `GET /public/cutoffs` | Public | Preserves `isIllustrative` flag on cutoffs |
| 12 | `/current-affairs` | `GET /public/current-affairs` | Public | Sorted by `publishedDate DESC` |
| 13 | `/current-affairs/:slug` | `GET /public/current-affairs/{slug}` | Public | Bilingual summary, takeaways, paragraphs |
| 14 | `/mock-tests` | `GET /public/mock-tests` | Public | Valid published versions only |
| 15 | `/mock-tests/:slug` | `GET /public/mock-tests/{slug}` | Public | Instructions metadata (no keys/questions) |
| 16 | `/mock-tests/:slug/attempt` | `POST /public/mock-tests/{mockTestId}/attempts`, `GET /public/attempts/{id}`, `GET /public/attempts/{id}/questions`, `PUT /public/attempts/{id}/responses/{qid}`, `POST /public/attempts/{id}/questions/{qid}/visit`, `POST /public/attempts/{id}/submit` | `X-Attempt-Token` (after start) | Server-authoritative timer, key-stripped payloads, CSPRNG token hashed via SHA-256 |
| 17 | `/mock-tests/:slug/results` | `GET /public/attempts/{id}/result`, `POST /public/attempts/{id}/issue-reports`, `POST /public/issue-reports` | `X-Attempt-Token` (result/attempt report) | Snapshot-scored; `reviewedQuestions` omitted if `allowAnswerReview=false` |
| 18 | `/search` | `GET /public/search?q=&type=&limit=` | Public | Mandatory `noindex`; searches exams, notifications, study resources, current affairs, syllabi |
| 19 | `/about` | `GET /public/bootstrap`, `GET /public/seo/about` *(if configured)* | Public | Static copy + approved public settings |
| 20 | `/contact` | `POST /public/contact-enquiries`, `GET /public/settings` | Public (rate-limited) | Honeypot `website`, 429 on abuse, `emailDeliveryStatus='not_configured'` |
| 21 | `/faq` | `GET /public/bootstrap`, `GET /public/settings` | Public | Static FAQ copy + approved public settings (preserved existing frontend route) |
| 22 | `/privacy-policy` | `GET /public/settings` | Public | Approved support email & notice settings (preserved existing frontend route) |
| 23 | `/terms-and-disclaimer` | `GET /public/settings` | Public | Combined terms & disclaimer route matching existing frontend route registry |

## 2. Admin Console Route Matrix (20 Routes)

| # | Admin Route | Backend Endpoints | Permission(s) |
| :---: | :--- | :--- | :--- |
| 1 | `/admin/login` | `GET /auth/csrf`, `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/change-password`, `POST /invitations/accept` | Public for `/csrf`, `/login`, `/refresh`, `/logout`, `/invitations/accept`; Bearer JWT for `/me`, `/change-password`; CSRF header `X-XSRF-TOKEN` required on `/refresh`, `/logout` |
| 2 | `/admin` | `GET /admin/dashboard/summary` | Any staff module permission (`exams:write`, `notifications:draft`, `notifications:publish`, `study_resources:write`, `current_affairs:write`, `question_bank:verify`, `mock_tests:review`, `mock_tests:publish`, `settings:write`, `approvals:manage`, `audit_logs:read`) |
| 3 | `/admin/categories` | `GET/POST/PUT/PATCH/DELETE /admin/categories` | `exams:write` (`approvals:manage` publish) |
| 4 | `/admin/recruiting-bodies` | `GET/POST/PUT/PATCH/DELETE /admin/recruiting-bodies` | `exams:write` (`approvals:manage` publish) |
| 5 | `/admin/exams` | `GET/POST/PUT/PATCH/DELETE /admin/examinations`, `POST /{id}/duplicate` | `exams:write` (`approvals:manage` publish) |
| 6 | `/admin/notifications` | `GET/POST/PUT/PATCH/DELETE /admin/notifications` | `notifications:draft` / `notifications:publish` |
| 7 | `/admin/syllabus` | `GET/POST/PUT/PATCH/DELETE /admin/syllabi` & `/admin/exam-patterns` | `study_resources:write` |
| 8 | `/admin/study-resources` | `GET/POST/PUT/PATCH/DELETE /admin/study-resources`, `POST/GET/DELETE /{id}/file`, `GET /{id}/file/metadata` | `study_resources:write` |
| 9 | `/admin/roadmaps` | `GET/POST/PUT/PATCH/DELETE /admin/roadmaps` | `study_resources:write` |
| 10 | `/admin/strategies` | `GET/POST/PUT/PATCH/DELETE /admin/strategies` & `/admin/cutoffs` | `study_resources:write` |
| 11 | `/admin/current-affairs` | `GET/POST/PUT/PATCH/DELETE /admin/current-affairs` | `current_affairs:write` |
| 12 | `/admin/question-bank` | `GET/POST/PUT /admin/questions`, `POST /{id}/duplicate`, `PATCH /{id}/archive`, `PATCH /{id}/verification`, `POST /bulk-categorize`, `GET/PATCH /admin/issue-reports`, `/admin/pdf-imports/**` | `question_bank:verify` / `issue_reports:resolve` |
| 13 | `/admin/mock-tests` | `GET/POST/PUT /admin/mock-tests`, `POST /{id}/submit-review`, `POST /{id}/revisions`, `GET /{id}/versions/{vid}/validation`, `POST /{id}/versions/{vid}/publish`, `POST /{id}/archive` | `mock_tests:review` / `mock_tests:publish` |
| 14 | `/admin/mock-test-analytics` | `GET /admin/mock-tests/analytics` | `mock_tests:review` |
| 15 | `/admin/approvals` | `GET /admin/approvals/queue`, `/history`, `/{type}/{id}/reviews`, `PATCH /admin/approvals/{type}/{id}` | `approvals:manage` |
| 16 | `/admin/users` | `GET /admin/users`, `GET /admin/users/{id}`, `POST /admin/users/invite`, `POST /admin/users/{id}/invitations/revoke`, `PATCH /admin/users/{id}/role`, `PATCH /admin/users/{id}/status`, `GET /admin/roles`, `GET /admin/permissions`, `PUT /admin/roles/{id}/permissions` | `users:manage` (`PUT /admin/roles/{id}/permissions` additionally requires `ROLE_SUPER_ADMIN`) |
| 17 | `/admin/audit-logs` | `GET /admin/audit-logs`, `GET /admin/security-events` | `audit_logs:read` |
| 18 | `/admin/seo` | `GET /admin/seo`, `GET /admin/seo/{pageId}`, `PUT /admin/seo/{id}` | `seo:write` |
| 19 | `/admin/advertisements` | `GET /admin/ad-placements`, `PUT /admin/ad-placements/{id}` | `ads:write` |
| 20 | `/admin/settings` | `GET/PUT /admin/settings`, `GET/GET /{id}/PATCH /{id}/status /admin/contact-enquiries` | `settings:write` |

## 3. Known Integration Notes for Phase 7

- **Global Search (`PublicSearchResponse`)**: Currently searches 5 published content types (`examinations`, `notifications`, `studyResources`, `currentAffairs`, `syllabi`). Frontend `/search` can call `GET /public/mock-tests?q=...` in parallel (or optionally extend `PublicSearchResponse` during Phase 7 after coordination).
- **Latest Result Lookup**: Frontend `getLatestResultForTest(slug)` should store the anonymous `attemptId` + `attemptToken` in browser `sessionStorage` and fetch `GET /api/v1/public/attempts/{attemptId}/result` with `X-Attempt-Token`. No unauthenticated lookup by slug alone is permitted so learner attempts remain isolated.
- **Contact Form Honeypot**: Include a hidden `website` field (empty string `""` for real users) when posting to `POST /api/v1/public/contact-enquiries`. Display an honest notice reflecting `emailDeliveryStatus` when equal to `'not_configured'`.
- **AdSense Readiness**: `AdContainer` must honor `adsenseActive`, `prohibitedRoutePatterns`, and per-placement `enabled`/`desktopEnabled`/`mobileEnabled` from `GET /api/v1/public/ad-placements`. Do not inject any AdSense script while `adsenseActive === false`.
- **SEO Safety**: `usePageSeo` must use `robotsDirective` (`noindex, nofollow` whenever `effectiveAllowIndexing === false`).
- **Additional Verified Platform Endpoints**: `PublicPlatformController` also exposes `GET /api/v1/public/seo`, `GET /api/v1/public/seo/{pageId}`, and `GET /api/v1/public/ad-placements/{id}`.
- **Cookie & Deployment Note**: Refresh cookies are scoped to `Path=/api/v1/auth` with `HttpOnly` and default `SameSite=Lax`. Production deployments must use a same-origin reverse proxy (recommended) or same-site subdomains so browsers send `examthala_rt` and `XSRF-TOKEN` cookies reliably.
- **CORS Headers**: Backend exposes `X-Request-Id` and permits `Authorization`, `Content-Type`, `X-Request-Id`, `X-XSRF-TOKEN`, `X-Attempt-Token`, and `Accept`.
