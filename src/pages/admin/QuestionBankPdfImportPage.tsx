import { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Edit,
  Loader2,
  Plus,
  Tags,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { adminCbtApi } from '@/services/adminCbtApi';
import type { NormalizedAdminQuestion } from '@/services/cbtMappers';
import { ApiError } from '@/services/apiClient';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS, hasPermission } from '@/utils/rbac';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { VerificationStatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { ManualQuestionModal } from '@/components/admin/ManualQuestionModal';
import { PdfImportWorkflowPanel } from '@/components/admin/PdfImportWorkflowPanel';
import type { IssueReportStatus } from '@/types/cbtApi';

const PAGE_SIZE = 20;

export default function QuestionBankPdfImportPage() {
  const { user } = useAuth();
  const canVerifyQuestions = hasPermission(user, PERMISSIONS.QUESTION_BANK_VERIFY);
  const canResolveIssues = hasPermission(user, PERMISSIONS.ISSUE_REPORTS_RESOLVE);

  const initialTab: 'bank' | 'pdf' | 'reports' = canVerifyQuestions
    ? 'bank'
    : 'reports';
  const [tab, setTab] = useState<'bank' | 'pdf' | 'reports'>(initialTab);

  // Question Bank filters & pagination
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSubject, setBulkSubject] = useState('');
  const [bulkTopic, setBulkTopic] = useState('');
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Issue Reports filter & resolution note
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [pdfJobCount, setPdfJobCount] = useState<number | undefined>(undefined);

  // Manual Editor modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<NormalizedAdminQuestion | null>(null);

  const {
    data: questionsPage,
    isLoading: questionsLoading,
    error: questionsError,
    reload: reloadQuestions,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminCbtApi.listQuestions(
        {
          q: query.trim() || undefined,
          source: sourceFilter !== 'all' ? sourceFilter : undefined,
          verificationStatus: statusFilter !== 'all' ? statusFilter : undefined,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, sourceFilter, statusFilter, page],
    { enabled: canVerifyQuestions }
  );

  const {
    data: reportsPage,
    isLoading: reportsLoading,
    error: reportsError,
    reload: reloadReports,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminCbtApi.listIssueReports(
        {
          status: reportStatusFilter !== 'all' ? reportStatusFilter : undefined,
          size: 50,
        },
        { signal, bypassCache }
      ),
    [reportStatusFilter],
    { enabled: canResolveIssues }
  );

  const questions = questionsPage?.content ?? [];
  const totalQuestions = questionsPage?.totalElements ?? 0;
  const totalPages = Math.max(1, questionsPage?.totalPages ?? 1);
  const issueReports = reportsPage?.content ?? [];
  const openReportsCount = issueReports.filter((r) => r.status === 'open').length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkCategorize = async () => {
    if (
      selectedIds.length === 0 ||
      bulkSaving ||
      (!bulkSubject.trim() && !bulkTopic.trim())
    ) {
      return;
    }
    setBulkSaving(true);
    try {
      const res = await adminCbtApi.bulkCategorize({
        questionIds: selectedIds,
        subject: bulkSubject.trim() || undefined,
        topic: bulkTopic.trim() || undefined,
      });
      toast.success(`Updated ${res.updatedCount} question(s).`);
      setSelectedIds([]);
      reloadQuestions();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Bulk categorize failed.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    if (mutatingId) return;
    setMutatingId(id);
    try {
      await adminCbtApi.duplicateQuestion(id);
      toast.success('Question duplicated.');
      reloadQuestions();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Duplicate failed.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleToggleArchive = async (q: NormalizedAdminQuestion) => {
    if (mutatingId) return;
    setMutatingId(q.id);
    try {
      await adminCbtApi.setQuestionArchived(q.id, !q.archived);
      toast.success(q.archived ? 'Question restored.' : 'Question archived.');
      reloadQuestions();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Archive toggle failed.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleUpdateIssueStatus = async (reportId: string, nextStatus: IssueReportStatus) => {
    if (mutatingId) return;
    setMutatingId(reportId);
    try {
      await adminCbtApi.updateIssueReport(reportId, {
        status: nextStatus,
        resolutionNote: resolutionNotes[reportId]?.trim() || null,
      });
      toast.success(`Issue report marked ${nextStatus.replace(/_/g, ' ')}.`);
      reloadReports();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update issue report.');
    } finally {
      setMutatingId(null);
    }
  };

  const handleFixReportedQuestion = async (questionId: string) => {
    try {
      const q = await adminCbtApi.getQuestion(questionId);
      setEditingQuestion(q);
      setModalOpen(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to load question.');
    }
  };

  const tabItems = [
    ...(canVerifyQuestions
      ? [
          { id: 'bank', label: 'Question Bank', count: totalQuestions },
          { id: 'pdf', label: 'PDF Import & Extraction', count: pdfJobCount },
        ]
      : []),
    ...(canResolveIssues
      ? [{ id: 'reports', label: 'Student Issue Reports', count: openReportsCount }]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'bank' | 'pdf' | 'reports')}
          items={tabItems}
        />

        {canVerifyQuestions && (
          <Button
            onClick={() => {
              setEditingQuestion(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Manual Question
          </Button>
        )}
      </div>

      {tab === 'bank' && canVerifyQuestions && (
        <div className="space-y-4">
          <SearchFilterBar
            searchQuery={query}
            onSearchChange={(val) => {
              setQuery(val);
              setPage(0);
            }}
            searchPlaceholder="Search question stem, subject, or topic..."
            onReset={() => {
              setQuery('');
              setSourceFilter('all');
              setStatusFilter('all');
              setPage(0);
            }}
            filters={[
              {
                id: 'source',
                label: 'Source',
                value: sourceFilter,
                onChange: (v) => {
                  setSourceFilter(v);
                  setPage(0);
                },
                options: [
                  { label: 'All Sources', value: 'all' },
                  { label: 'Manual Entry', value: 'manual' },
                  { label: 'PDF Import', value: 'pdf_import' },
                  { label: 'Question Bank', value: 'question_bank' },
                ],
              },
              {
                id: 'verif',
                label: 'Verification',
                value: statusFilter,
                onChange: (v) => {
                  setStatusFilter(v);
                  setPage(0);
                },
                options: [
                  { label: 'All Verification States', value: 'all' },
                  { label: 'Verified', value: 'verified' },
                  { label: 'Missing Answer Key', value: 'missing_answer' },
                  { label: 'Needs Review', value: 'needs_review' },
                  { label: 'Extraction Warning', value: 'extraction_error' },
                ],
              },
            ]}
          />

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/40 bg-primary-container/30 p-3 text-xs">
              <span className="font-bold text-on-surface tabular-nums">
                {selectedIds.length} selected
              </span>
              <Input
                value={bulkSubject}
                onChange={(e) => setBulkSubject(e.target.value)}
                placeholder="Subject"
                className="h-8 w-full sm:w-44"
              />
              <Input
                value={bulkTopic}
                onChange={(e) => setBulkTopic(e.target.value)}
                placeholder="Topic"
                className="h-8 w-full sm:w-44"
              />
              <Button
                size="sm"
                disabled={bulkSaving || (!bulkSubject.trim() && !bulkTopic.trim())}
                onClick={handleBulkCategorize}
              >
                {bulkSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Tags className="h-3.5 w-3.5" />
                )}
                Apply Bulk Categorization
              </Button>
            </div>
          )}

          {questionsLoading ? (
            <LoadingState message="Loading questions from backend..." />
          ) : questionsError ? (
            <ErrorState
              error={questionsError}
              title="Unable to load question bank"
              onRetry={reloadQuestions}
            />
          ) : questions.length === 0 ? (
            <EmptyState
              title="No questions found"
              description="Add a manual question or import a PDF paper to populate the question bank."
            />
          ) : (
            <div className="space-y-3">
              {questions.map((q) => (
                <Card
                  key={q.id}
                  interactive="admin"
                  className={q.archived ? 'opacity-60' : ''}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(q.id)}
                          onChange={() => toggleSelect(q.id)}
                          aria-label={`Select question ${q.id}`}
                          className="mt-1 h-4 w-4 accent-primary"
                        />
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-primary">
                              {q.subject}
                              {q.topic ? ` • ${q.topic}` : ''}
                            </span>
                            <span className="uppercase text-outline">
                              {q.source.replace(/_/g, ' ')}
                            </span>
                            <VerificationStatusBadge status={q.verificationStatus} />
                            {q.archived && (
                              <span className="rounded bg-surface-container px-2 py-0.5 text-[10px] font-semibold uppercase text-outline">
                                Archived
                              </span>
                            )}
                            {q.duplicateSimilarityPercent !== null &&
                              q.duplicateSimilarityPercent >= 75 && (
                                <span className="inline-flex items-center gap-1 text-warning font-semibold">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  {q.duplicateSimilarityPercent}% Potential Duplicate
                                </span>
                              )}
                          </div>
                          <p className="text-sm font-medium text-on-surface">{q.textEn}</p>
                          {q.textTa && (
                            <p className="font-tamil text-xs text-on-surface-variant">
                              {q.textTa}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingQuestion(q);
                            setModalOpen(true);
                          }}
                        >
                          <Edit className="h-3.5 w-3.5" />
                          Edit / Verify
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={mutatingId === q.id}
                          onClick={() => void handleDuplicate(q.id)}
                          title="Duplicate question"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={mutatingId === q.id}
                          onClick={() => void handleToggleArchive(q)}
                          title={q.archived ? 'Restore question' : 'Archive question'}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
              >
                Previous
              </Button>
              <span className="text-xs text-on-surface-variant tabular-nums">
                Page {page + 1} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {tab === 'pdf' && canVerifyQuestions && (
        <PdfImportWorkflowPanel
          onJobsChanged={setPdfJobCount}
          onImportedToTest={() => reloadQuestions()}
        />
      )}

      {tab === 'reports' && canResolveIssues && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              aria-label="Filter issue reports by status"
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value)}
              className="h-9 w-44 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_review">In Review</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </Select>
          </div>

          {reportsLoading ? (
            <LoadingState message="Loading learner issue reports..." />
          ) : reportsError ? (
            <ErrorState
              error={reportsError}
              title="Unable to load issue reports"
              onRetry={reloadReports}
            />
          ) : issueReports.length === 0 ? (
            <EmptyState
              title="No issue reports"
              description="Learner question issue reports submitted from mock test results will appear here."
            />
          ) : (
            <div className="space-y-3">
              {issueReports.map((rep) => (
                <Card key={rep.id} interactive="admin">
                  <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-error">{rep.issueCategory}</span>
                        <span className="uppercase text-outline">
                          Status: {rep.status.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] text-outline tabular-nums">
                          {new Date(rep.reportedAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-outline">
                        Question ID: {rep.questionId}
                      </p>
                      <p className="text-sm text-on-surface">
                        Learner note: {rep.details}
                      </p>
                      {rep.resolutionNote && (
                        <p className="text-xs text-success">
                          Resolution: {rep.resolutionNote}
                        </p>
                      )}
                      <Input
                        placeholder="Optional resolution note..."
                        value={resolutionNotes[rep.id] ?? rep.resolutionNote ?? ''}
                        onChange={(e) =>
                          setResolutionNotes((prev) => ({
                            ...prev,
                            [rep.id]: e.target.value,
                          }))
                        }
                        className="h-8 max-w-md text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canVerifyQuestions && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleFixReportedQuestion(rep.questionId)}
                        >
                          <Edit className="h-3.5 w-3.5" />
                          Fix Question
                        </Button>
                      )}
                      <Select
                        aria-label="Issue report status"
                        disabled={mutatingId === rep.id}
                        value={rep.status}
                        onChange={(e) =>
                          void handleUpdateIssueStatus(
                            rep.id,
                            e.target.value as IssueReportStatus
                          )
                        }
                        className="h-8 w-36 text-xs"
                      >
                        <option value="open">Open</option>
                        <option value="in_review">In Review</option>
                        <option value="resolved">Resolved</option>
                        <option value="dismissed">Dismissed</option>
                      </Select>
                      {rep.status === 'resolved' && (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <ManualQuestionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingQuestion={editingQuestion}
        onSaved={() => {
          reloadQuestions();
          if (canResolveIssues) reloadReports();
        }}
      />
    </div>
  );
}
