# ExamThala Backend — Phase 4 Implementation Report

**Scope**: Question Bank, Mock Tests, Versioning, Immutable Publication Snapshots, Anonymous CBT Attempt Engine, Daily Practice, Issue Reporting, and Analytics.

**Stop Boundary**: Phase 4 only. PDFBox/OCR extraction (Phase 5) and SEO, Advertisements, Website Settings, and Contact Enquiries (Phase 6) are deferred and not implemented here.

---

## 1. Database Migrations (`V6`–`V7`, `V1`–`V5` untouched)

- `V6__question_bank_and_versioning.sql`
  - Tables: `questions`, `question_options`, `mock_tests`, `test_versions`, `test_version_sections`, `test_version_section_questions`, `test_version_question_snapshots`, `test_version_option_snapshots`.
  - Key invariants: `InnoDB` + `utf8mb4` (full English & Tamil Unicode), `CHAR(36)` UUID keys, `CHECK (verification_status <> 'verified' OR correct_option_id IS NOT NULL)`, `UQ(question_id, option_order)`, `UQ(mock_test_id, version_number)`, `UQ(test_version_id, question_id)`, positive marking constraints, immutable snapshot tables populated on publish. Zero fabricated seed rows.
- `V7__attempts_results_and_issue_reports.sql`
  - Tables: `test_attempts`, `attempt_question_orders`, `attempt_responses`, `test_results`, `result_section_performances`, `result_subject_performances`, `result_weak_subjects`, `result_reviewed_questions`, `question_issue_reports`.
  - Key invariants: `UQ(attempt_token_hash)` (SHA-256 hex digest only — never raw tokens), `@Version` optimistic lock column, server-authoritative `DECIMAL(8,2)`/`DECIMAL(5,1)` result fields, workflow-constrained issue report statuses (`open|in_review|resolved|dismissed`). Zero fabricated seed rows.

## 2. Implemented Backend Modules

- **DTOs & Mapper (`com.examthala.dto.cbt`, `com.examthala.mapper.CbtMapper`)**: 25+ records matching `src/types/models.ts` and `src/utils/mockTestEngine.ts` (incl. `en|ta|bilingual`, 2–6 bilingual options, `image|diagram|math|table` media metadata, key-stripped `PublicQuestionPayloadResponse`).
- **Question Bank (`QuestionBankService`, `AdminQuestionBankController`)**: Manual CRUD, bilingual options & explanations, safe media URL validation (`SafeHttpUrlValidator` for `image`), duplication (remaps `correctOptionId` and resets status to `needs_review`/`missing_answer`), archival, verification status transitions, bulk categorization, and parameterized search/filter/sort/pagination. Protected by `question_bank:verify`.
- **Mock Test Validation & Versioning (`MockTestValidationService`, `MockTestManagementService`, `AdminMockTestController`)**: Exact server-side port of `validateMockTestForPublication`, 5-step wizard persistence, locked/published edit protection (`409 Conflict`), minor/major revision creation (`v1.0` → `v1.1` / `v2.0`), parent-chain published enforcement, and immutable snapshot freezing on publish. Layered RBAC: `mock_tests:review` for reads/drafts/validation/analytics; `mock_tests:publish` for revisions/publish/archive.
- **Anonymous CBT Attempt Engine (`CbtAttemptEngineService`, `PublicCbtController`, `SchedulingConfig`)**:
  - Zero registration or student login.
  - CSPRNG 32-byte `attemptToken` returned once on start, stored exclusively as SHA-256 hex, verified via constant-time `MessageDigest.isEqual` on the `X-Attempt-Token` header (never in URLs or logs).
  - Section-scoped question shuffling & option shuffling with A–F display relabelling.
  - Active attempt payloads use `PublicQuestionPayloadResponse` (physically excludes `correctOptionId`, explanations, warnings, verification status).
  - Server-side deadline enforcement with timeout auto-submission on access, on save/visit (`@Transactional(noRollbackFor = ConflictException.class)`), and via a conditional `@Scheduled` sweep (`app.cbt.timeout-sweep-enabled`).
  - Idempotent submission with pessimistic locking and decimal-safe `BigDecimal` scoring from **immutable snapshots only** (`finalScore`/`maxMarks`/`negativeMarksDeducted` scale 2 `HALF_UP`; `accuracyPercent` scale 1 `HALF_UP`; `weakSubjects`: `< 70%` or all unattempted).
  - Post-submission answer review and explanations returned **only** after submission AND when `allowAnswerReview == true`.
- **Daily Practice & Issue Reporting (`DailyPracticeAndIssueService`, `AdminIssueReportController`)**:
  - Daily practice serves up to 3 verified standalone questions **strictly excluding** any question referenced by a published mock test version or snapshot, and blocks `POST /daily-practice/{questionId}/check` with `403 Forbidden` if referenced by a published test.
  - Learners submit issue reports using exact frontend categories; admins triage under `issue_reports:resolve`.
- **Analytics (`MockTestAnalyticsService`)**: Real database-backed aggregations across tests, versions, sections, subjects, and individual questions with clean zero/empty states.

## 3. Security & Privacy Review

- Admin endpoints remain default-deny behind JWT authentication and explicit `@PreAuthorize` checks (no unrestricted admin routes).
- Anonymous CBT `POST`/`PUT` endpoints are explicitly whitelisted in `SecurityConfig` without relaxing CSRF on cookie-authenticated `/api/v1/auth/refresh` and `/api/v1/auth/logout`.
- Answer-key leakage prevented structurally (`PublicQuestionPayloadResponse`), temporally (results blocked until submitted; `allowAnswerReview` respected), and cross-endpoint (daily practice refuses published-test questions).
- All image media URLs validated to allow `http://`/`https://` only.
- All JPQL and JPA `Specification` queries are parameterized with escaped `LIKE` patterns.
- No hardcoded secrets or credentials anywhere in source or tests.

## 4. Automated Tests Added

- `MockTestValidationServiceTest`
- `QuestionBankServiceTest`
- `CbtAttemptEngineServiceTest`
- `DailyPracticeAndIssueServiceTest`
- `MockTestAnalyticsServiceTest`
- `Phase4SecurityWebMvcTest` (`@WebMvcTest` with Phase 2 CSRF regression checks)
- `MySqlPhase4IntegrationTest` (conditional on `RUN_MYSQL_INTEGRATION_TESTS=true`)

## 5. Verification Status & Local Run Instructions

**Honest status**: `java`, `mvn`, and `mysql` are **not installed** in this container. Full Java compilation, Flyway execution against MySQL, and automated JUnit execution have **NOT** been run here. Structural/static verification (brace/paren lexing, package/type/import resolution, `pom.xml` XML check, migration hygiene, `@PreAuthorize` audit, secret scan, and frontend/reference integrity) was completed using Python.

To verify locally with Java 21 + MySQL 8.0+:

```bash
cd backend
# Ensure MYSQL_URL / DB_USER / DB_PASS / JWT_SECRET / CORS origins are set in env
./mvnw test
# Optional live MySQL integration verification (applies V1–V7 via Flyway):
RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlPhase4IntegrationTest
```

On Windows PowerShell:

```powershell
cd backend
.\mvnw.cmd test
$env:RUN_MYSQL_INTEGRATION_TESTS="true"; .\mvnw.cmd test -Dtest=MySqlPhase4IntegrationTest
```
