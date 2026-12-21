import React, { useState } from 'react';
import { Archive, Edit, Plus, RefreshCw, Trash2 } from 'lucide-react';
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
import type {
  CutoffRecord,
  EditorialStatus,
  PreparationStrategy,
} from '@/types/models';

const PAGE_SIZE = 20;

export default function StrategyCutoffManagementPage() {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.STUDY_RESOURCES_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);
  const canLoadExams = hasAnyPermission([PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE]);

  const [tab, setTab] = useState<'strategies' | 'cutoffs'>('strategies');
  const [stratPage, setStratPage] = useState(0);
  const [cutPage, setCutPage] = useState(0);

  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CutoffRecord | null>(null);

  // Strategy modal
  const [stratModal, setStratModal] = useState(false);
  const [editingStrat, setEditingStrat] = useState<PreparationStrategy | null>(null);
  const [sTitle, setSTitle] = useState('');
  const [sSlug, setSSlug] = useState('');
  const [sExamId, setSExamId] = useState('');
  const [sFocus, setSFocus] = useState('');
  const [sSummary, setSSummary] = useState('');
  const [sTactics, setSTactics] = useState('');

  // Cutoff modal
  const [cutModal, setCutModal] = useState(false);
  const [editingCut, setEditingCut] = useState<CutoffRecord | null>(null);
  const [cExamId, setCExamId] = useState('');
  const [cYear, setCYear] = useState('2025');
  const [cStage, setCStage] = useState('Prelims');
  const [cCat, setCCat] = useState('General');
  const [cMarks, setCMarks] = useState('140');
  const [cMax, setCMax] = useState('200');
  const [cIllustrative, setCIllustrative] = useState(true);
  const [cNotes, setCNotes] = useState('');

  const {
    data: strategiesPage,
    isLoading: stratLoading,
    error: stratError,
    reload: reloadStrategies,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listStrategies({ page: stratPage, size: PAGE_SIZE }, { signal, bypassCache }),
    [stratPage]
  );

  const {
    data: cutoffsPage,
    isLoading: cutLoading,
    error: cutError,
    reload: reloadCutoffs,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listCutoffs({ page: cutPage, size: PAGE_SIZE }, { signal, bypassCache }),
    [cutPage]
  );

  const { data: examsPage } = useAsyncResource(
    (signal) => adminContentApi.listExaminations({ size: 100 }, { signal }),
    [],
    { enabled: canLoadExams }
  );

  const exams = examsPage?.content ?? [];
  const strategies = strategiesPage?.content ?? [];
  const cutoffs = cutoffsPage?.content ?? [];

  const openStratModal = (s?: PreparationStrategy) => {
    setFormError(null);
    setEditingStrat(s || null);
    setSTitle(s?.title || '');
    setSSlug(s?.slug || '');
    setSExamId(s?.examinationId || exams[0]?.id || '');
    setSFocus(s?.focusArea || 'Accuracy & Negative Marking Control');
    setSSummary(s?.summary || '');
    setSTactics(s ? s.tactics.join('\n') : '');
    setStratModal(true);
  };

  const handleSaveStrat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const payload = {
        slug: (sSlug.trim() || slugify(sTitle)).toLowerCase(),
        examinationId: sExamId.trim(),
        title: sTitle.trim(),
        focusArea: sFocus.trim(),
        summary: sSummary.trim(),
        tactics: sTactics
          .split('\n')
          .map((t) => t.trim())
          .filter(Boolean),
        editorialStatus: editingStrat ? editingStrat.editorialStatus : ('draft' as EditorialStatus),
      };
      if (editingStrat) {
        await adminContentApi.updateStrategy(editingStrat.id, payload);
        setFeedback({ kind: 'success', text: `Updated strategy "${payload.title}".` });
      } else {
        await adminContentApi.createStrategy(payload);
        setFeedback({ kind: 'success', text: `Created strategy "${payload.title}" as draft.` });
      }
      setStratModal(false);
      reloadStrategies();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save strategy.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionStrat = async (s: PreparationStrategy, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(s.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionStrategyStatus(s.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved strategy "${s.title}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reloadStrategies();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchiveStrat = async (s: PreparationStrategy) => {
    if (actionBusyId) return;
    setActionBusyId(s.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveStrategy(s.id);
      setFeedback({ kind: 'success', text: `Archived strategy "${s.title}".` });
      reloadStrategies();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const openCutModal = (c?: CutoffRecord) => {
    setFormError(null);
    setEditingCut(c || null);
    setCExamId(c?.examinationId || exams[0]?.id || '');
    setCYear(c?.cycleYear || '2025');
    setCStage(c?.stage || 'Prelims');
    setCCat(c?.categoryLabel || 'General / UR');
    setCMarks(c != null ? String(c.cutoffMarks) : '135');
    setCMax(c != null ? String(c.maxMarks) : '200');
    setCIllustrative(c ? c.isIllustrative : true);
    setCNotes(c?.notes || 'Illustrative benchmark for practice planning.');
    setCutModal(true);
  };

  const handleSaveCut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const payload = {
        examinationId: cExamId.trim(),
        cycleYear: cYear.trim(),
        stage: cStage.trim(),
        categoryLabel: cCat.trim(),
        cutoffMarks: Number(cMarks),
        maxMarks: Number(cMax),
        isIllustrative: cIllustrative,
        notes: cNotes.trim(),
        editorialStatus: editingCut ? editingCut.editorialStatus : ('draft' as EditorialStatus),
      };
      if (editingCut) {
        await adminContentApi.updateCutoff(editingCut.id, payload);
        setFeedback({ kind: 'success', text: `Updated cutoff record (${payload.cycleYear}).` });
      } else {
        await adminContentApi.createCutoff(payload);
        setFeedback({
          kind: 'success',
          text: `Created cutoff record (${payload.cycleYear}) as draft.`,
        });
      }
      setCutModal(false);
      reloadCutoffs();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save cutoff record.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransitionCut = async (c: CutoffRecord, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(c.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionCutoffStatus(c.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved cutoff (${c.categoryLabel}) to ${nextStatus.replace('_', ' ')}.`,
      });
      reloadCutoffs();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmDeleteCut = async () => {
    if (!deleteTarget || actionBusyId) return;
    const target = deleteTarget;
    setActionBusyId(target.id);
    setFeedback(null);
    try {
      await adminContentApi.deleteCutoff(target.id);
      setDeleteTarget(null);
      setFeedback({
        kind: 'success',
        text: `Permanently deleted cutoff record (${target.cycleYear} ${target.categoryLabel}).`,
      });
      reloadCutoffs();
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        kind: 'error',
        text: formatApiErrorMessage(err, 'Failed to delete cutoff record.'),
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          activeId={tab}
          onChange={(id) => setTab(id as 'strategies' | 'cutoffs')}
          items={[
            {
              id: 'strategies',
              label: 'Preparation Strategies',
              count: strategiesPage?.totalElements ?? 0,
            },
            {
              id: 'cutoffs',
              label: 'Cutoff Records',
              count: cutoffsPage?.totalElements ?? 0,
            },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => (tab === 'strategies' ? reloadStrategies() : reloadCutoffs())}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={() => (tab === 'strategies' ? openStratModal() : openCutModal())}>
              <Plus className="h-4 w-4" />
              {tab === 'strategies' ? 'New Strategy' : 'Add Cutoff Reference'}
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

      {tab === 'strategies' ? (
        <div className="space-y-4">
          {stratError && (
            <ErrorState
              error={stratError}
              title="Unable to load strategies"
              onRetry={reloadStrategies}
            />
          )}
          {stratLoading ? (
            <LoadingState message="Loading preparation strategies..." />
          ) : !stratError && strategies.length === 0 ? (
            <EmptyState
              title="No preparation strategies yet"
              description="Create a strategy guide with actionable tactics for aspirants."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {strategies.map((s) => {
                const exam = exams.find((e) => e.id === s.examinationId);
                const busy = actionBusyId === s.id;
                return (
                  <Card key={s.id} interactive="admin">
                    <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-primary">
                          {exam?.shortCode ? `${exam.shortCode} • ` : ''}
                          {s.focusArea}
                        </div>
                        <CardTitle className="mt-1 text-base">{s.title}</CardTitle>
                      </div>
                      <EditorialStatusBadge status={s.editorialStatus} />
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs text-on-surface-variant">{s.summary}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canWrite && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => openStratModal(s)}
                          >
                            <Edit className="h-3.5 w-3.5" />
                            Edit Strategy
                          </Button>
                        )}
                        {s.editorialStatus !== 'archived' &&
                          (canApprove || (canWrite && s.editorialStatus !== 'published')) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => void handleArchiveStrat(s)}
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Archive
                            </Button>
                          )}
                      </div>
                      <EditorialTransitionControls
                        currentStatus={s.editorialStatus}
                        canEdit={canWrite}
                        canApproveOrPublish={canApprove}
                        disabled={busy}
                        onTransition={(next) => void handleTransitionStrat(s, next)}
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
          {strategiesPage && (
            <PaginationBar
              page={strategiesPage.page}
              size={strategiesPage.size}
              totalElements={strategiesPage.totalElements}
              totalPages={strategiesPage.totalPages}
              onPageChange={setStratPage}
              disabled={stratLoading}
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {cutError && (
            <ErrorState
              error={cutError}
              title="Unable to load cutoff records"
              onRetry={reloadCutoffs}
            />
          )}
          {cutLoading ? (
            <LoadingState message="Loading cutoff records..." />
          ) : !cutError && cutoffs.length === 0 ? (
            <EmptyState
              title="No cutoff records yet"
              description="Add historical or illustrative cutoff benchmarks for planning."
            />
          ) : (
            <Card>
              <CardContent className="overflow-x-auto p-0">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-outline-variant bg-surface-container-low text-xs uppercase text-outline">
                      <th className="px-4 py-3">Exam &amp; Cycle</th>
                      <th className="px-4 py-3">Stage</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Marks</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {cutoffs.map((c) => {
                      const exam = exams.find((e) => e.id === c.examinationId);
                      const busy = actionBusyId === c.id;
                      const canDelete =
                        canApprove || (canWrite && c.editorialStatus !== 'published');
                      return (
                        <tr key={c.id} className="et-table-row">
                          <td className="px-4 py-3 font-semibold">
                            <div>
                              {exam?.shortCode || 'Exam'} ({c.cycleYear})
                            </div>
                            {c.isIllustrative && (
                              <span className="text-[11px] font-normal text-warning">
                                Illustrative estimate
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">{c.stage}</td>
                          <td className="px-4 py-3">{c.categoryLabel}</td>
                          <td className="px-4 py-3 font-bold tabular-nums text-primary">
                            {c.cutoffMarks} / {c.maxMarks}
                          </td>
                          <td className="px-4 py-3">
                            <EditorialStatusBadge status={c.editorialStatus} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col items-end gap-1.5">
                              <div className="flex items-center gap-1">
                                {canWrite && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={busy}
                                    aria-label={`Edit cutoff ${c.categoryLabel}`}
                                    onClick={() => openCutModal(c)}
                                  >
                                    <Edit className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                                {canDelete && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={busy}
                                    aria-label={`Delete cutoff ${c.categoryLabel}`}
                                    onClick={() => setDeleteTarget(c)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-error" />
                                  </Button>
                                )}
                              </div>
                              <EditorialTransitionControls
                                currentStatus={c.editorialStatus}
                                canEdit={canWrite}
                                canApproveOrPublish={canApprove}
                                disabled={busy}
                                onTransition={(next) => void handleTransitionCut(c, next)}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          )}
          {cutoffsPage && (
            <PaginationBar
              page={cutoffsPage.page}
              size={cutoffsPage.size}
              totalElements={cutoffsPage.totalElements}
              totalPages={cutoffsPage.totalPages}
              onPageChange={setCutPage}
              disabled={cutLoading}
            />
          )}
        </div>
      )}

      {/* Strategy Dialog */}
      <Dialog
        open={stratModal}
        onClose={() => !saving && setStratModal(false)}
        title={editingStrat ? 'Edit Strategy' : 'New Preparation Strategy'}
      >
        <form onSubmit={(e) => void handleSaveStrat(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="st-title">Title</FieldLabel>
              <Input
                id="st-title"
                required
                value={sTitle}
                onChange={(e) => setSTitle(e.target.value)}
                onBlur={() => {
                  if (!editingStrat && !sSlug && sTitle) setSSlug(slugify(sTitle));
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor="st-slug">Slug</FieldLabel>
              <Input
                id="st-slug"
                required
                value={sSlug}
                onChange={(e) => setSSlug(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="st-ex">Examination</FieldLabel>
              {exams.length > 0 ? (
                <Select
                  id="st-ex"
                  required
                  value={sExamId}
                  onChange={(e) => setSExamId(e.target.value)}
                >
                  <option value="">Select exam...</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.shortCode}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="st-ex"
                  required
                  value={sExamId}
                  onChange={(e) => setSExamId(e.target.value)}
                  placeholder="Exam UUID"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="st-focus">Focus Area</FieldLabel>
              <Input
                id="st-focus"
                required
                value={sFocus}
                onChange={(e) => setSFocus(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="st-sum">Summary</FieldLabel>
            <Textarea
              id="st-sum"
              required
              value={sSummary}
              onChange={(e) => setSSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="st-tac">Tactics (One per line)</FieldLabel>
            <Textarea
              id="st-tac"
              rows={4}
              value={sTactics}
              onChange={(e) => setSTactics(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setStratModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Strategy'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Cutoff Dialog */}
      <Dialog
        open={cutModal}
        onClose={() => !saving && setCutModal(false)}
        title={editingCut ? 'Edit Cutoff Record' : 'Add Cutoff Record'}
      >
        <form onSubmit={(e) => void handleSaveCut(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="c-ex">Examination</FieldLabel>
              {exams.length > 0 ? (
                <Select
                  id="c-ex"
                  required
                  value={cExamId}
                  onChange={(e) => setCExamId(e.target.value)}
                >
                  <option value="">Select exam...</option>
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.shortCode}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="c-ex"
                  required
                  value={cExamId}
                  onChange={(e) => setCExamId(e.target.value)}
                  placeholder="Exam UUID"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="c-yr">Cycle Year</FieldLabel>
              <Input
                id="c-yr"
                required
                value={cYear}
                onChange={(e) => setCYear(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="c-st">Stage</FieldLabel>
              <Input
                id="c-st"
                required
                value={cStage}
                onChange={(e) => setCStage(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="c-cat">Category</FieldLabel>
              <Input
                id="c-cat"
                required
                value={cCat}
                onChange={(e) => setCCat(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="c-m">Cutoff Marks</FieldLabel>
              <Input
                id="c-m"
                type="number"
                step="0.01"
                required
                value={cMarks}
                onChange={(e) => setCMarks(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="c-max">Max Marks</FieldLabel>
              <Input
                id="c-max"
                type="number"
                step="0.01"
                required
                value={cMax}
                onChange={(e) => setCMax(e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-on-surface">
            <input
              type="checkbox"
              checked={cIllustrative}
              onChange={(e) => setCIllustrative(e.target.checked)}
              className="h-4 w-4 rounded border-outline-variant"
            />
            Mark as illustrative benchmark (not an official commission declaration)
          </label>
          <div>
            <FieldLabel htmlFor="c-notes">Reference Notes</FieldLabel>
            <Textarea
              id="c-notes"
              required
              value={cNotes}
              onChange={(e) => setCNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setCutModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Cutoff'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog (awaits backend response before closing) */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !actionBusyId && setDeleteTarget(null)}
        title="Delete Cutoff Record"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-on-surface-variant">
          Permanently delete the cutoff record for{' '}
          <strong className="text-on-surface">
            {deleteTarget?.cycleYear} {deleteTarget?.stage} ({deleteTarget?.categoryLabel})
          </strong>
          ? This action cannot be undone.
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <Button
            variant="outline"
            disabled={Boolean(actionBusyId)}
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={Boolean(actionBusyId)}
            onClick={() => void handleConfirmDeleteCut()}
          >
            {actionBusyId ? 'Deleting...' : 'Delete Permanently'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
