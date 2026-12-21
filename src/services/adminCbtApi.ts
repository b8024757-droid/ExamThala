// ============================================================================
// Admin CBT, Question Bank, Mock Tests, Issue Reports, Analytics & PDF Import
// - Never auto-retries mutations (POST/PUT/PATCH/DELETE).
// - Uses isolated adminContentCache & invalidates affected public/admin tags
//   only AFTER backend confirms success.
// - Pure TypeScript module (Node 22 compatible for unit testing).
// ============================================================================

import { apiClient, type ApiClient } from './apiClient.ts';
import {
  adminContentCache,
  buildCacheKey,
  createCacheController,
  publicContentCache,
  type ContentCacheTag,
  type ScopedContentCache,
} from './contentCache.ts';
import {
  mapAdminMockTest,
  mapAdminQuestion,
  mapIssueReport,
  mapMockTestAnalytics,
  mapPdfImportJob,
  mapPdfProgress,
  type NormalizedAdminMockTest,
  type NormalizedAdminQuestion,
  type NormalizedMockTestAnalytics,
  type NormalizedPdfImportJob,
} from './cbtMappers.ts';
import type { PagedResponse } from '../types/api.ts';
import type {
  BulkCategorizeQuestionsRequest,
  BulkCategorizeResponse,
  FinalizePdfImportRequest,
  MockTestAnalyticsResponse,
  MockTestRequest,
  MockTestResponse,
  MockTestValidationReportResponse,
  OcrStatusResponse,
  PdfExtractedQuestionResponse,
  PdfFinalizeResultResponse,
  PdfImportJobProgressResponse,
  PdfImportJobResponse,
  QuestionIssueReportResponse,
  QuestionRequest,
  QuestionResponse,
  UpdateExtractedQuestionRequest,
  UpdateIssueReportRequest,
} from '../types/cbtApi.ts';

export type QuestionListParams = {
  examinationId?: string;
  subject?: string;
  topic?: string;
  difficulty?: string;
  language?: string;
  source?: string;
  verificationStatus?: string;
  archived?: boolean;
  q?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
};

export type MockTestListParams = {
  examinationId?: string;
  testType?: string;
  difficulty?: string;
  language?: string;
  editorialStatus?: string;
  featured?: boolean;
  q?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
};

export type IssueReportListParams = {
  status?: string;
  mockTestId?: string;
  questionId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
};

export type PdfJobListParams = {
  examinationId?: string;
  status?: string;
  language?: string;
  q?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
};

export interface AdminCbtRequestOptions {
  signal?: AbortSignal;
  bypassCache?: boolean;
}

export interface UploadPdfParams {
  file: File;
  examinationId: string;
  subject: string;
  language: string;
  copyrightAcknowledged: boolean;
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

export function createAdminCbtApi(
  client: ApiClient = apiClient,
  adminCache: ScopedContentCache = adminContentCache,
  publicCache: ScopedContentCache = publicContentCache
) {
  const caches = createCacheController(publicCache, adminCache);

  const invalidate = (tags: readonly ContentCacheTag[]) => {
    caches.invalidate(tags);
  };

  return {
    // ------------------------------------------------------------------
    // Question Bank (/api/v1/admin/questions)
    // ------------------------------------------------------------------
    async listQuestions(
      params: QuestionListParams = {},
      options: AdminCbtRequestOptions = {}
    ): Promise<PagedResponse<NormalizedAdminQuestion>> {
      const key = buildCacheKey('admin/questions', params);
      if (!options.bypassCache) {
        const cached = adminCache.get<PagedResponse<NormalizedAdminQuestion>>(key);
        if (cached) return cached;
      }
      const res = await client.get<PagedResponse<QuestionResponse>>('/admin/questions', {
        query: params,
        signal: options.signal,
      });
      const mapped = mapPaged(res, mapAdminQuestion);
      adminCache.set(key, mapped, ['questions'], 20_000);
      return mapped;
    },

    async getQuestion(id: string, signal?: AbortSignal): Promise<NormalizedAdminQuestion> {
      const res = await client.get<QuestionResponse>(
        `/admin/questions/${encodeURIComponent(id)}`,
        { signal }
      );
      return mapAdminQuestion(res);
    },

    async createQuestion(body: QuestionRequest): Promise<NormalizedAdminQuestion> {
      const res = await client.post<QuestionResponse>('/admin/questions', body);
      invalidate(['questions', 'daily-practice']);
      return mapAdminQuestion(res);
    },

    async updateQuestion(id: string, body: QuestionRequest): Promise<NormalizedAdminQuestion> {
      const res = await client.put<QuestionResponse>(
        `/admin/questions/${encodeURIComponent(id)}`,
        body
      );
      invalidate(['questions', 'daily-practice']);
      return mapAdminQuestion(res);
    },

    async duplicateQuestion(id: string): Promise<NormalizedAdminQuestion> {
      const res = await client.post<QuestionResponse>(
        `/admin/questions/${encodeURIComponent(id)}/duplicate`
      );
      invalidate(['questions']);
      return mapAdminQuestion(res);
    },

    async setQuestionArchived(id: string, archived: boolean): Promise<NormalizedAdminQuestion> {
      const res = await client.patch<QuestionResponse>(
        `/admin/questions/${encodeURIComponent(id)}/archive`,
        undefined,
        { query: { archived } }
      );
      invalidate(['questions', 'daily-practice']);
      return mapAdminQuestion(res);
    },

    async updateQuestionVerification(
      id: string,
      status: string,
      extractionWarning?: string
    ): Promise<NormalizedAdminQuestion> {
      const res = await client.patch<QuestionResponse>(
        `/admin/questions/${encodeURIComponent(id)}/verification`,
        undefined,
        { query: { status, extractionWarning } }
      );
      invalidate(['questions', 'daily-practice']);
      return mapAdminQuestion(res);
    },

    async bulkCategorize(body: BulkCategorizeQuestionsRequest): Promise<BulkCategorizeResponse> {
      const res = await client.post<BulkCategorizeResponse>(
        '/admin/questions/bulk-categorize',
        body
      );
      invalidate(['questions']);
      return res;
    },

    // ------------------------------------------------------------------
    // Issue Reports (/api/v1/admin/issue-reports)
    // ------------------------------------------------------------------
    async listIssueReports(
      params: IssueReportListParams = {},
      options: AdminCbtRequestOptions = {}
    ): Promise<PagedResponse<QuestionIssueReportResponse>> {
      const key = buildCacheKey('admin/issue-reports', params);
      if (!options.bypassCache) {
        const cached = adminCache.get<PagedResponse<QuestionIssueReportResponse>>(key);
        if (cached) return cached;
      }
      const res = await client.get<PagedResponse<QuestionIssueReportResponse>>(
        '/admin/issue-reports',
        { query: params, signal: options.signal }
      );
      const mapped = mapPaged(res, mapIssueReport);
      adminCache.set(key, mapped, ['issue-reports'], 20_000);
      return mapped;
    },

    async updateIssueReport(
      id: string,
      body: UpdateIssueReportRequest
    ): Promise<QuestionIssueReportResponse> {
      const res = await client.patch<QuestionIssueReportResponse>(
        `/admin/issue-reports/${encodeURIComponent(id)}`,
        body
      );
      invalidate(['issue-reports', 'mock-tests']);
      return mapIssueReport(res);
    },

    // ------------------------------------------------------------------
    // Mock Tests & Analytics (/api/v1/admin/mock-tests)
    // ------------------------------------------------------------------
    async listMockTests(
      params: MockTestListParams = {},
      options: AdminCbtRequestOptions = {}
    ): Promise<PagedResponse<NormalizedAdminMockTest>> {
      const key = buildCacheKey('admin/mock-tests', params);
      if (!options.bypassCache) {
        const cached = adminCache.get<PagedResponse<NormalizedAdminMockTest>>(key);
        if (cached) return cached;
      }
      const res = await client.get<PagedResponse<MockTestResponse>>('/admin/mock-tests', {
        query: params,
        signal: options.signal,
      });
      const mapped = mapPaged(res, mapAdminMockTest);
      adminCache.set(key, mapped, ['mock-tests'], 20_000);
      return mapped;
    },

    async getMockTest(id: string, signal?: AbortSignal): Promise<NormalizedAdminMockTest> {
      const res = await client.get<MockTestResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}`,
        { signal }
      );
      return mapAdminMockTest(res);
    },

    async createMockTest(body: MockTestRequest): Promise<NormalizedAdminMockTest> {
      const res = await client.post<MockTestResponse>('/admin/mock-tests', body);
      invalidate(['mock-tests']);
      return mapAdminMockTest(res);
    },

    async updateMockTest(id: string, body: MockTestRequest): Promise<NormalizedAdminMockTest> {
      const res = await client.put<MockTestResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}`,
        body
      );
      invalidate(['mock-tests']);
      return mapAdminMockTest(res);
    },

    async submitForReview(id: string): Promise<NormalizedAdminMockTest> {
      const res = await client.post<MockTestResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}/submit-review`
      );
      invalidate(['mock-tests']);
      return mapAdminMockTest(res);
    },

    async getValidationReport(
      id: string,
      versionId: string,
      signal?: AbortSignal
    ): Promise<MockTestValidationReportResponse> {
      return client.get<MockTestValidationReportResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/validation`,
        { signal }
      );
    },

    async createRevision(id: string, major = false): Promise<NormalizedAdminMockTest> {
      const res = await client.post<MockTestResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}/revisions`,
        undefined,
        { query: { major } }
      );
      invalidate(['mock-tests']);
      return mapAdminMockTest(res);
    },

    async publishVersion(id: string, versionId: string): Promise<NormalizedAdminMockTest> {
      const res = await client.post<MockTestResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/publish`
      );
      invalidate(['mock-tests', 'daily-practice']);
      return mapAdminMockTest(res);
    },

    async archiveMockTest(id: string): Promise<NormalizedAdminMockTest> {
      const res = await client.post<MockTestResponse>(
        `/admin/mock-tests/${encodeURIComponent(id)}/archive`
      );
      invalidate(['mock-tests', 'daily-practice']);
      return mapAdminMockTest(res);
    },

    async getAnalytics(
      params: { mockTestId?: string; versionId?: string } = {},
      options: AdminCbtRequestOptions = {}
    ): Promise<NormalizedMockTestAnalytics> {
      const key = buildCacheKey('admin/mock-tests/analytics', params);
      if (!options.bypassCache) {
        const cached = adminCache.get<NormalizedMockTestAnalytics>(key);
        if (cached) return cached;
      }
      const res = await client.get<MockTestAnalyticsResponse>('/admin/mock-tests/analytics', {
        query: params,
        signal: options.signal,
      });
      const mapped = mapMockTestAnalytics(res);
      adminCache.set(key, mapped, ['mock-tests', 'issue-reports'], 15_000);
      return mapped;
    },

    // ------------------------------------------------------------------
    // PDF Import & OCR (/api/v1/admin/pdf-imports)
    // ------------------------------------------------------------------
    async getOcrStatus(language = 'bilingual', signal?: AbortSignal): Promise<OcrStatusResponse> {
      return client.get<OcrStatusResponse>('/admin/pdf-imports/ocr-status', {
        query: { language },
        signal,
      });
    },

    async uploadPdf(params: UploadPdfParams, signal?: AbortSignal): Promise<NormalizedPdfImportJob> {
      const formData = new FormData();
      formData.append('file', params.file);
      formData.append('examinationId', params.examinationId);
      formData.append('subject', params.subject);
      formData.append('language', params.language);
      formData.append('copyrightAcknowledged', String(params.copyrightAcknowledged));

      const res = await client.post<PdfImportJobResponse>('/admin/pdf-imports', formData, {
        signal,
      });
      invalidate(['pdf-imports']);
      return mapPdfImportJob(res);
    },

    async listJobs(
      params: PdfJobListParams = {},
      options: AdminCbtRequestOptions = {}
    ): Promise<PagedResponse<NormalizedPdfImportJob>> {
      const key = buildCacheKey('admin/pdf-imports', params);
      if (!options.bypassCache) {
        const cached = adminCache.get<PagedResponse<NormalizedPdfImportJob>>(key);
        if (cached) return cached;
      }
      const res = await client.get<PagedResponse<PdfImportJobResponse>>('/admin/pdf-imports', {
        query: params,
        signal: options.signal,
      });
      const mapped = mapPaged(res, mapPdfImportJob);
      adminCache.set(key, mapped, ['pdf-imports'], 10_000);
      return mapped;
    },

    async getJob(jobId: string, signal?: AbortSignal): Promise<NormalizedPdfImportJob> {
      const res = await client.get<PdfImportJobResponse>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}`,
        { signal }
      );
      return mapPdfImportJob(res);
    },

    async getJobProgress(
      jobId: string,
      signal?: AbortSignal
    ): Promise<PdfImportJobProgressResponse> {
      const res = await client.get<PdfImportJobProgressResponse>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}/progress`,
        { signal }
      );
      return mapPdfProgress(res);
    },

    async listExtractedQuestions(
      jobId: string,
      signal?: AbortSignal
    ): Promise<PdfExtractedQuestionResponse[]> {
      const res = await client.get<PdfExtractedQuestionResponse[]>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}/extracted`,
        { signal }
      );
      return Array.isArray(res) ? res : [];
    },

    async downloadPdfBlob(jobId: string, signal?: AbortSignal): Promise<Blob> {
      return client.get<Blob>(`/admin/pdf-imports/${encodeURIComponent(jobId)}/file`, {
        responseType: 'blob',
        signal,
      });
    },

    async cancelJob(jobId: string): Promise<NormalizedPdfImportJob> {
      const res = await client.post<PdfImportJobResponse>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}/cancel`
      );
      invalidate(['pdf-imports']);
      return mapPdfImportJob(res);
    },

    async retryJob(jobId: string): Promise<NormalizedPdfImportJob> {
      const res = await client.post<PdfImportJobResponse>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}/retry`
      );
      invalidate(['pdf-imports']);
      return mapPdfImportJob(res);
    },

    async updateExtractedQuestion(
      jobId: string,
      extractedId: string,
      body: UpdateExtractedQuestionRequest
    ): Promise<PdfExtractedQuestionResponse> {
      const res = await client.patch<PdfExtractedQuestionResponse>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}/extracted/${encodeURIComponent(extractedId)}`,
        body
      );
      invalidate(['pdf-imports']);
      return res;
    },

    async finalizeJob(
      jobId: string,
      body?: FinalizePdfImportRequest
    ): Promise<PdfFinalizeResultResponse> {
      const res = await client.post<PdfFinalizeResultResponse>(
        `/admin/pdf-imports/${encodeURIComponent(jobId)}/finalize`,
        body
      );
      invalidate(['pdf-imports', 'questions']);
      return res;
    },
  };
}

export const adminCbtApi = createAdminCbtApi();
