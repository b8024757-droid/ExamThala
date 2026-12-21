-- =============================================================================
-- ExamThala — Flyway Migration V3: Authentication, Invitations & Security Audit
-- Target Engine: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
--
-- Notes:
--   - Extends users with token_version (instant JWT invalidation) & deleted_at (soft delete)
--   - Creates refresh_tokens, staff_invitations, security_audit_events, bootstrap_locks
--   - Stores ONLY SHA-256 hashes of refresh tokens and invitation secrets
--   - Inserts ONLY one empty bootstrap lock row (NO users, NO passwords, NO exam data)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extend users table for session invalidation and soft deletion
-- -----------------------------------------------------------------------------
ALTER TABLE users
    ADD COLUMN token_version INT         NOT NULL DEFAULT 0 AFTER locked_until,
    ADD COLUMN deleted_at    DATETIME(3) NULL               AFTER last_active_at,
    ADD INDEX idx_users_deleted_at (deleted_at);

-- -----------------------------------------------------------------------------
-- 2. Rotating Refresh Token Sessions (hashed opaque tokens only)
-- -----------------------------------------------------------------------------
CREATE TABLE refresh_tokens (
    id             CHAR(36)     NOT NULL,
    user_id        CHAR(36)     NOT NULL,
    family_id      CHAR(36)     NOT NULL,
    token_hash     CHAR(64)     NOT NULL,
    expires_at     DATETIME(3)  NOT NULL,
    revoked_at     DATETIME(3)  NULL,
    revoked_reason VARCHAR(64)  NULL,
    replaced_by_id CHAR(36)     NULL,
    ip_address     VARCHAR(64)  NULL,
    user_agent     VARCHAR(255) NULL,
    created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_refresh_tokens PRIMARY KEY (id),
    CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_refresh_tokens_replaced_by
        FOREIGN KEY (replaced_by_id) REFERENCES refresh_tokens (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    INDEX idx_refresh_tokens_user_active (user_id, revoked_at, expires_at),
    INDEX idx_refresh_tokens_family (family_id),
    INDEX idx_refresh_tokens_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Single-Use, Time-Limited Staff Invitations (hashed secrets only)
-- -----------------------------------------------------------------------------
CREATE TABLE staff_invitations (
    id                 CHAR(36)    NOT NULL,
    user_id            CHAR(36)    NOT NULL,
    role_id            CHAR(36)    NOT NULL,
    token_hash         CHAR(64)    NOT NULL,
    expires_at         DATETIME(3) NOT NULL,
    accepted_at        DATETIME(3) NULL,
    revoked_at         DATETIME(3) NULL,
    invited_by_user_id CHAR(36)    NULL,
    delivery_mode      VARCHAR(32) NOT NULL DEFAULT 'MANUAL_OUT_OF_BAND',
    created_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_staff_invitations PRIMARY KEY (id),
    CONSTRAINT uq_staff_invitations_hash UNIQUE (token_hash),
    CONSTRAINT fk_staff_invitations_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON DELETE CASCADE ON UPDATE RESTRICT,
    CONSTRAINT fk_staff_invitations_role
        FOREIGN KEY (role_id) REFERENCES roles (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_staff_invitations_invited_by
        FOREIGN KEY (invited_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    INDEX idx_staff_invitations_user (user_id),
    INDEX idx_staff_invitations_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Append-Only Security & RBAC Audit Events (never store secrets/tokens)
-- -----------------------------------------------------------------------------
CREATE TABLE security_audit_events (
    id             CHAR(36)     NOT NULL,
    actor_user_id  CHAR(36)     NULL,
    actor_email    VARCHAR(190) NULL,
    actor_role     VARCHAR(120) NULL,
    target_user_id CHAR(36)     NULL,
    event_type     VARCHAR(64)  NOT NULL,
    entity_type    VARCHAR(64)  NOT NULL,
    entity_id      VARCHAR(64)  NULL,
    outcome        VARCHAR(16)  NOT NULL,
    summary        VARCHAR(500) NOT NULL,
    ip_address     VARCHAR(64)  NULL,
    user_agent     VARCHAR(255) NULL,
    correlation_id VARCHAR(64)  NULL,
    created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_security_audit_events PRIMARY KEY (id),
    CONSTRAINT fk_sec_events_actor
        FOREIGN KEY (actor_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT fk_sec_events_target
        FOREIGN KEY (target_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT,
    CONSTRAINT chk_sec_events_outcome CHECK (outcome IN ('SUCCESS', 'FAILURE', 'DENIED')),
    INDEX idx_sec_events_type_created (event_type, created_at),
    INDEX idx_sec_events_actor (actor_user_id, created_at),
    INDEX idx_sec_events_target (target_user_id, created_at),
    INDEX idx_sec_events_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Bootstrap Concurrency Semaphore (zero credentials or user rows)
-- -----------------------------------------------------------------------------
CREATE TABLE bootstrap_locks (
    lock_name            VARCHAR(64) NOT NULL,
    completed_at         DATETIME(3) NULL,
    completed_by_user_id CHAR(36)    NULL,
    CONSTRAINT pk_bootstrap_locks PRIMARY KEY (lock_name),
    CONSTRAINT fk_bootstrap_locks_user
        FOREIGN KEY (completed_by_user_id) REFERENCES users (id)
        ON DELETE SET NULL ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO bootstrap_locks (lock_name, completed_at, completed_by_user_id)
VALUES ('super_admin_bootstrap', NULL, NULL);
