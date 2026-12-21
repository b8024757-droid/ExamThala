import React, { useState } from 'react';
import { Edit, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';
import { EditorialTransitionControls } from '@/components/admin/EditorialTransitionControls';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { slugify } from '@/utils/format';
import type { EditorialStatus, RecruitingBody } from '@/types/models';

const PAGE_SIZE = 20;

export default function RecruitingBodyManagementPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.EXAMS_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);

  const [query, setQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RecruitingBody | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [slug, setSlug] = useState('');
  const [acronym, setAcronym] = useState('');
  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [jurisdiction, setJurisdiction] = useState<'central' | 'state'>('state');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [officialPortalUrl, setOfficialPortalUrl] = useState('https://');

  const { data: paged, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listRecruitingBodies(
        {
          q: query.trim() || undefined,
          jurisdiction: jurisdictionFilter === 'all' ? undefined : jurisdictionFilter,
          editorialStatus: statusFilter === 'all' ? undefined : statusFilter,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, jurisdictionFilter, statusFilter, page]
  );

  const bodies = paged?.content ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setSlug('');
    setAcronym('');
    setName('');
    setTamilName('');
    setJurisdiction('state');
    setStateName('Tamil Nadu');
    setOfficialPortalUrl('https://');
    setModalOpen(true);
  };

  const openEdit = (rb: RecruitingBody) => {
    setEditing(rb);
    setFormError(null);
    setSlug(rb.slug);
    setAcronym(rb.acronym);
    setName(rb.name);
    setTamilName(rb.tamilName || '');
    setJurisdiction(rb.jurisdiction);
    setStateName(rb.stateName || '');
    setOfficialPortalUrl(rb.officialPortalUrl);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const payload = {
        slug: (slug.trim() || slugify(acronym)).toLowerCase(),
        acronym: acronym.trim(),
        name: name.trim(),
        tamilName: tamilName.trim() || null,
        jurisdiction,
        stateName: jurisdiction === 'state' ? stateName.trim() || null : null,
        officialPortalUrl: officialPortalUrl.trim(),
        editorialStatus: editing ? editing.editorialStatus : ('draft' as EditorialStatus),
      };
      if (editing) {
        await adminContentApi.updateRecruitingBody(editing.id, payload);
        setFeedback({ kind: 'success', text: `Updated recruiting body "${payload.acronym}".` });
      } else {
        await adminContentApi.createRecruitingBody(payload);
        setFeedback({
          kind: 'success',
          text: `Created recruiting body "${payload.acronym}" as draft.`,
        });
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save recruiting body.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (rb: RecruitingBody, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(rb.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionRecruitingBodyStatus(rb.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${rb.acronym}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId || actionBusyId) return;
    setActionBusyId(deleteId);
    setFeedback(null);
    try {
      await adminContentApi.deleteRecruitingBody(deleteId);
      setDeleteId(null);
      setFeedback({ kind: 'success', text: 'Recruiting body deleted.' });
      reload();
    } catch (err) {
      setDeleteId(null);
      setFeedback({
        kind: 'error',
        text: formatApiErrorMessage(err, 'Could not delete recruiting body (may be referenced).'),
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const columns: DataTableColumn<RecruitingBody>[] = [
    {
      accessorKey: 'acronym',
      header: 'Acronym',
      cell: ({ row }) => <span className="font-bold text-primary">{row.original.acronym}</span>,
    },
    {
      accessorKey: 'name',
      header: 'Commission / Board',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.name}</div>
          <div className="text-xs text-outline">{row.original.officialPortalUrl}</div>
        </div>
      ),
    },
    {
      accessorKey: 'jurisdiction',
      header: 'Jurisdiction',
      cell: ({ row }) => (
        <span className="text-xs capitalize">
          {row.original.jurisdiction}
          {row.original.stateName ? ` (${row.original.stateName})` : ''}
        </span>
      ),
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Status',
      cell: ({ row }) => <EditorialStatusBadge status={row.original.editorialStatus} />,
    },
    {
      id: 'actions',
      header: 'Actions & Workflow',
      enableSorting: false,
      cell: ({ row }) => {
        const rb = row.original;
        const busy = actionBusyId === rb.id;
        return (
          <div className="flex flex-col gap-1.5">
            {canWrite && (
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={() => openEdit(rb)} disabled={busy}>
                  <Edit className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteId(rb.id)}
                  disabled={busy}
                >
                  <Trash2 className="h-3.5 w-3.5 text-error" />
                </Button>
              </div>
            )}
            <EditorialTransitionControls
              currentStatus={rb.editorialStatus}
              canEdit={canWrite}
              canApproveOrPublish={canApprove}
              disabled={busy}
              onTransition={(next) => void handleTransition(rb, next)}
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
            Recruiting Bodies ({paged?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage central and state recruiting commissions linked to examinations and notifications.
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
              Add Recruiting Body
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
        searchPlaceholder="Search acronym or commission name..."
        onReset={() => {
          setQuery('');
          setJurisdictionFilter('all');
          setStatusFilter('all');
          setPage(0);
        }}
        filters={[
          {
            id: 'jurisdiction',
            label: 'Jurisdiction',
            value: jurisdictionFilter,
            onChange: (val) => {
              setJurisdictionFilter(val);
              setPage(0);
            },
            options: [
              { label: 'All Jurisdictions', value: 'all' },
              { label: 'State', value: 'state' },
              { label: 'Central', value: 'central' },
            ],
          },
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
              { label: 'Approved', value: 'approved' },
              { label: 'Published', value: 'published' },
              { label: 'Archived', value: 'archived' },
            ],
          },
        ]}
      />

      {error && (
        <ErrorState error={error} title="Unable to load recruiting bodies" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading recruiting bodies..." />
      ) : (
        <DataTable data={bodies} columns={columns} pageSize={PAGE_SIZE} />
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

      <Dialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? 'Edit Recruiting Body' : 'Add Recruiting Body'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="rb-acr">Acronym</FieldLabel>
              <Input
                id="rb-acr"
                required
                value={acronym}
                onChange={(e) => setAcronym(e.target.value)}
                onBlur={() => {
                  if (!editing && !slug && acronym) setSlug(slugify(acronym));
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor="rb-slug">Slug</FieldLabel>
              <Input
                id="rb-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="rb-name">Full Name</FieldLabel>
            <Input
              id="rb-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="rb-ta">Tamil Name (Optional)</FieldLabel>
            <Input
              id="rb-ta"
              className="font-tamil"
              value={tamilName}
              onChange={(e) => setTamilName(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="rb-jur">Jurisdiction</FieldLabel>
              <Select
                id="rb-jur"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value as 'central' | 'state')}
              >
                <option value="state">State</option>
                <option value="central">Central</option>
              </Select>
            </div>
            {jurisdiction === 'state' && (
              <div>
                <FieldLabel htmlFor="rb-state">State Name</FieldLabel>
                <Input
                  id="rb-state"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                />
              </div>
            )}
          </div>
          <div>
            <FieldLabel htmlFor="rb-url">Official Portal URL</FieldLabel>
            <Input
              id="rb-url"
              type="url"
              required
              value={officialPortalUrl}
              onChange={(e) => setOfficialPortalUrl(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Commission'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Recruiting Body?"
        description="Permanently removes this recruiting body if unreferenced (HTTP 409 if referenced)."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
