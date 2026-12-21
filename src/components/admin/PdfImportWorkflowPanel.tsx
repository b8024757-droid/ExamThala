import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Info,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { adminCbtApi } from '@/services/adminCbtApi';
import { adminContentApi } from '@/services/adminContentApi';
import { publicContentApi } from '@/services/publicContentApi';
import { isPdfJobTerminal, type NormalizedPdfImportJob } from '@/services/cbtMappers';
import { ApiError } from '@/services/apiClient';
import { PERMISSIONS, hasAnyPermission } from '@/utils/rbac';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import { VerificationStatusBadge } from '@/components/shared/StatusBadge';
import { ErrorState, FieldValidationBanner, LoadingState } from '@/components/shared/AsyncStateBanner';
import type {
  OcrStatusResponse,
  PdfExtractedQuestionResponse,
  PdfFinalizeResultResponse,
  PdfImportJobProgressResponse,
  QuestionLanguage,
} from '@/types/cbtApi';

interface ExamOption {
  id: string;
  label: string;
}

export function PdfImportWorkflowPanel({
  onImportedToTest,
  onJobsChanged,
}: {
  onImportedToTest?: (questionIds: string[]) => void;
  onJobsChanged?: (count: number) => void;
}) {
  const { user } = useAuth();
  const canReadAdminExams = hasAnyPermission(user, [
    PERMISSIONS.EXAMS_WRITE,
    PERMISSIONS.APPROVALS_MANAGE,
  ]);

  const [examOptions, setExamOptions] = useState<ExamOption[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [examinationId, setExaminationId] = useState('');
  const [subject, setSubject] = useState('Indian Polity');
  const [language, setLanguage] = useState<QuestionLanguage>('bilingual');
  const [copyrightAck, setCopyrightAck] = useState(false);

  const [ocrStatus, setOcrStatus] = useState<OcrStatusResponse | null>(null);
  const [jobs, setJobs] = useState<NormalizedPdfImportJob[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<ApiError | Error | null>(null);

  const [activeJobId, setActiveJobId] = useState<string>('');
  const [activeJob, setActiveJob] = useState<NormalizedPdfImportJob | null>(null);
  const [progress, setProgress] = useState<PdfImportJobProgressResponse | null>(null);
  const [extracted, setExtracted] = useState<PdfExtractedQuestionResponse[]>([]);
  const [activeError, setActiveError] = useState<ApiError | Error | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<ApiError | Error | null>(null);
  const [mutatingJob, setMutatingJob] = useState(false);
  const [savingExtractedId, setSavingExtractedId] = useState<string | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeResult, setFinalizeResult] = useState<PdfFinalizeResultResponse | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Load authorized examination list.
  useEffect(() => {
    const controller = new AbortController();
    const loadExams = async () => {
      try {
        const res = canReadAdminExams
          ? await adminContentApi.listExaminations({ size: 100 }, { signal: controller.signal })
          : await publicContentApi.getExaminations({ size: 100 }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const opts = res.content.map((e) => ({
          id: e.id,
          label: `${e.shortCode} — ${e.title}`,
        }));
        setExamOptions(opts);
        if (opts[0]) setExaminationId((prev) => prev || opts[0].id);
      } catch {
        // Fallback to manual exam ID input.
      }
    };
    void loadExams();
    return () => controller.abort();
  }, [canReadAdminExams]);

  // Check real backend OCR capability for selected language.
  useEffect(() => {
    const controller = new AbortController();
    adminCbtApi
      .getOcrStatus(language, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setOcrStatus(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setOcrStatus(null);
      });
    return () => controller.abort();
  }, [language]);

  const loadJobs = useCallback(async (signal?: AbortSignal) => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const res = await adminCbtApi.listJobs({ size: 25 }, { signal, bypassCache: true });
      if (signal?.aborted) return;
      setJobs(res.content);
      onJobsChanged?.(res.totalElements);
      if (res.content.length > 0) {
        setActiveJobId((prev) => prev || res.content[0].id);
      }
    } catch (err) {
      if (signal?.aborted) return;
      setJobsError(err instanceof Error ? err : new Error('Failed to load PDF import jobs.'));
    } finally {
      if (!signal?.aborted) setJobsLoading(false);
    }
  }, [onJobsChanged]);

  useEffect(() => {
    const controller = new AbortController();
    void loadJobs(controller.signal);
    return () => controller.abort();
  }, [loadJobs]);

  const loadActiveJobDetails = useCallback(async (jobId: string, signal?: AbortSignal) => {
    if (!jobId) return;
    setActiveError(null);
    try {
      const [job, extractedRows, prog] = await Promise.all([
        adminCbtApi.getJob(jobId, signal),
        adminCbtApi.listExtractedQuestions(jobId, signal),
        adminCbtApi.getJobProgress(jobId, signal),
      ]);
      if (signal?.aborted) return;
      setActiveJob(job);
      setExtracted(extractedRows);
      setProgress(prog);
      setJobs((prev) => prev.map((j) => (j.id === job.id ? job : j)));
    } catch (err) {
      if (signal?.aborted) return;
      setActiveError(err instanceof Error ? err : new Error('Failed to load PDF job details.'));
    }
  }, []);

  useEffect(() => {
    if (!activeJobId) {
      setActiveJob(null);
      setExtracted([]);
      setProgress(null);
      setFinalizeResult(null);
      return;
    }
    const controller = new AbortController();
    setFinalizeResult(null);
    void loadActiveJobDetails(activeJobId, controller.signal);
    return () => controller.abort();
  }, [activeJobId, loadActiveJobDetails]);

  // Poll real extraction progress while job is non-terminal; stops automatically when terminal or unmounted.
  useEffect(() => {
    const currentStatus = progress?.status ?? activeJob?.status;
    if (!activeJobId || !currentStatus || isPdfJobTerminal(currentStatus)) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setInterval(async () => {
      try {
        const nextProg = await adminCbtApi.getJobProgress(activeJobId, controller.signal);
        if (controller.signal.aborted) return;
        setProgress(nextProg);
        if (isPdfJobTerminal(nextProg.status)) {
          void loadActiveJobDetails(activeJobId, controller.signal);
          void loadJobs(controller.signal);
        }
      } catch {
        // Keep last persisted state; user can refresh manually if network drops.
      }
    }, 2500);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [activeJobId, progress?.status, activeJob?.status, loadActiveJobDetails, loadJobs]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Only .pdf files are accepted for question extraction.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast.error('Maximum PDF upload limit is 25 MB.');
      e.target.value = '';
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    setUploadError(null);
    if (!selectedFile) {
      setUploadError(new Error('Please choose a PDF file to upload.'));
      return;
    }
    if (!examinationId.trim()) {
      setUploadError(new Error('Please select or enter a target examination.'));
      return;
    }
    if (!copyrightAck) {
      setUploadError(
        new Error('Confirm copyright authorization before starting PDF extraction.')
      );
      return;
    }

    setUploading(true);
    try {
      const created = await adminCbtApi.uploadPdf({
        file: selectedFile,
        examinationId: examinationId.trim(),
        subject: subject.trim() || 'General Studies',
        language,
        copyrightAcknowledged: copyrightAck,
      });
      toast.success('PDF uploaded. Server extraction started.');
      setSelectedFile(null);
      setCopyrightAck(false);
      await loadJobs();
      setActiveJobId(created.id);
    } catch (err) {
      setUploadError(err instanceof Error ? err : new Error('PDF upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const handleCancelJob = async () => {
    if (!activeJob || mutatingJob) return;
    setMutatingJob(true);
    setActiveError(null);
    try {
      const updated = await adminCbtApi.cancelJob(activeJob.id);
      setActiveJob(updated);
      toast.info('PDF import job cancelled.');
      await loadJobs();
    } catch (err) {
      setActiveError(err instanceof Error ? err : new Error('Failed to cancel job.'));
    } finally {
      setMutatingJob(false);
    }
  };

  const handleRetryJob = async () => {
    if (!activeJob || mutatingJob) return;
    setMutatingJob(true);
    setActiveError(null);
    try {
      const updated = await adminCbtApi.retryJob(activeJob.id);
      setActiveJob(updated);
      setProgress(null);
      toast.info('PDF extraction retry queued.');
      await loadActiveJobDetails(updated.id);
      await loadJobs();
    } catch (err) {
      setActiveError(err instanceof Error ? err : new Error('Failed to retry job.'));
    } finally {
      setMutatingJob(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeJob || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const blob = await adminCbtApi.downloadPdfBlob(activeJob.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeJob.fileName || `import-${activeJob.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? `Unable to download PDF: ${err.message}`
          : 'Unable to download PDF.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePatchExtracted = async (
    eq: PdfExtractedQuestionResponse,
    patch: { correctOptionId?: string; clearWarning?: boolean }
  ) => {
    if (!activeJob || savingExtractedId) return;
    setSavingExtractedId(eq.id);
    setActiveError(null);
    try {
      const updated = await adminCbtApi.updateExtractedQuestion(activeJob.id, eq.id, patch);
      setExtracted((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
    } catch (err) {
      setActiveError(
        err instanceof Error ? err : new Error('Failed to update extracted question.')
      );
    } finally {
      setSavingExtractedId(null);
    }
  };

  const handleFinalizeJob = async () => {
    if (!activeJob || finalizing) return;
    setFinalizing(true);
    setActiveError(null);
    try {
      const res = await adminCbtApi.finalizeJob(activeJob.id, {});
      setFinalizeResult(res);
      toast.success(
        `Imported ${res.importedCount} question(s) into the Question Bank${
          res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : ''
        }.`
      );
      await loadActiveJobDetails(activeJob.id);
      await loadJobs();
      if (res.importedQuestionIds.length > 0) {
        onImportedToTest?.(res.importedQuestionIds);
      }
    } catch (err) {
      setActiveError(
        err instanceof Error ? err : new Error('Failed to finalize PDF import.')
      );
    } finally {
      setFinalizing(false);
    }
  };

  const displayStatus = progress?.status ?? activeJob?.status ?? 'uploading';
  const displayProcessed = progress?.processedPages ?? activeJob?.processedPages ?? 0;
  const displayTotal = progress?.totalPages ?? activeJob?.totalPages ?? 0;
  const displayPercent =
    progress?.progressPercent ??
    (displayTotal > 0 ? Math.round((displayProcessed / displayTotal) * 100) : 0);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <div className="space-y-1">
          <div>
            <strong>Server-Backed PDF Extraction &amp; Verification:</strong> Extracted questions always start with <code>correctOptionId = null</code>—administrators must manually verify the correct answer before promoting them to the Question Bank.
          </div>
          {ocrStatus && (
            <div className={ocrStatus.available ? 'text-success' : 'text-warning'}>
              OCR Engine ({language}): {ocrStatus.available ? 'Available' : 'Unavailable'} —{' '}
              {ocrStatus.message}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload & Job Queue */}
        <Card className="min-w-0 overflow-hidden lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">1. Upload PDF &amp; Job Queue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleUploadPdf} className="space-y-3.5">
              <FieldValidationBanner error={uploadError} />

              <div>
                <FieldLabel htmlFor="pdf-file">Choose PDF Paper (max 25 MB)</FieldLabel>
                <Input
                  id="pdf-file"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                />
                {selectedFile && (
                  <p className="mt-1 text-[11px] text-outline">
                    Selected: <strong>{selectedFile.name}</strong> (
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="pdf-exam">Target Exam</FieldLabel>
                  {examOptions.length > 0 ? (
                    <Select
                      id="pdf-exam"
                      value={examinationId}
                      onChange={(e) => setExaminationId(e.target.value)}
                    >
                      {examOptions.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      id="pdf-exam"
                      required
                      value={examinationId}
                      onChange={(e) => setExaminationId(e.target.value)}
                      placeholder="Examination UUID"
                    />
                  )}
                </div>
                <div>
                  <FieldLabel htmlFor="pdf-lang">Language</FieldLabel>
                  <Select
                    id="pdf-lang"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as QuestionLanguage)}
                  >
                    <option value="bilingual">Bilingual</option>
                    <option value="en">English</option>
                    <option value="ta">Tamil</option>
                  </Select>
                </div>
              </div>

              <div>
                <FieldLabel htmlFor="pdf-sub">Default Subject Tag</FieldLabel>
                <Input
                  id="pdf-sub"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={copyrightAck}
                  onChange={(e) => setCopyrightAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  I confirm I hold editorial authorization / public-domain rights for this question paper PDF.
                </span>
              </label>

              <Button type="submit" className="w-full" disabled={uploading}>
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileUp className="h-4 w-4" />
                )}
                <span>{uploading ? 'Uploading PDF...' : 'Upload & Start Extraction'}</span>
              </Button>
            </form>

            <div className="border-t border-outline-variant pt-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-outline">
                <span>Recent Import Jobs ({jobs.length})</span>
                <button
                  type="button"
                  onClick={() => void loadJobs()}
                  className="text-primary hover:underline cursor-pointer"
                >
                  Refresh
                </button>
              </div>
              {jobsLoading ? (
                <LoadingState message="Loading import jobs..." />
              ) : jobsError ? (
                <ErrorState
                  error={jobsError}
                  title="Unable to load PDF jobs"
                  onRetry={() => void loadJobs()}
                />
              ) : jobs.length === 0 ? (
                <p className="text-xs text-on-surface-variant py-2">
                  No PDF import jobs submitted yet.
                </p>
              ) : (
                jobs.map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={() => setActiveJobId(job.id)}
                    className={`et-admin-card-interactive flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-xs cursor-pointer ${
                      activeJobId === job.id
                        ? 'border-primary bg-primary-container/40'
                        : 'border-outline-variant bg-surface-container-low'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-on-surface">
                        {job.fileName}
                      </div>
                      <div className="text-[11px] text-on-surface-variant tabular-nums">
                        {job.processedPages}/{job.totalPages} pages •{' '}
                        {job.status.replace(/_/g, ' ')}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Progress & Side-by-Side Verification */}
        <Card className="min-w-0 overflow-hidden lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">
              2. Extraction Progress &amp; Side-by-Side Answer Verification
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {activeError && <FieldValidationBanner error={activeError} />}

            {!activeJob ? (
              <p className="text-sm text-on-surface-variant">
                Select or upload a PDF import job to inspect real extraction progress.
              </p>
            ) : (
              <>
                <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2 font-semibold text-sm">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{activeJob.fileName}</span>
                    </div>
                    <span className="shrink-0 text-xs font-semibold uppercase text-primary">
                      {displayStatus.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${displayPercent}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
                    <span>
                      Pages processed: {displayProcessed} / {displayTotal} ({displayPercent}%)
                      {activeJob.ocrPages.length > 0
                        ? ` • OCR pages: ${activeJob.ocrPages.join(', ')}`
                        : ''}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {activeJob.fileAvailable && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={downloadingPdf}
                          onClick={handleDownloadPdf}
                        >
                          {downloadingPdf ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>Download PDF</span>
                        </Button>
                      )}
                      {(displayStatus === 'failed' || displayStatus === 'cancelled') && (
                        <Button
                          size="sm"
                          disabled={mutatingJob}
                          onClick={handleRetryJob}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Retry Extraction</span>
                        </Button>
                      )}
                      {(displayStatus === 'extracting' || displayStatus === 'uploading') && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={mutatingJob}
                          onClick={handleCancelJob}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {(progress?.errorMessage || activeJob.errorMessage) && (
                    <div className="flex items-start gap-2 rounded-lg border border-error bg-error-container p-3 text-xs text-on-error-container">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{progress?.errorMessage || activeJob.errorMessage}</span>
                    </div>
                  )}
                </div>

                {finalizeResult && (
                  <div className="rounded-xl border border-success/40 bg-success-container/35 p-3.5 text-xs space-y-1.5">
                    <div className="font-semibold text-on-surface">
                      Finalization Complete: {finalizeResult.importedCount} imported,{' '}
                      {finalizeResult.skippedCount} skipped.
                    </div>
                    {finalizeResult.skippedItems.length > 0 && (
                      <ul className="list-disc pl-5 text-on-surface-variant space-y-0.5">
                        {finalizeResult.skippedItems.map((s) => (
                          <li key={s.extractedQuestionId}>
                            Q#{s.questionNumberInPaper}: {s.reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {extracted.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-bold text-on-surface">
                        Side-by-Side Verification ({extracted.length} extracted)
                      </h3>
                      <Button
                        size="sm"
                        disabled={finalizing || displayStatus === 'completed'}
                        onClick={handleFinalizeJob}
                      >
                        {finalizing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        <span>
                          {displayStatus === 'completed'
                            ? 'Imported to Question Bank'
                            : finalizing
                              ? 'Finalizing...'
                              : 'Save Verified Questions to Bank'}
                        </span>
                      </Button>
                    </div>

                    {extracted.map((eq) => (
                      <div
                        key={eq.id}
                        className="grid gap-4 rounded-xl border border-outline-variant p-4 md:grid-cols-12"
                      >
                        <div className="min-w-0 rounded-lg bg-surface-container-low p-3 text-xs md:col-span-4 space-y-2">
                          <div className="font-semibold text-primary">
                            PDF Source Reference
                          </div>
                          <div>
                            Page {eq.sourcePageNumber} • Question #{eq.questionNumberInPaper}
                          </div>
                          {eq.promotedQuestionId && (
                            <div className="text-[11px] font-semibold text-success">
                              Promoted to Bank
                            </div>
                          )}
                          {eq.extractionWarning && (
                            <div className="rounded border border-warning/40 bg-warning-container p-2 text-[11px] text-on-warning-container space-y-1.5">
                              <p>{eq.extractionWarning}</p>
                              <button
                                type="button"
                                disabled={savingExtractedId === eq.id}
                                onClick={() =>
                                  void handlePatchExtracted(eq, { clearWarning: true })
                                }
                                className="font-semibold underline cursor-pointer disabled:opacity-50"
                              >
                                Clear OCR Warning
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 space-y-3 md:col-span-8">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-outline">
                              {eq.subject || activeJob.subject}
                              {eq.topic ? ` • ${eq.topic}` : ''}
                            </span>
                            <VerificationStatusBadge status={eq.verificationStatus} />
                          </div>
                          <p className="text-xs font-semibold text-on-surface">{eq.textEn}</p>
                          {eq.textTa && (
                            <p className="font-tamil text-xs text-on-surface-variant">
                              {eq.textTa}
                            </p>
                          )}
                          <div className="space-y-1.5">
                            {eq.options.map((opt) => (
                              <label
                                key={opt.id}
                                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                                  eq.correctOptionId === opt.id
                                    ? 'border-success bg-success-container text-on-success-container font-semibold'
                                    : 'border-outline-variant bg-surface'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`verify-${eq.id}`}
                                  disabled={savingExtractedId === eq.id}
                                  checked={eq.correctOptionId === opt.id}
                                  onChange={() =>
                                    void handlePatchExtracted(eq, { correctOptionId: opt.id })
                                  }
                                  className="accent-primary"
                                />
                                <span>
                                  <strong>{opt.label}.</strong> {opt.textEn}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
