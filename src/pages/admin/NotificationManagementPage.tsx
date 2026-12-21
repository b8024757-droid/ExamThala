import React, { useState } from 'react';
import { Archive, Edit, Plus, RefreshCw } from 'lucide-react';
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
import type { EditorialStatus, Notification, RecruitmentStatus } from '@/types/models';

const PAGE_SIZE = 20;

export default function NotificationManagementPage() {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canEdit = hasAnyPermission([
    PERMISSIONS.NOTIFICATIONS_DRAFT,
    PERMISSIONS.NOTIFICATIONS_PUBLISH,
  ]);
  const canPublishOrApprove = hasAnyPermission([
    PERMISSIONS.NOTIFICATIONS_PUBLISH,
    PERMISSIONS.APPROVALS_MANAGE,
  ]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Notification | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [examinationId, setExaminationId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [recruitingBodyId, setRecruitingBodyId] = useState('');
  const [summary, setSummary] = useState('');
  const [cycleYear, setCycleYear] = useState(String(new Date().getFullYear()));
  const [publishedDate, setPublishedDate] = useState(new Date().toISOString().slice(0, 10));
  const [applicationStartDate, setApplicationStartDate] = useState('');
  const [applicationEndDate, setApplicationEndDate] = useState('');
  const [examDate, setExamDate] = useState('');
  const [vacancySummary, setVacancySummary] = useState('');
  const [applicationFeeSummary, setApplicationFeeSummary] = useState('');
  const [recruitmentStatus, setRecruitmentStatus] = useState<RecruitmentStatus>('active');
  const [closingSoon, setClosingSoon] = useState(false);
  const [linksText, setLinksText] = useState('');

  const { data: paged, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listNotifications(
        {
          q: query.trim() || undefined,
          editorialStatus: statusFilter === 'all' ? undefined : statusFilter,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, statusFilter, page]
  );

  const canLoadExams = hasAnyPermission([PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE]);
  const { data: examsPage } = useAsyncResource(
    (signal) => adminContentApi.listExaminations({ size: 100 }, { signal }),
    [],
    { enabled: canLoadExams }
  );
  const exams = examsPage?.content ?? [];
  const notifications = paged?.content ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    const defaultExam = exams[0];
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setExaminationId(defaultExam?.id || '');
    setCategoryId(defaultExam?.categoryId || '');
    setRecruitingBodyId(defaultExam?.recruitingBodyId || '');
    setSummary('');
    setCycleYear(String(new Date().getFullYear()));
    setPublishedDate(new Date().toISOString().slice(0, 10));
    setApplicationStartDate('');
    setApplicationEndDate('');
    setExamDate('');
    setVacancySummary('Refer to official notification PDF');
    setApplicationFeeSummary('Refer to official notification PDF');
    setRecruitmentStatus('active');
    setClosingSoon(false);
    setLinksText(
      defaultExam?.officialWebsiteUrl
        ? `Official Portal | ${defaultExam.officialWebsiteUrl} | Verify notice`
        : ''
    );
    setDrawerOpen(true);
  };

  const openEdit = (n: Notification) => {
    setEditing(n);
    setFormError(null);
    setTitle(n.title);
    setTamilTitle(n.tamilTitle || '');
    setSlug(n.slug);
    setExaminationId(n.examinationId);
    setCategoryId(n.categoryId);
    setRecruitingBodyId(n.recruitingBodyId);
    setSummary(n.summary);
    setCycleYear(n.cycleYear);
    setPublishedDate(n.publishedDate);
    setApplicationStartDate(n.applicationStartDate || '');
    setApplicationEndDate(n.applicationEndDate || '');
    setExamDate(n.examDate || '');
    setVacancySummary(n.vacancySummary);
    setApplicationFeeSummary(n.applicationFeeSummary);
    setRecruitmentStatus(n.recruitmentStatus);
    setClosingSoon(n.closingSoon);
    setLinksText(
      n.importantLinks.map((l) => `${l.label} | ${l.url} | ${l.note}`).join('\n')
    );
    setDrawerOpen(true);
  };

  const handleExamChange = (nextExamId: string) => {
    setExaminationId(nextExamId);
    const found = exams.find((e) => e.id === nextExamId);
    if (found) {
      setCategoryId(found.categoryId);
      setRecruitingBodyId(found.recruitingBodyId);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canEdit) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const importantLinks = linksText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [label = '', url = '', note = 'Official link'] = line
            .split('|')
            .map((p) => p.trim());
          return { label, url, note };
        });

      const payload = {
        slug: (slug.trim() || slugify(title)).toLowerCase(),
        examinationId: examinationId.trim(),
        categoryId: categoryId.trim(),
        recruitingBodyId: recruitingBodyId.trim(),
        title: title.trim(),
        tamilTitle: tamilTitle.trim() || null,
        summary: summary.trim(),
        cycleYear: cycleYear.trim(),
        publishedDate,
        applicationStartDate: applicationStartDate || null,
        applicationEndDate: applicationEndDate || null,
        examDate: examDate || null,
        vacancySummary: vacancySummary.trim(),
        applicationFeeSummary: applicationFeeSummary.trim(),
        importantLinks,
        recruitmentStatus,
        editorialStatus: editing ? editing.editorialStatus : ('draft' as EditorialStatus),
        closingSoon,
      };
      if (editing) {
        await adminContentApi.updateNotification(editing.id, payload);
        setFeedback({ kind: 'success', text: `Updated notification "${payload.title}".` });
      } else {
        await adminContentApi.createNotification(payload);
        setFeedback({ kind: 'success', text: `Created notification "${payload.title}" as draft.` });
      }
      setDrawerOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save notification.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (n: Notification, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(n.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionNotificationStatus(n.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${n.title}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Status transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchive = async (n: Notification) => {
    if (actionBusyId) return;
    setActionBusyId(n.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveNotification(n.id);
      setFeedback({ kind: 'success', text: `Archived "${n.title}".` });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const columns: DataTableColumn<Notification>[] = [
    {
      accessorKey: 'title',
      header: 'Notification',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.title}</div>
          <div className="text-xs text-on-surface-variant">
            Cycle {row.original.cycleYear} • /{row.original.slug}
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
      header: 'Editorial',
      cell: ({ row }) => <EditorialStatusBadge status={row.original.editorialStatus} />,
    },
    {
      accessorKey: 'applicationEndDate',
      header: 'Apply Deadline',
      cell: ({ row }) => (
        <span className="text-xs tabular-nums">
          {formatExamDate(row.original.applicationEndDate)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions & Workflow',
      enableSorting: false,
      cell: ({ row }) => {
        const n = row.original;
        const busy = actionBusyId === n.id;
        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1">
              {canEdit && (
                <Button variant="ghost" size="sm" onClick={() => openEdit(n)} disabled={busy}>
                  <Edit className="h-3.5 w-3.5" />
                  Edit
                </Button>
              )}
              {n.editorialStatus !== 'archived' && (canPublishOrApprove || (canEdit && n.editorialStatus !== 'published')) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleArchive(n)}
                  disabled={busy}
                  title="Archive notification"
                >
                  <Archive className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
            <EditorialTransitionControls
              currentStatus={n.editorialStatus}
              canEdit={canEdit}
              canApproveOrPublish={canPublishOrApprove}
              disabled={busy}
              onTransition={(next) => void handleTransition(n, next)}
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
            Recruitment Notifications ({paged?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage application timelines, closing-soon flags, and official notice links.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={reload} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canEdit && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Notification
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
        searchPlaceholder="Search notification title..."
        onReset={() => {
          setQuery('');
          setStatusFilter('all');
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
              { label: 'All Statuses', value: 'all' },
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

      {error && (
        <ErrorState error={error} title="Unable to load notifications" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading notifications..." />
      ) : (
        <DataTable data={notifications} columns={columns} pageSize={PAGE_SIZE} />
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
        title={editing ? 'Edit Notification' : 'Create Notification'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div>
            <FieldLabel htmlFor="n-title">Notification Title</FieldLabel>
            <Input
              id="n-title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (!editing && !slug && title) setSlug(slugify(title));
              }}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="n-slug">Slug</FieldLabel>
              <Input id="n-slug" required value={slug} onChange={(e) => setSlug(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="n-cycle">Cycle Year</FieldLabel>
              <Input
                id="n-cycle"
                required
                value={cycleYear}
                onChange={(e) => setCycleYear(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="n-tamil">Tamil Title (Optional)</FieldLabel>
            <Input
              id="n-tamil"
              className="font-tamil"
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="n-exam">Examination</FieldLabel>
            {exams.length > 0 ? (
              <Select
                id="n-exam"
                required
                value={examinationId}
                onChange={(e) => handleExamChange(e.target.value)}
              >
                <option value="">Select examination...</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.shortCode} — {ex.title}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                id="n-exam"
                required
                value={examinationId}
                onChange={(e) => setExaminationId(e.target.value)}
                placeholder="Examination UUID"
              />
            )}
          </div>
          <div>
            <FieldLabel htmlFor="n-summary">Summary</FieldLabel>
            <Textarea
              id="n-summary"
              required
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="n-vac">Vacancy Summary</FieldLabel>
              <Input
                id="n-vac"
                required
                value={vacancySummary}
                onChange={(e) => setVacancySummary(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="n-fee">Application Fee Summary</FieldLabel>
              <Input
                id="n-fee"
                required
                value={applicationFeeSummary}
                onChange={(e) => setApplicationFeeSummary(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="n-pub">Published Date</FieldLabel>
              <Input
                id="n-pub"
                type="date"
                required
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="n-rec">Recruitment Status</FieldLabel>
              <Select
                id="n-rec"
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
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <FieldLabel htmlFor="n-start">Apply Start</FieldLabel>
              <Input
                id="n-start"
                type="date"
                value={applicationStartDate}
                onChange={(e) => setApplicationStartDate(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="n-end">Apply End</FieldLabel>
              <Input
                id="n-end"
                type="date"
                value={applicationEndDate}
                onChange={(e) => setApplicationEndDate(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="n-exdate">Exam Date</FieldLabel>
              <Input
                id="n-exdate"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="n-links">
              Important Links (One per line: Label | URL | Note)
            </FieldLabel>
            <Textarea
              id="n-links"
              rows={3}
              value={linksText}
              onChange={(e) => setLinksText(e.target.value)}
              placeholder="Official PDF | https://... | Commission notice"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-on-surface">
            <input
              type="checkbox"
              checked={closingSoon}
              onChange={(e) => setClosingSoon(e.target.checked)}
              className="rounded border-outline-variant"
            />
            Flag as Closing Soon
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
              {saving ? 'Saving...' : 'Save Notification'}
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
