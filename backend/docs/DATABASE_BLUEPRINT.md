# ExamThala Relational Database Blueprint (MySQL 8.0+)

This blueprint covers every data entity derived from the authoritative frontend contracts in `src/types/models.ts`, `src/store/ExamThalaStore.tsx`, `src/schemas/validation.ts`, `src/utils/mockTestEngine.ts`, and `docs/SHARED_DATA_CONTRACT.md`.

## Global Design Standards

- **Storage Engine**: `InnoDB` (full ACID transactions, row-level locking, foreign keys).
- **Character Set & Collation**: `utf8mb4` / `utf8mb4_unicode_ci` across all tables to preserve English and Tamil Unicode content (including mathematical symbols and multi-byte glyphs).
- **Primary Keys**: `CHAR(36)` UUID strings (`GenerationType.UUID` via `BaseAuditableEntity`), directly compatible with frontend string IDs.
- **Timestamps**: `DATETIME(3)` stored strictly in **UTC** (`created_at`, `updated_at`) with automatic auditing.
- **Unique URL Slugs**: Every publicly routable entity enforces a `UNIQUE` index on `slug` (`VARCHAR(180)`, lowercase alphanumeric + hyphens, validated by `@Slug`).
- **Status Separation**: `editorial_status` and `recruitment_status` are always stored as independent columns with explicit `CHECK` constraints. Never derive one from the other.
- **Referential Integrity**: Foreign keys default to `ON DELETE RESTRICT` for core referenced content (`categories`, `recruiting_bodies`, `examinations`, `questions` referenced by attempts/results) and `ON DELETE CASCADE` only for strictly owned child value rows (e.g., `examination_selection_stages`, `notification_important_links`, `question_options`).
- **No Fabricated Seed Data**: Migrations do not insert fabricated examinations, notifications, questions, or default admin passwords.

---

## High-Level Entity Relationship Diagram

```mermaid
erDiagram
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included_in
    USERS ||--o{ USER_ROLES : assigned
    ROLES ||--o{ USER_ROLES : held_by
    USERS ||--o{ REFRESH_TOKENS : owns

    CATEGORIES ||--o{ EXAMINATIONS : categorizes
    RECRUITING_BODIES ||--o{ EXAMINATIONS : conducts
    EXAMINATIONS ||--o{ EXAMINATION_SELECTION_STAGES : has_stages
    EXAMINATIONS ||--o{ NOTIFICATIONS : announces
    CATEGORIES ||--o{ NOTIFICATIONS : categorizes
    RECRUITING_BODIES ||--o{ NOTIFICATIONS : issues
    NOTIFICATIONS ||--o{ NOTIFICATION_IMPORTANT_LINKS : links

    EXAMINATIONS ||--o{ SYLLABI : defines
    SYLLABI ||--o{ SYLLABUS_UNITS : contains
    SYLLABUS_UNITS ||--o{ SYLLABUS_UNIT_TOPICS : lists
    EXAMINATIONS ||--o{ EXAM_PATTERNS : structures
    EXAM_PATTERNS ||--o{ EXAM_PATTERN_PAPERS : includes

    EXAMINATIONS ||--o{ STUDY_RESOURCES : provides
    CATEGORIES ||--o{ STUDY_RESOURCES : categorizes
    EXAMINATIONS ||--o{ PREPARATION_ROADMAPS : guides
    PREPARATION_ROADMAPS ||--o{ ROADMAP_PHASES : has_phases
    EXAMINATIONS ||--o{ PREPARATION_STRATEGIES : advises
    EXAMINATIONS ||--o{ CUTOFF_RECORDS : tracks

    EXAMINATIONS ||--o{ PDF_IMPORT_JOBS : sources
    PDF_IMPORT_JOBS ||--o{ PDF_IMPORT_EXTRACTED_QUESTIONS : extracts
    PDF_IMPORT_EXTRACTED_QUESTIONS ||--o{ PDF_IMPORT_EXTRACTED_OPTIONS : has_options
    EXAMINATIONS ||--o{ QUESTIONS : banks
    PDF_IMPORT_JOBS ||--o{ QUESTIONS : imported_from
    QUESTIONS ||--o{ QUESTION_OPTIONS : has_options
    QUESTIONS ||--o| QUESTION_MEDIA_ATTACHMENTS : attaches

    EXAMINATIONS ||--o{ MOCK_TESTS : evaluates
    MOCK_TESTS ||--o{ TEST_VERSIONS : versions
    TEST_VERSIONS ||--o{ TEST_VERSION_SECTIONS : organizes
    TEST_VERSION_SECTIONS ||--o{ TEST_VERSION_SECTION_QUESTIONS : orders
    QUESTIONS ||--o{ TEST_VERSION_SECTION_QUESTIONS : included_in

    MOCK_TESTS ||--o{ TEST_ATTEMPTS : attempted_in
    TEST_VERSIONS ||--o{ TEST_ATTEMPTS : locks
    TEST_ATTEMPTS ||--o{ ATTEMPT_RESPONSES : records
    TEST_ATTEMPTS ||--o| TEST_RESULTS : scores
    TEST_RESULTS ||--o{ RESULT_REVIEWED_QUESTIONS : snapshots

    QUESTIONS ||--o{ QUESTION_ISSUE_REPORTS : flagged_in
    MOCK_TESTS ||--o{ QUESTION_ISSUE_REPORTS : reported_from
    TEST_VERSIONS ||--o{ QUESTION_ISSUE_REPORTS : version_context
```

---

## Complete Domain Entity Catalog

### Domain A — Identity, RBAC & Auditing (Implemented in `V1` & `V2`)

| Table | Frontend Model | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| `roles` | `AdminRole` | `id PK`, `code UQ`, `name UQ`, `description`, `is_system` | PK, UQ(`code`), UQ(`name`) |
| `permissions` | `AdminRole.permissions[]` | `id PK`, `code UQ`, `module`, `description` | `idx_permissions_module` |
| `role_permissions` | join table | `PK(role_id, permission_id)`, FK cascade | PK, FK indexes |
| `users` | `AdminUser` | `id PK`, `display_name`, `avatar_initial VARCHAR(8)`, `email UQ`, `password_hash NULL` (BCrypt), `status CHECK`, `failed_login_attempts`, `locked_until`, `last_active_at` | `idx_users_status`, UQ(`email`) |
| `user_roles` | `AdminUser.roleId` | `PK(user_id, role_id)`, `is_primary` (supports future multi-role while mapping primary role to `roleId`) | PK, FK indexes |
| `refresh_tokens` *(V8)* | Phase 2 JWT | `id PK`, `user_id FK`, `token_hash CHAR(64) UQ` (SHA-256 of opaque token), `expires_at`, `revoked_at`, `replaced_by_id` | `idx_refresh_tokens_user`, UQ(`token_hash`) |
| `audit_logs` *(V8)* | `AuditEntry` | `id PK`, `actor_user_id FK NULL`, `actor_name`, `actor_role`, `action`, `entity_type`, `entity_id`, `entity_title`, `summary`, `correlation_id`, `created_at` (append-only) | `idx_audit_entity(entity_type, entity_id)`, `idx_audit_created_at` |

### Domain B — Taxonomy, Examinations & Notifications (Implemented in `V1`)

| Table | Frontend Model | Key Columns & Constraints | Indexes |
| :--- | :--- | :--- | :--- |
| `categories` | `Category` | `id PK`, `slug UQ`, `name`, `tamil_name`, `description`, `icon_name`, `display_order`, `editorial_status CHECK` | `idx_categories_status_order` |
| `recruiting_bodies` | `RecruitingBody` | `id PK`, `slug UQ`, `acronym`, `name`, `tamil_name`, `jurisdiction CHECK('central','state')`, `state_name`, `official_portal_url`, `editorial_status CHECK` | `idx_recruiting_bodies_status_jurisdiction` |
| `examinations` | `Examination` | `id PK`, `slug UQ`, `title`, `tamil_title`, `short_code`, `category_id FK`, `recruiting_body_id FK`, `exam_level CHECK`, `summary`, `eligibility_summary`, `age_limit_summary`, `recruitment_status CHECK`, `editorial_status CHECK`, `application_deadline`, `tentative_exam_date`, `official_website_url`, `is_featured`, `created_by_user_id FK`, `updated_by_user_id FK` | composite `(editorial_status, recruitment_status)`, `(editorial_status, is_featured)`, `category_id`, `recruiting_body_id`, `application_deadline`, `tentative_exam_date` |
| `examination_selection_stages` | `Examination.selectionStages[]` | `id PK`, `examination_id FK CASCADE`, `stage_order`, `stage_label`, `UQ(examination_id, stage_order)` | UQ index |
| `notifications` | `Notification` | `id PK`, `slug UQ`, `examination_id FK`, `category_id FK`, `recruiting_body_id FK`, `title`, `tamil_title`, `summary`, `cycle_year`, `published_date`, `application_start_date`, `application_end_date`, `exam_date`, `vacancy_summary`, `application_fee_summary`, `recruitment_status CHECK`, `editorial_status CHECK`, `closing_soon` | `(editorial_status, published_date)`, `recruitment_status`, `examination_id`, `category_id`, `recruiting_body_id`, `application_end_date`, `(editorial_status, closing_soon)` |
| `notification_important_links` | `Notification.importantLinks[]` | `id PK`, `notification_id FK CASCADE`, `link_order`, `label`, `url`, `note`, `UQ(notification_id, link_order)` | UQ index |

### Domain C — Syllabus, Exam Patterns, Resources, Roadmaps, Strategies, Cutoffs & Current Affairs (Planned `V3` & `V4`)

- `syllabi`, `syllabus_units`, `syllabus_unit_topics` — English & Tamil unit titles, `stage CHECK('prelims','mains','tier_1','tier_2','single_stage')`, `language CHECK('en','ta','bilingual')`, `editorial_status`.
- `exam_patterns`, `exam_pattern_papers` — per-paper `question_count`, `max_marks`, `duration_minutes`, `negative_marking`, `qualifying_notes`.
- `study_resources`, `study_resource_highlights` — `resource_type CHECK`, `subject`, `language`, `page_count`, `published_date`, `editorial_status`.
- `preparation_roadmaps`, `roadmap_phases`, `roadmap_phase_items` (`item_type CHECK('objective','resource')`).
- `preparation_strategies`, `strategy_tactics`.
- `cutoff_records` — `cycle_year`, `stage`, `category_label`, `cutoff_marks DECIMAL(7,2)`, `max_marks DECIMAL(7,2)`, `is_illustrative`, `editorial_status`.
- `current_affairs_articles`, `current_affairs_paragraphs`, `current_affairs_takeaways`, `current_affairs_exam_relevance` — bilingual `title`/`tamil_title`, `summary`/`tamil_summary`, `topic CHECK`.

### Domain D — Question Bank & PDF Import Pipeline (Planned `V5`)

- `pdf_import_jobs` — `file_name`, `storage_object_key` (never user-supplied path!), `file_size_mb`, `total_pages`, `processed_pages`, `examination_id FK`, `subject`, `language`, `copyright_acknowledged`, `status CHECK('uploading','extracting','ready_for_verification','failed','cancelled','completed')`, `error_message`, `uploaded_by_user_id FK`.
- `pdf_import_job_ocr_pages` — `PK(job_id, page_number)`.
- `pdf_import_extracted_questions` — `correct_option_id CHAR(36) NULL` (**always NULL on initial extraction; manual admin verification required**), `verification_status CHECK`, `duplicate_similarity_percent`, `extraction_warning`, `promoted_question_id FK NULL` (prevents duplicate re-import).
- `pdf_import_extracted_options` — ordered A–E options in English & Tamil.
- `questions` — `examination_id FK`, `subject`, `topic`, `difficulty CHECK`, `language CHECK`, `source CHECK('manual','pdf_import','question_bank')`, `pdf_import_job_id FK NULL`, `source_page_number`, `text_en`, `text_ta`, `correct_option_id CHAR(36) NULL`, `explanation_en`, `explanation_ta`, `marks DECIMAL(6,2)`, `negative_marks DECIMAL(6,2)`, `verification_status CHECK`, `duplicate_similarity_percent`, `extraction_warning`, `is_archived`, plus DB check / transactional service rule enforcing `verification_status <> 'verified' OR correct_option_id IS NOT NULL`.
- `question_options` — `id PK`, `question_id FK CASCADE`, `option_order`, `label`, `text_en`, `text_ta`. Foreign key constraint between `questions.correct_option_id` and `question_options.id` (verified in same transaction via composite FK `(id, correct_option_id)` or service-layer check).
- `question_media_attachments` — `type CHECK('image','diagram','math','table')`, `label`, `content`, `table_data_json JSON`.

### Domain E — Mock Tests, Immutable Versions, CBT Attempts, Results & Issue Reports (Planned `V6` & `V7`)

- `mock_tests` — `slug UQ`, `title`, `tamil_title`, `description`, `examination_id FK`, `subject`, `topic`, `difficulty`, `language`, `test_type CHECK`, `active_version_id CHAR(36) NULL`, `published_version_id CHAR(36) NULL`, `editorial_status`, `is_featured`. Separating `active_version_id` (latest editable draft) from `published_version_id` (live learner version) guarantees public traffic continues seeing `v2.1` while admins draft `v2.2`.
- `test_versions` — `mock_test_id FK`, `version_number` (`UQ(mock_test_id, version_number)`), `editorial_status`, `is_locked_by_attempts`, `attempt_count`, `duration_minutes`, `timed_mode_supported`, `untimed_mode_supported`, `marks_per_correct DECIMAL(6,2)`, `negative_mark_per_wrong DECIMAL(6,2)`, `shuffle_questions`, `shuffle_options`, `allow_reattempt`, `allow_answer_review`, `scheduled_publish_at`, `availability_start`, `availability_end`, `published_at`.
- `test_version_sections` — ordered sections per version.
- `test_version_section_questions` — `PK(section_id, question_id)`, `question_order`.
- `test_attempts` — `mock_test_id FK`, `test_version_id FK` (immutable once created), `learner_user_id FK NULL` (supports anonymous public attempts via signed attempt session token OR authenticated learners), `mode CHECK('timed','untimed')`, `language`, `started_at`, `deadline_at`, `submitted_at`, `submission_reason CHECK('manual','timeout')`.
- `attempt_question_orders` — `PK(attempt_id, position)`, `question_id FK`.
- `attempt_responses` — `PK(attempt_id, question_id)`, `selected_option_id NULL`, `visit_status CHECK`, `time_spent_seconds`.
- `attempt_response_option_orders` — `PK(attempt_id, question_id, position)`, `option_id`.
- `test_results` — `attempt_id PK/FK`, authoritative server-computed `total_questions`, `correct_count`, `incorrect_count`, `unattempted_count`, `negative_marks_deducted`, `final_score`, `max_marks`, `accuracy_percent`, `time_taken_seconds`, `completed_at`.
- `result_section_performances`, `result_subject_performances`, `result_weak_subjects`, `result_reviewed_questions` (persists option ordering, `selected_option_id`, `correct_option_id`, `marks_earned`, `outcome` snapshot so historical reviews remain accurate even if questions are later edited in newer versions).
- `question_issue_reports` — `question_id FK`, `mock_test_id FK`, `test_version_id FK`, `issue_category CHECK`, `details`, `reported_at`, `status CHECK('open','in_review','resolved','dismissed')`, `resolution_note`, `resolved_by_user_id FK NULL`.

### Domain F — Governance, SEO, Ads, Settings & Contact Enquiries (Planned `V8`)

- `seo_metadata` — `page_id UQ`, `slug`, `page_label`, `meta_title`, `meta_description`, `canonical_path`, `og_title`, `og_description`, `allow_indexing`.
- `advertisement_placements` — `id VARCHAR(64) PK` (the 11 named `AdPlacementId` values), `label`, `page_group`, `format_label`, `enabled`, `desktop_enabled`, `mobile_enabled`, `sponsor_label`.
- `website_settings` — singleton row (`id = 'default'`, `CHECK (id = 'default')`) storing `site_name`, `tagline`, `tamil_tagline`, `support_email`, `editorial_desk_email`, `city_location`, `default_theme CHECK('light','dark','system')`, homepage toggles, and maintenance notice settings.
- `contact_enquiries` — persists `/contact` form submissions (`full_name`, `email`, `topic CHECK`, `message`, `status`, `created_at`).

---

## Critical Data Integrity & Security Invariants

1. **Answer Key Protection During Active Attempts**:
   - The database stores `questions.correct_option_id`, `explanation_en`, and `explanation_ta` exclusively for admin endpoints and server-side evaluation.
   - Public attempt DTOs (`PublicQuestionPayload`) **never** project `correct_option_id`, `explanation_en`, or `explanation_ta`.
   - `test_results` and `result_reviewed_questions` are only returned **after** `test_attempts.submitted_at IS NOT NULL` (and when `test_versions.allow_answer_review = 1`).
2. **Mock-Test Version Locking & Transactions**:
   - When the first attempt starts/submits on a `test_versions` row, a single `@Transactional` operation locks the row (`SELECT ... FOR UPDATE`), sets `is_locked_by_attempts = 1`, and increments `attempt_count`.
   - Admin update endpoints reject in-place mutations on any version where `is_locked_by_attempts = 1` with HTTP `409 Conflict`, directing clients to `POST /api/v1/admin/mock-tests/{id}/revisions`.
3. **Publication Validation Gate**:
   - Publishing a mock test version runs inside `@Transactional` and enforces all `validateMockTestForPublication()` rules server-side: non-empty title/slug, >= 1 question, valid mode/duration/marks, zero missing `correct_option_id`, zero active `extraction_warning`, zero unresolved duplicate warnings >= 75%, and all linked questions marked `verified`.
4. **Manual Verification of PDF-Extracted Questions**:
   - Promotion from `pdf_import_extracted_questions` to `questions` uses a transaction checking `correct_option_id IS NOT NULL`, `verification_status = 'verified'`, and `promoted_question_id IS NULL` (idempotent guard against duplicate re-imports).
5. **Tamil & Bilingual Indexing**:
   - All text fields use `utf8mb4_unicode_ci`. Consider MySQL `FULLTEXT` indexes on `(title, summary)` for `/api/v1/public/search` in Phase 3, paired with `LIKE` prefix fallback for Tamil compound words.
