-- =============================================================================
-- ExamThala — Flyway Migration V8: PDF Question Import, OCR Tracking & Review
--
-- Notes:
--   - InnoDB + utf8mb4 for full English & Tamil Unicode support.
--   - Preserves V1–V7 completely unchanged.
--   - Zero fabricated seed jobs or extracted questions.
--   - Enforces correct_option_id IS NOT NULL before verification_status = 'verified'.
--   - Uses promoted_question_id UNIQUE as an idempotency guard against duplicate imports.
-- =============================================================================

CREATE TABLE pdf_import_jobs (
    id CHAR(36) NOT NULL,
    examination_id CHAR(36) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    language VARCHAR(16) NOT NULL,
    original_file_name VARCHAR(255) NOT NULL,
    sanitized_file_name VARCHAR(255) NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    file_size_mb DECIMAL(8,2) NOT NULL,
    sha256_checksum CHAR(64) NOT NULL,
    content_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    total_pages INT NOT NULL DEFAULT 0,
    processed_pages INT NOT NULL DEFAULT 0,
    ocr_attempted TINYINT(1) NOT NULL DEFAULT 0,
    ocr_available TINYINT(1) NOT NULL DEFAULT 0,
    copyright_acknowledged TINYINT(1) NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'uploading',
    error_message VARCHAR(1000) NULL,
    retry_count INT NOT NULL DEFAULT 0,
    cancel_requested TINYINT(1) NOT NULL DEFAULT 0,
    last_heartbeat_at DATETIME(3) NULL,
    completed_at DATETIME(3) NULL,
    file_purged_at DATETIME(3) NULL,
    lock_version BIGINT NOT NULL DEFAULT 0,
    created_by_user_id CHAR(36) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uq_pdf_import_jobs_storage_key UNIQUE (storage_key),
    CONSTRAINT fk_pdf_jobs_exam FOREIGN KEY (examination_id) REFERENCES examinations (id),
    CONSTRAINT fk_pdf_jobs_created_by FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_pdf_jobs_language CHECK (language IN ('en', 'ta', 'bilingual')),
    CONSTRAINT chk_pdf_jobs_status CHECK (status IN ('uploading', 'extracting', 'ready_for_verification', 'failed', 'cancelled', 'completed')),
    CONSTRAINT chk_pdf_jobs_size_positive CHECK (file_size_bytes > 0),
    CONSTRAINT chk_pdf_jobs_pages_non_neg CHECK (total_pages >= 0 AND processed_pages >= 0 AND processed_pages <= GREATEST(total_pages, processed_pages)),
    CONSTRAINT chk_pdf_jobs_retry_non_neg CHECK (retry_count >= 0),
    CONSTRAINT chk_pdf_jobs_copyright_ack CHECK (copyright_acknowledged = 1),
    KEY idx_pdf_jobs_status_updated (status, updated_at),
    KEY idx_pdf_jobs_exam_status (examination_id, status),
    KEY idx_pdf_jobs_checksum (sha256_checksum),
    KEY idx_pdf_jobs_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pdf_import_job_ocr_pages (
    id CHAR(36) NOT NULL,
    job_id CHAR(36) NOT NULL,
    page_number INT NOT NULL,
    ocr_status VARCHAR(24) NOT NULL,
    note VARCHAR(500) NULL,
    processed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT fk_pdf_ocr_pages_job FOREIGN KEY (job_id) REFERENCES pdf_import_jobs (id) ON DELETE CASCADE,
    CONSTRAINT uq_pdf_ocr_job_page UNIQUE (job_id, page_number),
    CONSTRAINT chk_pdf_ocr_page_num CHECK (page_number >= 1),
    CONSTRAINT chk_pdf_ocr_status CHECK (ocr_status IN ('pending', 'completed', 'unavailable', 'failed', 'skipped')),
    KEY idx_pdf_ocr_job_status (job_id, ocr_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pdf_import_extracted_questions (
    id CHAR(36) NOT NULL,
    job_id CHAR(36) NOT NULL,
    source_page_number INT NOT NULL,
    question_number_in_paper INT NOT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    correct_option_id CHAR(36) NULL,
    subject VARCHAR(160) NOT NULL,
    topic VARCHAR(200) NOT NULL,
    difficulty VARCHAR(16) NOT NULL DEFAULT 'moderate',
    explanation_en TEXT NULL,
    explanation_ta TEXT NULL,
    verification_status VARCHAR(24) NOT NULL DEFAULT 'missing_answer',
    duplicate_similarity_percent DECIMAL(5,2) NULL,
    duplicate_matched_question_id CHAR(36) NULL,
    extraction_warning VARCHAR(500) NULL,
    promoted_question_id CHAR(36) NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    CONSTRAINT uq_pdf_ext_q_promoted UNIQUE (promoted_question_id),
    CONSTRAINT fk_pdf_ext_q_job FOREIGN KEY (job_id) REFERENCES pdf_import_jobs (id) ON DELETE CASCADE,
    CONSTRAINT fk_pdf_ext_q_promoted FOREIGN KEY (promoted_question_id) REFERENCES questions (id) ON DELETE SET NULL,
    CONSTRAINT chk_pdf_ext_q_page CHECK (source_page_number >= 1),
    CONSTRAINT chk_pdf_ext_q_num CHECK (question_number_in_paper >= 1),
    CONSTRAINT chk_pdf_ext_q_difficulty CHECK (difficulty IN ('easy', 'moderate', 'hard')),
    CONSTRAINT chk_pdf_ext_q_verif CHECK (verification_status IN ('verified', 'missing_answer', 'needs_review', 'extraction_error')),
    CONSTRAINT chk_pdf_ext_q_verified_has_answer CHECK (verification_status <> 'verified' OR correct_option_id IS NOT NULL),
    CONSTRAINT chk_pdf_ext_q_dup_pct CHECK (duplicate_similarity_percent IS NULL OR (duplicate_similarity_percent >= 0 AND duplicate_similarity_percent <= 100)),
    KEY idx_pdf_ext_q_job_order (job_id, source_page_number, question_number_in_paper),
    KEY idx_pdf_ext_q_job_status (job_id, verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pdf_import_extracted_options (
    id CHAR(36) NOT NULL,
    extracted_question_id CHAR(36) NOT NULL,
    option_order INT NOT NULL,
    label VARCHAR(8) NOT NULL,
    text_en TEXT NOT NULL,
    text_ta TEXT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_pdf_ext_opt_q FOREIGN KEY (extracted_question_id) REFERENCES pdf_import_extracted_questions (id) ON DELETE CASCADE,
    CONSTRAINT uq_pdf_ext_opt_order UNIQUE (extracted_question_id, option_order),
    CONSTRAINT chk_pdf_ext_opt_order CHECK (option_order >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
