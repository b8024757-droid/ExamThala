import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Edit, Plus } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { notificationFormSchema } from '@/schemas/validation';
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
import type { EditorialStatus, Notification } from '@/types/models';
import type { z } from 'zod';

type NotifValues = z.infer<typeof notificationFormSchema>;

export default function NotificationManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Notification | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<NotifValues>({
    resolver: zodResolver(notificationFormSchema),
  });

  const openCreate = () => {
    setEditing(null);
    reset({
      title: '',
      slug: '',
      examinationId: state.examinations[0]?.id || '',
      summary: '',
      vacancySummary: 'Refer to official notification PDF',
      applicationEndDate: '',
      examDate: '',
      recruitmentStatus: 'active',
      editorialStatus: 'draft',
    });
    setDrawerOpen(true);
  };

  const openEdit = (n: Notification) => {
    setEditing(n);
    reset({
      title: n.title,
      slug: n.slug,
      examinationId: n.examinationId,
      summary: n.summary,
      vacancySummary: n.vacancySummary,
      applicationEndDate: n.applicationEndDate || '',
      examDate: n.examDate || '',
      recruitmentStatus: n.recruitmentStatus,
      editorialStatus: n.editorialStatus,
    });
    setDrawerOpen(true);
  };

  const onSubmit = (values: NotifValues) => {
    const exam = state.examinations.find((e) => e.id === values.examinationId);
    adminAdapter.upsertNotification({
      id: editing?.id,
      title: values.title,
      tamilTitle: editing?.tamilTitle || null,
      slug: values.slug,
      examinationId: values.examinationId,
      categoryId: exam?.categoryId || state.categories[0]?.id || '',
      recruitingBodyId:
        exam?.recruitingBodyId || state.recruitingBodies[0]?.id || '',
      summary: values.summary,
      cycleYear: editing?.cycleYear || '2026',
      publishedDate:
        editing?.publishedDate || new Date().toISOString().slice(0, 10),
      applicationStartDate: editing?.applicationStartDate || null,
      applicationEndDate: values.applicationEndDate || null,
      examDate: values.examDate || null,
      vacancySummary: values.vacancySummary,
      applicationFeeSummary:
        editing?.applicationFeeSummary || 'See official notification PDF.',
      importantLinks: editing?.importantLinks || [
        {
          label: 'Official Commission Portal',
          url: exam?.officialWebsiteUrl || 'https://www.tnpsc.gov.in/',
          note: 'Verify notification details',
        },
      ],
      recruitmentStatus: values.recruitmentStatus,
      editorialStatus: values.editorialStatus,
      closingSoon: editing?.closingSoon ?? false,
    });
    setDrawerOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.notifications.filter((n) => {
      if (statusFilter !== 'all' && n.editorialStatus !== statusFilter) return false;
      if (q) return n.title.toLowerCase().includes(q);
      return true;
    });
  }, [state.notifications, query, statusFilter]);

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
      cell: ({ row }) => (
        <RecruitmentStatusBadge status={row.original.recruitmentStatus} />
      ),
    },
    {
      accessorKey: 'editorialStatus',
      header: 'Editorial',
      cell: ({ row }) => (
        <EditorialStatusBadge status={row.original.editorialStatus} />
      ),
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
      header: 'Actions',
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => openEdit(row.original)}>
            <Edit className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Select
            aria-label="Notification editorial status"
            value={row.original.editorialStatus}
            onChange={(e) =>
              adminAdapter.setNotificationEditorialStatus(
                row.original.id,
                e.target.value as EditorialStatus
              )
            }
            className="h-8 w-32 text-xs"
          >
            <option value="draft">Draft</option>
            <option value="pending_review">Pending Review</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
      ),
    },
  ];

  const titleWatch = watch('title');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Recruitment Notifications ({filtered.length})
          </h2>
          <p className="text-xs text-on-surface-variant">
            Manage application timelines, closing-soon flags, and official notice links.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Notification
        </Button>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search notification title..."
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
              { label: 'All Statuses', value: 'all' },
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
        title={editing ? 'Edit Notification' : 'Create Notification'}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <FieldLabel htmlFor="n-title">Notification Title</FieldLabel>
            <Input
              id="n-title"
              {...register('title')}
              onBlur={() => {
                if (!editing && !watch('slug') && titleWatch) {
                  setValue('slug', slugify(titleWatch));
                }
              }}
            />
            {errors.title && (
              <p className="mt-1 text-xs text-error">{errors.title.message}</p>
            )}
          </div>
          <div>
            <FieldLabel htmlFor="n-slug">Slug</FieldLabel>
            <Input id="n-slug" {...register('slug')} />
          </div>
          <div>
            <FieldLabel htmlFor="n-exam">Examination</FieldLabel>
            <Select id="n-exam" {...register('examinationId')}>
              {state.examinations.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="n-summary">Summary</FieldLabel>
            <Textarea id="n-summary" {...register('summary')} />
          </div>
          <div>
            <FieldLabel htmlFor="n-vac">Vacancy Summary</FieldLabel>
            <Input id="n-vac" {...register('vacancySummary')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="n-end">Apply End Date</FieldLabel>
              <Input id="n-end" type="date" {...register('applicationEndDate')} />
            </div>
            <div>
              <FieldLabel htmlFor="n-exdate">Exam Date</FieldLabel>
              <Input id="n-exdate" type="date" {...register('examDate')} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="n-rec">Recruitment Status</FieldLabel>
              <Select id="n-rec" {...register('recruitmentStatus')}>
                <option value="upcoming">Upcoming</option>
                <option value="active">Applications Open</option>
                <option value="closed">Closed</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="n-ed">Editorial Status</FieldLabel>
              <Select id="n-ed" {...register('editorialStatus')}>
                <option value="draft">Draft</option>
                <option value="pending_review">Pending Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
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
            <Button type="submit">Save Notification</Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
