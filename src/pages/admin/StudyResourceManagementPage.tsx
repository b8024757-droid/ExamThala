import React, { useRef, useState } from 'react';
import {
  Archive,
  Download,
  Edit,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminContentApi } from '@/services/adminContentApi';
import { platformApi } from '@/services/platformApi';
import {
  formatFileSize,
  STUDY_RESOURCE_MAX_PDF_MB,
  triggerSafeBlobDownload,
  validateStudyResourcePdfFile,
} from '@/services/platformPolicy';
import { ApiError, formatApiErrorMessage } from '@/services/apiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { PERMISSIONS } from '@/utils/rbac';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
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
import type { StudyResourceFileResponse } from '@/types/platformApi';
import type { EditorialStatus, LanguageSupport, StudyResource } from '@/types/models';

const PAGE_SIZE = 20;

export default function StudyResourceManagementPage() {
  const { hasPermission, hasAnyPermission } = useAuth();
  const canWrite = hasPermission(PERMISSIONS.STUDY_RESOURCES_WRITE);
  const canApprove = hasPermission(PERMISSIONS.APPROVALS_MANAGE);
  const canLoadExams = hasAnyPermission([PERMISSIONS.EXAMS_WRITE, PERMISSIONS.APPROVALS_MANAGE]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<StudyResource | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [tamilTitle, setTamilTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [examinationId, setExaminationId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subject, setSubject] = useState('');
  const [resourceType, setResourceType] =
    useState<StudyResource['resourceType']>('textbook_notes');
  const [language, setLanguage] = useState<LanguageSupport>('bilingual');
  const [summary, setSummary] = useState('');
  const [highlightsText, setHighlightsText] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [publishedDate, setPublishedDate] = useState('');

  // Attached Study Resource PDF state (isolated from question-bank PDF imports)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachedFile, setAttachedFile] = useState<StudyResourceFileResponse | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);

  const {
    data: resourcesPage,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (signal, bypassCache) =>
      adminContentApi.listStudyResources(
        {
          q: query.trim() || undefined,
          editorialStatus: statusFilter || undefined,
          resourceType: typeFilter || undefined,
          page,
          size: PAGE_SIZE,
        },
        { signal, bypassCache }
      ),
    [query, statusFilter, typeFilter, page]
  );

  const { data: examsPage } = useAsyncResource(
    (signal) => adminContentApi.listExaminations({ size: 100 }, { signal }),
    [],
    { enabled: canLoadExams }
  );
  const { data: categoriesPage } = useAsyncResource(
    (signal) => adminContentApi.listCategories({ size: 100 }, { signal }),
    [],
    { enabled: canLoadExams }
  );

  const exams = examsPage?.content ?? [];
  const categories = categoriesPage?.content ?? [];
  const resources = resourcesPage?.content ?? [];

  const loadFileMetadata = async (resourceId: string) => {
    setFileLoading(true);
    setFileError(null);
    setAttachedFile(null);
    try {
      const meta = await platformApi.getAdminStudyResourceFileMetadata(resourceId);
      setAttachedFile(meta);
    } catch (err) {
      if (err instanceof ApiError && err.isNotFound) {
        setAttachedFile(null);
      } else {
        setFileError(formatApiErrorMessage(err, 'Unable to load attached PDF metadata.'));
      }
    } finally {
      setFileLoading(false);
    }
  };

  const openCreate = () => {
    setFormError(null);
    setFileError(null);
    setAttachedFile(null);
    setPendingUploadFile(null);
    setEditing(null);
    const firstExam = exams[0];
    setTitle('');
    setTamilTitle('');
    setSlug('');
    setExaminationId(firstExam?.id || '');
    setCategoryId(firstExam?.categoryId || categories[0]?.id || '');
    setSubject('General Studies');
    setResourceType('textbook_notes');
    setLanguage('bilingual');
    setSummary('');
    setHighlightsText('');
    setPageCount('32');
    setPublishedDate(new Date().toISOString().slice(0, 10));
    setDrawerOpen(true);
  };

  const openEdit = (r: StudyResource) => {
    setFormError(null);
    setFileError(null);
    setPendingUploadFile(null);
    setEditing(r);
    setTitle(r.title);
    setTamilTitle(r.tamilTitle || '');
    setSlug(r.slug);
    setExaminationId(r.examinationId);
    setCategoryId(r.categoryId);
    setSubject(r.subject);
    setResourceType(r.resourceType);
    setLanguage(r.language);
    setSummary(r.summary);
    setHighlightsText(r.highlights.join('\n'));
    setPageCount(r.pageCount != null ? String(r.pageCount) : '');
    setPublishedDate(r.publishedDate || new Date().toISOString().slice(0, 10));
    setDrawerOpen(true);
    void loadFileMetadata(r.id);
  };

  const handleExamChange = (nextExamId: string) => {
    setExaminationId(nextExamId);
    const match = exams.find((ex) => ex.id === nextExamId);
    if (match?.categoryId) {
      setCategoryId(match.categoryId);
    }
  };

  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setPendingUploadFile(null);
      return;
    }
    const validationErr = validateStudyResourcePdfFile(selected);
    if (validationErr) {
      setFileError(validationErr);
      setPendingUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setPendingUploadFile(selected);
  };

  const handleUploadAttachedFile = async (resourceId: string) => {
    if (!pendingUploadFile || fileBusy || !canWrite) return;
    setFileBusy(true);
    setFileError(null);
    try {
      const uploaded = await platformApi.uploadAdminStudyResourceFile(
        resourceId,
        pendingUploadFile
      );
      setAttachedFile(uploaded);
      setPendingUploadFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (uploaded.pageCount && !pageCount) {
        setPageCount(String(uploaded.pageCount));
      }
      toast.success(`Uploaded verified PDF "${uploaded.fileName}".`);
      setFeedback({
        kind: 'success',
        text: `Attached PDF "${uploaded.fileName}" (${formatFileSize(uploaded.fileSizeBytes)}).`,
      });
      reload();
    } catch (err) {
      setFileError(formatApiErrorMessage(err, 'PDF upload failed.'));
    } finally {
      setFileBusy(false);
    }
  };

  const handleDownloadAttachedFile = async () => {
    if (!editing || !attachedFile || fileBusy) return;
    setFileBusy(true);
    setFileError(null);
    try {
      const blob = await platformApi.downloadAdminStudyResourceFile(editing.id);
      triggerSafeBlobDownload(blob, attachedFile.fileName);
    } catch (err) {
      setFileError(formatApiErrorMessage(err, 'Unable to download attached PDF.'));
    } finally {
      setFileBusy(false);
    }
  };

  const handleDeleteAttachedFile = async () => {
    if (!editing || !attachedFile || fileBusy || !canWrite) return;
    setFileBusy(true);
    setFileError(null);
    try {
      await platformApi.deleteAdminStudyResourceFile(editing.id);
      setAttachedFile(null);
      toast.success('Removed attached PDF file.');
      setFeedback({
        kind: 'success',
        text: `Removed attached PDF from "${editing.title}".`,
      });
      reload();
    } catch (err) {
      setFileError(formatApiErrorMessage(err, 'Unable to delete attached PDF.'));
    } finally {
      setFileBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !canWrite) return;
    setSaving(true);
    setFormError(null);
    setFeedback(null);
    try {
      const parsedPages = pageCount.trim() ? Number(pageCount) : null;
      const payload = {
        slug: (slug.trim() || slugify(title)).toLowerCase(),
        examinationId: examinationId.trim(),
        categoryId: categoryId.trim(),
        title: title.trim(),
        tamilTitle: tamilTitle.trim() || null,
        resourceType,
        subject: subject.trim(),
        language,
        summary: summary.trim(),
        highlights: highlightsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        pageCount: parsedPages != null && Number.isFinite(parsedPages) ? Math.max(1, parsedPages) : null,
        publishedDate: publishedDate.trim() || new Date().toISOString().slice(0, 10),
        editorialStatus: editing ? editing.editorialStatus : ('draft' as EditorialStatus),
      };

      if (editing) {
        await adminContentApi.updateStudyResource(editing.id, payload);
        if (pendingUploadFile) {
          const uploaded = await platformApi.uploadAdminStudyResourceFile(
            editing.id,
            pendingUploadFile
          );
          setAttachedFile(uploaded);
          setPendingUploadFile(null);
        }
        setFeedback({ kind: 'success', text: `Updated study resource "${payload.title}".` });
      } else {
        const created = await adminContentApi.createStudyResource(payload);
        if (pendingUploadFile) {
          try {
            await platformApi.uploadAdminStudyResourceFile(created.id, pendingUploadFile);
            setPendingUploadFile(null);
            setFeedback({
              kind: 'success',
              text: `Created "${payload.title}" as draft with attached PDF.`,
            });
          } catch (uploadErr) {
            setFeedback({
              kind: 'error',
              text: `Created "${payload.title}" as draft, but PDF upload failed: ${formatApiErrorMessage(uploadErr)}`,
            });
          }
        } else {
          setFeedback({
            kind: 'success',
            text: `Created study resource "${payload.title}" as draft.`,
          });
        }
      }
      setDrawerOpen(false);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err : new Error('Failed to save study resource.'));
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (resource: StudyResource, nextStatus: EditorialStatus) => {
    if (actionBusyId) return;
    setActionBusyId(resource.id);
    setFeedback(null);
    try {
      await adminContentApi.transitionStudyResourceStatus(resource.id, { nextStatus });
      setFeedback({
        kind: 'success',
        text: `Moved "${resource.title}" to ${nextStatus.replace('_', ' ')}.`,
      });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Transition failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleArchive = async (resource: StudyResource) => {
    if (actionBusyId) return;
    setActionBusyId(resource.id);
    setFeedback(null);
    try {
      await adminContentApi.archiveStudyResource(resource.id);
      setFeedback({ kind: 'success', text: `Archived "${resource.title}".` });
      reload();
    } catch (err) {
      setFeedback({ kind: 'error', text: formatApiErrorMessage(err, 'Archive failed.') });
    } finally {
      setActionBusyId(null);
    }
  };

  const columns: DataTableColumn<StudyResource>[] = [
    {
      accessorKey: 'title',
      header: 'Study Resource',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-on-surface">{row.original.title}</div>
          <div className="text-xs text-on-surface-variant">
            {row.original.subject} • {row.original.language.toUpperCase()}
            {row.original.pageCount ? ` • ${row.original.pageCount} pages` : ''}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'resourceType',
      header: 'Format',
      cell: ({ row }) => (
        <span className="text-xs capitalize">
          {row.original.resourceType.replace(/_/g, ' ')}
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
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const resource = row.original;
        const busy = actionBusyId === resource.id;
        return (
          <div className="flex flex-col gap-1.5 py-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {canWrite && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => openEdit(resource)}
                >
                  <Edit className="h-3.5 w-3.5" />
                  Edit / PDF
                </Button>
              )}
              {!canWrite && canApprove && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => openEdit(resource)}
                >
                  <FileText className="h-3.5 w-3.5" />
                  View PDF
                </Button>
              )}
              {resource.editorialStatus !== 'archived' &&
                (canApprove || (canWrite && resource.editorialStatus !== 'published')) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleArchive(resource)}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </Button>
                )}
            </div>
            <EditorialTransitionControls
              currentStatus={resource.editorialStatus}
              canEdit={canWrite}
              canApproveOrPublish={canApprove}
              disabled={busy}
              onTransition={(next) => void handleTransition(resource, next)}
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
            Study Resources ({resourcesPage?.totalElements ?? 0})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage bilingual textbook digests, formula sheets, PYQ study guide metadata, and isolated PDF attachments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={reload}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWrite && (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              New Study Resource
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
        searchPlaceholder="Search resource title or subject..."
        onReset={() => {
          setQuery('');
          setStatusFilter('');
          setTypeFilter('');
          setPage(0);
        }}
        filters={[
          {
            id: 'resource-type',
            label: 'Format',
            value: typeFilter,
            onChange: (v) => {
              setTypeFilter(v);
              setPage(0);
            },
            options: [
              { label: 'All Formats', value: '' },
              { label: 'Textbook Notes', value: 'textbook_notes' },
              { label: 'Syllabus Guide', value: 'syllabus_guide' },
              { label: 'PYQ Archive', value: 'pyq_archive' },
              { label: 'Formula Sheet', value: 'formula_sheet' },
              { label: 'Bilingual Glossary', value: 'bilingual_glossary' },
            ],
          },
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

      {error && (
        <ErrorState error={error} title="Unable to load study resources" onRetry={reload} />
      )}
      {isLoading ? (
        <LoadingState message="Loading study resources..." />
      ) : !error && resources.length === 0 ? (
        <EmptyState
          title="No study resources found"
          description="Adjust your filters or create a new study resource entry."
        />
      ) : (
        <DataTable data={resources} columns={columns} pageSize={PAGE_SIZE} />
      )}

      {resourcesPage && (
        <PaginationBar
          page={resourcesPage.page}
          size={resourcesPage.size}
          totalElements={resourcesPage.totalElements}
          totalPages={resourcesPage.totalPages}
          onPageChange={setPage}
          disabled={isLoading}
        />
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => !saving && !fileBusy && setDrawerOpen(false)}
        title={editing ? 'Edit Study Resource & PDF Attachment' : 'Create Study Resource'}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <FieldValidationBanner error={formError} />
          <div>
            <FieldLabel htmlFor="sr-title">Title</FieldLabel>
            <Input
              id="sr-title"
              required
              disabled={!canWrite}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => {
                if (!editing && !slug && title) setSlug(slugify(title));
              }}
            />
          </div>
          <div>
            <FieldLabel htmlFor="sr-ta">Tamil Title (Optional)</FieldLabel>
            <Input
              id="sr-ta"
              className="font-tamil"
              disabled={!canWrite}
              value={tamilTitle}
              onChange={(e) => setTamilTitle(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sr-slug">Slug</FieldLabel>
              <Input
                id="sr-slug"
                required
                disabled={!canWrite}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="sr-sub">Subject</FieldLabel>
              <Input
                id="sr-sub"
                required
                disabled={!canWrite}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sr-ex">Examination</FieldLabel>
              {exams.length > 0 ? (
                <Select
                  id="sr-ex"
                  required
                  disabled={!canWrite}
                  value={examinationId}
                  onChange={(e) => handleExamChange(e.target.value)}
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
                  id="sr-ex"
                  required
                  disabled={!canWrite}
                  value={examinationId}
                  onChange={(e) => setExaminationId(e.target.value)}
                  placeholder="Exam UUID"
                />
              )}
            </div>
            <div>
              <FieldLabel htmlFor="sr-cat">Category</FieldLabel>
              {categories.length > 0 ? (
                <Select
                  id="sr-cat"
                  required
                  disabled={!canWrite}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">Select category...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="sr-cat"
                  required
                  disabled={!canWrite}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  placeholder="Category UUID"
                />
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sr-type">Format</FieldLabel>
              <Select
                id="sr-type"
                disabled={!canWrite}
                value={resourceType}
                onChange={(e) =>
                  setResourceType(e.target.value as StudyResource['resourceType'])
                }
              >
                <option value="textbook_notes">Textbook Notes</option>
                <option value="syllabus_guide">Syllabus Guide</option>
                <option value="pyq_archive">PYQ Archive</option>
                <option value="formula_sheet">Formula Sheet</option>
                <option value="bilingual_glossary">Bilingual Glossary</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="sr-lang">Language</FieldLabel>
              <Select
                id="sr-lang"
                disabled={!canWrite}
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageSupport)}
              >
                <option value="bilingual">Bilingual</option>
                <option value="en">English</option>
                <option value="ta">Tamil</option>
              </Select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sr-pages">Page Count (Optional)</FieldLabel>
              <Input
                id="sr-pages"
                type="number"
                min={1}
                disabled={!canWrite}
                value={pageCount}
                onChange={(e) => setPageCount(e.target.value)}
              />
            </div>
            <div>
              <FieldLabel htmlFor="sr-date">Published Date</FieldLabel>
              <Input
                id="sr-date"
                type="date"
                required
                disabled={!canWrite}
                value={publishedDate}
                onChange={(e) => setPublishedDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="sr-sum">Summary</FieldLabel>
            <Textarea
              id="sr-sum"
              required
              disabled={!canWrite}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <div>
            <FieldLabel htmlFor="sr-hl">Highlights (One bullet per line)</FieldLabel>
            <Textarea
              id="sr-hl"
              rows={4}
              disabled={!canWrite}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
            />
          </div>

          {/* Isolated Study Resource PDF Attachment Section */}
          <div className="space-y-3 rounded-xl border border-outline-variant bg-surface-container-low p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-on-surface">
              <FileText className="h-4 w-4 text-primary" />
              <span>Attached Study Resource PDF (Isolated from Question-Import PDFs)</span>
            </div>
            <p className="text-[11px] text-on-surface-variant">
              Only unencrypted <code>.pdf</code> documents up to {STUDY_RESOURCE_MAX_PDF_MB} MB are accepted. The backend validates the PDF signature, page count, and SHA-256 checksum.
            </p>

            {fileError && (
              <div
                role="alert"
                className="rounded-lg border border-error/40 bg-error-container/30 px-3 py-2 text-[11px] text-error"
              >
                {fileError}
              </div>
            )}

            {fileLoading ? (
              <div className="text-xs text-on-surface-variant">Checking attached PDF...</div>
            ) : attachedFile ? (
              <div className="space-y-2 rounded-lg border border-outline-variant/80 bg-surface p-3 text-xs">
                <div className="font-semibold text-on-surface break-all">
                  {attachedFile.fileName}
                </div>
                <div className="text-[11px] text-on-surface-variant">
                  {formatFileSize(attachedFile.fileSizeBytes)}
                  {attachedFile.pageCount ? ` • ${attachedFile.pageCount} pages` : ''}
                  {' • '}
                  Uploaded {new Date(attachedFile.uploadedAt).toLocaleString('en-GB')}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={fileBusy}
                    onClick={() => void handleDownloadAttachedFile()}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PDF
                  </Button>
                  {canWrite && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={fileBusy}
                      onClick={() => void handleDeleteAttachedFile()}
                      className="text-error hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove PDF
                    </Button>
                  )}
                </div>
              </div>
            ) : editing ? (
              <div className="text-xs text-outline">No PDF file currently attached.</div>
            ) : null}

            {canWrite && (
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  disabled={fileBusy || saving}
                  onChange={handleFileSelection}
                  className="block w-full text-xs text-on-surface-variant file:mr-3 file:rounded-lg file:border file:border-outline-variant file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-on-surface hover:file:bg-surface-container"
                />
                {pendingUploadFile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface p-2 text-[11px]">
                    <span className="truncate font-medium text-on-surface">
                      Ready: {pendingUploadFile.name} ({formatFileSize(pendingUploadFile.size)})
                    </span>
                    {editing && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={fileBusy}
                        onClick={() => void handleUploadAttachedFile(editing.id)}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {fileBusy
                          ? 'Uploading...'
                          : attachedFile
                            ? 'Replace PDF'
                            : 'Upload PDF'}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving || fileBusy}
              onClick={() => setDrawerOpen(false)}
            >
              {canWrite ? 'Cancel' : 'Close'}
            </Button>
            {canWrite && (
              <Button type="submit" disabled={saving || fileBusy}>
                {saving ? 'Saving...' : 'Save Resource'}
              </Button>
            )}
          </div>
        </form>
      </Drawer>
    </div>
  );
}
