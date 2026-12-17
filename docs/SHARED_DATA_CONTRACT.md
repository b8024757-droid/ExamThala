# ExamThala Shared Data Contract

This document defines the unified TypeScript data contracts (`src/types/models.ts`) shared between the **Public Website** (`publicAdapter`) and the **Admin Console** (`adminAdapter`) inside `src/store/ExamThalaStore.tsx`.

## 1. Status Separation Rules

- **`EditorialStatus`** (`draft | pending_review | changes_requested | approved | published | rejected | archived`): Controls whether content is eligible for public display. `publicAdapter` strictly filters public queries to `editorialStatus === 'published'`.
- **`RecruitmentStatus`** (`upcoming | active | closed | completed | cancelled`): Represents real-world examination commission timelines and stays independent of editorial readiness.
- **`QuestionVerificationStatus`** (`verified | missing_answer | needs_review | extraction_error`): Governs question bank readiness. A question cannot be marked `verified` without an explicit `correctOptionId`.

## 2. Core Content Entities

| Entity | Primary Key / Slug | Key Relationships | Public Visibility Rule |
| :--- | :--- | :--- | :--- |
| `Category` | `id`, `slug` | Ordered by `displayOrder` | `editorialStatus === 'published'` |
| `RecruitingBody` | `id`, `slug` | Linked by `Examination`, `Notification` | `editorialStatus === 'published'` |
| `Examination` | `id`, `slug` | `categoryId`, `recruitingBodyId` | `editorialStatus === 'published'` |
| `Notification` | `id`, `slug` | `examinationId`, `categoryId`, `recruitingBodyId` | `editorialStatus === 'published'` |
| `Syllabus` | `id`, `slug` | `examinationId`, `units: SyllabusUnit[]` | `editorialStatus === 'published'` |
| `ExamPattern` | `id` | `examinationId`, `papers: ExamPatternPaper[]` | `editorialStatus === 'published'` |
| `StudyResource` | `id`, `slug` | `examinationId`, `categoryId` | `editorialStatus === 'published'` |
| `PreparationRoadmap` | `id`, `slug` | `examinationId`, `phases: RoadmapPhase[]` | `editorialStatus === 'published'` |
| `PreparationStrategy` | `id`, `slug` | `examinationId`, `tactics: string[]` | `editorialStatus === 'published'` |
| `CutoffRecord` | `id` | `examinationId`, `isIllustrative: boolean` | `editorialStatus === 'published'` |
| `CurrentAffairsArticle` | `id`, `slug` | `topic`, `examRelevance` | `editorialStatus === 'published'` |

## 3. Assessment, Versioning & Question Bank Contracts

- **`Question`**: Stores `textEn`, `textTa`, `options: AnswerOption[]`, `correctOptionId: string | null`, `explanationEn`, `source` (`manual | pdf_import | question_bank`), `verificationStatus`, and optional `media`.
- **`PublicQuestionPayload`**: Produced by `stripAnswerKeysForPublicAttempt()` for active attempts. Strips `correctOptionId` and explanations so active exam interfaces never hold answer keys.
- **`MockTest` & `TestVersion`**:
  - Each `MockTest` points to `activeVersionId` inside `versions: TestVersion[]`.
  - When `isLockedByAttempts === true`, `adminAdapter.saveMockTest` refuses in-place edits and guides the administrator to `createMockTestRevision()`.
  - `validateMockTestForPublication()` enforces: non-empty title/slug, >= 1 question, valid duration/modes/marking, zero missing `correctOptionId`s, zero extraction warnings, and all questions `verified`.
- **`TestAttempt` & `TestResult`**:
  - `TestAttempt` stores `startedAt`, fixed `deadlineAt` (for timed mode), `questionOrder`, and per-question `AttemptResponse` keyed by stable `questionId` and `optionOrder` (shuffled option IDs).
  - `evaluateTestAttempt()` computes positive/negative marks, accuracy, section breakdowns, and weak subjects (< 70% accuracy) independently of question or option shuffle order.
- **`PdfImportJob`**:
  - Tracks simulated upload/extraction progress, OCR page indices, failure/retry state, and `extractedQuestions` where `correctOptionId` is **always initialized to `null`** until manually verified by an admin.
- **`QuestionIssueReport`**:
  - Submitted by learners on `/mock-tests/:slug/results` and resolved by admins in `/admin/question-bank`.

## 4. Platform Governance & Configuration

- **`SeoMetadata`**: Per-route `metaTitle`, `metaDescription`, `canonicalPath`, `ogTitle`, `ogDescription`, and `allowIndexing`.
- **`AdvertisementPlacement`**: Controls the 11 named `AdPlacementId` slots (`enabled`, `desktopEnabled`, `mobileEnabled`, `sponsorLabel`).
- **`WebsiteSettings`**: Global site identity, taglines, support emails, default theme preference, homepage visibility switches, and maintenance notice.
- **`AdminUser` & `AdminRole` & `AuditEntry`**: Staff demonstration records (`Admini` / `A`) and session audit log entries appended by `adminAdapter`.
