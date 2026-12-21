-- =============================================================================
-- ExamThala — Flyway Migration V5: Learning Content, Current Affairs,
--                                  Editorial Reviews & Audit Logs
-- Target Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
--
-- Notes:
--   - Covers study_resources, preparation_roadmaps, preparation_strategies,
--     cutoff_records, current_affairs_articles, editorial_reviews, audit_logs
--   - Zero fabricated examination content or seed records
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Study Resources
-- -----------------------------------------------------------------------------
CREATE TABLE study_resources (
    id                 CHAR(36)     NOT NULL,
    slug               VARCHAR(180) NOT NULL,
    examination_id     CHAR(36)     NOT NULL,
    category_id        CHAR(36)     NOT NULL,
    title              VARCHAR(260) NOT NULL,
    tamil_title        VARCHAR(360) NULL,
    resource_type      VARCHAR(32)  NOT NULL,
    subject            VARCHAR(160) NOT NULL,
    language           VARCHAR(16)  NOT NULL,
    summary            TEXT         NOT NULL,
    page_count         INT          NULL,
    published_date     DATE         NOT NULL,
    editorial_status   VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id CHAR(36)     NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_study_resources PRIMARY KEY (id),
    CONSTRAINT uq_study_resources_slug UNIQUE (slug),
    CONSTRAINT fk_study_resources_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_study_resources_category
        FOREIGN KEY (category_id) REFERENCES categories (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_study_resources_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_study_resources_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_study_resources_type CHECK (
        resource_type IN ('syllabus_guide', 'textbook_notes', 'pyq_archive', 'formula_sheet', 'bilingual_glossary')
    ),
    CONSTRAINT chk_study_resources_language CHECK (
        language IN ('en', 'ta', 'bilingual')
    ),
    CONSTRAINT chk_study_resources_pages CHECK (page_count IS NULL OR page_count > 0),
    CONSTRAINT chk_study_resources_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_study_resources_status_published (editorial_status, published_date),
    INDEX idx_study_resources_exam (examination_id),
    INDEX idx_study_resources_category (category_id),
    INDEX idx_study_resources_type_lang (editorial_status, resource_type, language)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE study_resource_highlights (
    id                CHAR(36)     NOT NULL,
    study_resource_id CHAR(36)     NOT NULL,
    highlight_order   INT          NOT NULL,
    highlight_text    VARCHAR(500) NOT NULL,
    CONSTRAINT pk_study_resource_highlights PRIMARY KEY (id),
    CONSTRAINT uq_study_resource_highlight_order UNIQUE (study_resource_id, highlight_order),
    CONSTRAINT fk_study_resource_highlights_res
        FOREIGN KEY (study_resource_id) REFERENCES study_resources (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Preparation Roadmaps
-- -----------------------------------------------------------------------------
CREATE TABLE preparation_roadmaps (
    id                   CHAR(36)     NOT NULL,
    slug                 VARCHAR(180) NOT NULL,
    examination_id       CHAR(36)     NOT NULL,
    title                VARCHAR(260) NOT NULL,
    total_duration_weeks INT          NOT NULL,
    target_audience      VARCHAR(240) NOT NULL,
    summary              TEXT         NOT NULL,
    editorial_status     VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id   CHAR(36)     NULL,
    updated_by_user_id   CHAR(36)     NULL,
    created_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_preparation_roadmaps PRIMARY KEY (id),
    CONSTRAINT uq_preparation_roadmaps_slug UNIQUE (slug),
    CONSTRAINT fk_roadmaps_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_roadmaps_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_roadmaps_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_roadmaps_weeks CHECK (total_duration_weeks > 0),
    CONSTRAINT chk_roadmaps_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_roadmaps_exam_status (examination_id, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roadmap_phases (
    id             CHAR(36)     NOT NULL,
    roadmap_id     CHAR(36)     NOT NULL,
    phase_order    INT          NOT NULL,
    phase_number   INT          NOT NULL,
    title          VARCHAR(240) NOT NULL,
    duration_label VARCHAR(120) NOT NULL,
    CONSTRAINT pk_roadmap_phases PRIMARY KEY (id),
    CONSTRAINT uq_roadmap_phase_order UNIQUE (roadmap_id, phase_order),
    CONSTRAINT fk_roadmap_phases_roadmap
        FOREIGN KEY (roadmap_id) REFERENCES preparation_roadmaps (id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT chk_roadmap_phase_number CHECK (phase_number > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roadmap_phase_objectives (
    id             CHAR(36)     NOT NULL,
    phase_id       CHAR(36)     NOT NULL,
    item_order     INT          NOT NULL,
    objective_text VARCHAR(500) NOT NULL,
    CONSTRAINT pk_roadmap_phase_objectives PRIMARY KEY (id),
    CONSTRAINT uq_roadmap_phase_obj_order UNIQUE (phase_id, item_order),
    CONSTRAINT fk_roadmap_phase_obj_phase
        FOREIGN KEY (phase_id) REFERENCES roadmap_phases (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE roadmap_phase_resources (
    id             CHAR(36)     NOT NULL,
    phase_id       CHAR(36)     NOT NULL,
    item_order     INT          NOT NULL,
    resource_label VARCHAR(300) NOT NULL,
    CONSTRAINT pk_roadmap_phase_resources PRIMARY KEY (id),
    CONSTRAINT uq_roadmap_phase_res_order UNIQUE (phase_id, item_order),
    CONSTRAINT fk_roadmap_phase_res_phase
        FOREIGN KEY (phase_id) REFERENCES roadmap_phases (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Preparation Strategies
-- -----------------------------------------------------------------------------
CREATE TABLE preparation_strategies (
    id                 CHAR(36)     NOT NULL,
    slug               VARCHAR(180) NOT NULL,
    examination_id     CHAR(36)     NOT NULL,
    title              VARCHAR(260) NOT NULL,
    focus_area         VARCHAR(200) NOT NULL,
    summary            TEXT         NOT NULL,
    editorial_status   VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id CHAR(36)     NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_preparation_strategies PRIMARY KEY (id),
    CONSTRAINT uq_preparation_strategies_slug UNIQUE (slug),
    CONSTRAINT fk_strategies_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_strategies_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_strategies_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_strategies_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_strategies_exam_status (examination_id, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE strategy_tactics (
    id           CHAR(36)     NOT NULL,
    strategy_id  CHAR(36)     NOT NULL,
    tactic_order INT          NOT NULL,
    tactic_text  VARCHAR(500) NOT NULL,
    CONSTRAINT pk_strategy_tactics PRIMARY KEY (id),
    CONSTRAINT uq_strategy_tactic_order UNIQUE (strategy_id, tactic_order),
    CONSTRAINT fk_strategy_tactics_strategy
        FOREIGN KEY (strategy_id) REFERENCES preparation_strategies (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Cutoff Records
-- -----------------------------------------------------------------------------
CREATE TABLE cutoff_records (
    id                 CHAR(36)     NOT NULL,
    examination_id     CHAR(36)     NOT NULL,
    cycle_year         VARCHAR(16)  NOT NULL,
    stage              VARCHAR(80)  NOT NULL,
    category_label     VARCHAR(120) NOT NULL,
    cutoff_marks       DECIMAL(7,2) NOT NULL,
    max_marks          DECIMAL(7,2) NOT NULL,
    is_illustrative    TINYINT(1)   NOT NULL DEFAULT 0,
    notes              TEXT         NOT NULL,
    editorial_status   VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id CHAR(36)     NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_cutoff_records PRIMARY KEY (id),
    CONSTRAINT fk_cutoffs_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_cutoffs_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_cutoffs_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_cutoffs_marks CHECK (cutoff_marks >= 0 AND max_marks > 0 AND cutoff_marks <= max_marks),
    CONSTRAINT chk_cutoffs_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_cutoffs_exam_year_status (examination_id, cycle_year, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Current Affairs Articles (English + Tamil)
-- -----------------------------------------------------------------------------
CREATE TABLE current_affairs_articles (
    id                 CHAR(36)     NOT NULL,
    slug               VARCHAR(180) NOT NULL,
    title              VARCHAR(280) NOT NULL,
    tamil_title        VARCHAR(380) NULL,
    topic              VARCHAR(40)  NOT NULL,
    published_date     DATE         NOT NULL,
    read_time_minutes  INT          NOT NULL DEFAULT 4,
    summary            TEXT         NOT NULL,
    tamil_summary      TEXT         NULL,
    editorial_status   VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_by_user_id CHAR(36)     NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_current_affairs_articles PRIMARY KEY (id),
    CONSTRAINT uq_current_affairs_slug UNIQUE (slug),
    CONSTRAINT fk_current_affairs_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_current_affairs_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_current_affairs_topic CHECK (
        topic IN ('Economy', 'Polity', 'State Policy', 'Science & Tech', 'Environment', 'International')
    ),
    CONSTRAINT chk_current_affairs_read_time CHECK (read_time_minutes > 0 AND read_time_minutes <= 120),
    CONSTRAINT chk_current_affairs_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_current_affairs_status_date (editorial_status, published_date),
    INDEX idx_current_affairs_topic_status (topic, editorial_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE current_affairs_exam_relevance (
    id         CHAR(36)     NOT NULL,
    article_id CHAR(36)     NOT NULL,
    item_order INT          NOT NULL,
    exam_label VARCHAR(160) NOT NULL,
    CONSTRAINT pk_ca_exam_relevance PRIMARY KEY (id),
    CONSTRAINT uq_ca_exam_rel_order UNIQUE (article_id, item_order),
    CONSTRAINT fk_ca_exam_rel_article
        FOREIGN KEY (article_id) REFERENCES current_affairs_articles (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE current_affairs_paragraphs (
    id              CHAR(36) NOT NULL,
    article_id      CHAR(36) NOT NULL,
    paragraph_order INT      NOT NULL,
    body_text       TEXT     NOT NULL,
    CONSTRAINT pk_ca_paragraphs PRIMARY KEY (id),
    CONSTRAINT uq_ca_paragraph_order UNIQUE (article_id, paragraph_order),
    CONSTRAINT fk_ca_paragraphs_article
        FOREIGN KEY (article_id) REFERENCES current_affairs_articles (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE current_affairs_takeaways (
    id             CHAR(36)     NOT NULL,
    article_id     CHAR(36)     NOT NULL,
    takeaway_order INT          NOT NULL,
    takeaway_text  VARCHAR(500) NOT NULL,
    CONSTRAINT pk_ca_takeaways PRIMARY KEY (id),
    CONSTRAINT uq_ca_takeaway_order UNIQUE (article_id, takeaway_order),
    CONSTRAINT fk_ca_takeaways_article
        FOREIGN KEY (article_id) REFERENCES current_affairs_articles (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Editorial Review History (append-only)
-- -----------------------------------------------------------------------------
CREATE TABLE editorial_reviews (
    id               CHAR(36)     NOT NULL,
    entity_type      VARCHAR(48)  NOT NULL,
    entity_id        CHAR(36)     NOT NULL,
    entity_title     VARCHAR(300) NOT NULL,
    from_status      VARCHAR(32)  NOT NULL,
    to_status        VARCHAR(32)  NOT NULL,
    review_comment   TEXT         NULL,
    reviewer_user_id CHAR(36)     NULL,
    reviewer_name    VARCHAR(120) NOT NULL,
    reviewer_role    VARCHAR(120) NOT NULL,
    created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_editorial_reviews PRIMARY KEY (id),
    CONSTRAINT fk_editorial_reviews_reviewer
        FOREIGN KEY (reviewer_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_editorial_reviews_from CHECK (
        from_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    CONSTRAINT chk_editorial_reviews_to CHECK (
        to_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_editorial_reviews_entity (entity_type, entity_id, created_at),
    INDEX idx_editorial_reviews_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. General Administrative Audit Logs (append-only, matches frontend AuditEntry)
-- -----------------------------------------------------------------------------
CREATE TABLE audit_logs (
    id             CHAR(36)     NOT NULL,
    actor_user_id  CHAR(36)     NULL,
    actor_name     VARCHAR(120) NOT NULL,
    actor_role     VARCHAR(120) NOT NULL,
    action         VARCHAR(120) NOT NULL,
    entity_type    VARCHAR(64)  NOT NULL,
    entity_id      VARCHAR(64)  NULL,
    entity_title   VARCHAR(300) NOT NULL,
    summary        VARCHAR(500) NOT NULL,
    correlation_id VARCHAR(64)  NULL,
    created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_audit_logs PRIMARY KEY (id),
    CONSTRAINT fk_audit_logs_actor
        FOREIGN KEY (actor_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    INDEX idx_audit_logs_created (created_at),
    INDEX idx_audit_logs_entity (entity_type, entity_id, created_at),
    INDEX idx_audit_logs_actor (actor_user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
