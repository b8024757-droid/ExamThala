import React, { useState } from 'react';
import { Edit, Globe, Lock, RefreshCw, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { platformApi } from '@/services/platformApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import {
  EmptyState,
  ErrorState,
  FieldValidationBanner,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import type { SeoMetadataResponse } from '@/types/platformApi';

export default function SeoManagementPage() {
  const { refreshBootstrap } = usePublicBootstrap();
  const {
    data: seoItems,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (_signal, bypassCache) => platformApi.listAdminSeo({ bypassCache }),
    []
  );

  const [editing, setEditing] = useState<SeoMetadataResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [canonicalPath, setCanonicalPath] = useState('');
  const [ogTitle, setOgTitle] = useState('');
  const [ogDescription, setOgDescription] = useState('');
  const [allowIndexing, setAllowIndexing] = useState(false);

  const items = seoItems ?? [];

  const openEdit = async (item: SeoMetadataResponse) => {
    setFormError(null);
    setFeedback(null);
    setLoadingDetail(true);
    try {
      const fresh = await platformApi.getAdminSeoByPageId(item.pageId);
      setEditing(fresh);
      setMetaTitle(fresh.metaTitle);
      setMetaDescription(fresh.metaDescription);
      setCanonicalPath(fresh.canonicalPath);
      setOgTitle(fresh.ogTitle || '');
      setOgDescription(fresh.ogDescription || '');
      setAllowIndexing(!fresh.mandatoryNoindex && fresh.allowIndexing);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: formatApiErrorMessage(err, 'Unable to load latest SEO metadata for this route.'),
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const updated = await platformApi.updateAdminSeo(editing.id, {
        metaTitle: metaTitle.trim(),
        metaDescription: metaDescription.trim(),
        canonicalPath: canonicalPath.trim(),
        ogTitle: ogTitle.trim() || undefined,
        ogDescription: ogDescription.trim() || undefined,
        allowIndexing: editing.mandatoryNoindex ? false : allowIndexing,
      });
      setEditing(null);
      setFeedback({
        kind: 'success',
        text: `Saved SEO metadata for "${updated.pageLabel}" (effective robots: ${updated.robotsDirective}).`,
      });
      toast.success('SEO metadata saved to backend.');
      reload();
      void refreshBootstrap();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save SEO metadata.'));
    } finally {
      setSaving(false);
    }
  };

  const columns: DataTableColumn<SeoMetadataResponse>[] = [
    {
      accessorKey: 'pageLabel',
      header: 'Page Route',
      cell: ({ row }) => (
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-on-surface">
            <span>{row.original.pageLabel}</span>
            {row.original.mandatoryNoindex && (
              <span
                title="Mandatory noindex protection"
                className="inline-flex items-center gap-0.5 rounded bg-warning-container px-1.5 py-0.5 text-[10px] font-semibold text-on-warning-container"
              >
                <Lock className="h-2.5 w-2.5" />
                Protected
              </span>
            )}
          </div>
          <div className="text-xs text-primary">{row.original.canonicalPath}</div>
          <div className="text-[11px] text-outline">pageId: {row.original.pageId}</div>
        </div>
      ),
    },
    {
      accessorKey: 'metaTitle',
      header: 'Meta Title & Description',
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
      accessorKey: 'robotsDirective',
      header: 'Effective Robots',
      cell: ({ row }) => (
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold">
            <Globe className="h-3.5 w-3.5 text-primary" />
            {row.original.robotsDirective}
          </span>
          <div className="text-[11px] text-outline">
            Preference: {row.original.allowIndexing ? 'allow index' : 'noindex'}
            {row.original.allowIndexing && !row.original.effectiveAllowIndexing
              ? ' (held back by deployment flag)'
              : ''}
          </div>
        </div>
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
          disabled={loadingDetail}
          onClick={() => void openEdit(row.original)}
        >
          <Edit className="h-3.5 w-3.5" />
          Edit Meta
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            SEO &amp; OpenGraph Metadata ({items.length} routes)
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage route-level titles, descriptions, canonical paths, and OpenGraph tags stored in the backend. Effective indexing also obeys the deployment-level <code>SEO_PRODUCTION_INDEXING_ENABLED</code> flag and <code>vercel.json</code> noindex header.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={isLoading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-container/40 px-4 py-3 text-xs text-on-surface">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
        <span>
          <strong>Indexing Safeguard Active:</strong> Admin routes, <code>/search</code>, active CBT attempts, private results, and invalid routes enforce mandatory <code>noindex, nofollow</code>. Demonstration deployment headers remain non-indexed until production indexing is explicitly enabled in environment configuration.
        </span>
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

      {error && (
        <ErrorState error={error} title="Unable to load SEO configuration" onRetry={reload} />
      )}

      {isLoading ? (
        <LoadingState message="Loading route SEO metadata..." />
      ) : !error && items.length === 0 ? (
        <EmptyState
          title="No SEO records configured"
          description="No SEO metadata entries were returned by the backend."
        />
      ) : (
        <DataTable data={items} columns={columns} pageSize={10} />
      )}

      <Drawer
        open={Boolean(editing)}
        onClose={() => !saving && setEditing(null)}
        title={editing ? `Edit SEO — ${editing.pageLabel}` : 'Edit SEO'}
      >
        {editing && (
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <FieldValidationBanner error={formError} />

            <div className="rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-[11px] text-on-surface-variant">
              <div>
                <strong>Effective directive:</strong> <code>{editing.robotsDirective}</code>
              </div>
              <div>
                <strong>Mandatory noindex:</strong> {editing.mandatoryNoindex ? 'Yes (locked)' : 'No'}
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="seo-title">Meta Title (3–160 chars)</FieldLabel>
              <Input
                id="seo-title"
                required
                minLength={3}
                maxLength={160}
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="seo-desc">Meta Description (10–400 chars)</FieldLabel>
              <Textarea
                id="seo-desc"
                required
                minLength={10}
                maxLength={400}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="seo-canon">Canonical Path</FieldLabel>
              <Input
                id="seo-canon"
                required
                maxLength={255}
                value={canonicalPath}
                onChange={(e) => setCanonicalPath(e.target.value)}
                placeholder="/exams"
              />
            </div>
            <div>
              <FieldLabel htmlFor="seo-ogt">OpenGraph Title (Optional)</FieldLabel>
              <Input
                id="seo-ogt"
                maxLength={160}
                value={ogTitle}
                onChange={(e) => setOgTitle(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="seo-ogd">OpenGraph Description (Optional)</FieldLabel>
              <Textarea
                id="seo-ogd"
                maxLength={400}
                value={ogDescription}
                onChange={(e) => setOgDescription(e.target.value)}
              />
            </div>
            <label
              className={`flex items-center gap-2 text-xs font-medium text-on-surface ${
                editing.mandatoryNoindex ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={editing.mandatoryNoindex ? false : allowIndexing}
                disabled={editing.mandatoryNoindex}
                onChange={(e) => setAllowIndexing(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>
                {editing.mandatoryNoindex
                  ? 'Indexing permanently disabled for this protected route'
                  : 'Request search engine indexing when production indexing flag is enabled'}
              </span>
            </label>
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Apply SEO Tags'}
              </Button>
            </div>
          </form>
        )}
      </Drawer>
    </div>
  );
}
