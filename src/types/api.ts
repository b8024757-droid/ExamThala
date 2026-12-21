// ============================================================================
// ExamThala Spring Boot REST API DTO Contracts (Phase 7A)
// Verified directly against /backend/src/main/java/com/examthala/dto/**
// ============================================================================

export interface FieldValidationError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  correlationId: string | null;
  fieldErrors: FieldValidationError[] | null;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// ---------------------------------------------------------------------------
// Authentication & Session DTOs
// ---------------------------------------------------------------------------

export interface CsrfTokenResponse {
  token: string;
  headerName: string;
  cookieName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface CurrentUserResponse {
  id: string;
  displayName: string;
  avatarInitial: string;
  email: string;
  status: 'active' | 'invited' | 'suspended' | string;
  roleId: string | null;
  roleCode: string | null;
  roleName: string | null;
  roles: string[];
  permissions: string[];
  lastActiveAt: string | null;
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  expiresAt: string;
  user: CurrentUserResponse;
}

// ---------------------------------------------------------------------------
// Staff, Roles, Permissions & Invitations DTOs
// ---------------------------------------------------------------------------

export interface AdminUserResponse {
  id: string;
  displayName: string;
  avatarInitial: string;
  email: string;
  roleId: string | null;
  roleCode: string | null;
  roleName: string | null;
  roles: string[];
  status: 'active' | 'invited' | 'suspended' | string;
  lastActiveAt: string | null;
  createdAt: string;
  updatedAt: string;
  hasPendingInvitation: boolean;
}

export interface AdminRoleResponse {
  id: string;
  code: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: string[];
}

export interface PermissionResponse {
  id: string;
  code: string;
  name: string;
  module: string;
  description: string;
}

export interface InviteStaffRequest {
  displayName: string;
  email: string;
  roleId: string;
}

export interface InviteStaffResponse {
  user: AdminUserResponse;
  invitationId: string;
  invitationToken: string;
  expiresAt: string;
  deliveryMode: string;
  notice: string;
}

export interface AcceptInvitationRequest {
  token: string;
  password: string;
}

export interface UpdateUserRoleRequest {
  roleId: string;
}

export interface UpdateUserStatusRequest {
  status: 'active' | 'suspended';
}

export interface UpdateRolePermissionsRequest {
  permissionCodes: string[];
}

// ---------------------------------------------------------------------------
// Public Platform Bootstrap DTOs
// ---------------------------------------------------------------------------

export interface WebsiteSettingsResponse {
  siteName: string;
  tagline: string;
  tamilTagline: string;
  supportEmail: string;
  editorialDeskEmail: string;
  cityLocation: string;
  defaultTheme: 'light' | 'dark' | 'system' | string;
  showLatestNotificationStrip: boolean;
  showDailyPracticeWidget: boolean;
  showRoadmapSection: boolean;
  maintenanceNoticeEnabled: boolean;
  maintenanceNoticeText: string | null;
  updatedAt: string;
}

export interface AdvertisementPlacementResponse {
  id: string;
  label: string;
  pageGroup: string;
  formatLabel: string;
  enabled: boolean;
  desktopEnabled: boolean;
  mobileEnabled: boolean;
  sponsorLabel: string;
  adsenseSlotCode: string | null;
  updatedAt: string;
}

export interface PublicAdConfigResponse {
  adsenseActive: boolean;
  adsenseAutoAdsActive: boolean;
  adsensePublisherId: string | null;
  prohibitedRoutePatterns: string[];
  placements: AdvertisementPlacementResponse[];
}

export interface SeoMetadataResponse {
  id: string;
  pageId: string;
  slug: string;
  pageLabel: string;
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string;
  ogTitle: string;
  ogDescription: string;
  allowIndexing: boolean;
  mandatoryNoindex: boolean;
  effectiveAllowIndexing: boolean;
  robotsDirective: string;
  updatedAt: string;
}

export interface PublicBootstrapResponse {
  settings: WebsiteSettingsResponse;
  adConfig: PublicAdConfigResponse;
  seoMetadata: SeoMetadataResponse[];
}
