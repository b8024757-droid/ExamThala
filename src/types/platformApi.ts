// ============================================================================
// ExamThala Phase 7D Platform, Contact Enquiries, Audit & File DTO Contracts
// Verified directly against /backend/src/main/java/com/examthala/dto/platform/**
// and AuditEntryResponse.java
// Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

export type {
  AdvertisementPlacementResponse,
  PagedResponse,
  PublicAdConfigResponse,
  PublicBootstrapResponse,
  SeoMetadataResponse,
  WebsiteSettingsResponse,
} from './api.ts';

// ---------------------------------------------------------------------------
// SEO Management Requests
// ---------------------------------------------------------------------------

export interface UpdateSeoMetadataRequest {
  metaTitle: string;
  metaDescription: string;
  canonicalPath: string;
  ogTitle?: string | null;
  ogDescription?: string | null;
  allowIndexing: boolean;
}

// ---------------------------------------------------------------------------
// Advertisement Management Requests
// ---------------------------------------------------------------------------

export interface UpdateAdPlacementRequest {
  enabled?: boolean;
  desktopEnabled?: boolean;
  mobileEnabled?: boolean;
  sponsorLabel?: string;
  adsenseSlotCode?: string;
}

// ---------------------------------------------------------------------------
// Website Settings Requests
// ---------------------------------------------------------------------------

export interface UpdateWebsiteSettingsRequest {
  siteName: string;
  tagline: string;
  tamilTagline: string;
  supportEmail: string;
  editorialDeskEmail: string;
  cityLocation: string;
  defaultTheme: 'light' | 'dark' | 'system';
  showLatestNotificationStrip: boolean;
  showDailyPracticeWidget: boolean;
  showRoadmapSection: boolean;
  maintenanceNoticeEnabled: boolean;
  maintenanceNoticeText?: string;
}

// ---------------------------------------------------------------------------
// Contact Enquiries DTOs
// ---------------------------------------------------------------------------

export const CONTACT_ENQUIRY_TOPICS = [
  'Exam Information Correction',
  'Mock Test Feedback',
  'Syllabus or Resource Request',
  'General Enquiry',
] as const;

export type ContactEnquiryTopic = (typeof CONTACT_ENQUIRY_TOPICS)[number];

export const CONTACT_ENQUIRY_STATUSES = [
  'new',
  'in_review',
  'resolved',
  'spam',
  'archived',
] as const;

export type ContactEnquiryStatus = (typeof CONTACT_ENQUIRY_STATUSES)[number];

export interface SubmitContactEnquiryRequest {
  fullName: string;
  email: string;
  topic: ContactEnquiryTopic;
  message: string;
  /** Honeypot spam-protection field; must remain blank for real human submissions. */
  website?: string;
}

export interface ContactEnquirySubmittedResponse {
  id: string;
  topic: string;
  status: string;
  emailDeliveryStatus: 'not_configured' | 'pending' | 'sent' | 'failed' | string;
  message: string;
  createdAt: string;
}

export interface ContactEnquiryResponse {
  id: string;
  fullName: string;
  email: string;
  topic: string;
  message: string;
  status: ContactEnquiryStatus | string;
  emailDeliveryStatus: string;
  adminNote: string | null;
  handledByUserId: string | null;
  handledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateContactEnquiryStatusRequest {
  status: ContactEnquiryStatus;
  adminNote?: string;
}

// ---------------------------------------------------------------------------
// Audit Log DTOs
// ---------------------------------------------------------------------------

export type AuditLogSource = 'all' | 'editorial' | 'security';

export interface AuditEntryResponse {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityTitle: string;
  summary: string;
  timestamp: string;
}

export interface AuditLogQueryParams {
  source?: AuditLogSource;
  entityType?: string;
  action?: string;
  actorRole?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

// ---------------------------------------------------------------------------
// Study Resource PDF File Metadata DTO
// ---------------------------------------------------------------------------

export interface StudyResourceFileResponse {
  id: string;
  studyResourceId: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  sha256Checksum: string;
  pageCount: number | null;
  uploadedAt: string;
}
