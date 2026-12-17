import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Copy, Edit, Plus } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { examinationFormSchema } from '@/schemas/validation';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Dialog';
import { FieldLabel, Input, Select, Textarea } from '@/components/ui/Input';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import {
  EditorialStatusBadge,
  RecruitmentStatusBadge,
} from '@/components/shared/StatusBadge';
import { formatExamDate, slugify } from '@/utils/format';
import type { EditorialStatus, Examination } from '@/types/models';
import type { z } from 'zod';

type ExamFormValues = z.infer<typeof examinationFormSchema>;

export default function ExamManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Examination | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ExamFormValues>({
    resolver: zodResolver(examinationFormSchema),
  });

  const openCreate = () => {
    setEditingExam(null);
    reset({
      title: '',
      tamilTitle: '',
      slug: '',
      shortCode: '',
      categoryId: state.categories[0]?.id || '',
      recruitingBodyId: state.recruitingBodies[0]?.id || '',
      summary: '',
      eligibilitySummary: "Any Bachelor's Degree",
      ageLimitSummary: '18–32 Years (category relaxations as per norms)',
      recruitmentStatus: 'upcoming',
      editorialStatus: 'draft',
      applicationDeadline: '',
      tentativeExamDate: '',
    });
    setDrawerOpen(true);
  };

  const openEdit = (exam: Examination) => {
    setEditingExam(exam);
    reset({
      title: exam.title,
      tamilTitle: exam.tamilTitle || '',
      slug: exam.slug,
      shortCode: exam.shortCode,
      categoryId: exam.categoryId,
      recruitingBodyId: exam.recruitingBodyId,
      summary: exam.summary,
      eligibilitySummary: exam.eligibilitySummary,
      ageLimitSummary: exam.ageLimitSummary,
      recruitmentStatus: exam.recruitmentStatus,
      editorialStatus: exam.editorialStatus,
      applicationDeadline: exam.applicationDeadline || '',
      tentativeExamDate: exam.tentativeExamDate || '',
    });
    setDrawerOpen(true);
  };

  const onSubmit = (values: ExamFormValues) => {
    adminAdapter.upsertExamination({
      id: editingExam?.id,
      title: values.title,
      tamilTitle: values.tamilTitle || null,
      slug: values.slug,
      shortCode: values.shortCode,
      categoryId: values.categoryId,
      recruitingBodyId: values.recruitingBodyId,
      level: editingExam?.level || 'graduate',
      summary: values.summary,
      eligibilitySummary: values.eligibilitySummary,
      ageLimitSummary: values.ageLimitSummary,
      selectionStages: editingExam?.selectionStages || ['Prelims', 'Mains'],
      recruitmentStatus: values.recruitmentStatus,
      editorialStatus: values.editorialStatus,
      applicationDeadline: values.applicationDeadline || null,
      tentativeExamDate: values.tentativeExamDate || null,
      officialWebsiteUrl:
        editingExam?.officialWebsiteUrl || 'https://www.tnpsc.gov.in/',
      featured: editingExam?.featured ?? true,
    });
    setDrawerOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.examinations.filter((e) => {
      if (statusFilter !== 'all' && e.editorialStatus !== statusFilter) return false;
      if (q) {
        return (
          e.title.toLowerCase().includes(q) ||
          e.shortCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.examinations, query, statusFilter]);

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
      cell: ({ row }) => (
        <RecruitmentStatusBadge status={row.original.recruitmentStatus} />
      ),
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Editorial Status',
      cell: ({ row }) => (
        <EditorialStatusBadge status={row.original.editorialStatus} />
      ),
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
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => {
        const exam = row.original;
        return (
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" onClick={() => openEdit(exam)}>
              <Edit className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => adminAdapter.duplicateExamination(exam.id)}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Select
              aria-label={`Change editorial status for ${exam.title}`}
              value={exam.editorialStatus}
              onChange={(e) =>
                adminAdapter.setExaminationEditorialStatus(
                  exam.id,
                  e.target.value as EditorialStatus
                )
              }
              className="h-8 w-32 text-xs"
            >
              <option value="draft">Draft</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
        );
      },
    },
  ];

  const titleWatch = watch('title');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Examinations ({filtered.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Only examinations with Editorial Status "Published" appear in the public Exam Directory.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Examination
        </Button>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search examination title or short code..."
        onReset={() => {
          setQuery('');
          setStatusFilter('all');
        }}
        filters={[
          {
            id: 'editorial',
            label: 'Editorial Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { label: 'All Editorial States', value: 'all' },
              { label: 'Published', value: 'published' },
              { label: 'Pending Review', value: 'pending_review' },
              { label: 'Draft', value: 'draft' },
              { label: 'Archived', value: 'archived' },
            ],
          },
        ]}
      />

      <DataTable data={filtered} columns={columns} pageSize={8} />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingExam ? 'Edit Examination' : 'Create Examination'}
        description="Configure official exam details, recruitment cycle state, and editorial visibility."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="ex-title">Examination Title</FieldLabel>
            <Input
              id="ex-title"
              {...register('title')}
              onBlur={() => {
                if (!editingExam && !watch('slug') && titleWatch) {
                  setValue('slug', slugify(titleWatch));
                }
              }}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-error">{errors.title.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-slug">URL Slug</FieldLabel>
              <Input id="ex-slug" {...register('slug')} />
              {errors.slug && (
                <p className="mt-1 text-xs text-error">{errors.slug.message}</p>
              )}
            </div>
            <div>
              <FieldLabel htmlFor="ex-code">Short Code</FieldLabel>
              <Input id="ex-code" placeholder="e.g., TNPSC Group 2" {...register('shortCode')} />
              {errors.shortCode && (
                <p className="mt-1 text-xs text-error">{errors.shortCode.message}</p>
              )}
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ex-tamil">Tamil Title (Optional)</FieldLabel>
            <Input id="ex-tamil" className="font-tamil" {...register('tamilTitle')} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-cat">Category</FieldLabel>
              <Select id="ex-cat" {...register('categoryId')}>
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="ex-body">Recruiting Body</FieldLabel>
              <Select id="ex-body" {...register('recruitingBodyId')}>
                {state.recruitingBodies.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.acronym} — {b.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ex-summary">Summary</FieldLabel>
            <Textarea id="ex-summary" {...register('summary')} />
            {errors.summary && (
              <p className="mt-1 text-xs text-error">{errors.summary.message}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-elig">Eligibility Summary</FieldLabel>
              <Input id="ex-elig" {...register('eligibilitySummary')} />
            </div>
            <div>
              <FieldLabel htmlFor="ex-age">Age Limit Summary</FieldLabel>
              <Input id="ex-age" {...register('ageLimitSummary')} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-rec">Recruitment Status</FieldLabel>
              <Select id="ex-rec" {...register('recruitmentStatus')}>
                <option value="upcoming">Upcoming</option>
                <option value="active">Applications Open</option>
                <option value="closed">Closed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="ex-ed">Editorial Status</FieldLabel>
              <Select id="ex-ed" {...register('editorialStatus')}>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ex-dead">Application Deadline (YYYY-MM-DD)</FieldLabel>
              <Input id="ex-dead" type="date" {...register('applicationDeadline')} />
            </div>
            <div>
              <FieldLabel htmlFor="ex-date">Tentative Exam Date (YYYY-MM-DD)</FieldLabel>
              <Input id="ex-date" type="date" {...register('tentativeExamDate')} />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Examination</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
