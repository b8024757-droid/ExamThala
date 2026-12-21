-- =============================================================================
-- ExamThala — Flyway Migration V2: Structural RBAC Role & Permission Definitions
--
-- IMPORTANT:
--   - Inserts ONLY structural role and permission codes aligned with the frontend
--     authorization contract (src/data/mockDatasets.ts INITIAL_ADMIN_ROLES).
--   - Does NOT insert any user accounts, administrator passwords, or fabricated
--     examination content.
--   - Initial Super Administrator account provisioning must be performed securely
--     out-of-band (CLI/bootstrap env flow) during Phase 2 authentication setup.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. System Roles
-- -----------------------------------------------------------------------------
INSERT INTO roles (id, code, name, description, is_system) VALUES
    ('10000000-0000-4000-8000-000000000001', 'SUPER_ADMIN', 'Super Administrator',
     'Full editorial approval, mock test publication, SEO, advertisement, settings, and role configuration.', 1),
    ('10000000-0000-4000-8000-000000000002', 'CONTENT_EDITOR', 'Content Editor',
     'Authors examinations, notifications, study resources, current affairs, and submits items for review.', 1),
    ('10000000-0000-4000-8000-000000000003', 'MOCK_TEST_REVIEWER', 'Mock Test Reviewer',
     'Verifies PDF-extracted questions, assigns mandatory answer keys, and resolves learner issue reports.', 1);

-- -----------------------------------------------------------------------------
-- 2. Granular Permissions
-- -----------------------------------------------------------------------------
INSERT INTO permissions (id, code, module, description) VALUES
    ('20000000-0000-4000-8000-000000000001', 'exams:write', 'examinations', 'Create and update examinations, categories, and recruiting bodies'),
    ('20000000-0000-4000-8000-000000000002', 'notifications:draft', 'notifications', 'Create and edit draft recruitment notifications'),
    ('20000000-0000-4000-8000-000000000003', 'notifications:publish', 'notifications', 'Approve and publish recruitment notifications'),
    ('20000000-0000-4000-8000-000000000004', 'study_resources:write', 'study_resources', 'Create and update syllabus guides, study resources, roadmaps, and cutoffs'),
    ('20000000-0000-4000-8000-000000000005', 'current_affairs:write', 'current_affairs', 'Create and edit current affairs articles'),
    ('20000000-0000-4000-8000-000000000006', 'question_bank:verify', 'question_bank', 'Verify questions, assign mandatory correct answers, and process PDF imports'),
    ('20000000-0000-4000-8000-000000000007', 'mock_tests:review', 'mock_tests', 'Review mock test drafts, sections, and validation reports'),
    ('20000000-0000-4000-8000-000000000008', 'mock_tests:publish', 'mock_tests', 'Publish validated mock test versions and create revisions'),
    ('20000000-0000-4000-8000-000000000009', 'issue_reports:resolve', 'issue_reports', 'Review and resolve learner-reported question issues'),
    ('20000000-0000-4000-8000-000000000010', 'approvals:manage', 'approvals', 'Transition editorial items through the review and approval queue'),
    ('20000000-0000-4000-8000-000000000011', 'seo:write', 'seo', 'Update route-level SEO metadata and indexing flags'),
    ('20000000-0000-4000-8000-000000000012', 'ads:write', 'advertisements', 'Manage policy-compliant advertisement placement settings'),
    ('20000000-0000-4000-8000-000000000013', 'settings:write', 'settings', 'Update global website settings and visibility toggles'),
    ('20000000-0000-4000-8000-000000000014', 'users:manage', 'users', 'Invite staff accounts, assign roles, and suspend or activate accounts'),
    ('20000000-0000-4000-8000-000000000015', 'audit_logs:read', 'audit_logs', 'Read immutable administrative audit log entries');

-- -----------------------------------------------------------------------------
-- 3. Role-to-Permission Mappings
-- -----------------------------------------------------------------------------
-- Super Administrator receives all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT '10000000-0000-4000-8000-000000000001', id FROM permissions;

-- Content Editor
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001'), -- exams:write
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002'), -- notifications:draft
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000004'), -- study_resources:write
    ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000005'); -- current_affairs:write

-- Mock Test Reviewer
INSERT INTO role_permissions (role_id, permission_id) VALUES
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000006'), -- question_bank:verify
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000007'), -- mock_tests:review
    ('10000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000009'); -- issue_reports:resolve
