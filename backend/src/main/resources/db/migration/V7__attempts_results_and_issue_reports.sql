-- =============================================================================
-- ExamThala — Flyway Migration V7: Anonymous Attempts, Results & Issue Reports
--
-- Notes:
--   - Anonymous learner attempts use SHA-256 hashed CSPRNG attempt tokens only.
--   - Server-authoritative deadlines, ordering, responses, and result snapshots.
--   - Zero fabricated attempts, results, or issue reports.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Anonymous CBT Attempts
-- -----------------------------------------------------------------------------
CREATE TABLE test_attempts (
    id CHAR(36) NOT NULL,
    mock_test_id CHAR(36) NOT NULL,
    test_version_id CHAR(36) NOT NULL,
    attempt_token_hash CHAR(64) NOT NULL,
    mode VARCHAR(16) NOT NULL,
    language VARCHAR(16) NOT NULL,
    started_at DATETIME(3) NOT NULL,
    deadline_at DATETIME(3) NULL,
    submitted_at DATETIME(3) NULL,
    submission_reason VARCHAR(16) NULL,
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uq_test_attempts_token_hash UNIQUE (attempt_token_hash),
    CONSTRAINT fk_test_attempts_mock_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests (id),
    CONSTRAINT fk_test_attempts_version FOREIGN KEY (test_version_id) REFERENCES test_versions (id),
    CONSTRAINT chk_test_attempts_mode CHECK (mode IN ('timed', 'untimed')),
    CONSTRAINT chk_test_attempts_language CHECK (language IN ('en', 'ta', 'bilingual')),
    CONSTRAINT chk_test_attempts_reason CHECK (submission_reason IS NULL OR submission_reason IN ('manual', 'timeout')),
    KEY idx_test_attempts_timeout_sweep (mode, submitted_at, deadline_at),
    KEY idx_test_attempts_test_version (mock_test_id, test_version_id, submitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attempt_question_orders (
    id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    section_id CHAR(36) NOT NULL,
    question_order INT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_aqo_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts (id) ON DELETE CASCADE,
    CONSTRAINT uq_aqo_order UNIQUE (attempt_id, question_order),
    CONSTRAINT uq_aqo_question UNIQUE (attempt_id, question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attempt_responses (
    id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    selected_option_id CHAR(36) NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'not_visited',
    time_spent_seconds INT NOT NULL DEFAULT 0,
    option_order_json JSON NOT NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_attempt_responses_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts (id) ON DELETE CASCADE,
    CONSTRAINT uq_attempt_responses_pair UNIQUE (attempt_id, question_id),
    CONSTRAINT chk_attempt_responses_status CHECK (status IN ('not_visited', 'not_answered', 'answered', 'marked_for_review', 'answered_and_marked')),
    CONSTRAINT chk_attempt_responses_time CHECK (time_spent_seconds >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Server-Authoritative Test Results
-- -----------------------------------------------------------------------------
CREATE TABLE test_results (
    attempt_id CHAR(36) NOT NULL,
    mock_test_id CHAR(36) NOT NULL,
    test_version_id CHAR(36) NOT NULL,
    mode VARCHAR(16) NOT NULL,
    completed_at DATETIME(3) NOT NULL,
    time_taken_seconds INT NOT NULL,
    total_questions INT NOT NULL,
    correct_count INT NOT NULL,
    incorrect_count INT NOT NULL,
    unattempted_count INT NOT NULL,
    negative_marks_deducted DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    final_score DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    max_marks DECIMAL(8,2) NOT NULL DEFAULT 0.00,
    accuracy_percent DECIMAL(5,1) NOT NULL DEFAULT 0.0,
    PRIMARY KEY (attempt_id),
    CONSTRAINT fk_test_results_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts (id),
    CONSTRAINT fk_test_results_mock_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests (id),
    CONSTRAINT fk_test_results_version FOREIGN KEY (test_version_id) REFERENCES test_versions (id),
    CONSTRAINT chk_test_results_mode CHECK (mode IN ('timed', 'untimed')),
    KEY idx_test_results_test_version (mock_test_id, test_version_id, completed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE result_section_performances (
    id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NOT NULL,
    section_id CHAR(36) NOT NULL,
    section_title VARCHAR(200) NOT NULL,
    section_order INT NOT NULL,
    total_questions INT NOT NULL,
    correct_count INT NOT NULL,
    incorrect_count INT NOT NULL,
    unattempted_count INT NOT NULL,
    accuracy_percent DECIMAL(5,1) NOT NULL,
    score DECIMAL(8,2) NOT NULL,
    max_marks DECIMAL(8,2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_rsp_result FOREIGN KEY (attempt_id) REFERENCES test_results (attempt_id) ON DELETE CASCADE,
    KEY idx_rsp_attempt (attempt_id, section_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE result_subject_performances (
    id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    total_questions INT NOT NULL,
    correct_count INT NOT NULL,
    incorrect_count INT NOT NULL,
    unattempted_count INT NOT NULL,
    accuracy_percent DECIMAL(5,1) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_rsubp_result FOREIGN KEY (attempt_id) REFERENCES test_results (attempt_id) ON DELETE CASCADE,
    KEY idx_rsubp_subject (subject)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE result_weak_subjects (
    id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    item_order INT NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_rws_result FOREIGN KEY (attempt_id) REFERENCES test_results (attempt_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE result_reviewed_questions (
    id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    question_number INT NOT NULL,
    section_id CHAR(36) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    topic VARCHAR(200) NOT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    options_json JSON NOT NULL,
    selected_option_id CHAR(36) NULL,
    correct_option_id CHAR(36) NOT NULL,
    explanation_en TEXT NULL,
    explanation_ta TEXT NULL,
    marks_earned DECIMAL(6,2) NOT NULL,
    outcome VARCHAR(16) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_rrq_result FOREIGN KEY (attempt_id) REFERENCES test_results (attempt_id) ON DELETE CASCADE,
    CONSTRAINT chk_rrq_outcome CHECK (outcome IN ('correct', 'incorrect', 'unattempted')),
    CONSTRAINT uq_rrq_number UNIQUE (attempt_id, question_number),
    KEY idx_rrq_question_outcome (question_id, outcome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Learner Question Issue Reports
-- -----------------------------------------------------------------------------
CREATE TABLE question_issue_reports (
    id CHAR(36) NOT NULL,
    question_id CHAR(36) NOT NULL,
    mock_test_id CHAR(36) NOT NULL,
    test_version_id CHAR(36) NOT NULL,
    attempt_id CHAR(36) NULL,
    issue_category VARCHAR(64) NOT NULL,
    details VARCHAR(500) NOT NULL,
    reported_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    status VARCHAR(16) NOT NULL DEFAULT 'open',
    resolution_note VARCHAR(500) NULL,
    resolved_by_user_id CHAR(36) NULL,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_qir_mock_test FOREIGN KEY (mock_test_id) REFERENCES mock_tests (id),
    CONSTRAINT fk_qir_version FOREIGN KEY (test_version_id) REFERENCES test_versions (id),
    CONSTRAINT fk_qir_attempt FOREIGN KEY (attempt_id) REFERENCES test_attempts (id) ON DELETE SET NULL,
    CONSTRAINT fk_qir_resolved_by FOREIGN KEY (resolved_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_qir_category CHECK (issue_category IN (
        'Incorrect question',
        'Incorrect answer key',
        'Missing or incorrect options',
        'Translation error',
        'Missing image or diagram',
        'Other issue'
    )),
    CONSTRAINT chk_qir_status CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
    KEY idx_qir_status_reported (status, reported_at),
    KEY idx_qir_question (question_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
