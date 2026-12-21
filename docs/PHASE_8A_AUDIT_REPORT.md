# ExamThala — Phase 8A Final Source-Code Audit Report

## Scope
Complete static and build-level verification across the React/Vite/TypeScript frontend, the Java 21 / Spring Boot 4.2.1 backend (`312` main Java files, `39` test Java files), all `9` Flyway migrations (`V1`–`V9`), all `43` frontend routes (plus `*` fallback), all `63` reference files, dependency security posture, and full-stack verification readiness.

No new features, redesigns, Cloud SQL integrations, Node.js backend replacements, or production deployments were introduced.

---

## Summary of Environment & Execution Scope
- **Executed in this workspace (Node.js + npm)**:
  - Frontend contract/unit tests (`npm test`): **47/47 passed (15 suites)**
  - TypeScript type check (`npm run lint` / `tsc --noEmit`): **Passed**
  - Production bundle build (`npm run build`): **Passed**
  - Dependency audit (`npm audit --omit=dev --audit-level=high`): **0 vulnerabilities**
  - Bundle hygiene check (`dist/`): **Zero `backend/`, zero `references/`, zero hardcoded backend URLs/secrets/AdSense tags**
- **Pending GitHub Actions execution (not installed in this workspace)**:
  - Java 21 / Maven (`backend/mvnw clean verify`)
  - MySQL 8.0 Flyway `V1`–`V9` + Hibernate `ddl-auto=validate` + 5 conditional integration tests
  - Live packaged JAR startup checks (`dev` and `prod` profiles)
  - Local Tesseract OCR (`eng` + `tam`) execution on scanned PDF fixtures
  - Full-stack Playwright Chromium E2E test suite (`e2e/`)

---

## Confirmed Defects Found & Fixed

| # | Area | File | Root Cause | Fix Applied |
|---|------|------|------------|-------------|
| 1 | Admin Exam CRUD & Filter | `backend/src/main/java/com/examthala/service/TaxonomyAndExamService.java` | `VALID_EXAM_LEVELS` used `central, state, banking, defence`, rejecting every valid frontend/DTO/DB level (`graduate, higher_secondary, diploma, all_india`). | Updated `VALID_EXAM_LEVELS` to `graduate, higher_secondary, diploma, all_india` matching `V1` check constraint, `ExaminationRequest`, and frontend types. |
| 2 | Public Exam & Resource Filters | `backend/src/main/java/com/examthala/service/PublicContentService.java` | `VALID_LEVELS` used `central, state, banking, defence` and `VALID_RESOURCE_TYPES` used `notes, pyq, guide, booklist`, rejecting valid public directory filters. | Aligned `VALID_LEVELS` with `V1` and `VALID_RESOURCE_TYPES` with `V5` (`syllabus_guide, textbook_notes, pyq_archive, formula_sheet, bilingual_glossary`). |
| 3 | Syllabus & Study Resource CMS | `backend/src/main/java/com/examthala/service/NotificationAndLearningService.java` | `VALID_LANGUAGES` used `English, Tamil, Bilingual` instead of `en, ta, bilingual`, and `VALID_RESOURCE_TYPES` used `notes, pyq, guide, booklist`. Every create/update call from the frontend or DTOs would have failed with HTTP 400. | Aligned `VALID_LANGUAGES` to `en, ta, bilingual` and `VALID_RESOURCE_TYPES` to the five `V5` schema values. |
| 4 | MySQL 8 Integration Tests | `MySqlPhase3IntegrationTest.java`, `MySqlPhase4IntegrationTest.java`, `MySqlPhase5IntegrationTest.java` | Inserted `exam.setLevel("state")`, violating MySQL 8 check constraint `chk_examinations_level` in `V1`. | Updated test fixtures to use `"graduate"`. |
| 5 | Unit Test Fixture Alignment | `TaxonomyAndExamServiceTest.java` | Used `"state"` and `"central"` exam levels which would fail validation against the corrected `VALID_EXAM_LEVELS`. | Updated unit test fixtures to `"graduate"`. |
| 6 | Reproducible npm Lockfile | `/package-lock.json` | Only `bun.lock` was present at repo root, preventing deterministic `npm ci` runs in CI. | Generated and retained reproducible `/package-lock.json`. |
| 7 | Maven Wrapper Permissions | `/backend/mvnw` | Lacked executable permission bit (`-rw-r--r--`). | Set executable bit and enforced `chmod +x mvnw` inside GitHub Actions jobs. |

---

## Minor Observations (Non-Blocking, Documented Only)
1. **Issue report description length**: `QuestionIssueReportRequest.java` and `MockTestResultsPage.tsx` allow up to `2000` characters, while `V7__attempts_results_and_issue_reports.sql` stores `details VARCHAR(500)`. `DailyPracticeAndIssueService.java` safely truncates input to 500 characters before persistence, preventing database errors. Consider aligning the UI/DTO max length or expanding the column in a future migration.
2. **Redundant check clause in `V8`**: `chk_pdf_jobs_pages_non_neg` contains `processed_pages <= GREATEST(total_pages, processed_pages)`, which is valid MySQL 8 syntax and harmless at runtime.
3. **Unused legacy source files on disk**: `src/data/mockDatasets.ts` and `src/utils/mockTestEngine.ts` remain on disk outside the runtime bundle (verified zero imports in `src/` and excluded from `dist/`). Retained untouched to avoid unnecessary deletions during stabilization.

---

## Security & Hygiene Verification
- **Access & session safety**: Admin access tokens stay strictly in memory (never `localStorage`/`sessionStorage`). Rotating opaque refresh tokens are transported via `HttpOnly` cookies with `XSRF-TOKEN` / `X-XSRF-TOKEN` double-submit protection on `/auth/refresh` and `/auth/logout`.
- **RBAC & draft isolation**: Default-deny Spring Security filter chain with method-level permission checks. Public endpoints strictly require published status and published parent chains.
- **Anonymous CBT isolation**: Attempt credentials are isolated in `sessionStorage` and transmitted via `X-Attempt-Token` without mixing with admin bearer headers. Active attempt payloads omit answer keys and explanations; scoring is strictly server-side with idempotent submission.
- **File storage safety**: Both private PDF question imports and verified study resource attachments use UUID-based storage keys, strict canonical root containment, symlink rejection, and non-overlapping directory enforcement.
- **OCR safety**: `TesseractOcrProvider` uses direct argument arrays via `ProcessBuilder` with explicit timeouts, output caps, and allow-listed language models (`eng`, `tam`, `eng+tam`, `tam+eng`).
- **Database safety**: Zero raw native SQL concatenation, zero default admin users or passwords in Flyway migrations, `ddl-auto: validate` enforced across profiles, `flyway.clean-disabled: true` in `prod`.
- **Indexing & AdSense defaults**: Mandatory `noindex, nofollow` remains enforced on admin, search, active attempt, and results routes. `vercel.json` retains deployment-wide noindex headers. `SEO_PRODUCTION_INDEXING_ENABLED` and `ADSENSE_ENABLED` default to `false`, and zero AdSense publisher IDs or scripts exist in `dist/`.
- **Legacy dependency compatibility**: Zero `javax.persistence`, `javax.validation`, `javax.servlet`, `javax.annotation`, or `com.fasterxml.jackson` legacy imports found in `backend/src/`.

---

## Preserved Repository Guarantees
- **Frontend routes**: All **43 concrete routes** + wildcard `*` fallback preserved (including `/faq`, `/privacy-policy`, `/terms-and-disclaimer`).
- **Reference files**: All **63 files** in `/references` intact and excluded from `dist/`.
- **Architecture**: Separate Java 21 / Spring Boot 4.2.1 + MySQL 8 backend fully preserved.
