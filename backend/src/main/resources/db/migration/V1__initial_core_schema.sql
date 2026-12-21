-- =============================================================================
-- ExamThala — Flyway Migration V1: Initial Core Schema
-- Target Engine: MySQL 8.0+ (InnoDB, utf8mb4 for full English & Tamil support)
-- Covers: users, roles, permissions, role_permissions, user_roles,
--         categories, recruiting_bodies, examinations,
--         examination_selection_stages, notifications,
--         notification_important_links
--
-- Security & Data Integrity Notes:
--   - UUID CHAR(36) primary keys compatible with frontend string IDs
--   - Independent editorial_status and recruitment_status columns
--   - Zero fabricated examination content and zero default admin accounts/passwords
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Roles & Permissions (RBAC)
-- -----------------------------------------------------------------------------
CREATE TABLE roles (
    id          CHAR(36)     NOT NULL,
    code        VARCHAR(64)  NOT NULL,
    name        VARCHAR(120) NOT NULL,
    description VARCHAR(500) NOT NULL,
    is_system   TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_roles PRIMARY KEY (id),
    CONSTRAINT uq_roles_code UNIQUE (code),
    CONSTRAINT uq_roles_name UNIQUE (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
    id          CHAR(36)     NOT NULL,
    code        VARCHAR(100) NOT NULL,
    module      VARCHAR(64)  NOT NULL,
    description VARCHAR(300) NOT NULL,
    created_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_permissions PRIMARY KEY (id),
    CONSTRAINT uq_permissions_code UNIQUE (code),
    INDEX idx_permissions_module (module)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
    role_id       CHAR(36)    NOT NULL,
    permission_id CHAR(36)    NOT NULL,
    created_at    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_role_permissions PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_role_permissions_role
        FOREIGN KEY (role_id) REFERENCES roles (id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_role_permissions_permission
        FOREIGN KEY (permission_id) REFERENCES permissions (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Users (Admin Staff & Future Learner Accounts)
-- -----------------------------------------------------------------------------
CREATE TABLE users (
    id                    CHAR(36)     NOT NULL,
    display_name          VARCHAR(120) NOT NULL,
    avatar_initial        VARCHAR(8)   NOT NULL,
    email                 VARCHAR(190) NOT NULL,
    password_hash         VARCHAR(255) NULL,
    status                VARCHAR(24)  NOT NULL DEFAULT 'invited',
    failed_login_attempts INT          NOT NULL DEFAULT 0,
    locked_until          DATETIME(3)  NULL,
    last_active_at        DATETIME(3)  NULL,
    created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT chk_users_status CHECK (status IN ('active', 'invited', 'suspended')),
    INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_roles (
    user_id     CHAR(36)    NOT NULL,
    role_id     CHAR(36)    NOT NULL,
    is_primary  TINYINT(1)  NOT NULL DEFAULT 1,
    assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_user_roles PRIMARY KEY (user_id, role_id),
    CONSTRAINT fk_user_roles_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_user_roles_role
        FOREIGN KEY (role_id) REFERENCES roles (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Categories (English + Tamil)
-- -----------------------------------------------------------------------------
CREATE TABLE categories (
    id               CHAR(36)     NOT NULL,
    slug             VARCHAR(180) NOT NULL,
    name             VARCHAR(160) NOT NULL,
    tamil_name       VARCHAR(240) NULL,
    description      VARCHAR(500) NOT NULL,
    icon_name        VARCHAR(64)  NOT NULL,
    display_order    INT          NOT NULL DEFAULT 0,
    editorial_status VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at       DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_categories PRIMARY KEY (id),
    CONSTRAINT uq_categories_slug UNIQUE (slug),
    CONSTRAINT chk_categories_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_categories_status_order (editorial_status, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Recruiting Bodies (English + Tamil)
-- -----------------------------------------------------------------------------
CREATE TABLE recruiting_bodies (
    id                  CHAR(36)     NOT NULL,
    slug                VARCHAR(180) NOT NULL,
    acronym             VARCHAR(40)  NOT NULL,
    name                VARCHAR(220) NOT NULL,
    tamil_name          VARCHAR(280) NULL,
    jurisdiction        VARCHAR(16)  NOT NULL,
    state_name          VARCHAR(100) NULL,
    official_portal_url VARCHAR(500) NOT NULL,
    editorial_status    VARCHAR(32)  NOT NULL DEFAULT 'draft',
    created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_recruiting_bodies PRIMARY KEY (id),
    CONSTRAINT uq_recruiting_bodies_slug UNIQUE (slug),
    CONSTRAINT chk_recruiting_bodies_jurisdiction CHECK (jurisdiction IN ('central', 'state')),
    CONSTRAINT chk_recruiting_bodies_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_recruiting_bodies_status_jurisdiction (editorial_status, jurisdiction)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Examinations (English + Tamil, independent editorial & recruitment status)
-- -----------------------------------------------------------------------------
CREATE TABLE examinations (
    id                   CHAR(36)     NOT NULL,
    slug                 VARCHAR(180) NOT NULL,
    title                VARCHAR(260) NOT NULL,
    tamil_title          VARCHAR(360) NULL,
    short_code           VARCHAR(64)  NOT NULL,
    category_id          CHAR(36)     NOT NULL,
    recruiting_body_id   CHAR(36)     NOT NULL,
    exam_level           VARCHAR(32)  NOT NULL,
    summary              TEXT         NOT NULL,
    eligibility_summary  TEXT         NOT NULL,
    age_limit_summary    VARCHAR(400) NOT NULL,
    recruitment_status   VARCHAR(24)  NOT NULL DEFAULT 'upcoming',
    editorial_status     VARCHAR(32)  NOT NULL DEFAULT 'draft',
    application_deadline DATE         NULL,
    tentative_exam_date  DATE         NULL,
    official_website_url VARCHAR(500) NOT NULL,
    is_featured          TINYINT(1)   NOT NULL DEFAULT 0,
    created_by_user_id   CHAR(36)     NULL,
    updated_by_user_id   CHAR(36)     NULL,
    created_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at           DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_examinations PRIMARY KEY (id),
    CONSTRAINT uq_examinations_slug UNIQUE (slug),
    CONSTRAINT fk_examinations_category
        FOREIGN KEY (category_id) REFERENCES categories (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_examinations_recruiting_body
        FOREIGN KEY (recruiting_body_id) REFERENCES recruiting_bodies (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_examinations_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_examinations_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_examinations_level CHECK (
        exam_level IN ('graduate', 'higher_secondary', 'diploma', 'all_india')
    ),
    CONSTRAINT chk_examinations_recruitment_status CHECK (
        recruitment_status IN ('upcoming', 'active', 'closed', 'completed', 'cancelled')
    ),
    CONSTRAINT chk_examinations_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    INDEX idx_examinations_editorial_recruitment (editorial_status, recruitment_status),
    INDEX idx_examinations_category (category_id),
    INDEX idx_examinations_recruiting_body (recruiting_body_id),
    INDEX idx_examinations_featured (editorial_status, is_featured),
    INDEX idx_examinations_deadline (application_deadline),
    INDEX idx_examinations_tentative_date (tentative_exam_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE examination_selection_stages (
    id             CHAR(36)     NOT NULL,
    examination_id CHAR(36)     NOT NULL,
    stage_order    INT          NOT NULL,
    stage_label    VARCHAR(200) NOT NULL,
    CONSTRAINT pk_exam_selection_stages PRIMARY KEY (id),
    CONSTRAINT uq_exam_selection_stage_order UNIQUE (examination_id, stage_order),
    CONSTRAINT fk_exam_selection_stages_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Notifications (English + Tamil, independent editorial & recruitment status)
-- -----------------------------------------------------------------------------
CREATE TABLE notifications (
    id                      CHAR(36)     NOT NULL,
    slug                    VARCHAR(180) NOT NULL,
    examination_id          CHAR(36)     NOT NULL,
    category_id             CHAR(36)     NOT NULL,
    recruiting_body_id      CHAR(36)     NOT NULL,
    title                   VARCHAR(300) NOT NULL,
    tamil_title             VARCHAR(400) NULL,
    summary                 TEXT         NOT NULL,
    cycle_year              VARCHAR(16)  NOT NULL,
    published_date          DATE         NOT NULL,
    application_start_date  DATE         NULL,
    application_end_date    DATE         NULL,
    exam_date               DATE         NULL,
    vacancy_summary         VARCHAR(400) NOT NULL,
    application_fee_summary VARCHAR(400) NOT NULL,
    recruitment_status      VARCHAR(24)  NOT NULL DEFAULT 'upcoming',
    editorial_status        VARCHAR(32)  NOT NULL DEFAULT 'draft',
    closing_soon            TINYINT(1)   NOT NULL DEFAULT 0,
    created_by_user_id      CHAR(36)     NULL,
    updated_by_user_id      CHAR(36)     NULL,
    created_at              DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at              DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_notifications PRIMARY KEY (id),
    CONSTRAINT uq_notifications_slug UNIQUE (slug),
    CONSTRAINT fk_notifications_exam
        FOREIGN KEY (examination_id) REFERENCES examinations (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_notifications_category
        FOREIGN KEY (category_id) REFERENCES categories (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_notifications_recruiting_body
        FOREIGN KEY (recruiting_body_id) REFERENCES recruiting_bodies (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_notifications_created_by
        FOREIGN KEY (created_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_notifications_updated_by
        FOREIGN KEY (updated_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_notifications_recruitment_status CHECK (
        recruitment_status IN ('upcoming', 'active', 'closed', 'completed', 'cancelled')
    ),
    CONSTRAINT chk_notifications_editorial_status CHECK (
        editorial_status IN ('draft', 'pending_review', 'changes_requested', 'approved', 'published', 'rejected', 'archived')
    ),
    CONSTRAINT chk_notifications_app_dates CHECK (
        application_start_date IS NULL OR application_end_date IS NULL OR application_end_date >= application_start_date
    ),
    INDEX idx_notifications_editorial_published (editorial_status, published_date),
    INDEX idx_notifications_recruitment (recruitment_status),
    INDEX idx_notifications_exam (examination_id),
    INDEX idx_notifications_category (category_id),
    INDEX idx_notifications_recruiting_body (recruiting_body_id),
    INDEX idx_notifications_app_end (application_end_date),
    INDEX idx_notifications_closing_soon (editorial_status, closing_soon)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_important_links (
    id              CHAR(36)     NOT NULL,
    notification_id CHAR(36)     NOT NULL,
    link_order      INT          NOT NULL,
    label           VARCHAR(160) NOT NULL,
    url             VARCHAR(500) NOT NULL,
    note            VARCHAR(300) NOT NULL,
    CONSTRAINT pk_notification_important_links PRIMARY KEY (id),
    CONSTRAINT uq_notification_link_order UNIQUE (notification_id, link_order),
    CONSTRAINT fk_notification_links_notification
        FOREIGN KEY (notification_id) REFERENCES notifications (id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
