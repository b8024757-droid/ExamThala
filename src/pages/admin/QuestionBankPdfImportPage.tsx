import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Copy,
  Edit,
  Plus,
  Tags,
} from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { VerificationStatusBadge } from '@/components/shared/StatusBadge';
import { ManualQuestionModal } from '@/components/admin/ManualQuestionModal';
import { PdfImportWorkflowPanel } from '@/components/admin/PdfImportWorkflowPanel';
import type { Question, QuestionIssueReport } from '@/types/models';

export default function QuestionBankPdfImportPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [tab, setTab] = useState<'bank' | 'pdf' | 'reports'>('bank');

  // Question Bank filters & selection
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSubject, setBulkSubject] = useState('Indian Polity');
  const [bulkTopic, setBulkTopic] = useState('Revised Topic');

  // Manual Editor modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);

  const filteredQuestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.questions.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (statusFilter !== 'all' && item.verificationStatus !== statusFilter)
        return false;
      if (q) {
        return (
          item.textEn.toLowerCase().includes(q) ||
          item.subject.toLowerCase().includes(q) ||
          item.topic.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.questions, query, sourceFilter, statusFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkCategorize = () => {
    if (selectedIds.length === 0) return;
    adminAdapter.bulkCategorizeQuestions(selectedIds, bulkSubject, bulkTopic);
    setSelectedIds([]);
  };

  const openReportsCount = state.issueReports.filter(
    (r) => r.status === 'open'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'bank' | 'pdf' | 'reports')}
          items={[
            {
              id: 'bank',
              label: 'Question Bank',
              count: state.questions.length,
            },
            {
              id: 'pdf',
              label: 'PDF Import & Extraction',
              count: state.pdfImportJobs.length,
            },
            {
              id: 'reports',
              label: 'Student Issue Reports',
              count: openReportsCount,
            },
          ]}
        />

        <Button
          onClick={() => {
            setEditingQuestion(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Manual Question
        </Button>
      </div>

      {tab === 'bank' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchQuery={query}
            onSearchChange={setQuery}
            searchPlaceholder="Search question stem, subject, or topic..."
            onReset={() => {
              setQuery('');
              setSourceFilter('all');
              setStatusFilter('all');
            }}
            filters={[
              {
                id: 'source',
                label: 'Source',
                value: sourceFilter,
                onChange: setSourceFilter,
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
                onChange: setStatusFilter,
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
              <Button size="sm" onClick={handleBulkCategorize}>
                <Tags className="h-3.5 w-3.5" />
                Apply Bulk Categorization
              </Button>
            </div>
          )}

          <div className="space-y-3">
            {filteredQuestions.map((q) => (
              <Card
                key={q.id}
                interactive="admin"
                className={q.isArchived ? 'opacity-60' : ''}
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
                            {q.subject} • {q.topic}
                          </span>
                          <span className="uppercase text-outline">
                            {q.source.replace('_', ' ')}
                          </span>
                          <VerificationStatusBadge status={q.verificationStatus} />
                          {q.duplicateSimilarityPercent &&
                            q.duplicateSimilarityPercent >= 75 && (
                              <span className="inline-flex items-center gap-1 text-warning font-semibold">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {q.duplicateSimilarityPercent}% Potential Duplicate
                              </span>
                            )}
                        </div>
                        <p className="text-sm font-medium text-on-surface">
                          {q.textEn}
                        </p>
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
                        onClick={() => adminAdapter.duplicateQuestion(q.id)}
                        title="Duplicate question"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => adminAdapter.toggleArchiveQuestion(q.id)}
                        title="Toggle archive"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'pdf' && <PdfImportWorkflowPanel />}

      {tab === 'reports' && (
        <div className="space-y-3">
          {state.issueReports.map((rep) => {
            const q = state.questions.find((item) => item.id === rep.questionId);
            return (
              <Card key={rep.id} interactive="admin">
                <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-error">
                        {rep.issueCategory}
                      </span>
                      <span className="uppercase text-outline">
                        Status: {rep.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-on-surface">
                      {q?.textEn || `Question ID: ${rep.questionId}`}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Learner note: {rep.details}
                    </p>
                    {rep.resolutionNote && (
                      <p className="text-xs text-success">
                        Resolution: {rep.resolutionNote}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {q && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingQuestion(q);
                          setModalOpen(true);
                        }}
                      >
                        <Edit className="h-3.5 w-3.5" />
                        Fix Question
                      </Button>
                    )}
                    <Select
                      aria-label="Issue report status"
                      value={rep.status}
                      onChange={(e) =>
                        adminAdapter.updateIssueReportStatus(
                          rep.id,
                          e.target.value as QuestionIssueReport['status'],
                          e.target.value === 'resolved'
                            ? 'Verified and updated by Admini.'
                            : undefined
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
            );
          })}
        </div>
      )}

      <ManualQuestionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingQuestion={editingQuestion}
      />
    </div>
  );
}
