import React, { useState } from 'react';
import { Archive, Copy, Edit, Plus, RefreshCw } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import {
  EditorialStatusBadge,
  RecruitmentStatusBadge,
} from '@/components/shared/StatusBadge';
import {
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';
import { EditorialTransitionControls } from '@/components/admin/EditorialTransitionControls';
import { formatExamDate, slugify } from '@/utils/format';
import type { EditorialStatus, Examination, RecruitmentStatus } from '@/types/models';

const PAGE_SIZE = 20;

export default function ExamManagementPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.EXAMS_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [recruitmentFilter, setRecruitmentFilter] = useState('all');
  const [page, setPage] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Examination | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [recruitingBodyId, setRecruitingBodyId] = useState('');
  const [level, setLevel] = useState<'graduate' | 'higher_secondary' | 'diploma' | 'all_india'>('graduate');
  const [summary, setSummary] = useState('');
  const [eligibilitySummary, setEligibilitySummary] = useState("Any Bachelor's Degree");
  const [ageLimitSummary, setAgeLimitSummary] = useState('18–32 Years (category relaxations apply)');
  const [stagesText, setStagesText] = useState('Prelims, Mains');
  const [recruitmentStatus, setRecruitmentStatus] = useState<RecruitmentStatus>('upcoming');
  const [applicationDeadline, setApplicationDeadline] = useState('');
  const [tentativeExamDate, setTentativeExamDate] = useState('');
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState('https://');
  const [featured, setFeatured] = useState(false);

  const { data: paged, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listExaminations(
        {
          q: query.trim() || undefined,
          editorialStatus: statusFilter === 'all' ? undefined : statusFilter,
          recruitmentStatus: recruitmentFilter === 'all' ? undefined : recruitmentFilter,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, statusFilter, recruitmentFilter, page]
  );

  const { data: categoriesPage } = useAsyncResource(
    (signal) => adminContentApi.listCategories({ size: 100 }, { signal }),
    [],
    { enabled: canWrite || canApprove }
  );
  const { data: bodiesPage } = useAsyncResource(
    (signal) => adminContentApi.listRecruitingBodies({ size: 100 }, { signal }),
    [],
    { enabled: canWrite || canApprove }
  );

  const exams = paged?.content ?? [];
  const categories = categoriesPage?.content ?? [];
  const bodies = bodiesPage?.content ?? [];

  const openCreate = () => {
    setEditingExam(null);
    setFormError(null);
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setShortCode('');
    setCategoryId(categories[0]?.id || '');
    setRecruitingBodyId(bodies[0]?.id || '');
    setLevel('graduate');
    setSummary('');
    setEligibilitySummary("Any Bachelor's Degree");
    setAgeLimitSummary('18–32 Years (category relaxations as per norms)');
    setStagesText('Prelims, Mains');
    setRecruitmentStatus('upcoming');
    setApplicationDeadline('');
    setTentativeExamDate('');
    setOfficialWebsiteUrl('https://');
    setFeatured(false);
    setDrawerOpen(true);
  };

  const openEdit = (exam: Examination) => {
    setEditingExam(exam);
    setFormError(null);
    setTitle(exam.title);
    setTamilTitle(exam.tamilTitle || '');
    setSlug(exam.slug);
    setShortCode(exam.shortCode);
    setCategoryId(exam.categoryId);
    setRecruitingBodyId(exam.recruitingBodyId);
    setLevel(exam.level);
    setSummary(exam.summary);
    setEligibilitySummary(exam.eligibilitySummary);
    setAgeLimitSummary(exam.ageLimitSummary);
    setStagesText(exam.selectionStages.join(', '));
    setRecruitmentStatus(exam.recruitmentStatus);
    setApplicationDeadline(exam.applicationDeadline || '');
    setTentativeExamDate(exam.tentativeExamDate || '');
    setOfficialWebsiteUrl(exam.officialWebsiteUrl);
    setFeatured(exam.featured);
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const selectionStages = stagesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        slug: (slug.trim() || slugify(title)).toLowerCase(),
        title: title.trim(),
        tamilTitle: tamilTitle.trim() || null,
        shortCode: shortCode.trim(),
        categoryId,
        recruitingBodyId,
        level,
        summary: summary.trim(),
        eligibilitySummary: eligibilitySummary.trim(),
        ageLimitSummary: ageLimitSummary.trim(),
        selectionStages,
        recruitmentStatus,
        editorialStatus: editingExam ? editingExam.editorialStatus : ('draft' as EditorialStatus),
        applicationDeadline: applicationDeadline || null,
        tentativeExamDate: tentativeExamDate || null,
        officialWebsiteUrl: officialWebsiteUrl.trim(),
        featured,
      };
      if (editingExam) {
        await adminContentApi.updateExamination(editingExam.id, payload);
        setFeedback({ kind: 'success', text: `Updated examination "${payload.title}".` });
      } else {
        await adminContentApi.createExamination(payload);
        setFeedback({ kind: 'success', text: `Created examination "${payload.title}" as draft.` });
      }
      setDrawerOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save examination.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (exam: Examination) => {
    if (actionBusyId || !canWrite) return;
    setActionBusyId(exam.id);
    setFeedback(null);
    try {
      const copy = await adminContentApi.duplicateExamination(exam.id);
      setFeedback({
        kind: 'success',
        text: `Duplicated as draft "${copy.title}" (/${copy.slug}).`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Failed to duplicate examination.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleTransition = async (exam: Examination, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(exam.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionExaminationStatus(exam.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${exam.shortCode}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Status transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchive = async (exam: Examination) => {
    if (actionBusyId) return;
    setActionBusyId(exam.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveExamination(exam.id);
      setFeedback({ kind: 'success', text: `Archived "${exam.shortCode}".` });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const columns: DataTableColumn<Examination>[] = [
    {
      accessorKey: 'title',
      header: 'Examination',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.title}</div>
          <div className="text-xs text-on-surface-variant">
            {row.original.shortCode} • /{row.original.slug}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'recruitmentStatus',
      header: 'Recruitment',
      cell: ({ row }) => <RecruitmentStatusBadge status={row.original.recruitmentStatus} />,
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Editorial Status',
      cell: ({ row }) => <EditorialStatusBadge status={row.original.editorialStatus} />,
    },
    {
      accessorKey: 'tentativeExamDate',
      header: 'Exam Date',
      cell: ({ row }) => (
        <span className="text-xs tabular-nums">
          {formatExamDate(row.original.tentativeExamDate)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions & Workflow',
      enableSorting: false,
      cell: ({ row }) => {
        const exam = row.original;
        const busy = actionBusyId === exam.id;
        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1">
              {canWrite && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(exam)} disabled={busy}>
                    <Edit className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleDuplicate(exam)}
                    disabled={busy}
                    title="Duplicate into draft"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </>
              )}
              {exam.editorialStatus !== 'archived' && (canApprove || (canWrite && exam.editorialStatus !== 'published')) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleArchive(exam)}
                  disabled={busy}
                  title="Archive examination"
                >
                  <Archive className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
            <EditorialTransitionControls
              currentStatus={exam.editorialStatus}
              canEdit={canWrite}
              canApproveOrPublish={canApprove}
              disabled={busy}
              onTransition={(next) => void handleTransition(exam, next)}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Examinations ({paged?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Recruitment status and editorial status are managed independently. Only published examinations with published parents appear publicly.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={reload} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Examination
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
        onSearchChange={(val) => {
          setQuery(val);
          setPage(0);
        }}
        searchPlaceholder="Search examination title or short code..."
        onReset={() => {
          setQuery('');
          setStatusFilter('all');
          setRecruitmentFilter('all');
          setPage(0);
        }}
        filters={[
          {
            id: 'editorial',
            label: 'Editorial Status',
            value: statusFilter,
            onChange: (val) => {
              setStatusFilter(val);
              setPage(0);
            },
            options: [
              { label: 'All Editorial States', value: 'all' },
              { label: 'Draft', value: 'draft' },
              { label: 'Pending Review', value: 'pending_review' },
              { label: 'Changes Requested', value: 'changes_requested' },
              { label: 'Approved', value: 'approved' },
              { label: 'Published', value: 'published' },
              { label: 'Rejected', value: 'rejected' },
              { label: 'Archived', value: 'archived' },
            ],
          },
          {
            id: 'recruitment',
            label: 'Recruitment Status',
            value: recruitmentFilter,
            onChange: (val) => {
              setRecruitmentFilter(val);
              setPage(0);
            },
            options: [
              { label: 'All Recruitment States', value: 'all' },
              { label: 'Upcoming', value: 'upcoming' },
              { label: 'Active', value: 'active' },
              { label: 'Closed', value: 'closed' },
              { label: 'Completed', value: 'completed' },
              { label: 'Cancelled', value: 'cancelled' },
            ],
          },
        ]}
      />

      {error && <ErrorState error={error} title="Unable to load examinations" onRetry={reload} />}

      {isLoading ? (
        <LoadingState message="Loading examinations..." />
      ) : (
        <DataTable data={exams} columns={columns} pageSize={PAGE_SIZE} />
      )}

      {paged && (
        <PaginationBar
          page={paged.page}
          size={paged.size}
          totalElements={paged.totalElements}
          totalPages={paged.totalPages}
          onPageChange={setPage}
          disabled={isLoading}
        />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => !saving && setDrawerOpen(false)}
        title={editingExam ? 'Edit Examination' : 'Create Examination'}
        description="Configure official exam details, independent recruitment cycle state, and editorial metadata."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div>
            <FieldLabel htmlFor="ex-title">Examination Title</FieldLabel>
            <Input
              id="ex-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (!editingExam && !slug && title) setSlug(slugify(title));
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-slug">URL Slug</FieldLabel>
              <Input
                id="ex-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ex-code">Short Code</FieldLabel>
              <Input
                id="ex-code"
                required
                placeholder="e.g., TNPSC Group 2"
                value={shortCode}
                onChange={(e) => setShortCode(e.target.value)}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ex-tamil">Tamil Title (Optional)</FieldLabel>
            <Input
              id="ex-tamil"
              className="font-tamil"
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-cat">Category</FieldLabel>
              <Select
                id="ex-cat"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="ex-body">Recruiting Body</FieldLabel>
              <Select
                id="ex-body"
                required
                value={recruitingBodyId}
                onChange={(e) => setRecruitingBodyId(e.target.value)}
              >
                <option value="">Select commission...</option>
                {bodies.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.acronym} — {b.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-level">Level</FieldLabel>
              <Select
                id="ex-level"
                value={level}
                onChange={(e) => setLevel(e.target.value as typeof level)}
              >
                <option value="graduate">Graduate</option>
                <option value="higher_secondary">Higher Secondary</option>
                <option value="diploma">Diploma</option>
                <option value="all_india">All India</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="ex-rec">Recruitment Status</FieldLabel>
              <Select
                id="ex-rec"
                value={recruitmentStatus}
                onChange={(e) => setRecruitmentStatus(e.target.value as RecruitmentStatus)}
              >
                <option value="upcoming">Upcoming</option>
                <option value="active">Applications Open</option>
                <option value="closed">Closed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ex-summary">Summary</FieldLabel>
            <Textarea
              id="ex-summary"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-elig">Eligibility Summary</FieldLabel>
              <Input
                id="ex-elig"
                required
                value={eligibilitySummary}
                onChange={(e) => setEligibilitySummary(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ex-age">Age Limit Summary</FieldLabel>
              <Input
                id="ex-age"
                required
                value={ageLimitSummary}
                onChange={(e) => setAgeLimitSummary(e.target.value)}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ex-stages">Selection Stages (comma separated)</FieldLabel>
            <Input
              id="ex-stages"
              value={stagesText}
              onChange={(e) => setStagesText(e.target.value)}
              placeholder="Prelims, Mains, Interview"
            />
          </div>

          <div>
            <FieldLabel htmlFor="ex-url">Official Website URL</FieldLabel>
            <Input
              id="ex-url"
              type="url"
              required
              value={officialWebsiteUrl}
              onChange={(e) => setOfficialWebsiteUrl(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-dead">Application Deadline</FieldLabel>
              <Input
                id="ex-dead"
                type="date"
                value={applicationDeadline}
                onChange={(e) => setApplicationDeadline(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ex-date">Tentative Exam Date</FieldLabel>
              <Input
                id="ex-date"
                type="date"
                value={tentativeExamDate}
                onChange={(e) => setTentativeExamDate(e.target.value)}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-on-surface">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="rounded border-outline-variant"
            />
            Feature this examination on the public homepage
          </label>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Examination'}
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
