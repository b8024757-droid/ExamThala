import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchFilterBar } from '@/components/shared/SearchFilterBar';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

const PAGE_SIZE = 6;

export default function StudyResourceLibraryPage() {
  usePageSeo({ pageId: 'study-resources' });
  const { publicAdapter } = useExamThalaStore();

  const resources = publicAdapter.getPublishedStudyResources();
  const exams = publicAdapter.getPublishedExaminations();

  const [query, setQuery] = useState('');
  const [examFilter, setExamFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [langFilter, setLangFilter] = useState('all');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (examFilter !== 'all' && r.examinationId !== examFilter) return false;
      if (typeFilter !== 'all' && r.resourceType !== typeFilter) return false;
      if (langFilter !== 'all' && r.language !== langFilter) return false;
      if (q) {
        return (
          r.title.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [resources, query, examFilter, typeFilter, langFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const reset = () => {
    setQuery('');
    setExamFilter('all');
    setTypeFilter('all');
    setLangFilter('all');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Study Resources' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Study Resource Library
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Curated Samacheer Kalvi digests, NCERT compendiums, previous-year topic guides, and bilingual glossaries.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search by subject, textbook, or topic..."
        onReset={reset}
        filters={[
          {
            id: 'exam',
            label: 'Examination',
            value: examFilter,
            onChange: (val) => {
              setExamFilter(val);
              setPage(1);
            },
            options: [
              { label: 'All Exams', value: 'all' },
              ...exams.map((e) => ({ label: e.shortCode, value: e.id })),
            ],
          },
          {
            id: 'type',
            label: 'Resource Type',
            value: typeFilter,
            onChange: (val) => {
              setTypeFilter(val);
              setPage(1);
            },
            options: [
              { label: 'All Formats', value: 'all' },
              { label: 'Textbook Notes', value: 'textbook_notes' },
              { label: 'Syllabus Guide', value: 'syllabus_guide' },
              { label: 'PYQ Archive', value: 'pyq_archive' },
              { label: 'Formula Sheet', value: 'formula_sheet' },
              { label: 'Bilingual Glossary', value: 'bilingual_glossary' },
            ],
          },
          {
            id: 'lang',
            label: 'Language',
            value: langFilter,
            onChange: (val) => {
              setLangFilter(val);
              setPage(1);
            },
            options: [
              { label: 'All Languages', value: 'all' },
              { label: 'Bilingual (EN+TA)', value: 'bilingual' },
              { label: 'English', value: 'en' },
              { label: 'Tamil', value: 'ta' },
            ],
          },
        ]}
      />

      <AdContainer placementId="study-resources-inline" />

      {filtered.length === 0 ? (
        <EmptyState
          title="No study resources match your filters"
          description="Try clearing a filter or searching across all examinations."
          action={<Button onClick={reset}>Reset Filters</Button>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {paged.map((res) => {
            const exam = exams.find((e) => e.id === res.examinationId);
            return (
              <Card
                key={res.id}
                interactive="public"
                className="group flex flex-col justify-between"
              >
                <CardHeader>
                  <div className="flex items-center justify-between text-xs font-semibold text-primary">
                    <span>{res.subject}</span>
                    <span className="uppercase">{res.language}</span>
                  </div>
                  <CardTitle className="mt-1">{res.title}</CardTitle>
                  {res.tamilTitle && (
                    <p className="font-tamil text-xs text-on-surface-variant">
                      {res.tamilTitle}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs leading-relaxed text-on-surface-variant line-clamp-3">
                    {res.summary}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-outline tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-primary" />
                      {exam?.shortCode || 'General'}
                    </span>
                    <span>
                      {res.pageCount ? `${res.pageCount} pages` : 'Guide'} •{' '}
                      {formatExamDate(res.publishedDate)}
                    </span>
                  </div>
                  <Link to={`/study-resources/${res.slug}`} className="block">
                    <Button variant="outline" className="w-full justify-between">
                      <span>Open Resource Guide</span>
                      <ArrowRight className="h-4 w-4 et-arrow-shift" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-xs font-medium text-on-surface-variant tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
