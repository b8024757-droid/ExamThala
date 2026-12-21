-- =============================================================================
-- ExamThala — Flyway Migration V4: Syllabus & Examination Patterns
-- Target Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
--
-- Notes:
--   - Preserves V1, V2, and V3 unchanged (sequential migration numbering).
--   - Supports full English and Tamil Unicode content (utf8mb4).
--   - Zero fabricated examination content or seed records.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Syllabi
-- -----------------------------------------------------------------------------
CREATE TABLE syllabi (
    id                 CHAR(36)     NOT NULL,
    slug               VARCHAR(180) NOT NULL,
    examination_id     CHAR(36)     NOT NULL,
    title              VARCHAR(260) NOT NULL,
    stage              VARCHAR(24)  NOT NULL,
    language           VARCHAR(16)  NOT NULL,
    overview           TEXT         NOT NULL,
    editorial_status   VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id CHAR(36)     NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_syllabi PRIMARY KEY (id),
    CONSTRAINT uq_syllabi_slug UNIQUE (slug),
    CONSTRAINT fk_syllabi_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_syllabi_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_syllabi_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_syllabi_stage CHECK (
        stage IN ('prelims', 'mains', 'tier_1', 'tier_2', 'single_stage')
    ),
    CONSTRAINT chk_syllabi_language CHECK (
        language IN ('en', 'ta', 'bilingual')
    ),
    CONSTRAINT chk_syllabi_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_syllabi_exam_status (examination_id, editorial_status),
    INDEX idx_syllabi_status_stage_lang (editorial_status, stage, language)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE syllabus_units (
    id             CHAR(36)     NOT NULL,
    syllabus_id    CHAR(36)     NOT NULL,
    unit_order     INT          NOT NULL,
    unit_number    VARCHAR(40)  NOT NULL,
    title          VARCHAR(260) NOT NULL,
    tamil_title    VARCHAR(360) NULL,
    weightage_hint VARCHAR(160) NOT NULL,
    CONSTRAINT pk_syllabus_units PRIMARY KEY (id),
    CONSTRAINT uq_syllabus_unit_order UNIQUE (syllabus_id, unit_order),
    CONSTRAINT fk_syllabus_units_syllabus
        FOREIGN KEY (syllabus_id) REFERENCES syllabi (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE syllabus_unit_topics (
    id          CHAR(36)     NOT NULL,
    unit_id     CHAR(36)     NOT NULL,
    topic_order INT          NOT NULL,
    topic_text  VARCHAR(500) NOT NULL,
    CONSTRAINT pk_syllabus_unit_topics PRIMARY KEY (id),
    CONSTRAINT uq_syllabus_unit_topic_order UNIQUE (unit_id, topic_order),
    CONSTRAINT fk_syllabus_unit_topics_unit
        FOREIGN KEY (unit_id) REFERENCES syllabus_units (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Examination Patterns
-- -----------------------------------------------------------------------------
CREATE TABLE exam_patterns (
    id                 CHAR(36)     NOT NULL,
    examination_id     CHAR(36)     NOT NULL,
    title              VARCHAR(260) NOT NULL,
    stage              VARCHAR(80)  NOT NULL,
    qualifying_notes   TEXT         NOT NULL,
    editorial_status   VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id CHAR(36)     NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_exam_patterns PRIMARY KEY (id),
    CONSTRAINT fk_exam_patterns_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_exam_patterns_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_exam_patterns_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_exam_patterns_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_exam_patterns_exam_status (examination_id, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE exam_pattern_papers (
    id               CHAR(36)     NOT NULL,
    exam_pattern_id  CHAR(36)     NOT NULL,
    paper_order      INT          NOT NULL,
    paper_name       VARCHAR(180) NOT NULL,
    subjects         VARCHAR(500) NOT NULL,
    question_count   INT          NOT NULL,
    max_marks        INT          NOT NULL,
    duration_minutes INT          NOT NULL,
    negative_marking VARCHAR(160) NOT NULL,
    CONSTRAINT pk_exam_pattern_papers PRIMARY KEY (id),
    CONSTRAINT uq_exam_pattern_paper_order UNIQUE (exam_pattern_id, paper_order),
    CONSTRAINT fk_exam_pattern_papers_pattern
        FOREIGN KEY (exam_pattern_id) REFERENCES exam_patterns (id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT chk_exam_pattern_paper_questions CHECK (question_count > 0),
    CONSTRAINT chk_exam_pattern_paper_marks CHECK (max_marks > 0),
    CONSTRAINT chk_exam_pattern_paper_duration CHECK (duration_minutes > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
