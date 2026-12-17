import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FileUp,
  Info,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import { VerificationStatusBadge } from '@/components/shared/StatusBadge';
import type { LanguageSupport } from '@/types/models';

export function PdfImportWorkflowPanel({
  onImportedToTest,
}: {
  onImportedToTest?: (questionIds: string[]) => void;
}) {
  const { state, adminAdapter } = useExamThalaStore();

  const [selectedFileName, setSelectedFileName] = useState(
    'TNPSC_Polity_Question_Set.pdf'
  );
  const [selectedFileSizeMb, setSelectedFileSizeMb] = useState(3.2);
  const [examinationId, setExaminationId] = useState(
    state.examinations[0]?.id || ''
  );
  const [subject, setSubject] = useState('Indian Polity');
  const [language, setLanguage] = useState<LanguageSupport>('bilingual');
  const [copyrightAck, setCopyrightAck] = useState(false);
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string>(
    state.pdfImportJobs[0]?.id || ''
  );

  const activeJob =
    state.pdfImportJobs.find((j) => j.id === activeJobId) ||
    state.pdfImportJobs[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      toast.error('Only .pdf files are accepted for question extraction.');
      return;
    }
    const sizeMb = file.size / (1024 * 1024);
    if (sizeMb > 25) {
      toast.error('Maximum simulated upload limit is 25 MB.');
      return;
    }
    setSelectedFileName(file.name);
    setSelectedFileSizeMb(Math.max(0.2, Number(sizeMb.toFixed(2))));
  };

  const handleStartSimulatedJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!copyrightAck) {
      toast.error('Confirm copyright authorization before starting PDF extraction.');
      return;
    }
    const job = adminAdapter.createSimulatedPdfJob({
      fileName: selectedFileName,
      fileSizeMb: selectedFileSizeMb,
      examinationId,
      subject,
      language,
      copyrightAcknowledged: copyrightAck,
      simulateFailure,
    });
    setActiveJobId(job.id);
    toast.info('Simulated PDF upload & OCR extraction started.');
  };

  const handleFinalizeJob = () => {
    if (!activeJob) return;
    const res = adminAdapter.finalizePdfJobToBank(activeJob.id);
    if (res.importedIds.length > 0 && onImportedToTest) {
      onImportedToTest(res.importedIds);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <div>
          <strong>Simulated PDF Extraction Workflow:</strong> Real OCR and server-side PDF parsing are out of scope for this frontend platform. Extracted questions always start with <code>correctOptionId = null</code>—administrators must manually select the correct answer before adding them to the verified Question Bank.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload & Job Queue */}
        <Card className="min-w-0 overflow-hidden lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">
              1. Simulated PDF Upload &amp; Job Queue
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleStartSimulatedJob} className="space-y-3.5">
              <div>
                <FieldLabel htmlFor="pdf-file">Choose PDF Paper (max 25 MB)</FieldLabel>
                <Input
                  id="pdf-file"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                />
                <p className="mt-1 text-[11px] text-outline">
                  Selected: <strong>{selectedFileName}</strong> ({selectedFileSizeMb} MB)
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="pdf-exam">Target Exam</FieldLabel>
                  <Select
                    id="pdf-exam"
                    value={examinationId}
                    onChange={(e) => setExaminationId(e.target.value)}
                  >
                    {state.examinations.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.shortCode}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <FieldLabel htmlFor="pdf-lang">Language</FieldLabel>
                  <Select
                    id="pdf-lang"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguageSupport)}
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

              <label className="flex items-center gap-2 text-xs text-warning cursor-pointer">
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                  className="h-4 w-4 accent-warning"
                />
                <span>Simulate OCR failure state (test retry &amp; error recovery)</span>
              </label>

              <Button type="submit" className="w-full">
                <FileUp className="h-4 w-4" />
                Start Simulated Extraction
              </Button>
            </form>

            <div className="border-t border-outline-variant pt-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-outline">
                Recent Import Jobs ({state.pdfImportJobs.length})
              </div>
              {state.pdfImportJobs.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setActiveJobId(job.id)}
                  className={`et-admin-card-interactive flex w-full items-center justify-between rounded-lg border p-2.5 text-left text-xs cursor-pointer ${
                    activeJob?.id === job.id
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
              ))}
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
            {!activeJob ? (
              <p className="text-sm text-on-surface-variant">
                Select or create a simulated PDF import job to inspect extraction progress.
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
                      {activeJob.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{
                        width: `${Math.round(
                          (activeJob.processedPages / activeJob.totalPages) * 100
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant tabular-nums">
                    <span>
                      Pages processed: {activeJob.processedPages} /{' '}
                      {activeJob.totalPages} (OCR pages:{' '}
                      {activeJob.ocrPages.join(', ') || 'None'})
                    </span>
                    <div className="flex gap-2">
                      {activeJob.status === 'extracting' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            adminAdapter.advancePdfJobProgress(activeJob.id)
                          }
                        >
                          Simulate Next Pages
                        </Button>
                      )}
                      {activeJob.status === 'failed' && (
                        <Button
                          size="sm"
                          onClick={() => adminAdapter.retryPdfJob(activeJob.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry Extraction
                        </Button>
                      )}
                      {(activeJob.status === 'extracting' ||
                        activeJob.status === 'uploading') && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => adminAdapter.cancelPdfJob(activeJob.id)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      )}
                    </div>
                  </div>

                  {activeJob.errorMessage && (
                    <div className="flex items-start gap-2 rounded-lg border border-error bg-error-container p-3 text-xs text-on-error-container">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{activeJob.errorMessage}</span>
                    </div>
                  )}
                </div>

                {activeJob.extractedQuestions.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-sm font-bold text-on-surface">
                        Side-by-Side Verification ({activeJob.extractedQuestions.length} extracted)
                      </h3>
                      <Button
                        size="sm"
                        disabled={activeJob.status === 'completed'}
                        onClick={handleFinalizeJob}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {activeJob.status === 'completed'
                          ? 'Imported to Question Bank'
                          : 'Save Verified Questions to Bank'}
                      </Button>
                    </div>

                    {activeJob.extractedQuestions.map((eq) => (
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
                          {eq.extractionWarning && (
                            <div className="rounded border border-warning/40 bg-warning-container p-2 text-[11px] text-on-warning-container space-y-1.5">
                              <p>{eq.extractionWarning}</p>
                              <button
                                type="button"
                                onClick={() =>
                                  adminAdapter.updateExtractedQuestion(
                                    activeJob.id,
                                    eq.id,
                                    { extractionWarning: null }
                                  )
                                }
                                className="font-semibold underline cursor-pointer"
                              >
                                Clear OCR Warning
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 space-y-3 md:col-span-8">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-outline">
                              {eq.subject} • {eq.topic}
                            </span>
                            <VerificationStatusBadge
                              status={eq.verificationStatus}
                            />
                          </div>
                          <p className="text-xs font-semibold text-on-surface">
                            {eq.textEn}
                          </p>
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
                                  checked={eq.correctOptionId === opt.id}
                                  onChange={() =>
                                    adminAdapter.updateExtractedQuestion(
                                      activeJob.id,
                                      eq.id,
                                      { correctOptionId: opt.id }
                                    )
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
