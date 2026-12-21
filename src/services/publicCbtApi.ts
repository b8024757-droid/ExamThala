// ============================================================================
// Public CBT & Anonymous Attempt API Service
// - Always unauthenticated relative to admin JWT (skipAuth: true, skipRefresh: true).
// - Uses X-Attempt-Token ONLY for anonymous attempt-scoped endpoints.
// - Never retries mutations or leaks attempt tokens into URLs/logs.
// - Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

import { apiClient, type ApiClient } from './apiClient.ts';
import { ATTEMPT_TOKEN_HEADER } from './attemptCredentialStore.ts';
import { buildCacheKey, publicContentCache, type ScopedContentCache } from './contentCache.ts';
import {
  mapDailyPracticeCheck,
  mapIssueReport,
  mapPublicMockTest,
  mapPublicQuestion,
  mapTestResult,
  type NormalizedDailyPracticeCheck,
  type NormalizedPublicMockTest,
  type NormalizedPublicQuestion,
  type NormalizedTestResult,
} from './cbtMappers.ts';
import type { PagedResponse } from '../types/api.ts';
import type {
  DailyPracticeCheckResponse,
  PublicMockTestResponse,
  PublicQuestionPayloadResponse,
  QuestionIssueReportRequest,
  QuestionIssueReportResponse,
  ResumeAttemptResponse,
  SaveAttemptResponseRequest,
  StartAttemptRequest,
  StartAttemptResponse,
  SubmitAttemptRequest,
  TestResultResponse,
} from '../types/cbtApi.ts';

export interface PublicMockTestQuery {
  examinationId?: string;
  testType?: string;
  difficulty?: string;
  language?: string;
  featured?: boolean;
  q?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface RequestOptions {
  signal?: AbortSignal;
  bypassCache?: boolean;
}

function attemptHeaders(attemptToken: string): Record<string, string> {
  return { [ATTEMPT_TOKEN_HEADER]: attemptToken };
}

function mapPaged<T, R>(page: PagedResponse<T>, mapper: (item: T) => R): PagedResponse<R> {
  return {
    content: Array.isArray(page?.content) ? page.content.map(mapper) : [],
    page: page?.page ?? 0,
    size: page?.size ?? 0,
    totalElements: page?.totalElements ?? 0,
    totalPages: page?.totalPages ?? 0,
  };
}

export function createPublicCbtApi(
  client: ApiClient = apiClient,
  cache: ScopedContentCache = publicContentCache
) {
  return {
    async listMockTests(
      params: PublicMockTestQuery = {},
      options: RequestOptions = {}
    ): Promise<PagedResponse<NormalizedPublicMockTest>> {
      const key = buildCacheKey(
        'public/mock-tests',
        params as Record<string, string | number | boolean | undefined>
      );
      if (!options.bypassCache) {
        const cached = cache.get<PagedResponse<NormalizedPublicMockTest>>(key);
        if (cached) return cached;
      }
      const res = await client.get<PagedResponse<PublicMockTestResponse>>('/public/mock-tests', {
        query: params as Record<string, string | number | boolean | undefined>,
        skipAuth: true,
        skipRefresh: true,
        signal: options.signal,
      });
      const mapped = mapPaged(res, mapPublicMockTest);
      cache.set(key, mapped, ['mock-tests'], 45_000);
      return mapped;
    },

    async getMockTestBySlug(
      slug: string,
      options: RequestOptions = {}
    ): Promise<NormalizedPublicMockTest> {
      const key = buildCacheKey(`public/mock-tests/${encodeURIComponent(slug)}`);
      if (!options.bypassCache) {
        const cached = cache.get<NormalizedPublicMockTest>(key);
        if (cached) return cached;
      }
      const res = await client.get<PublicMockTestResponse>(
        `/public/mock-tests/${encodeURIComponent(slug)}`,
        {
          skipAuth: true,
          skipRefresh: true,
          signal: options.signal,
        }
      );
      const mapped = mapPublicMockTest(res);
      cache.set(key, mapped, ['mock-tests'], 45_000);
      return mapped;
    },

    async startAttempt(
      mockTestId: string,
      body: StartAttemptRequest,
      signal?: AbortSignal
    ): Promise<
      StartAttemptResponse & {
        test: NormalizedPublicMockTest;
        questions: NormalizedPublicQuestion[];
      }
    > {
      const res = await client.post<StartAttemptResponse>(
        `/public/mock-tests/${encodeURIComponent(mockTestId)}/attempts`,
        body,
        {
          skipAuth: true,
          skipRefresh: true,
          signal,
        }
      );
      return {
        attemptToken: res.attemptToken,
        attempt: res.attempt,
        test: mapPublicMockTest(res.test),
        questions: (res.questions ?? []).map(mapPublicQuestion),
      };
    },

    async resumeAttempt(
      attemptId: string,
      attemptToken: string,
      signal?: AbortSignal
    ): Promise<{
      attempt: ResumeAttemptResponse['attempt'];
      test: NormalizedPublicMockTest;
      questions: NormalizedPublicQuestion[];
    }> {
      const res = await client.get<ResumeAttemptResponse>(
        `/public/attempts/${encodeURIComponent(attemptId)}`,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
      return {
        attempt: res.attempt,
        test: mapPublicMockTest(res.test),
        questions: (res.questions ?? []).map(mapPublicQuestion),
      };
    },

    async getAttemptQuestions(
      attemptId: string,
      attemptToken: string,
      signal?: AbortSignal
    ): Promise<NormalizedPublicQuestion[]> {
      const res = await client.get<PublicQuestionPayloadResponse[]>(
        `/public/attempts/${encodeURIComponent(attemptId)}/questions`,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
      return (Array.isArray(res) ? res : []).map(mapPublicQuestion);
    },

    async saveResponse(
      attemptId: string,
      questionId: string,
      attemptToken: string,
      body: SaveAttemptResponseRequest,
      signal?: AbortSignal
    ) {
      return client.put<Record<string, unknown>>(
        `/public/attempts/${encodeURIComponent(attemptId)}/responses/${encodeURIComponent(questionId)}`,
        body,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
    },

    async markQuestionVisited(
      attemptId: string,
      questionId: string,
      attemptToken: string,
      signal?: AbortSignal
    ) {
      return client.post<Record<string, unknown>>(
        `/public/attempts/${encodeURIComponent(attemptId)}/questions/${encodeURIComponent(questionId)}/visit`,
        undefined,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
    },

    async submitAttempt(
      attemptId: string,
      attemptToken: string,
      body: SubmitAttemptRequest = { reason: 'user_submitted' },
      signal?: AbortSignal
    ): Promise<NormalizedTestResult> {
      const res = await client.post<TestResultResponse>(
        `/public/attempts/${encodeURIComponent(attemptId)}/submit`,
        body,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
      return mapTestResult(res);
    },

    async getResult(
      attemptId: string,
      attemptToken: string,
      signal?: AbortSignal
    ): Promise<NormalizedTestResult> {
      const res = await client.get<TestResultResponse>(
        `/public/attempts/${encodeURIComponent(attemptId)}/result`,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
      return mapTestResult(res);
    },

    async getDailyPractice(
      limit = 3,
      options: RequestOptions = {}
    ): Promise<NormalizedPublicQuestion[]> {
      const key = buildCacheKey('public/daily-practice', { limit });
      if (!options.bypassCache) {
        const cached = cache.get<NormalizedPublicQuestion[]>(key);
        if (cached) return cached;
      }
      const res = await client.get<PublicQuestionPayloadResponse[]>('/public/daily-practice', {
        query: { limit },
        skipAuth: true,
        skipRefresh: true,
        signal: options.signal,
      });
      const mapped = (Array.isArray(res) ? res : []).map(mapPublicQuestion);
      cache.set(key, mapped, ['daily-practice'], 60_000);
      return mapped;
    },

    async checkDailyPracticeAnswer(
      questionId: string,
      selectedOptionId: string,
      signal?: AbortSignal
    ): Promise<NormalizedDailyPracticeCheck> {
      const res = await client.post<DailyPracticeCheckResponse>(
        `/public/daily-practice/${encodeURIComponent(questionId)}/check`,
        { selectedOptionId },
        {
          skipAuth: true,
          skipRefresh: true,
          signal,
        }
      );
      return mapDailyPracticeCheck(res);
    },

    async submitAttemptIssueReport(
      attemptId: string,
      attemptToken: string,
      body: QuestionIssueReportRequest,
      signal?: AbortSignal
    ): Promise<QuestionIssueReportResponse> {
      const res = await client.post<QuestionIssueReportResponse>(
        `/public/attempts/${encodeURIComponent(attemptId)}/issue-reports`,
        body,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptHeaders(attemptToken),
          signal,
        }
      );
      return mapIssueReport(res);
    },

    async submitPublicIssueReport(
      body: QuestionIssueReportRequest,
      attemptToken?: string,
      signal?: AbortSignal
    ): Promise<QuestionIssueReportResponse> {
      const res = await client.post<QuestionIssueReportResponse>(
        '/public/issue-reports',
        body,
        {
          skipAuth: true,
          skipRefresh: true,
          headers: attemptToken ? attemptHeaders(attemptToken) : undefined,
          signal,
        }
      );
      return mapIssueReport(res);
    },
  };
}

export const publicCbtApi = createPublicCbtApi();
