# Phase 7C Integration Report — CBT Mock Tests, Question Bank, PDF Import & Analytics

## Scope Completed
Connected all Phase 7C public CBT workflows and administrative CBT/question-bank modules to the existing Java Spring Boot REST APIs while preserving Phase 7A auth/RBAC, Phase 7B content CMS, and all 43 frontend routes.

No Cloud SQL, Firebase, or replacement Node.js backend was introduced. No Java backend logic or Flyway migrations were modified.

## New Shared Modules
- `src/types/cbtApi.ts`: Exact TypeScript DTOs mirroring `com.examthala.dto.cbt.*` and `com.examthala.dto.pdf.*`.
- `src/services/attemptCredentialStore.ts`: `sessionStorage`-only anonymous attempt credential helper (`X-Attempt-Token`). Strictly isolated from admin JWT auth and never written to URLs or logs.
- `src/services/cbtMappers.ts`: Explicit DTO normalization (`BigDecimal` string/number coercion, `wrongCount -> incorrectCount`, `submittedAt -> completedAt`, `marksAwarded -> marksEarned`, derived `outcome`, 1-based `orderIndex -> questionNumber`, `correct -> isCorrect`, server `optionOrder` ordering, server `deadlineAt` timer helper, and terminal PDF job status detection).
- `src/services/responseSyncQueue.ts`: Per-question sequenced save queue preventing out-of-order response overwrites and surfacing real sync errors / HTTP 409 lock handling.
- `src/services/publicCbtApi.ts`: Unauthenticated (`skipAuth: true, skipRefresh: true`) public mock test, anonymous CBT attempt, daily practice, and learner issue reporting client.
- `src/services/adminCbtApi.ts`: Authenticated admin client for question bank, issue reports, mock tests, analytics, and PDF import/OCR (zero mutation retries, scoped `adminContentCache` invalidation).

## Connected Endpoints & Pages
### Public Pages
- `HomePage`: `GET /public/daily-practice?limit=3`, `POST /public/daily-practice/{questionId}/check`, `GET /public/mock-tests?featured=true&size=4`.
- `SearchResultsPage`: Parallel `GET /public/mock-tests?q=...` alongside `GET /public/search`.
- `MockTestDirectoryPage`: `GET /public/mock-tests` with server-side search, filters, and 0-indexed pagination.
- `MockTestInstructionsPage`: `GET /public/mock-tests/{slug}`, `POST /public/mock-tests/{mockTestId}/attempts` (stores `attemptToken` only in `sessionStorage`; navigates with `?attemptId=...` only).
- `MockTestAttemptPage`: `GET /public/attempts/{id}`, `PUT /public/attempts/{id}/responses/{questionId}`, `POST /public/attempts/{id}/questions/{questionId}/visit`, `POST /public/attempts/{id}/submit`, and 409/timeout recovery via `GET /public/attempts/{id}/result`. Removed simulated network interruption UI.
- `MockTestResultsPage`: `GET /public/attempts/{id}/result`, `POST /public/attempts/{id}/issue-reports` (sends `description`), respects `answerReviewAllowed`.

### Admin Pages & Components
- `ManualQuestionModal`: `POST/PUT /api/v1/admin/questions` with 2–6 options, bilingual EN/TA fields, optional media metadata, and RBAC-safe examination lookup.
- `PdfImportWorkflowPanel`: Real multipart `POST /api/v1/admin/pdf-imports`, `GET /ocr-status`, real polling via `GET /{jobId}/progress` (stops on terminal status or unmount), authorized blob download (`GET /{jobId}/file`), cancel/retry, side-by-side verification (`PATCH /{jobId}/extracted/{extractedId}` with `clearWarning`), and idempotent `POST /{jobId}/finalize`. Removed all simulation controls.
- `QuestionBankPdfImportPage`: Permission-gated tabs (`question_bank:verify` vs `issue_reports:resolve`), server pagination/filters, duplicate, archive/restore, bulk categorize, and issue report triage (`GET/PATCH /api/v1/admin/issue-reports`).
- `MockTestManagementPage`: Server list/pagination, 5-step wizard, server-authoritative `GET .../versions/{versionId}/validation`, `POST .../submit-review`, `POST .../revisions`, `POST .../publish`, `POST .../archive` with `mock_tests:publish` gating and locked-version immutability.
- `MockTestAnalyticsPage`: `GET /api/v1/admin/mock-tests/analytics` with optional test/version filters, KPIs, Recharts bar chart, and version/section/subject/question breakdown tables.
- Updated `src/utils/rbac.ts` (`INTEGRATED_ADMIN_ROUTES`), `src/components/admin/PendingIntegrationNotice.tsx`, `src/layouts/AdminLayout.tsx`, and `src/services/contentCache.ts`.

## Remaining Scope (Phase 7D)
- `/admin/audit-logs`, `/admin/seo`, `/admin/advertisements`, `/admin/settings`
- Contact enquiries and study resource file upload/download.

## Verification Notes
- Node unit tests (`npm test`), TypeScript check (`tsc --noEmit`), and Vite production build (`npm run build`) cover all frontend integration contracts.
- Live Java/Spring Boot/MySQL end-to-end runtime tests could not be executed in this container because `java`, `mvn`, and `mysql` are not installed.
