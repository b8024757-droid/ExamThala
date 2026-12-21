import React, { useState } from 'react';
import { Archive, Edit, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { adminContentApi } from '@/services/adminContentApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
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
import type { Category, EditorialStatus } from '@/types/models';

const PAGE_SIZE = 20;

export default function CategoryManagementPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.EXAMS_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [iconName, setIconName] = useState('BookOpen');
  const [displayOrder, setDisplayOrder] = useState(1);

  const { data: paged, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listCategories(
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

  const categories = paged?.content ?? [];

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setName('');
    setTamilName('');
    setSlug('');
    setDescription('');
    setIconName('BookOpen');
    setDisplayOrder((paged?.totalElements ?? 0) + 1);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setFormError(null);
    setName(cat.name);
    setTamilName(cat.tamilName || '');
    setSlug(cat.slug);
    setDescription(cat.description);
    setIconName(cat.iconName || 'BookOpen');
    setDisplayOrder(cat.displayOrder);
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
        name: name.trim(),
        tamilName: tamilName.trim() || null,
        slug: (slug.trim() || slugify(name)).toLowerCase(),
        description: description.trim(),
        iconName: iconName.trim() || 'BookOpen',
        displayOrder: Math.max(0, Number(displayOrder) || 0),
        editorialStatus: editing ? editing.editorialStatus : ('draft' as EditorialStatus),
      };
      if (editing) {
        await adminContentApi.updateCategory(editing.id, payload);
        setFeedback({ kind: 'success', text: `Updated category "${payload.name}".` });
      } else {
        await adminContentApi.createCategory(payload);
        setFeedback({ kind: 'success', text: `Created category "${payload.name}" as draft.` });
      }
      setModalOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (cat: Category, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(cat.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionCategoryStatus(cat.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${cat.name}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Status transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId || actionBusyId) return;
    const id = deleteId;
    setActionBusyId(id);
    setFeedback(null);
    try {
      await adminContentApi.deleteCategory(id);
      setDeleteId(null);
      setFeedback({ kind: 'success', text: 'Category deleted.' });
      reload();
    } catch (err) {
      setDeleteId(null);
      setFeedback({
        kind: 'error',
        text: formatApiErrorMessage(err, 'Could not delete category. It may still be referenced.'),
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const columns: DataTableColumn<Category>[] = [
    {
      accessorKey: 'displayOrder',
      header: 'Order',
      cell: ({ row }) => (
        <span className="font-bold tabular-nums">{row.original.displayOrder}</span>
      ),
    },
    {
      accessorKey: 'name',
      header: 'Category Name',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.name}</div>
          {row.original.tamilName && (
            <div className="font-tamil text-xs text-primary">{row.original.tamilName}</div>
          )}
          <div className="text-[11px] text-outline">/{row.original.slug}</div>
        </div>
      ),
    },
    {
      accessorKey: 'description',
      header: 'Description',
      cell: ({ row }) => (
        <span className="text-xs text-on-surface-variant line-clamp-2 max-w-md">
          {row.original.description}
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
        const cat = row.original;
        const busy = actionBusyId === cat.id;
        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              {canWrite && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(cat)} disabled={busy}>
                    <Edit className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteId(cat.id)}
                    disabled={busy}
                    title="Delete unreferenced category"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-error" />
                  </Button>
                </>
              )}
              {!canWrite && cat.editorialStatus !== 'archived' && canApprove && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleTransition(cat, 'archived')}
                  disabled={busy}
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </Button>
              )}
            </div>
            <EditorialTransitionControls
              currentStatus={cat.editorialStatus}
              canEdit={canWrite}
              canApproveOrPublish={canApprove}
              disabled={busy}
              onTransition={(next) => void handleTransition(cat, next)}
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
            Examination Categories ({paged?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage top-level exam groups stored in MySQL. Only published categories appear publicly.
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
              Add Category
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
        searchPlaceholder="Search category name or slug..."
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

      {error && <ErrorState error={error} title="Unable to load categories" onRetry={reload} />}

      {isLoading ? (
        <LoadingState message="Loading categories..." />
      ) : (
        <DataTable data={categories} columns={columns} pageSize={PAGE_SIZE} />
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
        title={editing ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cat-name">Category Name</FieldLabel>
              <Input
                id="cat-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={() => {
                  if (!editing && !slug && name) setSlug(slugify(name));
                }}
              />
            </div>
            <div>
              <FieldLabel htmlFor="cat-slug">Slug</FieldLabel>
              <Input
                id="cat-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. tnpsc-state-exams"
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="cat-ta">Tamil Name (Optional)</FieldLabel>
            <Input
              id="cat-ta"
              className="font-tamil"
              value={tamilName}
              onChange={(e) => setTamilName(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="cat-desc">Description</FieldLabel>
            <Textarea
              id="cat-desc"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cat-icon">Icon Name</FieldLabel>
              <Input
                id="cat-icon"
                required
                value={iconName}
                onChange={(e) => setIconName(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="cat-ord">Display Order</FieldLabel>
              <Input
                id="cat-ord"
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
              />
            </div>
          </div>
          <p className="text-[11px] text-outline">
            New categories start as <strong>draft</strong>. Use workflow buttons in the table to submit for review or publish.
          </p>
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
              {saving ? 'Saving...' : 'Save Category'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => void handleDelete()}
        title="Delete Category?"
        description="Permanently deletes this category if no examinations, notifications, or resources reference it (HTTP 409 if referenced)."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
