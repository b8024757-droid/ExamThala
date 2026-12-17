import React, { useState } from 'react';
import { Edit, Plus, Trash2 } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { EditorialStatusBadge } from '@/components/shared/StatusBadge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { slugify } from '@/utils/format';
import type { Category, EditorialStatus } from '@/types/models';

export default function CategoryManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [tamilName, setTamilName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(1);
  const [editorialStatus, setEditorialStatus] = useState<EditorialStatus>('published');

  const openCreate = () => {
    setEditing(null);
    setName('');
    setTamilName('');
    setSlug('');
    setDescription('');
    setDisplayOrder(state.categories.length + 1);
    setEditorialStatus('published');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setTamilName(cat.tamilName || '');
    setSlug(cat.slug);
    setDescription(cat.description);
    setDisplayOrder(cat.displayOrder);
    setEditorialStatus(cat.editorialStatus);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    adminAdapter.upsertCategory({
      id: editing?.id,
      name: name.trim(),
      tamilName: tamilName.trim() || null,
      slug: slug.trim() || slugify(name),
      description: description.trim(),
      iconName: editing?.iconName || 'BookOpen',
      displayOrder: Number(displayOrder) || 1,
      editorialStatus,
    });
    setModalOpen(false);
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
            <div className="font-tamil text-xs text-primary">
              {row.original.tamilName}
            </div>
          )}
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
      id: 'examCount',
      header: 'Exams',
      cell: ({ row }) => {
        const count = state.examinations.filter(
          (e) => e.categoryId === row.original.id
        ).length;
        return <span className="font-semibold tabular-nums">{count}</span>;
      },
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Status',
      cell: ({ row }) => (
        <EditorialStatusBadge status={row.original.editorialStatus} />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => openEdit(row.original)}>
            <Edit className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteId(row.original.id)}
          >
            <Trash2 className="h-3.5 w-3.5 text-error" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Examination Categories ({state.categories.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Configure top-level exam groups displayed on the public homepage and directory.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      <DataTable data={state.categories} columns={columns} pageSize={10} />

      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Add Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cat-name">Category Name</FieldLabel>
              <Input
                id="cat-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="cat-slug">Slug</FieldLabel>
              <Input
                id="cat-slug"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="auto-generated if empty"
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="cat-ta">Tamil Name</FieldLabel>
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
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="cat-ord">Display Order</FieldLabel>
              <Input
                id="cat-ord"
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="cat-stat">Editorial Status</FieldLabel>
              <Select
                id="cat-stat"
                value={editorialStatus}
                onChange={(e) =>
                  setEditorialStatus(e.target.value as EditorialStatus)
                }
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Category</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={() => deleteId && adminAdapter.deleteCategory(deleteId)}
        title="Delete Category?"
        description="This removes the category from the active catalog."
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
