// ============================================================================
// Admin Content Management & Approvals API Service
// Covers all Phase 7B /api/v1/admin/** content, approval, and dashboard routes.
// - Never auto-retries non-idempotent mutations (POST/PUT/PATCH/DELETE).
// - Uses isolated admin cache and invalidates affected admin + public tags
//   only AFTER the backend confirms success.
// - Pure TypeScript module (Node 22 compatible).
// ============================================================================

import { apiClient, type ApiClient } from './apiClient.ts';
import type { PagedResponse } from '../types/api.ts';
import type {
  Category,
  CurrentAffairsArticle,
  CutoffRecord,
  Examination,
  ExamPattern,
  Notification,
  PreparationRoadmap,
  PreparationStrategy,
  RecruitingBody,
  StudyResource,
  Syllabus,
} from '../types/models.ts';
import type {
  ApprovalEntityType,
  ApprovalQueueItemResponse,
  CategoryRequest,
  CategoryResponse,
  CurrentAffairsArticleRequest,
  CurrentAffairsArticleResponse,
  CutoffRecordRequest,
  CutoffRecordResponse,
  DashboardSummaryResponse,
  EditorialReviewResponse,
  EditorialStatusTransitionRequest,
  ExaminationRequest,
  ExaminationResponse,
  ExamPatternRequest,
  ExamPatternResponse,
  NotificationRequest,
  NotificationResponse,
  PreparationRoadmapRequest,
  PreparationRoadmapResponse,
  PreparationStrategyRequest,
  PreparationStrategyResponse,
  RecruitingBodyRequest,
  RecruitingBodyResponse,
  StudyResourceRequest,
  StudyResourceResponse,
  SyllabusRequest,
  SyllabusResponse,
} from '../types/contentApi.ts';
import {
  mapCategory,
  mapCurrentAffairsArticle,
  mapCutoff,
  mapExamination,
  mapExamPattern,
  mapNotification,
  mapPagedResponse,
  mapRecruitingBody,
  mapRoadmap,
  mapStrategy,
  mapStudyResource,
  mapSyllabus,
} from './contentMappers.ts';
import {
  adminContentCache,
  buildCacheKey,
  createCacheController,
  publicContentCache,
  type ContentCacheTag,
  type ScopedContentCache,
} from './contentCache.ts';

export interface AdminQueryOptions {
  signal?: AbortSignal;
  bypassCache?: boolean;
}

export type ListFilterParams = {
  q?: string;
  editorialStatus?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
};

const ENTITY_TAG_MAP: Record<ApprovalEntityType, ContentCacheTag> = {
  category: 'categories',
  recruiting_body: 'recruiting-bodies',
  examination: 'examinations',
  notification: 'notifications',
  syllabus: 'syllabi',
  exam_pattern: 'exam-patterns',
  study_resource: 'study-resources',
  roadmap: 'roadmaps',
  strategy: 'strategies',
  cutoff: 'cutoffs',
  current_affairs: 'current-affairs',
};

export function createAdminContentApi(
  client: ApiClient = apiClient,
  adminCache: ScopedContentCache = adminContentCache,
  publicCache: ScopedContentCache = publicContentCache
) {
  const cacheCtrl = createCacheController(publicCache, adminCache);

  async function cachedGet<T>(
    key: string,
    tags: readonly ContentCacheTag[],
    fetcher: () => Promise<T>,
    options?: AdminQueryOptions
  ): Promise<T> {
    if (!options?.bypassCache) {
      const hit = adminCache.get<T>(key);
      if (hit !== undefined) return hit;
    }
    const result = await fetcher();
    adminCache.set(key, result, tags);
    return result;
  }

  return {
    // ---------- Dashboard ----------
    getDashboardSummary(options?: AdminQueryOptions): Promise<DashboardSummaryResponse> {
      const key = buildCacheKey('admin:dashboard:summary');
      return cachedGet(
        key,
        ['dashboard'],
        () =>
          client.get<DashboardSummaryResponse>('/admin/dashboard/summary', {
            signal: options?.signal,
          }),
        options
      );
    },

    // ---------- Categories ----------
    listCategories(
      params: ListFilterParams = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<Category>> {
      const key = buildCacheKey('admin:categories', params);
      return cachedGet(
        key,
        ['categories'],
        async () => {
          const paged = await client.get<PagedResponse<CategoryResponse>>('/admin/categories', {
            query: params,
            signal: options?.signal,
          });
          return mapPagedResponse(paged, mapCategory);
        },
        options
      );
    },

    async createCategory(payload: CategoryRequest): Promise<Category> {
      const dto = await client.post<CategoryResponse>('/admin/categories', payload);
      cacheCtrl.invalidate(['categories']);
      return mapCategory(dto);
    },

    async updateCategory(id: string, payload: CategoryRequest): Promise<Category> {
      const dto = await client.put<CategoryResponse>(
        `/admin/categories/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['categories', 'examinations']);
      return mapCategory(dto);
    },

    async transitionCategoryStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<Category> {
      const dto = await client.patch<CategoryResponse>(
        `/admin/categories/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['categories', 'examinations']);
      return mapCategory(dto);
    },

    async deleteCategory(id: string): Promise<void> {
      await client.delete<void>(`/admin/categories/${encodeURIComponent(id)}`, {
        responseType: 'void',
      });
      cacheCtrl.invalidate(['categories']);
    },

    // ---------- Recruiting Bodies ----------
    listRecruitingBodies(
      params: ListFilterParams & { jurisdiction?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<RecruitingBody>> {
      const key = buildCacheKey('admin:recruiting-bodies', params);
      return cachedGet(
        key,
        ['recruiting-bodies'],
        async () => {
          const paged = await client.get<PagedResponse<RecruitingBodyResponse>>(
            '/admin/recruiting-bodies',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapRecruitingBody);
        },
        options
      );
    },

    async createRecruitingBody(payload: RecruitingBodyRequest): Promise<RecruitingBody> {
      const dto = await client.post<RecruitingBodyResponse>('/admin/recruiting-bodies', payload);
      cacheCtrl.invalidate(['recruiting-bodies']);
      return mapRecruitingBody(dto);
    },

    async updateRecruitingBody(
      id: string,
      payload: RecruitingBodyRequest
    ): Promise<RecruitingBody> {
      const dto = await client.put<RecruitingBodyResponse>(
        `/admin/recruiting-bodies/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['recruiting-bodies', 'examinations']);
      return mapRecruitingBody(dto);
    },

    async transitionRecruitingBodyStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<RecruitingBody> {
      const dto = await client.patch<RecruitingBodyResponse>(
        `/admin/recruiting-bodies/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['recruiting-bodies', 'examinations']);
      return mapRecruitingBody(dto);
    },

    async deleteRecruitingBody(id: string): Promise<void> {
      await client.delete<void>(`/admin/recruiting-bodies/${encodeURIComponent(id)}`, {
        responseType: 'void',
      });
      cacheCtrl.invalidate(['recruiting-bodies']);
    },

    // ---------- Examinations ----------
    listExaminations(
      params: ListFilterParams & {
        categoryId?: string;
        recruitingBodyId?: string;
        level?: string;
        recruitmentStatus?: string;
        featured?: boolean;
      } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<Examination>> {
      const key = buildCacheKey('admin:examinations', params);
      return cachedGet(
        key,
        ['examinations'],
        async () => {
          const paged = await client.get<PagedResponse<ExaminationResponse>>(
            '/admin/examinations',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapExamination);
        },
        options
      );
    },

    async getExamination(id: string, options?: AdminQueryOptions): Promise<Examination> {
      const dto = await client.get<ExaminationResponse>(
        `/admin/examinations/${encodeURIComponent(id)}`,
        { signal: options?.signal }
      );
      return mapExamination(dto);
    },

    async createExamination(payload: ExaminationRequest): Promise<Examination> {
      const dto = await client.post<ExaminationResponse>('/admin/examinations', payload);
      cacheCtrl.invalidate(['examinations']);
      return mapExamination(dto);
    },

    async updateExamination(id: string, payload: ExaminationRequest): Promise<Examination> {
      const dto = await client.put<ExaminationResponse>(
        `/admin/examinations/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['examinations']);
      return mapExamination(dto);
    },

    async duplicateExamination(id: string): Promise<Examination> {
      const dto = await client.post<ExaminationResponse>(
        `/admin/examinations/${encodeURIComponent(id)}/duplicate`
      );
      cacheCtrl.invalidate(['examinations']);
      return mapExamination(dto);
    },

    async transitionExaminationStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<Examination> {
      const dto = await client.patch<ExaminationResponse>(
        `/admin/examinations/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['examinations']);
      return mapExamination(dto);
    },

    async archiveExamination(id: string): Promise<Examination> {
      const dto = await client.delete<ExaminationResponse>(
        `/admin/examinations/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['examinations']);
      return mapExamination(dto);
    },

    // ---------- Notifications ----------
    listNotifications(
      params: ListFilterParams & {
        examinationId?: string;
        categoryId?: string;
        recruitmentStatus?: string;
      } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<Notification>> {
      const key = buildCacheKey('admin:notifications', params);
      return cachedGet(
        key,
        ['notifications'],
        async () => {
          const paged = await client.get<PagedResponse<NotificationResponse>>(
            '/admin/notifications',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapNotification);
        },
        options
      );
    },

    async createNotification(payload: NotificationRequest): Promise<Notification> {
      const dto = await client.post<NotificationResponse>('/admin/notifications', payload);
      cacheCtrl.invalidate(['notifications']);
      return mapNotification(dto);
    },

    async updateNotification(id: string, payload: NotificationRequest): Promise<Notification> {
      const dto = await client.put<NotificationResponse>(
        `/admin/notifications/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['notifications']);
      return mapNotification(dto);
    },

    async transitionNotificationStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<Notification> {
      const dto = await client.patch<NotificationResponse>(
        `/admin/notifications/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['notifications']);
      return mapNotification(dto);
    },

    async archiveNotification(id: string): Promise<Notification> {
      const dto = await client.delete<NotificationResponse>(
        `/admin/notifications/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['notifications']);
      return mapNotification(dto);
    },

    // ---------- Syllabi ----------
    listSyllabi(
      params: ListFilterParams & { examinationId?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<Syllabus>> {
      const key = buildCacheKey('admin:syllabi', params);
      return cachedGet(
        key,
        ['syllabi'],
        async () => {
          const paged = await client.get<PagedResponse<SyllabusResponse>>('/admin/syllabi', {
            query: params,
            signal: options?.signal,
          });
          return mapPagedResponse(paged, mapSyllabus);
        },
        options
      );
    },

    async createSyllabus(payload: SyllabusRequest): Promise<Syllabus> {
      const dto = await client.post<SyllabusResponse>('/admin/syllabi', payload);
      cacheCtrl.invalidate(['syllabi']);
      return mapSyllabus(dto);
    },

    async updateSyllabus(id: string, payload: SyllabusRequest): Promise<Syllabus> {
      const dto = await client.put<SyllabusResponse>(
        `/admin/syllabi/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['syllabi']);
      return mapSyllabus(dto);
    },

    async transitionSyllabusStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<Syllabus> {
      const dto = await client.patch<SyllabusResponse>(
        `/admin/syllabi/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['syllabi']);
      return mapSyllabus(dto);
    },

    async archiveSyllabus(id: string): Promise<Syllabus> {
      const dto = await client.delete<SyllabusResponse>(
        `/admin/syllabi/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['syllabi']);
      return mapSyllabus(dto);
    },

    // ---------- Exam Patterns ----------
    listExamPatterns(
      params: ListFilterParams & { examinationId?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<ExamPattern>> {
      const key = buildCacheKey('admin:exam-patterns', params);
      return cachedGet(
        key,
        ['exam-patterns'],
        async () => {
          const paged = await client.get<PagedResponse<ExamPatternResponse>>(
            '/admin/exam-patterns',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapExamPattern);
        },
        options
      );
    },

    async createExamPattern(payload: ExamPatternRequest): Promise<ExamPattern> {
      const dto = await client.post<ExamPatternResponse>('/admin/exam-patterns', payload);
      cacheCtrl.invalidate(['exam-patterns']);
      return mapExamPattern(dto);
    },

    async updateExamPattern(id: string, payload: ExamPatternRequest): Promise<ExamPattern> {
      const dto = await client.put<ExamPatternResponse>(
        `/admin/exam-patterns/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['exam-patterns']);
      return mapExamPattern(dto);
    },

    async transitionExamPatternStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<ExamPattern> {
      const dto = await client.patch<ExamPatternResponse>(
        `/admin/exam-patterns/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['exam-patterns']);
      return mapExamPattern(dto);
    },

    async archiveExamPattern(id: string): Promise<ExamPattern> {
      const dto = await client.delete<ExamPatternResponse>(
        `/admin/exam-patterns/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['exam-patterns']);
      return mapExamPattern(dto);
    },

    // ---------- Study Resources (metadata; PDF file upload/download lives in platformApi.ts) ----------
    listStudyResources(
      params: ListFilterParams & {
        examinationId?: string;
        categoryId?: string;
        resourceType?: string;
      } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<StudyResource>> {
      const key = buildCacheKey('admin:study-resources', params);
      return cachedGet(
        key,
        ['study-resources'],
        async () => {
          const paged = await client.get<PagedResponse<StudyResourceResponse>>(
            '/admin/study-resources',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapStudyResource);
        },
        options
      );
    },

    async createStudyResource(payload: StudyResourceRequest): Promise<StudyResource> {
      const dto = await client.post<StudyResourceResponse>('/admin/study-resources', payload);
      cacheCtrl.invalidate(['study-resources']);
      return mapStudyResource(dto);
    },

    async updateStudyResource(id: string, payload: StudyResourceRequest): Promise<StudyResource> {
      const dto = await client.put<StudyResourceResponse>(
        `/admin/study-resources/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['study-resources']);
      return mapStudyResource(dto);
    },

    async transitionStudyResourceStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<StudyResource> {
      const dto = await client.patch<StudyResourceResponse>(
        `/admin/study-resources/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['study-resources']);
      return mapStudyResource(dto);
    },

    async archiveStudyResource(id: string): Promise<StudyResource> {
      const dto = await client.delete<StudyResourceResponse>(
        `/admin/study-resources/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['study-resources']);
      return mapStudyResource(dto);
    },

    // ---------- Preparation Roadmaps ----------
    listRoadmaps(
      params: ListFilterParams & { examinationId?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<PreparationRoadmap>> {
      const key = buildCacheKey('admin:roadmaps', params);
      return cachedGet(
        key,
        ['roadmaps'],
        async () => {
          const paged = await client.get<PagedResponse<PreparationRoadmapResponse>>(
            '/admin/roadmaps',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapRoadmap);
        },
        options
      );
    },

    async createRoadmap(payload: PreparationRoadmapRequest): Promise<PreparationRoadmap> {
      const dto = await client.post<PreparationRoadmapResponse>('/admin/roadmaps', payload);
      cacheCtrl.invalidate(['roadmaps']);
      return mapRoadmap(dto);
    },

    async updateRoadmap(
      id: string,
      payload: PreparationRoadmapRequest
    ): Promise<PreparationRoadmap> {
      const dto = await client.put<PreparationRoadmapResponse>(
        `/admin/roadmaps/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['roadmaps']);
      return mapRoadmap(dto);
    },

    async transitionRoadmapStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<PreparationRoadmap> {
      const dto = await client.patch<PreparationRoadmapResponse>(
        `/admin/roadmaps/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['roadmaps']);
      return mapRoadmap(dto);
    },

    async archiveRoadmap(id: string): Promise<PreparationRoadmap> {
      const dto = await client.delete<PreparationRoadmapResponse>(
        `/admin/roadmaps/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['roadmaps']);
      return mapRoadmap(dto);
    },

    // ---------- Preparation Strategies ----------
    listStrategies(
      params: ListFilterParams & { examinationId?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<PreparationStrategy>> {
      const key = buildCacheKey('admin:strategies', params);
      return cachedGet(
        key,
        ['strategies'],
        async () => {
          const paged = await client.get<PagedResponse<PreparationStrategyResponse>>(
            '/admin/strategies',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapStrategy);
        },
        options
      );
    },

    async createStrategy(payload: PreparationStrategyRequest): Promise<PreparationStrategy> {
      const dto = await client.post<PreparationStrategyResponse>('/admin/strategies', payload);
      cacheCtrl.invalidate(['strategies']);
      return mapStrategy(dto);
    },

    async updateStrategy(
      id: string,
      payload: PreparationStrategyRequest
    ): Promise<PreparationStrategy> {
      const dto = await client.put<PreparationStrategyResponse>(
        `/admin/strategies/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['strategies']);
      return mapStrategy(dto);
    },

    async transitionStrategyStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<PreparationStrategy> {
      const dto = await client.patch<PreparationStrategyResponse>(
        `/admin/strategies/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['strategies']);
      return mapStrategy(dto);
    },

    async archiveStrategy(id: string): Promise<PreparationStrategy> {
      const dto = await client.delete<PreparationStrategyResponse>(
        `/admin/strategies/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['strategies']);
      return mapStrategy(dto);
    },

    // ---------- Cutoff Records ----------
    listCutoffs(
      params: ListFilterParams & { examinationId?: string; cycleYear?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<CutoffRecord>> {
      const key = buildCacheKey('admin:cutoffs', params);
      return cachedGet(
        key,
        ['cutoffs'],
        async () => {
          const paged = await client.get<PagedResponse<CutoffRecordResponse>>('/admin/cutoffs', {
            query: params,
            signal: options?.signal,
          });
          return mapPagedResponse(paged, mapCutoff);
        },
        options
      );
    },

    async createCutoff(payload: CutoffRecordRequest): Promise<CutoffRecord> {
      const dto = await client.post<CutoffRecordResponse>('/admin/cutoffs', payload);
      cacheCtrl.invalidate(['cutoffs']);
      return mapCutoff(dto);
    },

    async updateCutoff(id: string, payload: CutoffRecordRequest): Promise<CutoffRecord> {
      const dto = await client.put<CutoffRecordResponse>(
        `/admin/cutoffs/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['cutoffs']);
      return mapCutoff(dto);
    },

    async transitionCutoffStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<CutoffRecord> {
      const dto = await client.patch<CutoffRecordResponse>(
        `/admin/cutoffs/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['cutoffs']);
      return mapCutoff(dto);
    },

    async deleteCutoff(id: string): Promise<void> {
      await client.delete<void>(`/admin/cutoffs/${encodeURIComponent(id)}`, {
        responseType: 'void',
      });
      cacheCtrl.invalidate(['cutoffs']);
    },

    // ---------- Current Affairs ----------
    listCurrentAffairs(
      params: ListFilterParams & { topic?: string } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<CurrentAffairsArticle>> {
      const key = buildCacheKey('admin:current-affairs', params);
      return cachedGet(
        key,
        ['current-affairs'],
        async () => {
          const paged = await client.get<PagedResponse<CurrentAffairsArticleResponse>>(
            '/admin/current-affairs',
            { query: params, signal: options?.signal }
          );
          return mapPagedResponse(paged, mapCurrentAffairsArticle);
        },
        options
      );
    },

    async createCurrentAffairs(
      payload: CurrentAffairsArticleRequest
    ): Promise<CurrentAffairsArticle> {
      const dto = await client.post<CurrentAffairsArticleResponse>(
        '/admin/current-affairs',
        payload
      );
      cacheCtrl.invalidate(['current-affairs']);
      return mapCurrentAffairsArticle(dto);
    },

    async updateCurrentAffairs(
      id: string,
      payload: CurrentAffairsArticleRequest
    ): Promise<CurrentAffairsArticle> {
      const dto = await client.put<CurrentAffairsArticleResponse>(
        `/admin/current-affairs/${encodeURIComponent(id)}`,
        payload
      );
      cacheCtrl.invalidate(['current-affairs']);
      return mapCurrentAffairsArticle(dto);
    },

    async transitionCurrentAffairsStatus(
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<CurrentAffairsArticle> {
      const dto = await client.patch<CurrentAffairsArticleResponse>(
        `/admin/current-affairs/${encodeURIComponent(id)}/editorial-status`,
        payload
      );
      cacheCtrl.invalidate(['current-affairs']);
      return mapCurrentAffairsArticle(dto);
    },

    async archiveCurrentAffairs(id: string): Promise<CurrentAffairsArticle> {
      const dto = await client.delete<CurrentAffairsArticleResponse>(
        `/admin/current-affairs/${encodeURIComponent(id)}`
      );
      cacheCtrl.invalidate(['current-affairs']);
      return mapCurrentAffairsArticle(dto);
    },

    // ---------- Unified Approvals ----------
    listApprovalQueue(
      params: {
        status?: string;
        entityType?: ApprovalEntityType | '';
        q?: string;
        page?: number;
        size?: number;
      } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<ApprovalQueueItemResponse>> {
      const key = buildCacheKey('admin:approvals:queue', params);
      return cachedGet(
        key,
        ['approvals'],
        () =>
          client.get<PagedResponse<ApprovalQueueItemResponse>>('/admin/approvals/queue', {
            query: params,
            signal: options?.signal,
          }),
        options
      );
    },

    listApprovalHistory(
      params: { page?: number; size?: number } = {},
      options?: AdminQueryOptions
    ): Promise<PagedResponse<EditorialReviewResponse>> {
      const key = buildCacheKey('admin:approvals:history', params);
      return cachedGet(
        key,
        ['approvals'],
        () =>
          client.get<PagedResponse<EditorialReviewResponse>>('/admin/approvals/history', {
            query: params,
            signal: options?.signal,
          }),
        options
      );
    },

    listEntityReviews(
      entityType: ApprovalEntityType,
      id: string,
      options?: AdminQueryOptions
    ): Promise<EditorialReviewResponse[]> {
      return client.get<EditorialReviewResponse[]>(
        `/admin/approvals/${encodeURIComponent(entityType)}/${encodeURIComponent(id)}/reviews`,
        { signal: options?.signal }
      );
    },

    async transitionApprovalStatus(
      entityType: ApprovalEntityType,
      id: string,
      payload: EditorialStatusTransitionRequest
    ): Promise<ApprovalQueueItemResponse> {
      const dto = await client.patch<ApprovalQueueItemResponse>(
        `/admin/approvals/${encodeURIComponent(entityType)}/${encodeURIComponent(id)}`,
        payload
      );
      const tag = ENTITY_TAG_MAP[entityType];
      cacheCtrl.invalidate(tag ? [tag, 'approvals'] : ['approvals']);
      return dto;
    },
  };
}

export const adminContentApi = createAdminContentApi();
