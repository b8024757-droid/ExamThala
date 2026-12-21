// ============================================================================
// ExamThala Platform Configuration, Contact Enquiries, Audit Logs & Study PDFs
// Pure TypeScript module (Node 22 compatible for direct unit testing).
// Note: apiClient returns T directly (NOT { data: T }).
// ============================================================================

import type {
  AdvertisementPlacementResponse,
  AuditEntryResponse,
  AuditLogQueryParams,
  ContactEnquiryResponse,
  ContactEnquirySubmittedResponse,
  PagedResponse,
  PublicAdConfigResponse,
  PublicBootstrapResponse,
  SeoMetadataResponse,
  StudyResourceFileResponse,
  SubmitContactEnquiryRequest,
  UpdateAdPlacementRequest,
  UpdateContactEnquiryStatusRequest,
  UpdateSeoMetadataRequest,
  UpdateWebsiteSettingsRequest,
  WebsiteSettingsResponse,
} from '../types/platformApi.ts';
import { apiClient, type ApiClient } from './apiClient.ts';
import {
  adminContentCache,
  buildCacheKey,
  invalidateContentCaches,
  publicContentCache,
} from './contentCache.ts';

export interface RequestControl {
  signal?: AbortSignal;
  bypassCache?: boolean;
}

export function createPlatformApi(client: ApiClient = apiClient) {
  return {
    // ---------- Public Bootstrap & Config ----------

    getPublicBootstrap(signal?: AbortSignal) {
      return client.get<PublicBootstrapResponse>('/public/bootstrap', {
        skipAuth: true,
        skipRefresh: true,
        signal,
        retry: { retries: 1 },
      });
    },

    listPublicSeo(ctrl: RequestControl = {}) {
      const key = buildCacheKey('public:seo');
      if (!ctrl.bypassCache) {
        const cached = publicContentCache.get<SeoMetadataResponse[]>(key);
        if (cached) return Promise.resolve(cached);
      }
      return client
        .get<SeoMetadataResponse[]>('/public/seo', {
          skipAuth: true,
          skipRefresh: true,
          signal: ctrl.signal,
          retry: { retries: 1 },
        })
        .then((res) => {
          publicContentCache.set(key, res, ['seo']);
          return res;
        });
    },

    getPublicSeoByPageId(pageId: string, ctrl: RequestControl = {}) {
      return client.get<SeoMetadataResponse>(
        `/public/seo/${encodeURIComponent(pageId)}`,
        {
          skipAuth: true,
          skipRefresh: true,
          signal: ctrl.signal,
          retry: { retries: 1 },
        }
      );
    },

    getPublicAdPlacements(ctrl: RequestControl = {}) {
      const key = buildCacheKey('public:ad-placements');
      if (!ctrl.bypassCache) {
        const cached = publicContentCache.get<PublicAdConfigResponse>(key);
        if (cached) return Promise.resolve(cached);
      }
      return client
        .get<PublicAdConfigResponse>('/public/ad-placements', {
          skipAuth: true,
          skipRefresh: true,
          signal: ctrl.signal,
          retry: { retries: 1 },
        })
        .then((res) => {
          publicContentCache.set(key, res, ['ad-placements']);
          return res;
        });
    },

    getPublicAdPlacement(id: string, signal?: AbortSignal) {
      return client.get<AdvertisementPlacementResponse>(
        `/public/ad-placements/${encodeURIComponent(id)}`,
        {
          skipAuth: true,
          skipRefresh: true,
          signal,
          retry: { retries: 1 },
        }
      );
    },

    getPublicSettings(ctrl: RequestControl = {}) {
      const key = buildCacheKey('public:settings');
      if (!ctrl.bypassCache) {
        const cached = publicContentCache.get<WebsiteSettingsResponse>(key);
        if (cached) return Promise.resolve(cached);
      }
      return client
        .get<WebsiteSettingsResponse>('/public/settings', {
          skipAuth: true,
          skipRefresh: true,
          signal: ctrl.signal,
          retry: { retries: 1 },
        })
        .then((res) => {
          publicContentCache.set(key, res, ['settings']);
          return res;
        });
    },

    // ---------- Public Contact Enquiries ----------

    submitContactEnquiry(payload: SubmitContactEnquiryRequest, signal?: AbortSignal) {
      // Never retry non-idempotent POST submissions blindly
      return client.post<ContactEnquirySubmittedResponse>(
        '/public/contact-enquiries',
        payload,
        {
          skipAuth: true,
          skipRefresh: true,
          signal,
        }
      );
    },

    // ---------- Public Study Resource Files (Published Only) ----------

    getPublicStudyResourceFileMetadata(slug: string, signal?: AbortSignal) {
      return client.get<StudyResourceFileResponse>(
        `/public/study-resources/${encodeURIComponent(slug)}/file/metadata`,
        {
          skipAuth: true,
          skipRefresh: true,
          signal,
          retry: { retries: 0 },
        }
      );
    },

    downloadPublicStudyResourceFile(slug: string, signal?: AbortSignal) {
      return client.get<Blob>(
        `/public/study-resources/${encodeURIComponent(slug)}/file`,
        {
          skipAuth: true,
          skipRefresh: true,
          responseType: 'blob',
          signal,
          headers: { Accept: 'application/pdf' },
        }
      );
    },

    // ---------- Admin SEO Management ----------

    listAdminSeo(ctrl: RequestControl = {}) {
      const key = buildCacheKey('admin:seo');
      if (!ctrl.bypassCache) {
        const cached = adminContentCache.get<SeoMetadataResponse[]>(key);
        if (cached) return Promise.resolve(cached);
      }
      return client
        .get<SeoMetadataResponse[]>('/admin/seo', {
          signal: ctrl.signal,
          retry: { retries: 1 },
        })
        .then((res) => {
          adminContentCache.set(key, res, ['seo']);
          return res;
        });
    },

    getAdminSeoByPageId(pageId: string, signal?: AbortSignal) {
      return client.get<SeoMetadataResponse>(
        `/admin/seo/${encodeURIComponent(pageId)}`,
        { signal, retry: { retries: 1 } }
      );
    },

    updateAdminSeo(id: string, payload: UpdateSeoMetadataRequest, signal?: AbortSignal) {
      return client
        .put<SeoMetadataResponse>(`/admin/seo/${encodeURIComponent(id)}`, payload, {
          signal,
        })
        .then((res) => {
          invalidateContentCaches(['seo', 'audit-logs']);
          return res;
        });
    },

    // ---------- Admin Advertisement Placements ----------

    listAdminAdPlacements(ctrl: RequestControl = {}) {
      const key = buildCacheKey('admin:ad-placements');
      if (!ctrl.bypassCache) {
        const cached = adminContentCache.get<AdvertisementPlacementResponse[]>(key);
        if (cached) return Promise.resolve(cached);
      }
      return client
        .get<AdvertisementPlacementResponse[]>('/admin/ad-placements', {
          signal: ctrl.signal,
          retry: { retries: 1 },
        })
        .then((res) => {
          adminContentCache.set(key, res, ['ad-placements']);
          return res;
        });
    },

    updateAdminAdPlacement(
      id: string,
      payload: UpdateAdPlacementRequest,
      signal?: AbortSignal
    ) {
      return client
        .put<AdvertisementPlacementResponse>(
          `/admin/ad-placements/${encodeURIComponent(id)}`,
          payload,
          { signal }
        )
        .then((res) => {
          invalidateContentCaches(['ad-placements', 'audit-logs']);
          return res;
        });
    },

    // ---------- Admin Website Settings ----------

    getAdminSettings(ctrl: RequestControl = {}) {
      const key = buildCacheKey('admin:settings');
      if (!ctrl.bypassCache) {
        const cached = adminContentCache.get<WebsiteSettingsResponse>(key);
        if (cached) return Promise.resolve(cached);
      }
      return client
        .get<WebsiteSettingsResponse>('/admin/settings', {
          signal: ctrl.signal,
          retry: { retries: 1 },
        })
        .then((res) => {
          adminContentCache.set(key, res, ['settings']);
          return res;
        });
    },

    updateAdminSettings(
      payload: UpdateWebsiteSettingsRequest,
      signal?: AbortSignal
    ) {
      return client
        .put<WebsiteSettingsResponse>('/admin/settings', payload, { signal })
        .then((res) => {
          invalidateContentCaches(['settings', 'audit-logs']);
          return res;
        });
    },

    // ---------- Admin Contact Enquiries ----------

    listAdminContactEnquiries(
      params: {
        status?: string;
        topic?: string;
        q?: string;
        page?: number;
        size?: number;
        sortBy?: string;
        sortDir?: string;
      } = {},
      ctrl: RequestControl = {}
    ) {
      const query = {
        status: params.status || undefined,
        topic: params.topic || undefined,
        q: params.q?.trim() || undefined,
        page: params.page ?? 0,
        size: params.size ?? 20,
        sortBy: params.sortBy || 'createdAt',
        sortDir: params.sortDir || 'desc',
      };
      return client.get<PagedResponse<ContactEnquiryResponse>>(
        '/admin/contact-enquiries',
        { query, signal: ctrl.signal, retry: { retries: 1 } }
      );
    },

    getAdminContactEnquiry(id: string, signal?: AbortSignal) {
      return client.get<ContactEnquiryResponse>(
        `/admin/contact-enquiries/${encodeURIComponent(id)}`,
        { signal, retry: { retries: 1 } }
      );
    },

    updateAdminContactEnquiryStatus(
      id: string,
      payload: UpdateContactEnquiryStatusRequest,
      signal?: AbortSignal
    ) {
      return client
        .patch<ContactEnquiryResponse>(
          `/admin/contact-enquiries/${encodeURIComponent(id)}/status`,
          payload,
          { signal }
        )
        .then((res) => {
          invalidateContentCaches(['contact-enquiries', 'audit-logs']);
          return res;
        });
    },

    // ---------- Admin Audit Logs (Read-Only) ----------

    listAdminAuditLogs(params: AuditLogQueryParams = {}, ctrl: RequestControl = {}) {
      const query = {
        source: params.source || 'all',
        entityType: params.entityType || undefined,
        action: params.action || undefined,
        actorRole: params.actorRole || undefined,
        q: params.q?.trim() || undefined,
        from: params.from || undefined,
        to: params.to || undefined,
        page: params.page ?? 0,
        size: params.size ?? 20,
      };
      return client.get<PagedResponse<AuditEntryResponse>>('/admin/audit-logs', {
        query,
        signal: ctrl.signal,
        retry: { retries: 1 },
      });
    },

    // ---------- Admin Study Resource PDF File Management ----------

    uploadAdminStudyResourceFile(
      studyResourceId: string,
      file: File,
      signal?: AbortSignal
    ) {
      const formData = new FormData();
      formData.append('file', file);
      return client
        .post<StudyResourceFileResponse>(
          `/admin/study-resources/${encodeURIComponent(studyResourceId)}/file`,
          formData,
          { signal }
        )
        .then((res) => {
          invalidateContentCaches(['study-resources', 'audit-logs']);
          return res;
        });
    },

    getAdminStudyResourceFileMetadata(studyResourceId: string, signal?: AbortSignal) {
      return client.get<StudyResourceFileResponse>(
        `/admin/study-resources/${encodeURIComponent(studyResourceId)}/file/metadata`,
        { signal, retry: { retries: 0 } }
      );
    },

    downloadAdminStudyResourceFile(studyResourceId: string, signal?: AbortSignal) {
      return client.get<Blob>(
        `/admin/study-resources/${encodeURIComponent(studyResourceId)}/file`,
        {
          responseType: 'blob',
          signal,
          headers: { Accept: 'application/pdf' },
        }
      );
    },

    deleteAdminStudyResourceFile(studyResourceId: string, signal?: AbortSignal) {
      return client
        .delete<void>(
          `/admin/study-resources/${encodeURIComponent(studyResourceId)}/file`,
          { signal }
        )
        .then(() => {
          invalidateContentCaches(['study-resources', 'audit-logs']);
        });
    },
  };
}

export const platformApi = createPlatformApi(apiClient);
