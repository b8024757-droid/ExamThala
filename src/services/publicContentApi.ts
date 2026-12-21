// ============================================================================
// Public Content API Service (Unauthenticated, Published-Only)
// Covers all 21 PublicContentController endpoints under /api/v1/public.
// Never sends Authorization headers or touches the admin cache.
// Pure TypeScript module (Node 22 compatible).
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
  CategoryResponse,
  CurrentAffairsArticleResponse,
  CutoffRecordResponse,
  ExaminationResponse,
  ExamPatternResponse,
  NotificationResponse,
  PreparationRoadmapResponse,
  PreparationStrategyResponse,
  PublicHomepageResponse,
  PublicSearchResponse,
  RecruitingBodyResponse,
  StudyResourceResponse,
  SyllabusResponse,
} from '../types/contentApi.ts';
import {
  filterPublishedOnly,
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
  buildCacheKey,
  publicContentCache,
  type ContentCacheTag,
  type ScopedContentCache,
} from './contentCache.ts';

export interface PublicHomepageData {
  categories: Category[];
  featuredExaminations: Examination[];
  latestNotifications: Notification[];
  studyResources: StudyResource[];
  roadmaps: PreparationRoadmap[];
  currentAffairs: CurrentAffairsArticle[];
}

export interface PublicSearchData {
  query: string;
  examinations: Examination[];
  notifications: Notification[];
  studyResources: StudyResource[];
  currentAffairs: CurrentAffairsArticle[];
  syllabi: Syllabus[];
}

export interface PublicCallOptions {
  signal?: AbortSignal;
  bypassCache?: boolean;
}

const PUBLIC_GET_RETRY = { retries: 1, baseDelayMs: 250 };

export function createPublicContentApi(
  client: ApiClient = apiClient,
  cache: ScopedContentCache = publicContentCache
) {
  async function cachedGet<T>(
    key: string,
    tags: readonly ContentCacheTag[],
    fetcher: () => Promise<T>,
    options?: PublicCallOptions
  ): Promise<T> {
    if (!options?.bypassCache) {
      const hit = cache.get<T>(key);
      if (hit !== undefined) return hit;
    }
    const result = await fetcher();
    cache.set(key, result, tags);
    return result;
  }

  return {
    getHomepage(options?: PublicCallOptions): Promise<PublicHomepageData> {
      const key = buildCacheKey('public:homepage');
      return cachedGet(
        key,
        ['homepage'],
        async () => {
          const dto = await client.get<PublicHomepageResponse>('/public/homepage', {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return {
            categories: filterPublishedOnly((dto.categories ?? []).map(mapCategory)),
            featuredExaminations: filterPublishedOnly(
              (dto.featuredExaminations ?? []).map(mapExamination)
            ),
            latestNotifications: filterPublishedOnly(
              (dto.latestNotifications ?? []).map(mapNotification)
            ),
            studyResources: filterPublishedOnly((dto.studyResources ?? []).map(mapStudyResource)),
            roadmaps: filterPublishedOnly((dto.roadmaps ?? []).map(mapRoadmap)),
            currentAffairs: filterPublishedOnly(
              (dto.currentAffairs ?? []).map(mapCurrentAffairsArticle)
            ),
          };
        },
        options
      );
    },

    getCategories(options?: PublicCallOptions): Promise<Category[]> {
      const key = buildCacheKey('public:categories');
      return cachedGet(
        key,
        ['categories'],
        async () => {
          const dtos = await client.get<CategoryResponse[]>('/public/categories', {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return filterPublishedOnly((dtos ?? []).map(mapCategory));
        },
        options
      );
    },

    getRecruitingBodies(
      params?: { jurisdiction?: 'central' | 'state' },
      options?: PublicCallOptions
    ): Promise<RecruitingBody[]> {
      const key = buildCacheKey('public:recruiting-bodies', params);
      return cachedGet(
        key,
        ['recruiting-bodies'],
        async () => {
          const dtos = await client.get<RecruitingBodyResponse[]>('/public/recruiting-bodies', {
            query: params,
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return filterPublishedOnly((dtos ?? []).map(mapRecruitingBody));
        },
        options
      );
    },

    getExaminations(
      params: {
        q?: string;
        categoryId?: string;
        level?: string;
        recruitmentStatus?: string;
        featured?: boolean;
        page?: number;
        size?: number;
        sortBy?: string;
        sortDir?: 'asc' | 'desc';
      } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<Examination>> {
      const key = buildCacheKey('public:examinations', params);
      return cachedGet(
        key,
        ['examinations'],
        async () => {
          const paged = await client.get<PagedResponse<ExaminationResponse>>(
            '/public/examinations',
            {
              query: params,
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          const mapped = mapPagedResponse(paged, mapExamination);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getExaminationBySlug(slug: string, options?: PublicCallOptions): Promise<Examination> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:examination:${encoded}`);
      return cachedGet(
        key,
        ['examinations'],
        async () => {
          const dto = await client.get<ExaminationResponse>(`/public/examinations/${encoded}`, {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return mapExamination(dto);
        },
        options
      );
    },

    getNotifications(
      params: {
        q?: string;
        examinationId?: string;
        categoryId?: string;
        recruitmentStatus?: string;
        page?: number;
        size?: number;
        sortBy?: string;
        sortDir?: 'asc' | 'desc';
      } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<Notification>> {
      const key = buildCacheKey('public:notifications', params);
      return cachedGet(
        key,
        ['notifications'],
        async () => {
          const paged = await client.get<PagedResponse<NotificationResponse>>(
            '/public/notifications',
            {
              query: params,
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          const mapped = mapPagedResponse(paged, mapNotification);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getNotificationBySlug(slug: string, options?: PublicCallOptions): Promise<Notification> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:notification:${encoded}`);
      return cachedGet(
        key,
        ['notifications'],
        async () => {
          const dto = await client.get<NotificationResponse>(`/public/notifications/${encoded}`, {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return mapNotification(dto);
        },
        options
      );
    },

    getExamCalendar(options?: PublicCallOptions): Promise<Notification[]> {
      const key = buildCacheKey('public:exam-calendar');
      return cachedGet(
        key,
        ['exam-calendar', 'notifications'],
        async () => {
          const dtos = await client.get<NotificationResponse[]>('/public/exam-calendar', {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return filterPublishedOnly((dtos ?? []).map(mapNotification));
        },
        options
      );
    },

    getSyllabi(
      params: { q?: string; examinationId?: string; page?: number; size?: number } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<Syllabus>> {
      const key = buildCacheKey('public:syllabi', params);
      return cachedGet(
        key,
        ['syllabi'],
        async () => {
          const paged = await client.get<PagedResponse<SyllabusResponse>>('/public/syllabi', {
            query: params,
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          const mapped = mapPagedResponse(paged, mapSyllabus);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getSyllabusBySlug(slug: string, options?: PublicCallOptions): Promise<Syllabus> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:syllabus:${encoded}`);
      return cachedGet(
        key,
        ['syllabi'],
        async () => {
          const dto = await client.get<SyllabusResponse>(`/public/syllabi/${encoded}`, {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return mapSyllabus(dto);
        },
        options
      );
    },

    getExamPatterns(
      params: { examinationId?: string } = {},
      options?: PublicCallOptions
    ): Promise<ExamPattern[]> {
      const key = buildCacheKey('public:exam-patterns', params);
      return cachedGet(
        key,
        ['exam-patterns'],
        async () => {
          const dtos = await client.get<ExamPatternResponse[]>('/public/exam-patterns', {
            query: params,
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return filterPublishedOnly((dtos ?? []).map(mapExamPattern));
        },
        options
      );
    },

    getStudyResources(
      params: {
        q?: string;
        examinationId?: string;
        categoryId?: string;
        resourceType?: string;
        page?: number;
        size?: number;
        sortBy?: string;
        sortDir?: 'asc' | 'desc';
      } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<StudyResource>> {
      const key = buildCacheKey('public:study-resources', params);
      return cachedGet(
        key,
        ['study-resources'],
        async () => {
          const paged = await client.get<PagedResponse<StudyResourceResponse>>(
            '/public/study-resources',
            {
              query: params,
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          const mapped = mapPagedResponse(paged, mapStudyResource);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getStudyResourceBySlug(slug: string, options?: PublicCallOptions): Promise<StudyResource> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:study-resource:${encoded}`);
      return cachedGet(
        key,
        ['study-resources'],
        async () => {
          const dto = await client.get<StudyResourceResponse>(
            `/public/study-resources/${encoded}`,
            {
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          return mapStudyResource(dto);
        },
        options
      );
    },

    getRoadmaps(
      params: { examinationId?: string; page?: number; size?: number } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<PreparationRoadmap>> {
      const key = buildCacheKey('public:roadmaps', params);
      return cachedGet(
        key,
        ['roadmaps'],
        async () => {
          const paged = await client.get<PagedResponse<PreparationRoadmapResponse>>(
            '/public/roadmaps',
            {
              query: params,
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          const mapped = mapPagedResponse(paged, mapRoadmap);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getRoadmapBySlug(slug: string, options?: PublicCallOptions): Promise<PreparationRoadmap> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:roadmap:${encoded}`);
      return cachedGet(
        key,
        ['roadmaps'],
        async () => {
          const dto = await client.get<PreparationRoadmapResponse>(`/public/roadmaps/${encoded}`, {
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return mapRoadmap(dto);
        },
        options
      );
    },

    getStrategies(
      params: { examinationId?: string; page?: number; size?: number } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<PreparationStrategy>> {
      const key = buildCacheKey('public:strategies', params);
      return cachedGet(
        key,
        ['strategies'],
        async () => {
          const paged = await client.get<PagedResponse<PreparationStrategyResponse>>(
            '/public/strategies',
            {
              query: params,
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          const mapped = mapPagedResponse(paged, mapStrategy);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getStrategyBySlug(slug: string, options?: PublicCallOptions): Promise<PreparationStrategy> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:strategy:${encoded}`);
      return cachedGet(
        key,
        ['strategies'],
        async () => {
          const dto = await client.get<PreparationStrategyResponse>(
            `/public/strategies/${encoded}`,
            {
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          return mapStrategy(dto);
        },
        options
      );
    },

    getCutoffs(
      params: { examinationId?: string; cycleYear?: string } = {},
      options?: PublicCallOptions
    ): Promise<CutoffRecord[]> {
      const key = buildCacheKey('public:cutoffs', params);
      return cachedGet(
        key,
        ['cutoffs'],
        async () => {
          const dtos = await client.get<CutoffRecordResponse[]>('/public/cutoffs', {
            query: params,
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return filterPublishedOnly((dtos ?? []).map(mapCutoff));
        },
        options
      );
    },

    getCurrentAffairs(
      params: { topic?: string; q?: string; page?: number; size?: number } = {},
      options?: PublicCallOptions
    ): Promise<PagedResponse<CurrentAffairsArticle>> {
      const key = buildCacheKey('public:current-affairs', params);
      return cachedGet(
        key,
        ['current-affairs'],
        async () => {
          const paged = await client.get<PagedResponse<CurrentAffairsArticleResponse>>(
            '/public/current-affairs',
            {
              query: params,
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          const mapped = mapPagedResponse(paged, mapCurrentAffairsArticle);
          return { ...mapped, content: filterPublishedOnly(mapped.content) };
        },
        options
      );
    },

    getCurrentAffairsBySlug(
      slug: string,
      options?: PublicCallOptions
    ): Promise<CurrentAffairsArticle> {
      const encoded = encodeURIComponent(slug);
      const key = buildCacheKey(`public:current-affairs:${encoded}`);
      return cachedGet(
        key,
        ['current-affairs'],
        async () => {
          const dto = await client.get<CurrentAffairsArticleResponse>(
            `/public/current-affairs/${encoded}`,
            {
              skipAuth: true,
              skipRefresh: true,
              signal: options?.signal,
              retry: PUBLIC_GET_RETRY,
            }
          );
          return mapCurrentAffairsArticle(dto);
        },
        options
      );
    },

    search(
      params: { q: string; type?: string; limit?: number },
      options?: PublicCallOptions
    ): Promise<PublicSearchData> {
      const key = buildCacheKey('public:search', params);
      return cachedGet(
        key,
        ['search'],
        async () => {
          const dto = await client.get<PublicSearchResponse>('/public/search', {
            query: params,
            skipAuth: true,
            skipRefresh: true,
            signal: options?.signal,
            retry: PUBLIC_GET_RETRY,
          });
          return {
            query: dto.query ?? params.q,
            examinations: filterPublishedOnly((dto.examinations ?? []).map(mapExamination)),
            notifications: filterPublishedOnly((dto.notifications ?? []).map(mapNotification)),
            studyResources: filterPublishedOnly((dto.studyResources ?? []).map(mapStudyResource)),
            currentAffairs: filterPublishedOnly(
              (dto.currentAffairs ?? []).map(mapCurrentAffairsArticle)
            ),
            syllabi: filterPublishedOnly((dto.syllabi ?? []).map(mapSyllabus)),
          };
        },
        options
      );
    },
  };
}

export const publicContentApi = createPublicContentApi();
