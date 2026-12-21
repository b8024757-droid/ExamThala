import React, { useState } from 'react';
import { Archive, Edit, Plus, RefreshCw } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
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
import type { EditorialStatus, PreparationRoadmap } from '@/types/models';

const PAGE_SIZE = 20;

export default function RoadmapManagementPage() {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.STUDY_RESOURCES_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);
  const canLoadExams = hasAnyPermission([PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PreparationRoadmap | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [examinationId, setExaminationId] = useState('');
  const [totalDurationWeeks, setTotalDurationWeeks] = useState(24);
  const [targetAudience, setTargetAudience] = useState('');
  const [summary, setSummary] = useState('');
  const [phasesText, setPhasesText] = useState('');

  const {
    data: roadmapsPage,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listRoadmaps(
        {
          q: query.trim() || undefined,
          editorialStatus: statusFilter || undefined,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, statusFilter, page]
  );

  const { data: examsPage } = useAsyncResource(
    (signal) => adminContentApi.listExaminations({ size: 100 }, { signal }),
    [],
    { enabled: canLoadExams }
  );

  const exams = examsPage?.content ?? [];
  const roadmaps = roadmapsPage?.content ?? [];

  const openModal = (rm?: PreparationRoadmap) => {
    setFormError(null);
    setEditing(rm || null);
    setTitle(rm?.title || '');
    setSlug(rm?.slug || '');
    setExaminationId(rm?.examinationId || exams[0]?.id || '');
    setTotalDurationWeeks(rm?.totalDurationWeeks || 24);
    setTargetAudience(rm?.targetAudience || 'First-Time & Working Aspirants');
    setSummary(rm?.summary || '');
    setPhasesText(
      rm
        ? rm.phases
            .map(
              (p) =>
                `${p.title} | ${p.durationLabel} | ${p.objectives.join('; ')} | ${p.recommendedResources.join('; ')}`
            )
            .join('\n')
        : 'Foundation Phase | Weeks 1–8 | Complete core NCERT & Samacheer readings | Standard Textbooks'
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const phases = phasesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const [
            pTitle = `Phase ${idx + 1}`,
            durationLabel = '4 Weeks',
            objRaw = '',
            resRaw = '',
          ] = line.split('|').map((v) => v.trim());
          const recommendedResources = resRaw
            .split(';')
            .map((r) => r.trim())
            .filter(Boolean);
          return {
            phaseNumber: idx + 1,
            title: pTitle,
            durationLabel,
            objectives: objRaw
              .split(';')
              .map((o) => o.trim())
              .filter(Boolean),
            recommendedResources:
              recommendedResources.length > 0
                ? recommendedResources
                : ['ExamThala Syllabus & Study Notes'],
          };
        });

      const payload = {
        slug: (slug.trim() || slugify(title)).toLowerCase(),
        examinationId: examinationId.trim(),
        title: title.trim(),
        totalDurationWeeks: Math.max(1, Number(totalDurationWeeks) || 12),
        targetAudience: targetAudience.trim(),
        summary: summary.trim(),
        phases,
        editorialStatus: editing ? editing.editorialStatus : ('draft' as EditorialStatus),
      };

      if (editing) {
        await adminContentApi.updateRoadmap(editing.id, payload);
        setFeedback({ kind: 'success', text: `Updated roadmap "${payload.title}".` });
      } else {
        await adminContentApi.createRoadmap(payload);
        setFeedback({ kind: 'success', text: `Created roadmap "${payload.title}" as draft.` });
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save roadmap.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (rm: PreparationRoadmap, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(rm.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionRoadmapStatus(rm.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${rm.title}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchive = async (rm: PreparationRoadmap) => {
    if (actionBusyId) return;
    setActionBusyId(rm.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveRoadmap(rm.id);
      setFeedback({ kind: 'success', text: `Archived "${rm.title}".` });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Preparation Roadmaps ({roadmapsPage?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Structure multi-phase study timelines published on the public Roadmap Explorer.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={() => openModal()}>
              <Plus className="h-4 w-4" />
              New Roadmap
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

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(v) => {
          setQuery(v);
          setPage(0);
        }}
        searchPlaceholder="Search roadmaps..."
        onReset={() => {
          setQuery('');
          setStatusFilter('');
          setPage(0);
        }}
        filters={[
          {
            id: 'editorial-status',
            label: 'Status',
            value: statusFilter,
            onChange: (v) => {
              setStatusFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Statuses', value: '' },
              { label: 'Draft', value: 'draft' },
              { label: 'Pending Review', value: 'pending_review' },
              { label: 'Changes Requested', value: 'changes_requested' },
              { label: 'Approved', value: 'approved' },
              { label: 'Published', value: 'published' },
              { label: 'Rejected', value: 'rejected' },
              { label: 'Archived', value: 'archived' },
            ],
          },
        ]}
      />

      {error && <ErrorState error={error} title="Unable to load roadmaps" onRetry={reload} />}
      {isLoading ? (
        <LoadingState message="Loading preparation roadmaps..." />
      ) : !error && roadmaps.length === 0 ? (
        <EmptyState
          title="No preparation roadmaps found"
          description="Create a roadmap with phased study objectives for an examination."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {roadmaps.map((rm) => {
            const exam = exams.find((e) => e.id === rm.examinationId);
            const busy = actionBusyId === rm.id;
            return (
              <Card key={rm.id} interactive="admin">
                <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary">
                      {exam?.shortCode || 'Exam'} • {rm.totalDurationWeeks} Weeks
                    </div>
                    <CardTitle className="mt-1 text-base">{rm.title}</CardTitle>
                  </div>
                  <EditorialStatusBadge status={rm.editorialStatus} />
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-on-surface-variant">{rm.summary}</p>
                  <div className="text-xs font-medium text-on-surface">
                    {rm.phases.length} Phase(s) configured • {rm.targetAudience}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {canWrite && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        onClick={() => openModal(rm)}
                      >
                        <Edit className="h-3.5 w-3.5" />
                        Edit Roadmap
                      </Button>
                    )}
                    {rm.editorialStatus !== 'archived' &&
                      (canApprove || (canWrite && rm.editorialStatus !== 'published')) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => void handleArchive(rm)}
                        >
                          <Archive className="h-3.5 w-3.5" />
                          Archive
                        </Button>
                      )}
                  </div>
                  <EditorialTransitionControls
                    currentStatus={rm.editorialStatus}
                    canEdit={canWrite}
                    canApproveOrPublish={canApprove}
                    disabled={busy}
                    onTransition={(next) => void handleTransition(rm, next)}
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {roadmapsPage && (
        <PaginationBar
          page={roadmapsPage.page}
          size={roadmapsPage.size}
          totalElements={roadmapsPage.totalElements}
          totalPages={roadmapsPage.totalPages}
          onPageChange={setPage}
          disabled={isLoading}
        />
      )}

      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Preparation Roadmap' : 'Create Preparation Roadmap'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="rm-title">Roadmap Title</FieldLabel>
              <Input
                id="rm-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => {
                  if (!editing && !slug && title) setSlug(slugify(title));
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor="rm-slug">Slug</FieldLabel>
              <Input
                id="rm-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="rm-exam">Examination</FieldLabel>
              {exams.length > 0 ? (
                <Select
                  id="rm-exam"
                  required
                  value={examinationId}
                  onChange={(e) => setExaminationId(e.target.value)}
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
                  id="rm-exam"
                  required
                  value={examinationId}
                  onChange={(e) => setExaminationId(e.target.value)}
                  placeholder="Exam UUID"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="rm-weeks">Duration (Weeks)</FieldLabel>
              <Input
                id="rm-weeks"
                type="number"
                min={1}
                required
                value={totalDurationWeeks}
                onChange={(e) => setTotalDurationWeeks(Number(e.target.value))}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="rm-aud">Target Audience</FieldLabel>
            <Input
              id="rm-aud"
              required
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rm-sum">Summary</FieldLabel>
            <Textarea
              id="rm-sum"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rm-ph">
              Phases (One per line: Title | Duration | Obj 1; Obj 2 | Resource 1; Resource 2)
            </FieldLabel>
            <Textarea
              id="rm-ph"
              rows={5}
              required
              value={phasesText}
              onChange={(e) => setPhasesText(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Roadmap'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
