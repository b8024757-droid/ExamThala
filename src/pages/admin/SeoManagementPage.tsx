import React, { useState } from 'react';
import { Edit, Globe } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import type { SeoMetadata } from '@/types/models';

export default function SeoManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [editing, setEditing] = useState<SeoMetadata | null>(null);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [canonicalPath, setCanonicalPath] = useState('');
  const [ogTitle, setOgTitle] = useState('');
  const [ogDescription, setOgDescription] = useState('');
  const [allowIndexing, setAllowIndexing] = useState(true);

  const openEdit = (item: SeoMetadata) => {
    setEditing(item);
    setMetaTitle(item.metaTitle);
    setMetaDescription(item.metaDescription);
    setCanonicalPath(item.canonicalPath);
    setOgTitle(item.ogTitle);
    setOgDescription(item.ogDescription);
    setAllowIndexing(item.allowIndexing);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    adminAdapter.updateSeoMetadata(editing.id, {
      metaTitle: metaTitle.trim(),
      metaDescription: metaDescription.trim(),
      canonicalPath: canonicalPath.trim(),
      ogTitle: ogTitle.trim(),
      ogDescription: ogDescription.trim(),
      allowIndexing,
    });
    setEditing(null);
  };

  const columns: DataTableColumn<SeoMetadata>[] = [
    {
      accessorKey: 'pageLabel',
      header: 'Page Route',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">
            {row.original.pageLabel}
          </div>
          <div className="text-xs text-primary">{row.original.canonicalPath}</div>
        </div>
      ),
    },
    {
      accessorKey: 'metaTitle',
      header: 'Meta Title',
      cell: ({ row }) => (
        <div className="max-w-sm">
          <div className="truncate text-xs font-medium text-on-surface">
            {row.original.metaTitle}
          </div>
          <div className="truncate text-[11px] text-on-surface-variant">
            {row.original.metaDescription}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'allowIndexing',
      header: 'Robots',
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1 text-xs font-semibold">
          <Globe className="h-3.5 w-3.5 text-primary" />
          {row.original.allowIndexing ? 'index, follow' : 'noindex'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => openEdit(row.original)}
        >
          <Edit className="h-3.5 w-3.5" />
          Edit Meta
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-headline text-xl font-bold text-on-surface">
          SEO &amp; OpenGraph Metadata ({state.seoMetadata.length} routes)
        </h2>
        <p className="text-xs text-on-surface-variant">
          Updates here immediately apply to document titles, meta descriptions, canonical links, and OpenGraph tags on the public site. Admin &amp; active attempt routes always enforce <code>noindex</code>.
        </p>
      </div>

      <DataTable data={state.seoMetadata} columns={columns} pageSize={10} />

      <Drawer
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Edit SEO — ${editing.pageLabel}` : 'Edit SEO'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="seo-title">Meta Title</FieldLabel>
            <Input
              id="seo-title"
              required
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="seo-desc">Meta Description</FieldLabel>
            <Textarea
              id="seo-desc"
              required
              value={metaDescription}
              onChange={(e) => setMetaDescription(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="seo-canon">Canonical Path</FieldLabel>
            <Input
              id="seo-canon"
              required
              value={canonicalPath}
              onChange={(e) => setCanonicalPath(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="seo-ogt">OpenGraph Title</FieldLabel>
            <Input
              id="seo-ogt"
              value={ogTitle}
              onChange={(e) => setOgTitle(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="seo-ogd">OpenGraph Description</FieldLabel>
            <Textarea
              id="seo-ogd"
              value={ogDescription}
              onChange={(e) => setOgDescription(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={allowIndexing}
              onChange={(e) => setAllowIndexing(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Allow search engine indexing on this public route</span>
          </label>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Apply SEO Tags</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
