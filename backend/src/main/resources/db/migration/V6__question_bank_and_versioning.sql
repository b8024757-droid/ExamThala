-- =============================================================================
-- ExamThala — Flyway Migration V6: Question Bank, Mock Tests, Versioning & Snapshots
--
-- Notes:
--   - InnoDB + utf8mb4 for full English & Tamil Unicode support.
--   - Preserves V1–V5 completely unchanged.
--   - Zero fabricated seed questions or mock tests.
--   - Stores immutable question/option snapshots when a test version is published
--     so subsequent question-bank edits never alter published tests or results.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Question Bank
-- -----------------------------------------------------------------------------
CREATE TABLE questions (
    id CHAR(36) NOT NULL,
    examination_id CHAR(36) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    topic VARCHAR(200) NOT NULL,
    difficulty VARCHAR(16) NOT NULL,
    language VARCHAR(16) NOT NULL,
    source VARCHAR(24) NOT NULL,
    pdf_import_job_id CHAR(36) NULL,
    source_page_number INT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    correct_option_id CHAR(36) NULL,
    explanation_en TEXT NULL,
    explanation_ta TEXT NULL,
    marks DECIMAL(6,2) NOT NULL DEFAULT 1.00,
    negative_marks DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    media_type VARCHAR(16) NULL,
    media_label VARCHAR(240) NULL,
    media_content TEXT NULL,
    media_table_headers_json JSON NULL,
    media_table_rows_json JSON NULL,
    verification_status VARCHAR(24) NOT NULL DEFAULT 'needs_review',
    duplicate_similarity_percent DECIMAL(5,2) NULL,
    extraction_warning VARCHAR(500) NULL,
    is_archived TINYINT(1) NOT NULL DEFAULT 0,
    created_by_user_id CHAR(36) NULL,
    updated_by_user_id CHAR(36) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_questions_exam FOREIGN KEY (examination_id) REFERENCES examinations (id),
    CONSTRAINT fk_questions_created_by FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_questions_updated_by FOREIGN KEY (updated_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_questions_difficulty CHECK (difficulty IN ('easy', 'moderate', 'hard')),
    CONSTRAINT chk_questions_language CHECK (language IN ('en', 'ta', 'bilingual')),
    CONSTRAINT chk_questions_source CHECK (source IN ('manual', 'pdf_import', 'question_bank')),
    CONSTRAINT chk_questions_verification CHECK (verification_status IN ('verified', 'missing_answer', 'needs_review', 'extraction_error')),
    CONSTRAINT chk_questions_verified_has_answer CHECK (verification_status <> 'verified' OR correct_option_id IS NOT NULL),
    CONSTRAINT chk_questions_marks_positive CHECK (marks > 0),
    CONSTRAINT chk_questions_negative_non_negative CHECK (negative_marks >= 0),
    CONSTRAINT chk_questions_media_type CHECK (media_type IS NULL OR media_type IN ('image', 'diagram', 'math', 'table')),
    CONSTRAINT chk_questions_dup_pct CHECK (duplicate_similarity_percent IS NULL OR (duplicate_similarity_percent >= 0 AND duplicate_similarity_percent <= 100)),
    KEY idx_questions_exam_verif (examination_id, verification_status, is_archived),
    KEY idx_questions_subject_topic (subject, topic),
    KEY idx_questions_source_status (source, verification_status),
    KEY idx_questions_updated_at (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE question_options (
    id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    option_order INT NOT NULL,
    label VARCHAR(8) NOT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_question_options_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE,
    CONSTRAINT uq_question_options_order UNIQUE (question_id, option_order),
    CONSTRAINT chk_question_options_order CHECK (option_order >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Mock Tests & Versions
-- -----------------------------------------------------------------------------
CREATE TABLE mock_tests (
    id CHAR(36) NOT NULL,
    slug VARCHAR(180) NOT NULL,
    title VARCHAR(320) NOT NULL,
    tamil_title VARCHAR(400) NULL,
    description TEXT NOT NULL,
    examination_id CHAR(36) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    topic VARCHAR(200) NOT NULL,
    difficulty VARCHAR(16) NOT NULL,
    language VARCHAR(16) NOT NULL,
    test_type VARCHAR(32) NOT NULL,
    active_version_id CHAR(36) NULL,
    published_version_id CHAR(36) NULL,
    editorial_status VARCHAR(24) NOT NULL DEFAULT 'draft',
    featured TINYINT(1) NOT NULL DEFAULT 0,
    created_by_user_id CHAR(36) NULL,
    updated_by_user_id CHAR(36) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uq_mock_tests_slug UNIQUE (slug),
    CONSTRAINT fk_mock_tests_exam FOREIGN KEY (examination_id) REFERENCES examinations (id),
    CONSTRAINT fk_mock_tests_created_by FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_mock_tests_updated_by FOREIGN KEY (updated_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_mock_tests_difficulty CHECK (difficulty IN ('easy', 'moderate', 'hard')),
    CONSTRAINT chk_mock_tests_language CHECK (language IN ('en', 'ta', 'bilingual')),
    CONSTRAINT chk_mock_tests_type CHECK (test_type IN ('full_length', 'subject_wise', 'topic_wise', 'previous_year', 'daily_practice', 'current_affairs_quiz', 'weekly_test')),
    CONSTRAINT chk_mock_tests_editorial_status CHECK (editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')),
    KEY idx_mock_tests_exam_status (examination_id, editorial_status),
    KEY idx_mock_tests_type_status (test_type, editorial_status),
    KEY idx_mock_tests_featured (featured, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE test_versions (
    id CHAR(36) NOT NULL,
    mock_test_id CHAR(36) NOT NULL,
    version_number VARCHAR(24) NOT NULL,
    editorial_status VARCHAR(24) NOT NULL DEFAULT 'draft',
    is_locked_by_attempts TINYINT(1) NOT NULL DEFAULT 0,
    attempt_count INT NOT NULL DEFAULT 0,
    lock_version BIGINT NOT NULL DEFAULT 0,
    duration_minutes INT NOT NULL DEFAULT 30,
    timed_mode_supported TINYINT(1) NOT NULL DEFAULT 1,
    untimed_mode_supported TINYINT(1) NOT NULL DEFAULT 1,
    marks_per_correct DECIMAL(6,2) NOT NULL DEFAULT 1.00,
    negative_mark_per_wrong DECIMAL(6,2) NOT NULL DEFAULT 0.00,
    shuffle_questions TINYINT(1) NOT NULL DEFAULT 1,
    shuffle_options TINYINT(1) NOT NULL DEFAULT 1,
    allow_reattempt TINYINT(1) NOT NULL DEFAULT 1,
    allow_answer_review TINYINT(1) NOT NULL DEFAULT 1,
    scheduled_publish_at DATETIME(3) NULL,
    availability_start DATETIME(3) NULL,
    availability_end DATETIME(3) NULL,
    published_at DATETIME(3) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_test_versions_mock_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests (id) ON DELETE CASCADE,
    CONSTRAINT uq_test_versions_number UNIQUE (mock_test_id, version_number),
    CONSTRAINT chk_test_versions_editorial CHECK (editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')),
    CONSTRAINT chk_test_versions_attempt_count CHECK (attempt_count >= 0),
    CONSTRAINT chk_test_versions_duration CHECK (duration_minutes >= 0),
    CONSTRAINT chk_test_versions_marks_pos CHECK (marks_per_correct > 0),
    CONSTRAINT chk_test_versions_neg_non_neg CHECK (negative_mark_per_wrong >= 0),
    CONSTRAINT chk_test_versions_availability CHECK (availability_end IS NULL OR availability_start IS NULL OR availability_end >= availability_start),
    KEY idx_test_versions_mock_status (mock_test_id, editorial_status),
    KEY idx_test_versions_schedule (scheduled_publish_at, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE test_version_sections (
    id CHAR(36) NOT NULL,
    test_version_id CHAR(36) NOT NULL,
    section_order INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_test_sections_version FOREIGN KEY (test_version_id) REFERENCES test_versions (id) ON DELETE CASCADE,
    CONSTRAINT uq_test_sections_order UNIQUE (test_version_id, section_order),
    CONSTRAINT chk_test_sections_order CHECK (section_order >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE test_version_section_questions (
    id CHAR(36) NOT NULL,
    section_id CHAR(36) NOT NULL,
    test_version_id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    question_order INT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_tvsq_section FOREIGN KEY (section_id) REFERENCES test_version_sections (id) ON DELETE CASCADE,
    CONSTRAINT fk_tvsq_version FOREIGN KEY (test_version_id) REFERENCES test_versions (id) ON DELETE CASCADE,
    CONSTRAINT fk_tvsq_question FOREIGN KEY (question_id) REFERENCES questions (id),
    CONSTRAINT uq_tvsq_order UNIQUE (section_id, question_order),
    CONSTRAINT uq_tvsq_version_question UNIQUE (test_version_id, question_id),
    CONSTRAINT chk_tvsq_order CHECK (question_order >= 1),
    KEY idx_tvsq_question (question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Immutable Snapshots for Published Versions
-- -----------------------------------------------------------------------------
CREATE TABLE test_version_question_snapshots (
    id CHAR(36) NOT NULL,
    test_version_id CHAR(36) NOT NULL,
    section_id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    question_order INT NOT NULL,
    subject VARCHAR(160) NOT NULL,
    topic VARCHAR(200) NOT NULL,
    difficulty VARCHAR(16) NOT NULL,
    language VARCHAR(16) NOT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    correct_option_id CHAR(36) NOT NULL,
    explanation_en TEXT NULL,
    explanation_ta TEXT NULL,
    marks DECIMAL(6,2) NOT NULL,
    negative_marks DECIMAL(6,2) NOT NULL,
    media_type VARCHAR(16) NULL,
    media_label VARCHAR(240) NULL,
    media_content TEXT NULL,
    media_table_headers_json JSON NULL,
    media_table_rows_json JSON NULL,
    snapshotted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_tvqs_version FOREIGN KEY (test_version_id) REFERENCES test_versions (id) ON DELETE CASCADE,
    CONSTRAINT fk_tvqs_section FOREIGN KEY (section_id) REFERENCES test_version_sections (id) ON DELETE CASCADE,
    CONSTRAINT uq_tvqs_version_question UNIQUE (test_version_id, question_id),
    CONSTRAINT uq_tvqs_version_order UNIQUE (test_version_id, section_id, question_order),
    KEY idx_tvqs_version_section (test_version_id, section_id, question_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE test_version_option_snapshots (
    id CHAR(36) NOT NULL,
    question_snapshot_id CHAR(36) NOT NULL,
    original_option_id CHAR(36) NOT NULL,
    option_order INT NOT NULL,
    label VARCHAR(8) NOT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_tvos_qsnapshot FOREIGN KEY (question_snapshot_id) REFERENCES test_version_question_snapshots (id) ON DELETE CASCADE,
    CONSTRAINT uq_tvos_order UNIQUE (question_snapshot_id, option_order),
    CONSTRAINT uq_tvos_original_opt UNIQUE (question_snapshot_id, original_option_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
