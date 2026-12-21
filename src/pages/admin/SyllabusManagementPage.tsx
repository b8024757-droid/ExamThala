import React, { useState } from 'react';
import { Archive, Edit, Plus, RefreshCw } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import {
  EmptyState,
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';
import { EditorialTransitionControls } from '@/components/admin/EditorialTransitionControls';
import { slugify } from '@/utils/format';
import type { EditorialStatus, ExamPattern, LanguageSupport, Syllabus } from '@/types/models';

const PAGE_SIZE = 20;

export default function SyllabusManagementPage() {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.STUDY_RESOURCES_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);
  const canLoadExams = hasAnyPermission([PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE]);

  const [tab, setTab] = useState<'syllabi' | 'patterns'>('syllabi');
  const [sylPage, setSylPage] = useState(0);
  const [patPage, setPatPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Syllabus modal state
  const [sylOpen, setSylOpen] = useState(false);
  const [editingSyl, setEditingSyl] = useState<Syllabus | null>(null);
  const [sylTitle, setSylTitle] = useState('');
  const [sylSlug, setSylSlug] = useState('');
  const [sylExamId, setSylExamId] = useState('');
  const [sylStage, setSylStage] = useState<'prelims' | 'mains' | 'tier_1' | 'tier_2' | 'single_stage'>('prelims');
  const [sylLang, setSylLang] = useState<LanguageSupport>('bilingual');
  const [sylOverview, setSylOverview] = useState('');
  const [sylUnitsText, setSylUnitsText] = useState('');

  // Pattern modal state
  const [patOpen, setPatOpen] = useState(false);
  const [editingPat, setEditingPat] = useState<ExamPattern | null>(null);
  const [patTitle, setPatTitle] = useState('');
  const [patExamId, setPatExamId] = useState('');
  const [patStage, setPatStage] = useState('Preliminary & Mains');
  const [patPapersText, setPatPapersText] = useState('');
  const [patNotes, setPatNotes] = useState('');

  const {
    data: syllabiData,
    isLoading: sylLoading,
    error: sylError,
    reload: reloadSyllabi,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listSyllabi({ page: sylPage, size: PAGE_SIZE }, { signal, bypassCache }),
    [sylPage]
  );

  const {
    data: patternsData,
    isLoading: patLoading,
    error: patError,
    reload: reloadPatterns,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listExamPatterns({ page: patPage, size: PAGE_SIZE }, { signal, bypassCache }),
    [patPage]
  );

  const { data: examsPage } = useAsyncResource(
    (signal) => adminContentApi.listExaminations({ size: 100 }, { signal }),
    [],
    { enabled: canLoadExams }
  );

  const exams = examsPage?.content ?? [];
  const syllabi = syllabiData?.content ?? [];
  const patterns = patternsData?.content ?? [];

  const openEditSyl = (s?: Syllabus) => {
    setFormError(null);
    setEditingSyl(s || null);
    setSylTitle(s?.title || '');
    setSylSlug(s?.slug || '');
    setSylExamId(s?.examinationId || exams[0]?.id || '');
    setSylStage(s?.stage || 'prelims');
    setSylLang(s?.language || 'bilingual');
    setSylOverview(s?.overview || '');
    setSylUnitsText(
      s
        ? s.units
            .map(
              (u) =>
                `${u.unitNumber} | ${u.title} | ${u.topics.join(', ')} | ${u.weightageHint || 'Standard'}`
            )
            .join('\n')
        : 'Unit I | General Science | Physics, Chemistry, Biology | High Weightage'
    );
    setSylOpen(true);
  };

  const handleSaveSyl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const units = sylUnitsText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const [
            unitNumber = `Unit ${idx + 1}`,
            title = 'Topic Unit',
            topicsRaw = '',
            weightageHint = 'Standard',
          ] = line.split('|').map((s) => s.trim());
          return {
            unitNumber,
            title,
            tamilTitle: null,
            topics: topicsRaw
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
            weightageHint: weightageHint || 'Standard',
          };
        });

      const payload = {
        slug: (sylSlug.trim() || slugify(sylTitle)).toLowerCase(),
        examinationId: sylExamId.trim(),
        title: sylTitle.trim(),
        stage: sylStage,
        language: sylLang,
        overview: sylOverview.trim(),
        units,
        editorialStatus: editingSyl ? editingSyl.editorialStatus : ('draft' as EditorialStatus),
      };
      if (editingSyl) {
        await adminContentApi.updateSyllabus(editingSyl.id, payload);
        setFeedback({ kind: 'success', text: `Updated syllabus "${payload.title}".` });
      } else {
        await adminContentApi.createSyllabus(payload);
        setFeedback({ kind: 'success', text: `Created syllabus "${payload.title}" as draft.` });
      }
      setSylOpen(false);
      reloadSyllabi();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save syllabus.'));
    } finally {
      setSaving(false);
    }
  };

  const openEditPat = (p?: ExamPattern) => {
    setFormError(null);
    setEditingPat(p || null);
    setPatTitle(p?.title || '');
    setPatExamId(p?.examinationId || exams[0]?.id || '');
    setPatStage(p?.stage || 'Preliminary & Mains');
    setPatNotes(p?.qualifyingNotes || '');
    setPatPapersText(
      p
        ? p.papers
            .map(
              (paper) =>
                `${paper.paperName} | ${paper.subjects} | ${paper.questionCount} | ${paper.maxMarks} | ${paper.durationMinutes} | ${paper.negativeMarking}`
            )
            .join('\n')
        : 'Paper I | General Studies | 100 | 200 | 120 | 0.33 marks per wrong answer'
    );
    setPatOpen(true);
  };

  const handleSavePat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const papers = patPapersText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line) => {
          const [
            paperName = 'Paper I',
            subjects = 'General Studies',
            qCount = '100',
            maxMarks = '200',
            duration = '120',
            negativeMarking = 'None',
          ] = line.split('|').map((s) => s.trim());
          return {
            paperName,
            subjects,
            questionCount: Math.max(1, Number(qCount) || 1),
            maxMarks: Math.max(1, Number(maxMarks) || 1),
            durationMinutes: Math.max(1, Number(duration) || 1),
            negativeMarking: negativeMarking || 'None',
          };
        });

      const payload = {
        examinationId: patExamId.trim(),
        title: patTitle.trim(),
        stage: patStage.trim(),
        papers,
        qualifyingNotes: patNotes.trim(),
        editorialStatus: editingPat ? editingPat.editorialStatus : ('draft' as EditorialStatus),
      };
      if (editingPat) {
        await adminContentApi.updateExamPattern(editingPat.id, payload);
        setFeedback({ kind: 'success', text: `Updated exam pattern "${payload.title}".` });
      } else {
        await adminContentApi.createExamPattern(payload);
        setFeedback({ kind: 'success', text: `Created exam pattern "${payload.title}" as draft.` });
      }
      setPatOpen(false);
      reloadPatterns();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save exam pattern.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionSyl = async (s: Syllabus, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(s.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionSyllabusStatus(s.id, { nextStatus });
      setFeedback({ kind: 'success', text: `Moved "${s.title}" to ${nextStatus.replace('_', ' ')}.` });
      reloadSyllabi();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchiveSyl = async (s: Syllabus) => {
    if (actionBusyId) return;
    setActionBusyId(s.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveSyllabus(s.id);
      setFeedback({ kind: 'success', text: `Archived "${s.title}".` });
      reloadSyllabi();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleTransitionPat = async (p: ExamPattern, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(p.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionExamPatternStatus(p.id, { nextStatus });
      setFeedback({ kind: 'success', text: `Moved "${p.title}" to ${nextStatus.replace('_', ' ')}.` });
      reloadPatterns();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchivePat = async (p: ExamPattern) => {
    if (actionBusyId) return;
    setActionBusyId(p.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveExamPattern(p.id);
      setFeedback({ kind: 'success', text: `Archived "${p.title}".` });
      reloadPatterns();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'syllabi' | 'patterns')}
          items={[
            { id: 'syllabi', label: 'Syllabi', count: syllabiData?.totalElements ?? 0 },
            { id: 'patterns', label: 'Exam Patterns', count: patternsData?.totalElements ?? 0 },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => (tab === 'syllabi' ? reloadSyllabi() : reloadPatterns())}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={() => (tab === 'syllabi' ? openEditSyl() : openEditPat())}>
              <Plus className="h-4 w-4" />
              {tab === 'syllabi' ? 'New Syllabus' : 'New Exam Pattern'}
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.kind === 'success'
              ? 'border-success/40 bg-success-container/30 text-on-surface'
              : 'border-error/40 bg-error-container/30 text-error'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === 'syllabi' ? (
        <div className="space-y-4">
          {sylError && (
            <ErrorState error={sylError} title="Unable to load syllabi" onRetry={reloadSyllabi} />
          )}
          {sylLoading ? (
            <LoadingState message="Loading syllabi..." />
          ) : !sylError && syllabi.length === 0 ? (
            <EmptyState
              title="No syllabi created yet"
              description="Create a syllabus guide to define ordered units and bilingual topics."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {syllabi.map((syl) => {
                const exam = exams.find((e) => e.id === syl.examinationId);
                const busy = actionBusyId === syl.id;
                return (
                  <Card key={syl.id} interactive="admin">
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-primary">
                          {exam?.shortCode || 'Exam'} • {syl.units.length} Unit(s) • {syl.stage}
                        </div>
                        <CardTitle className="mt-1 text-base">{syl.title}</CardTitle>
                      </div>
                      <EditorialStatusBadge status={syl.editorialStatus} />
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs text-on-surface-variant">{syl.overview}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canWrite && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => openEditSyl(syl)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                            Edit Units
                          </Button>
                        )}
                        {syl.editorialStatus !== 'archived' &&
                          (canApprove || (canWrite && syl.editorialStatus !== 'published')) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleArchiveSyl(syl)}
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Archive
                            </Button>
                          )}
                      </div>
                      <EditorialTransitionControls
                        currentStatus={syl.editorialStatus}
                        canEdit={canWrite}
                        canApproveOrPublish={canApprove}
                        disabled={busy}
                        onTransition={(next) => void handleTransitionSyl(syl, next)}
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
          {syllabiData && (
            <PaginationBar
              page={syllabiData.page}
              size={syllabiData.size}
              totalElements={syllabiData.totalElements}
              totalPages={syllabiData.totalPages}
              onPageChange={setSylPage}
              disabled={sylLoading}
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {patError && (
            <ErrorState
              error={patError}
              title="Unable to load exam patterns"
              onRetry={reloadPatterns}
            />
          )}
          {patLoading ? (
            <LoadingState message="Loading exam patterns..." />
          ) : !patError && patterns.length === 0 ? (
            <EmptyState
              title="No exam patterns created yet"
              description="Add a paper-wise marking scheme linked to an examination."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {patterns.map((pat) => {
                const exam = exams.find((e) => e.id === pat.examinationId);
                const busy = actionBusyId === pat.id;
                return (
                  <Card key={pat.id} interactive="admin">
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-primary">
                          {exam?.shortCode || 'Exam'} • {pat.papers.length} Paper(s)
                        </div>
                        <CardTitle className="mt-1 text-base">{pat.title}</CardTitle>
                      </div>
                      <EditorialStatusBadge status={pat.editorialStatus} />
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs text-on-surface-variant">{pat.qualifyingNotes}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canWrite && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => openEditPat(pat)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                            Edit Pattern
                          </Button>
                        )}
                        {pat.editorialStatus !== 'archived' &&
                          (canApprove || (canWrite && pat.editorialStatus !== 'published')) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleArchivePat(pat)}
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Archive
                            </Button>
                          )}
                      </div>
                      <EditorialTransitionControls
                        currentStatus={pat.editorialStatus}
                        canEdit={canWrite}
                        canApproveOrPublish={canApprove}
                        disabled={busy}
                        onTransition={(next) => void handleTransitionPat(pat, next)}
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
          {patternsData && (
            <PaginationBar
              page={patternsData.page}
              size={patternsData.size}
              totalElements={patternsData.totalElements}
              totalPages={patternsData.totalPages}
              onPageChange={setPatPage}
              disabled={patLoading}
            />
          )}
        </div>
      )}

      <Dialog
        open={sylOpen}
        onClose={() => !saving && setSylOpen(false)}
        title={editingSyl ? 'Edit Syllabus' : 'New Syllabus'}
      >
        <form onSubmit={(e) => void handleSaveSyl(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="syl-title">Syllabus Title</FieldLabel>
              <Input
                id="syl-title"
                required
                value={sylTitle}
                onChange={(e) => setSylTitle(e.target.value)}
                onBlur={() => {
                  if (!editingSyl && !sylSlug && sylTitle) setSylSlug(slugify(sylTitle));
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor="syl-slug">Slug</FieldLabel>
              <Input
                id="syl-slug"
                required
                value={sylSlug}
                onChange={(e) => setSylSlug(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="syl-exam">Examination</FieldLabel>
              {exams.length > 0 ? (
                <Select
                  id="syl-exam"
                  required
                  value={sylExamId}
                  onChange={(e) => setSylExamId(e.target.value)}
                >
                  <option value="">Select...</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.shortCode}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="syl-exam"
                  required
                  value={sylExamId}
                  onChange={(e) => setSylExamId(e.target.value)}
                  placeholder="Exam UUID"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="syl-stage">Stage</FieldLabel>
              <Select
                id="syl-stage"
                value={sylStage}
                onChange={(e) => setSylStage(e.target.value as typeof sylStage)}
              >
                <option value="prelims">Prelims</option>
                <option value="mains">Mains</option>
                <option value="tier_1">Tier 1</option>
                <option value="tier_2">Tier 2</option>
                <option value="single_stage">Single Stage</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="syl-lang">Language</FieldLabel>
              <Select
                id="syl-lang"
                value={sylLang}
                onChange={(e) => setSylLang(e.target.value as LanguageSupport)}
              >
                <option value="bilingual">Bilingual</option>
                <option value="en">English</option>
                <option value="ta">Tamil</option>
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="syl-over">Overview</FieldLabel>
            <Textarea
              id="syl-over"
              required
              value={sylOverview}
              onChange={(e) => setSylOverview(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="syl-units">
              Units (One per line: Unit Number | Title | Topic 1, Topic 2 | Weightage)
            </FieldLabel>
            <Textarea
              id="syl-units"
              rows={5}
              value={sylUnitsText}
              onChange={(e) => setSylUnitsText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setSylOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Syllabus'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={patOpen}
        onClose={() => !saving && setPatOpen(false)}
        title={editingPat ? 'Edit Exam Pattern' : 'New Exam Pattern'}
      >
        <form onSubmit={(e) => void handleSavePat(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div>
            <FieldLabel htmlFor="pat-title">Pattern Title</FieldLabel>
            <Input
              id="pat-title"
              required
              value={patTitle}
              onChange={(e) => setPatTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="pat-exam">Examination</FieldLabel>
              {exams.length > 0 ? (
                <Select
                  id="pat-exam"
                  required
                  value={patExamId}
                  onChange={(e) => setPatExamId(e.target.value)}
                >
                  <option value="">Select...</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.shortCode}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="pat-exam"
                  required
                  value={patExamId}
                  onChange={(e) => setPatExamId(e.target.value)}
                  placeholder="Exam UUID"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="pat-stage">Stage</FieldLabel>
              <Input
                id="pat-stage"
                required
                value={patStage}
                onChange={(e) => setPatStage(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="pat-papers">
              Papers (One per line: Name | Subjects | Questions | Max Marks | Minutes | Negative)
            </FieldLabel>
            <Textarea
              id="pat-papers"
              rows={4}
              value={patPapersText}
              onChange={(e) => setPatPapersText(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="pat-notes">Qualifying Notes</FieldLabel>
            <Textarea
              id="pat-notes"
              required
              value={patNotes}
              onChange={(e) => setPatNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setPatOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Pattern'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
