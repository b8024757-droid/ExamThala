# ExamThala Frontend-to-Backend API Mapping

All endpoints are versioned under `/api/v1`. Public endpoints return **only** records with `editorial_status = 'published'` (and for mock tests, versions passing `validateMockTestForPublication()`). Admin endpoints require a valid JWT Bearer token (Phase 2+) and the listed permission code.

> **Phase 6 Status**: All backend phases (Phases 1–6) are implemented: Platform health (P1), Auth/User/RBAC (P2), 12 Content Management modules + Public Portal read APIs (P3), Question Bank / Mock Tests / Versioning / Anonymous CBT Attempt Engine / Daily Practice / Issue Reporting / Analytics (P4), PDF Question Import / Local Tesseract OCR / Manual Verification / Idempotent Promotion (P5), and SEO / Ad Placements / Website Settings / Unified Audit Logs / Contact Enquiries / Study Resource File Storage / Complete Dashboard Statistics (P6). Ready for local verification and Phase 7 (Frontend Integration).

---

## 1. Platform Health & Authentication

| Method | Endpoint | Access / Permission | Frontend Caller / Route | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public *(Implemented — P1)* | Ops / readiness probe | Returns non-sensitive API + DB status. |
| `GET` | `/api/v1/auth/csrf` | Public *(Implemented — P2)* | Auth bootstrap | Issues `XSRF-TOKEN` cookie + token JSON. |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) *(Implemented — P2)* | `/admin/login` | Verifies email + BCrypt password; returns short-lived JWT access token (`Authorization: Bearer`) and sets rotating `HttpOnly; Secure; SameSite=Lax` refresh cookie + CSRF cookie. |
| `POST` | `/api/v1/auth/refresh` | Refresh cookie + CSRF *(Implemented — P2)* | Admin session | Requires valid refresh cookie + `X-XSRF-TOKEN` + allowed `Origin`; rotates token and revokes family on reuse. |
| `POST` | `/api/v1/auth/logout` | Authenticated / cookie + CSRF *(Implemented — P2)* | Admin header logout | Revokes active refresh token and clears refresh cookie. |
| `GET` | `/api/v1/auth/me` | Authenticated *(Implemented — P2)* | `AdminLayout` session | Returns current user profile, primary role, and permission list. |
| `POST` | `/api/v1/auth/change-password` | Authenticated *(Implemented — P2)* | Admin account | Updates BCrypt password and revokes active sessions. |

---

## 2. Public Portal Endpoints (23 Primary Routes)

| Method | Endpoint | Frontend Route(s) | `publicAdapter` Equivalent | Security / Filtering Notes |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/public/homepage` | `/` *(Implemented — P3)* | Homepage aggregation | Published categories, featured exams, notifications, resources, roadmaps, and current affairs. |
| `GET` | `/api/v1/public/bootstrap` | Global layout *(Implemented — P6)* | Settings, ads, SEO metadata | Returns approved `WebsiteSettings`, `PublicAdConfigResponse` (AdSense disabled by default), and `SeoMetadata[]`. |
| `GET` | `/api/v1/public/categories` | `/`, `/exams` *(Implemented — P3)* | `getPublishedCategories()` | Ordered by `displayOrder`. |
| `GET` | `/api/v1/public/recruiting-bodies` | `/exams`, `/notifications` *(Implemented — P3)* | `getPublishedRecruitingBodies()` | Supports `?jurisdiction=central\|state`. |
| `GET` | `/api/v1/public/examinations` | `/`, `/exams`, `/exam-calendar` *(Implemented — P3)* | `getPublishedExaminations()` | Pagination + filters: `q`, `categoryId`, `level`, `recruitmentStatus`, `featured`. |
| `GET` | `/api/v1/public/examinations/{slug}` | `/exams/:slug` *(Implemented — P3)* | `getPublishedExaminationBySlug(slug)` | Returns 404 if unpublished, parent unpublished, or missing. |
| `GET` | `/api/v1/public/notifications` | `/`, `/notifications`, `/exam-calendar` *(Implemented — P3)* | `getPublishedNotifications()` | Sorted by `publishedDate DESC`; filters: `q`, `examinationId`, `categoryId`, `recruitmentStatus`. |
| `GET` | `/api/v1/public/notifications/{slug}` | `/notifications/:slug` *(Implemented — P3)* | `getPublishedNotificationBySlug(slug)` | Includes ordered `importantLinks`. |
| `GET` | `/api/v1/public/exam-calendar` | `/exam-calendar` *(Implemented — P3)* | Calendar view | Published notifications with published parent chain. |
| `GET` | `/api/v1/public/search?q=&type=&limit=` | `/search` *(Implemented — P3)* | `searchAll(query)` | Searches published examinations, notifications, study resources, current affairs, and syllabi. *(Mock tests added in Phase 5.)* |
| `GET` | `/api/v1/public/syllabi` | `/syllabus`, `/exams/:slug` *(Implemented — P3)* | `getPublishedSyllabi()` | Filter by `?q=&examinationId=`. |
| `GET` | `/api/v1/public/syllabi/{slug}` | `/syllabus` *(Implemented — P3)* | `getPublishedSyllabusBySlug(slug)` | Ordered units & topics. |
| `GET` | `/api/v1/public/exam-patterns` | `/syllabus`, `/exams/:slug` *(Implemented — P3)* | `getPublishedExamPatterns()` | Filter by `?examinationId=`. |
| `GET` | `/api/v1/public/study-resources` | `/study-resources` *(Implemented — P3)* | `getPublishedStudyResources()` | Filter by `q`, `examinationId`, `categoryId`, `resourceType`. |
| `GET` | `/api/v1/public/study-resources/{slug}` | `/study-resources/:slug` *(Implemented — P3)* | `getPublishedStudyResourceBySlug(slug)` | Published only with published parents. |
| `GET` | `/api/v1/public/study-resources/{slug}/file/metadata` | `/study-resources/:slug` *(Implemented — P6)* | Resource PDF metadata | Published resource + published exam + published category required; never exposes `storageKey`. |
| `GET` | `/api/v1/public/study-resources/{slug}/file` | `/study-resources/:slug` *(Implemented — P6)* | Resource PDF download | Streams verified PDF (`attachment`, `nosniff`, `no-store`); strictly published parent chain required. |
| `GET` | `/api/v1/public/roadmaps` | `/`, `/preparation-roadmaps` *(Implemented — P3)* | `getPublishedRoadmaps()` | Filter by `examinationId`; ordered phases. |
| `GET` | `/api/v1/public/roadmaps/{slug}` | `/preparation-roadmaps` *(Implemented — P3)* | Roadmap detail | Ordered phases, objectives, recommended resources. |
| `GET` | `/api/v1/public/strategies` | `/preparation-strategies` *(Implemented — P3)* | `getPublishedStrategies()` | Filter by `examinationId`. |
| `GET` | `/api/v1/public/strategies/{slug}` | `/preparation-strategies` *(Implemented — P3)* | Strategy detail | Ordered tactics. |
| `GET` | `/api/v1/public/cutoffs` | `/preparation-strategies` *(Implemented — P3)* | `getPublishedCutoffs()` | Filter by `examinationId`, `cycleYear`; preserves `isIllustrative`. |
| `GET` | `/api/v1/public/current-affairs` | `/`, `/current-affairs` *(Implemented — P3)* | `getPublishedCurrentAffairs()` | Filter by `topic`, `q`; sorted by `publishedDate DESC`. |
| `GET` | `/api/v1/public/current-affairs/{slug}` | `/current-affairs/:slug` *(Implemented — P3)* | `getPublishedCurrentAffairsBySlug(slug)` | Bilingual summary + takeaways + paragraphs. |
| `GET` | `/api/v1/public/mock-tests` | `/`, `/mock-tests` *(Implemented — P4)* | `getPublishedMockTests()` | Only tests with a valid published version, published parent chain, and `questionCount`. |
| `GET` | `/api/v1/public/mock-tests/{slug}` | `/mock-tests/:slug` *(Implemented — P4)* | `getPublishedMockTestBySlug(slug)` | Instructions metadata, section summary & published version settings (no questions/keys). |
| `POST` | `/api/v1/public/mock-tests/{mockTestId}/attempts` | `/mock-tests/:slug` → `/attempt` *(Implemented — P4)* | `startAttempt(mockTestId, mode, lang)` | Creates server `TestAttempt`, locks version (`attempt_count++`), computes fixed `deadlineAt`, returns CSPRNG `attemptToken` **once** in response body (stored only as SHA-256 hash) + shuffled `PublicQuestionPayloadResponse[]` (**no answer keys or explanations**). |
| `GET` | `/api/v1/public/attempts/{attemptId}` | `/mock-tests/:slug/attempt` *(Implemented — P4)* | `resumeAttempt(attemptId)` | Requires `X-Attempt-Token` header. Auto-finalizes if timed deadline passed; returns key-stripped questions & saved state. |
| `GET` | `/api/v1/public/attempts/{attemptId}/questions` | `/mock-tests/:slug/attempt` *(Implemented — P4)* | `getAttemptPublicQuestions(attemptId)` | Requires `X-Attempt-Token` header. Strictly strips `correctOptionId`, explanations, and warnings. |
| `PUT` | `/api/v1/public/attempts/{attemptId}/responses/{questionId}` | `/mock-tests/:slug/attempt` *(Implemented — P4)* | `saveAttemptResponse(...)` | Requires `X-Attempt-Token` header. Rejects if submitted or expired (auto-submits on timeout before returning `409`). |
| `POST` | `/api/v1/public/attempts/{attemptId}/questions/{questionId}/visit` | `/mock-tests/:slug/attempt` *(Implemented — P4)* | `markQuestionVisited(...)` | Requires `X-Attempt-Token` header. Transitions `not_visited` → `not_answered`. |
| `POST` | `/api/v1/public/attempts/{attemptId}/submit` | `/mock-tests/:slug/attempt` *(Implemented — P4)* | `submitAttempt(attemptId, reason)` | Requires `X-Attempt-Token` header. Idempotent transactional scoring using **immutable publish-time snapshots** and `BigDecimal`. |
| `GET` | `/api/v1/public/attempts/{attemptId}/result` | `/mock-tests/:slug/results` *(Implemented — P4)* | `getResultForAttempt(attemptId)` | Requires `X-Attempt-Token` header. Returns `409` until submitted (auto-submits if expired). Omits `reviewedQuestions` when `allowAnswerReview=false`. |
| `POST` | `/api/v1/public/attempts/{attemptId}/issue-reports` | `/mock-tests/:slug/results` *(Implemented — P4)* | `submitQuestionIssueReport(...)` | Requires `X-Attempt-Token` header. Links issue report to verified attempt & version. |
| `GET` | `/api/v1/public/daily-practice` | `/` *(Implemented — P4)* | `getDailyPracticeQuestions()` | Returns up to 3 verified key-stripped standalone questions strictly excluded from all published mock tests. |
| `POST` | `/api/v1/public/daily-practice/{questionId}/check` | `/` *(Implemented — P4)* | `checkDailyPracticeAnswer(...)` | Evaluates standalone answer; returns `403` if question belongs to any published mock test version or snapshot. |
| `POST` | `/api/v1/public/issue-reports` | `/mock-tests/:slug/results` *(Implemented — P4)* | `submitQuestionIssueReport(...)` | Public issue reporting tied to a published mock test (optional `X-Attempt-Token` ownership verification). |
| `POST` | `/api/v1/public/contact-enquiries` | `/contact` *(Implemented — P6)* | `ContactPage` form submit | Public POST with honeypot (`website`), sliding-window IP+email rate limit, SHA-256 `ipHash`, honest `emailDeliveryStatus='not_configured'`. |
| `GET` | `/api/v1/public/seo` & `GET /api/v1/public/seo/{pageId}` | All routes (`usePageSeo`) *(Implemented — P6)* | `seoMetadata` lookup | Returns SEO meta tags, `effectiveAllowIndexing`, and `robotsDirective` (demo gate keeps indexing disabled). |
| `GET` | `/api/v1/public/ad-placements` & `GET /api/v1/public/ad-placements/{id}` | Public pages only *(Implemented — P6)* | `getAdPlacement(id)` | Returns exact 11 placements, `prohibitedRoutePatterns`, and disabled-by-default AdSense readiness state. |
| `GET` | `/api/v1/public/settings` | Global layout *(Implemented — P6)* | Website settings | Returns approved singleton public settings only (no secrets/env vars). |

> **Frontend Alignment Note**: `getLatestResultForTest(slug)` maps to `GET /api/v1/public/mock-tests/{slug}/latest-result` scoped to the caller's signed attempt session token (or authenticated learner ID in the future).

---

## 3. Admin Console Endpoints (20 Primary Routes + 4 Supporting Workflows)

| Admin Route | Method & Endpoint | Permission Required | `adminAdapter` Equivalent |
| :--- | :--- | :--- | :--- |
| `/admin` | `GET /api/v1/admin/dashboard/summary` *(Implemented — P3, Completed — P6)* | Authenticated staff permissions | Real DB-backed KPIs across exams, notifications, study resources, mock tests, questions, attempts, PDF imports, issue reports, and contact enquiries (`approvalHighlights`, `recentActivities`, and `newContactEnquiries` masked by permission). |
| `/admin/categories` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/categories` *(Implemented — P3)* | `exams:write` (`approvals:manage` for publish/unpublish) | `upsertCategory`, `deleteCategory` (409 if referenced) |
| `/admin/recruiting-bodies` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/recruiting-bodies` *(Implemented — P3)* | `exams:write` (`approvals:manage` for publish/unpublish) | `upsertRecruitingBody`, `deleteRecruitingBody` (409 if referenced) |
| `/admin/exams` | `GET / POST / PUT /{id} / DELETE /{id}` `/api/v1/admin/examinations` *(Implemented — P3)* | `exams:write` (`DELETE` archives) | `upsertExamination` |
| `/admin/exams` | `POST /api/v1/admin/examinations/{id}/duplicate` *(Implemented — P3)* | `exams:write` | `duplicateExamination` (draft copy, unique slug, `featured=false`) |
| `/admin/exams` | `PATCH /api/v1/admin/examinations/{id}/editorial-status` *(Implemented — P3)* | `exams:write` or `approvals:manage` (publish/approve gated) | `setExaminationEditorialStatus` |
| `/admin/notifications` | `GET / POST / PUT /{id} / DELETE /{id}` `/api/v1/admin/notifications` *(Implemented — P3)* | `notifications:draft` or `notifications:publish` (`DELETE` archives) | `upsertNotification` |
| `/admin/notifications` | `PATCH /api/v1/admin/notifications/{id}/editorial-status` *(Implemented — P3)* | `notifications:draft`, `notifications:publish`, or `approvals:manage` | `setNotificationEditorialStatus` |
| `/admin/syllabus` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/syllabi` *(Implemented — P3)* | `study_resources:write` (`approvals:manage` for publish/unpublish) | `upsertSyllabus` |
| `/admin/syllabus` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/exam-patterns` *(Implemented — P3)* | `study_resources:write` (`approvals:manage` for publish/unpublish) | `upsertExamPattern` |
| `/admin/study-resources` | `GET / POST / PUT /{id} / DELETE /{id}` `/api/v1/admin/study-resources` *(Implemented — P3)* | `study_resources:write` (`DELETE` archives) | `upsertStudyResource` |
| `/admin/study-resources` | `PATCH /api/v1/admin/study-resources/{id}/editorial-status` *(Implemented — P3)* | `study_resources:write` or `approvals:manage` | `setStudyResourceEditorialStatus` |
| `/admin/study-resources` | `POST / GET / DELETE /{id}/file` & `GET /{id}/file/metadata` `/api/v1/admin/study-resources` *(Implemented — P6)* | `study_resources:write` (`approvals:manage` read/download) | Isolated verified PDF attachment management (`STUDY_RESOURCE_STORAGE_BASE_DIR`) |
| `/admin/roadmaps` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/roadmaps` *(Implemented — P3)* | `study_resources:write` (`approvals:manage` for publish/unpublish) | `upsertRoadmap` |
| `/admin/strategies` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/strategies` *(Implemented — P3)* | `study_resources:write` (`approvals:manage` for publish/unpublish) | `upsertStrategy` |
| `/admin/strategies` | `GET / POST / PUT /{id} / PATCH /{id}/editorial-status / DELETE /{id}` `/api/v1/admin/cutoffs` *(Implemented — P3)* | `study_resources:write` (`approvals:manage` to delete published) | `upsertCutoff`, `deleteCutoff` (hard delete) |
| `/admin/current-affairs` | `GET / POST / PUT /{id} / DELETE /{id}` `/api/v1/admin/current-affairs` *(Implemented — P3)* | `current_affairs:write` (`DELETE` archives) | `upsertCurrentAffairs` |
| `/admin/current-affairs` | `PATCH /api/v1/admin/current-affairs/{id}/editorial-status` *(Implemented — P3)* | `current_affairs:write` or `approvals:manage` | `setCurrentAffairsStatus` |
| `/admin/question-bank` | `GET / POST / PUT /{id}` `/api/v1/admin/questions` *(Implemented — P4)* | `question_bank:verify` | `upsertQuestion` (Manual Editor workflow) |
| `/admin/question-bank` | `POST /api/v1/admin/questions/{id}/duplicate` *(Implemented — P4)* | `question_bank:verify` | `duplicateQuestion` |
| `/admin/question-bank` | `PATCH /api/v1/admin/questions/{id}/archive` *(Implemented — P4)* | `question_bank:verify` | `toggleArchiveQuestion` |
| `/admin/question-bank` | `PATCH /api/v1/admin/questions/{id}/verification` *(Implemented — P4)* | `question_bank:verify` | Update verification status & extraction warning |
| `/admin/question-bank` | `POST /api/v1/admin/questions/bulk-categorize` *(Implemented — P4)* | `question_bank:verify` | `bulkCategorizeQuestions` |
| `/admin/question-bank` | `GET /api/v1/admin/pdf-imports/ocr-status?language=` *(Implemented — P5)* | `question_bank:verify` | Reports local Tesseract binary and `eng`/`tam` traineddata availability |
| `/admin/question-bank` | `POST /api/v1/admin/pdf-imports` *(Implemented — P5, multipart)* | `question_bank:verify` | Replaces `createSimulatedPdfJob`; returns `202 Accepted` with validated job metadata |
| `/admin/question-bank` | `GET /api/v1/admin/pdf-imports` & `GET /{jobId}` *(Implemented — P5)* | `question_bank:verify` | Filter/search/paginate jobs and retrieve full metadata + OCR page diagnostics |
| `/admin/question-bank` | `GET /api/v1/admin/pdf-imports/{jobId}/progress` *(Implemented — P5)* | `question_bank:verify` | Lightweight persisted page-by-page extraction progress polling |
| `/admin/question-bank` | `GET /api/v1/admin/pdf-imports/{jobId}/extracted` *(Implemented — P5)* | `question_bank:verify` | Extracted draft questions (`correctOptionId` always `null` until verified) |
| `/admin/question-bank` | `GET /api/v1/admin/pdf-imports/{jobId}/file` *(Implemented — P5)* | `question_bank:verify` | Authorized source PDF download stream (`attachment`, `nosniff`, `no-store`) |
| `/admin/question-bank` | `POST /api/v1/admin/pdf-imports/{jobId}/retry` *(Implemented — P5)* | `question_bank:verify` | Clears partial rows and re-queues extraction (`202 Accepted`) |
| `/admin/question-bank` | `POST /api/v1/admin/pdf-imports/{jobId}/cancel` *(Implemented — P5)* | `question_bank:verify` | Cooperative cancellation checked per page by extraction worker |
| `/admin/question-bank` | `PATCH /api/v1/admin/pdf-imports/{jobId}/extracted/{extractedId}` *(Implemented — P5)* | `question_bank:verify` | Manual edit, answer key assignment, duplicate check, warning clearance |
| `/admin/question-bank` | `POST /api/v1/admin/pdf-imports/{jobId}/finalize` *(Implemented — P5)* | `question_bank:verify` | Idempotent transactional promotion of verified questions into Question Bank |
| `/admin/question-bank` | `GET /api/v1/admin/issue-reports` & `PATCH /{id}` *(Implemented — P4)* | `issue_reports:resolve` | `updateIssueReportStatus` |
| `/admin/mock-tests` | `GET / POST / PUT /{id}` `/api/v1/admin/mock-tests` *(Implemented — P4)* | `mock_tests:review` | `saveMockTest` (5-Step Wizard; returns `409` if locked) |
| `/admin/mock-tests` | `POST /api/v1/admin/mock-tests/{id}/submit-review` *(Implemented — P4)* | `mock_tests:review` | Submit draft version for editorial review |
| `/admin/mock-tests` | `POST /api/v1/admin/mock-tests/{id}/revisions` *(Implemented — P4)* | `mock_tests:publish` | `createMockTestRevision` |
| `/admin/mock-tests` | `GET /api/v1/admin/mock-tests/{id}/versions/{versionId}/validation` *(Implemented — P4)* | `mock_tests:review` | Validation & Publication workflow report |
| `/admin/mock-tests` | `POST /api/v1/admin/mock-tests/{id}/versions/{versionId}/publish` *(Implemented — P4)* | `mock_tests:publish` | `publishMockTestVersion` (creates immutable snapshots) |
| `/admin/mock-tests` | `POST /api/v1/admin/mock-tests/{id}/archive` *(Implemented — P4)* | `mock_tests:publish` | `archiveMockTest` |
| `/admin/mock-test-analytics` | `GET /api/v1/admin/mock-tests/analytics` *(Implemented — P4)* | `mock_tests:review` | Real DB-backed scores, accuracy, attempt counts |
| `/admin/approvals` | `GET /api/v1/admin/approvals/queue`, `/history`, `/{entityType}/{id}/reviews` *(Implemented — P3)* | `approvals:manage` | `getApprovalQueue` & review history |
| `/admin/approvals` | `PATCH /api/v1/admin/approvals/{entityType}/{id}` *(Implemented — P3)* | `approvals:manage` | `transitionApprovalItem` (validates lifecycle + published parents) |
| `/admin/users` | `GET /api/v1/admin/users`, `GET /api/v1/admin/roles` *(Implemented — P2)* | `users:manage` | Staff list & RBAC definitions |
| `/admin/users` | `POST /api/v1/admin/users/invite` *(Implemented — P2)* | `users:manage` | `inviteAdminUser` |
| `/admin/users` | `PATCH /api/v1/admin/users/{id}/role` *(Implemented — P2)* | `users:manage` | `updateAdminUserRole` |
| `/admin/users` | `PATCH /api/v1/admin/users/{id}/status` *(Implemented — P2)* | `users:manage` | `toggleAdminUserStatus` |
| `/admin/audit-logs` | `GET /api/v1/admin/audit-logs` *(Implemented — P3, Unified — P6)* | `audit_logs:read` | Read-only unified editorial + security audit trail with search, filter, date-range, secret redaction, and IP/user-agent omission |
| `/admin/seo` | `GET / GET /{pageId} / PUT /{id}` `/api/v1/admin/seo` *(Implemented — P6)* | `seo:write` | `updateSeoMetadata` (validates canonical path; blocks indexing on mandatory noindex routes) |
| `/admin/advertisements` | `GET / PUT /{id}` `/api/v1/admin/ad-placements` *(Implemented — P6)* | `ads:write` | `updateAdPlacement` (11 predefined placements; future AdSense slot code validation) |
| `/admin/settings` | `GET / PUT` `/api/v1/admin/settings` *(Implemented — P6)* | `settings:write` | `updateWebsiteSettings` (singleton `id=1`) |
| `/admin/settings` | `GET / GET /{id} / PATCH /{id}/status` `/api/v1/admin/contact-enquiries` *(Implemented — P6)* | `settings:write` | Contact enquiry triage queue (`new`, `in_review`, `resolved`, `spam`, `archived`) |

---

## 4. Standard Error Response Format

All error responses from `GlobalExceptionHandler` and `SecurityProblemSupport` use `ApiErrorResponse`:

```json
{
  "timestamp": "2026-12-21T05:55:00Z",
  "status": 400,
  "error": "Bad Request",
  "code": "VALIDATION_FAILED",
  "message": "One or more fields failed validation.",
  "path": "/api/v1/admin/examinations",
  "correlationId": "b6d9f1a0-7f0c-4a51-9a14-6d4b375d0f21",
  "fieldErrors": [
    { "field": "slug", "message": "Slug may only contain lowercase letters, numbers, and hyphens." }
  ]
}
```
