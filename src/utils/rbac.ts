import type { CurrentUserResponse } from '../types/api.ts';

/**
 * Exact system role codes seeded by backend Flyway V2__seed_rbac_metadata.sql.
 */
export const ROLE_CODES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  CONTENT_EDITOR: 'CONTENT_EDITOR',
  MOCK_TEST_REVIEWER: 'MOCK_TEST_REVIEWER',
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

/**
 * Exact permission codes seeded by backend Flyway V2__seed_rbac_metadata.sql
 * and enforced via @PreAuthorize on Admin* Spring Boot controllers.
 */
export const PERMISSIONS = {
  EXAMS_WRITE: 'exams:write',
  NOTIFICATIONS_DRAFT: 'notifications:draft',
  NOTIFICATIONS_PUBLISH: 'notifications:publish',
  STUDY_RESOURCES_WRITE: 'study_resources:write',
  CURRENT_AFFAIRS_WRITE: 'current_affairs:write',
  QUESTION_BANK_VERIFY: 'question_bank:verify',
  MOCK_TESTS_REVIEW: 'mock_tests:review',
  MOCK_TESTS_PUBLISH: 'mock_tests:publish',
  ISSUE_REPORTS_RESOLVE: 'issue_reports:resolve',
  APPROVALS_MANAGE: 'approvals:manage',
  SEO_WRITE: 'seo:write',
  ADS_WRITE: 'ads:write',
  SETTINGS_WRITE: 'settings:write',
  USERS_MANAGE: 'users:manage',
  AUDIT_LOGS_READ: 'audit_logs:read',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Route-to-permission mapping mirroring backend @PreAuthorize expressions.
 * NOTE: Frontend checks are strictly for UX (navigation and early guards).
 * The Spring Boot backend remains the authoritative enforcement layer.
 */
export const ADMIN_ROUTE_PERMISSIONS: Record<string, readonly PermissionCode[]> = {
  '/admin': [
    PERMISSIONS.EXAMS_WRITE,
    PERMISSIONS.NOTIFICATIONS_DRAFT,
    PERMISSIONS.NOTIFICATIONS_PUBLISH,
    PERMISSIONS.STUDY_RESOURCES_WRITE,
    PERMISSIONS.CURRENT_AFFAIRS_WRITE,
    PERMISSIONS.QUESTION_BANK_VERIFY,
    PERMISSIONS.MOCK_TESTS_REVIEW,
    PERMISSIONS.MOCK_TESTS_PUBLISH,
    PERMISSIONS.SETTINGS_WRITE,
    PERMISSIONS.APPROVALS_MANAGE,
    PERMISSIONS.AUDIT_LOGS_READ,
  ],
  '/admin/approvals': [PERMISSIONS.APPROVALS_MANAGE],
  '/admin/exams': [PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/categories': [PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/recruiting-bodies': [PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/notifications': [
    PERMISSIONS.NOTIFICATIONS_DRAFT,
    PERMISSIONS.NOTIFICATIONS_PUBLISH,
    PERMISSIONS.APPROVALS_MANAGE,
  ],
  '/admin/syllabus': [PERMISSIONS.STUDY_RESOURCES_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/study-resources': [PERMISSIONS.STUDY_RESOURCES_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/roadmaps': [PERMISSIONS.STUDY_RESOURCES_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/strategies': [PERMISSIONS.STUDY_RESOURCES_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/current-affairs': [PERMISSIONS.CURRENT_AFFAIRS_WRITE, PERMISSIONS.APPROVALS_MANAGE],
  '/admin/mock-tests': [PERMISSIONS.MOCK_TESTS_REVIEW],
  '/admin/mock-test-analytics': [PERMISSIONS.MOCK_TESTS_REVIEW],
  '/admin/question-bank': [PERMISSIONS.QUESTION_BANK_VERIFY, PERMISSIONS.ISSUE_REPORTS_RESOLVE],
  '/admin/users': [PERMISSIONS.USERS_MANAGE],
  '/admin/audit-logs': [PERMISSIONS.AUDIT_LOGS_READ],
  '/admin/seo': [PERMISSIONS.SEO_WRITE],
  '/admin/advertisements': [PERMISSIONS.ADS_WRITE],
  '/admin/settings': [PERMISSIONS.SETTINGS_WRITE],
};

/**
 * All 19 protected administrative routes wired to live Spring Boot APIs
 * across Phases 7A–7D (Auth/RBAC/Staff, Content CMS, CBT/PDF Import, and
 * Platform Governance/SEO/Ads/Settings/Audit Logs/Contact Enquiries).
 */
export const PHASE_7A_INTEGRATED_ADMIN_ROUTES = new Set<string>(['/admin/users']);

export const INTEGRATED_ADMIN_ROUTES = new Set<string>([
  '/admin',
  '/admin/approvals',
  '/admin/exams',
  '/admin/notifications',
  '/admin/categories',
  '/admin/recruiting-bodies',
  '/admin/syllabus',
  '/admin/study-resources',
  '/admin/roadmaps',
  '/admin/strategies',
  '/admin/current-affairs',
  '/admin/mock-tests',
  '/admin/question-bank',
  '/admin/mock-test-analytics',
  '/admin/users',
  '/admin/audit-logs',
  '/admin/seo',
  '/admin/advertisements',
  '/admin/settings',
]);

export function normalizeRoleCode(code: string): string {
  return code.trim().toUpperCase().replace(/^ROLE_/, '');
}

export function hasRole(user: CurrentUserResponse | null, roleCode: RoleCode | string): boolean {
  if (!user) return false;
  const target = normalizeRoleCode(roleCode);
  if (user.roleCode && normalizeRoleCode(user.roleCode) === target) {
    return true;
  }
  return Array.isArray(user.roles)
    ? user.roles.some((r) => normalizeRoleCode(r) === target)
    : false;
}

export function hasPermission(
  user: CurrentUserResponse | null,
  permission: PermissionCode | string
): boolean {
  if (!user || !Array.isArray(user.permissions)) return false;
  return user.permissions.includes(permission);
}

export function hasAnyPermission(
  user: CurrentUserResponse | null,
  permissions: readonly (PermissionCode | string)[]
): boolean {
  if (!user) return false;
  if (permissions.length === 0) return true;
  return permissions.some((p) => hasPermission(user, p));
}

export function canManageRolePermissions(user: CurrentUserResponse | null): boolean {
  return hasRole(user, ROLE_CODES.SUPER_ADMIN) && hasPermission(user, PERMISSIONS.USERS_MANAGE);
}

export function getRequiredPermissionsForRoute(pathname: string): readonly PermissionCode[] {
  const normalized = pathname.replace(/\/+$/, '') || '/admin';
  if (normalized in ADMIN_ROUTE_PERMISSIONS) {
    return ADMIN_ROUTE_PERMISSIONS[normalized];
  }
  // Default-deny for unrecognized admin routes unless user has users:manage
  return [PERMISSIONS.USERS_MANAGE];
}

export function canAccessAdminRoute(user: CurrentUserResponse | null, pathname: string): boolean {
  if (!user) return false;
  const required = getRequiredPermissionsForRoute(pathname);
  return hasAnyPermission(user, required);
}

export function getFirstAccessibleAdminRoute(user: CurrentUserResponse | null): string | null {
  if (!user) return null;
  const orderedRoutes = [
    '/admin',
    '/admin/users',
    '/admin/exams',
    '/admin/notifications',
    '/admin/study-resources',
    '/admin/current-affairs',
    '/admin/mock-tests',
    '/admin/question-bank',
    '/admin/approvals',
    '/admin/audit-logs',
    '/admin/seo',
    '/admin/advertisements',
    '/admin/settings',
  ];
  return orderedRoutes.find((route) => canAccessAdminRoute(user, route)) || null;
}

/**
 * Matches backend StrongPasswordValidator rules:
 * 12–128 chars, upper, lower, digit, and non-whitespace special char.
 */
export function validateStrongPassword(password: string): string | null {
  if (!password || password.length < 12) {
    return 'Password must be at least 12 characters long.';
  }
  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  if (!/[^\w\s]|_/.test(password)) {
    return 'Password must include at least one special character.';
  }
  return null;
}
