-- =============================================================================
-- ExamThala — Flyway Migration V9: SEO Metadata, Ad Placements, Website
-- Settings, Contact Enquiries, and Study Resource File Attachments (Phase 6)
--
-- IMPORTANT:
--   - Seeds ONLY structural platform configuration:
--       * Core SEO route definitions (ALL with allow_indexing = 0 during demo)
--       * The 11 predefined frontend advertisement placement IDs (no AdSense IDs)
--       * Singleton website_settings row (id = 1) with default non-secret values
--   - Does NOT seed fake statistics, contact enquiries, publisher IDs, scripts,
--     credentials, or examination content.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Route-level SEO & OpenGraph Metadata
-- -----------------------------------------------------------------------------
CREATE TABLE seo_metadata (
    id                 VARCHAR(64)  NOT NULL,
    page_id            VARCHAR(80)  NOT NULL,
    slug               VARCHAR(180) NOT NULL,
    page_label         VARCHAR(160) NOT NULL,
    meta_title         VARCHAR(160) NOT NULL,
    meta_description   VARCHAR(400) NOT NULL,
    canonical_path     VARCHAR(255) NOT NULL,
    og_title           VARCHAR(160) NOT NULL,
    og_description     VARCHAR(400) NOT NULL,
    allow_indexing     TINYINT(1)   NOT NULL DEFAULT 0,
    mandatory_noindex  TINYINT(1)   NOT NULL DEFAULT 0,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_seo_metadata PRIMARY KEY (id),
    CONSTRAINT uq_seo_metadata_page_id UNIQUE (page_id),
    CONSTRAINT fk_seo_metadata_updated_by FOREIGN KEY (updated_by_user_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_seo_mandatory_noindex CHECK (mandatory_noindex = 0 OR allow_indexing = 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_seo_metadata_canonical_path ON seo_metadata (canonical_path);

-- Structural route definitions (allow_indexing defaults to 0 until production indexing is explicitly enabled)
INSERT INTO seo_metadata (
    id, page_id, slug, page_label, meta_title, meta_description,
    canonical_path, og_title, og_description, allow_indexing, mandatory_noindex
) VALUES
    ('seo-home', 'home', '/', 'Public Homepage',
     'ExamThala — Indian Government Examination Preparation',
     'Prepare for TNPSC, UPSC, SSC, Banking, and Railways with verified recruitment updates, bilingual syllabi, and integrated mock tests.',
     '/', 'ExamThala — Government Examination Preparation Platform',
     'Structured preparation roadmaps, current affairs, and bilingual mock tests.', 0, 0),
    ('seo-exams', 'exams', '/exams', 'Exam Directory',
     'All Government Examinations | ExamThala',
     'Browse TNPSC, UPSC, SSC, Banking, Railways, and Defence examinations by board, level, and cycle status.',
     '/exams', 'All Government Examinations | ExamThala',
     'Explore central and state government examinations in one clean directory.', 0, 0),
    ('seo-notifications', 'notifications', '/notifications', 'Latest Notifications',
     'Latest Government Exam Notifications | ExamThala',
     'Track upcoming application deadlines, examination cycles, and official portal advisories.',
     '/notifications', 'Latest Exam Notifications | ExamThala',
     'Stay updated on active and upcoming government exam cycles.', 0, 0),
    ('seo-mock-tests', 'mock-tests', '/mock-tests', 'Mock Test Directory',
     'Integrated Mock Tests & Practice Series | ExamThala',
     'Attempt bilingual timed mock tests, subject drills, and daily quizzes directly inside ExamThala.',
     '/mock-tests', 'Mock Test Directory | ExamThala',
     'Distraction-free CBT mock test practice for TNPSC, SSC, and UPSC.', 0, 0),
    ('seo-search', 'search', '/search', 'Search Results (Non-Indexed)',
     'Search | ExamThala',
     'Search published examinations, notifications, syllabi, study resources, and current affairs.',
     '/search', 'Search | ExamThala',
     'Search results page.', 0, 1),
    ('seo-attempt', 'mock-test-attempt', '/mock-tests/[slug]/attempt', 'Active Mock Test Attempt (Non-Indexed)',
     'Examination Interface | ExamThala',
     'Active mock test attempt session.',
     '/mock-tests', 'ExamThala Mock Test Engine',
     'Active test session.', 0, 1),
    ('seo-results', 'mock-test-results', '/mock-tests/[slug]/results', 'Mock Test Results (Non-Indexed)',
     'Mock Test Results | ExamThala',
     'Private mock test attempt result and answer review.',
     '/mock-tests', 'ExamThala Mock Test Results',
     'Private attempt results.', 0, 1),
    ('seo-admin', 'admin-console', '/admin/*', 'Administrative Console (Non-Indexed)',
     'ExamThala Admin Console',
     'Internal editorial management console.',
     '/admin', 'ExamThala Admin Console',
     'Internal console.', 0, 1);

-- -----------------------------------------------------------------------------
-- 2. Advertisement Placements (11 predefined frontend slots; zero AdSense IDs)
-- -----------------------------------------------------------------------------
CREATE TABLE advertisement_placements (
    id                 VARCHAR(64)  NOT NULL,
    label              VARCHAR(160) NOT NULL,
    page_group         VARCHAR(80)  NOT NULL,
    format_label       VARCHAR(120) NOT NULL,
    enabled            TINYINT(1)   NOT NULL DEFAULT 1,
    desktop_enabled    TINYINT(1)   NOT NULL DEFAULT 1,
    mobile_enabled     TINYINT(1)   NOT NULL DEFAULT 1,
    sponsor_label      VARCHAR(120) NOT NULL DEFAULT 'Advertisement',
    adsense_slot_code  VARCHAR(64)  NULL,
    updated_by_user_id CHAR(36)     NULL,
    created_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at         DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_advertisement_placements PRIMARY KEY (id),
    CONSTRAINT fk_ad_placements_updated_by FOREIGN KEY (updated_by_user_id)
        REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO advertisement_placements (
    id, label, page_group, format_label, enabled, desktop_enabled, mobile_enabled, sponsor_label, adsense_slot_code
) VALUES
    ('home-banner', 'Homepage Sponsor Banner', 'Homepage', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('exam-directory-inline', 'Exam Directory Inline', 'Exams', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('exam-details-sidebar', 'Exam Details Sidebar', 'Exams', '300 × 250 Sidebar', 1, 1, 0, 'Sponsored', NULL),
    ('notifications-inline', 'Notifications Inline', 'Notifications', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('study-resources-inline', 'Study Resources Inline', 'Study Resources', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('resource-details-sidebar', 'Resource Details Sidebar', 'Study Resources', '300 × 250 Sidebar', 1, 1, 0, 'Sponsored', NULL),
    ('current-affairs-inline', 'Current Affairs Inline', 'Current Affairs', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('article-inline', 'Current Affairs Article Inline', 'Current Affairs', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('mock-directory-inline', 'Mock Test Directory Inline', 'Mock Tests', '728 × 90 Responsive', 1, 1, 1, 'Advertisement', NULL),
    ('mock-instructions-banner', 'Mock Test Instructions Banner', 'Mock Tests', '728 × 90 (Away from Start CTA)', 1, 1, 0, 'Advertisement', NULL),
    ('mock-results-inline', 'Mock Test Results Inline', 'Mock Tests', '728 × 90 Below Review', 1, 1, 1, 'Advertisement', NULL);

-- -----------------------------------------------------------------------------
-- 3. Singleton Website Settings (id = 1)
-- -----------------------------------------------------------------------------
CREATE TABLE website_settings (
    id                             TINYINT UNSIGNED NOT NULL,
    site_name                      VARCHAR(120)     NOT NULL,
    tagline                        VARCHAR(280)     NOT NULL,
    tamil_tagline                  VARCHAR(360)     NOT NULL,
    support_email                  VARCHAR(190)     NOT NULL,
    editorial_desk_email           VARCHAR(190)     NOT NULL,
    city_location                  VARCHAR(160)     NOT NULL,
    default_theme                  VARCHAR(16)      NOT NULL DEFAULT 'light',
    show_latest_notification_strip TINYINT(1)       NOT NULL DEFAULT 1,
    show_daily_practice_widget     TINYINT(1)       NOT NULL DEFAULT 1,
    show_roadmap_section           TINYINT(1)       NOT NULL DEFAULT 1,
    maintenance_notice_enabled     TINYINT(1)       NOT NULL DEFAULT 0,
    maintenance_notice_text        VARCHAR(400)     NOT NULL DEFAULT '',
    updated_by_user_id             CHAR(36)         NULL,
    created_at                     DATETIME(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at                     DATETIME(3)      NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_website_settings PRIMARY KEY (id),
    CONSTRAINT chk_website_settings_singleton CHECK (id = 1),
    CONSTRAINT chk_website_settings_theme CHECK (default_theme IN ('light', 'dark', 'system')),
    CONSTRAINT fk_website_settings_updated_by FOREIGN KEY (updated_by_user_id)
        REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO website_settings (
    id, site_name, tagline, tamil_tagline, support_email, editorial_desk_email, city_location,
    default_theme, show_latest_notification_strip, show_daily_practice_widget,
    show_roadmap_section, maintenance_notice_enabled, maintenance_notice_text
) VALUES (
    1,
    'ExamThala',
    'Clear roadmaps, verified notifications, and focused mock tests.',
    'தமிழ் மற்றும் ஆங்கிலத்தில் போட்டித் தேர்வு வழிகாட்டி',
    'editorial@examthala.example',
    'content-review@examthala.example',
    'Chennai, Tamil Nadu',
    'light', 1, 1, 1, 0,
    'Scheduled editorial content refresh window.'
);

-- -----------------------------------------------------------------------------
-- 4. Contact Enquiries (zero seed rows)
-- -----------------------------------------------------------------------------
CREATE TABLE contact_enquiries (
    id                    CHAR(36)     NOT NULL,
    full_name             VARCHAR(160) NOT NULL,
    email                 VARCHAR(190) NOT NULL,
    topic                 VARCHAR(80)  NOT NULL,
    message               TEXT         NOT NULL,
    status                VARCHAR(24)  NOT NULL DEFAULT 'new',
    email_delivery_status VARCHAR(24)  NOT NULL DEFAULT 'not_configured',
    admin_note            VARCHAR(500) NULL,
    ip_hash               CHAR(64)     NULL,
    handled_by_user_id    CHAR(36)     NULL,
    handled_at            DATETIME(3)  NULL,
    created_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at            DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_contact_enquiries PRIMARY KEY (id),
    CONSTRAINT fk_contact_enquiries_handled_by FOREIGN KEY (handled_by_user_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_contact_enquiries_topic CHECK (topic IN (
        'Exam Information Correction',
        'Mock Test Feedback',
        'Syllabus or Resource Request',
        'General Enquiry'
    )),
    CONSTRAINT chk_contact_enquiries_status CHECK (status IN (
        'new', 'in_review', 'resolved', 'spam', 'archived'
    )),
    CONSTRAINT chk_contact_enquiries_email_status CHECK (email_delivery_status IN (
        'not_configured', 'pending', 'sent', 'failed'
    ))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_contact_enquiries_status_created ON contact_enquiries (status, created_at);
CREATE INDEX idx_contact_enquiries_email ON contact_enquiries (email);

-- -----------------------------------------------------------------------------
-- 5. Verified Study Resource File Attachments (isolated from private PDF imports)
-- -----------------------------------------------------------------------------
CREATE TABLE study_resource_files (
    id                  CHAR(36)     NOT NULL,
    study_resource_id   CHAR(36)     NOT NULL,
    original_file_name  VARCHAR(255) NOT NULL,
    sanitized_file_name VARCHAR(255) NOT NULL,
    content_type        VARCHAR(120) NOT NULL,
    file_size_bytes     BIGINT       NOT NULL,
    sha256_checksum     CHAR(64)     NOT NULL,
    page_count          INT          NULL,
    storage_key         VARCHAR(255) NOT NULL,
    uploaded_by_user_id CHAR(36)     NULL,
    created_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at          DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT pk_study_resource_files PRIMARY KEY (id),
    CONSTRAINT uq_study_resource_files_resource UNIQUE (study_resource_id),
    CONSTRAINT uq_study_resource_files_storage_key UNIQUE (storage_key),
    CONSTRAINT fk_study_resource_files_resource FOREIGN KEY (study_resource_id)
        REFERENCES study_resources (id) ON DELETE CASCADE,
    CONSTRAINT fk_study_resource_files_uploaded_by FOREIGN KEY (uploaded_by_user_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_study_resource_files_size CHECK (file_size_bytes > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
