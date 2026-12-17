import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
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

export default function CurrentAffairsPage() {
  usePageSeo({ pageId: 'current-affairs' });
  const { publicAdapter } = useExamThalaStore();

  const articles = publicAdapter.getPublishedCurrentAffairs();
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('all');
  const [page, setPage] = useState(1);

  const topics = useMemo(
    () => Array.from(new Set(articles.map((a) => a.topic))),
    [articles]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      if (topic !== 'all' && a.topic !== topic) return false;
      if (q) {
        return (
          a.title.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.examRelevance.some((tag) => tag.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [articles, query, topic]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const reset = () => {
    setQuery('');
    setTopic('all');
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Current Affairs' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Current Affairs Briefings
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Exam-oriented policy, economy, science, and state governance updates with bilingual Tamil summaries.
        </p>
      </div>

      <SearchFilterBar
        searchQuery={query}
        onSearchChange={(val) => {
          setQuery(val);
          setPage(1);
        }}
        searchPlaceholder="Search briefings by topic, scheme, or exam tag..."
        onReset={reset}
        filters={[
          {
            id: 'topic',
            label: 'Topic',
            value: topic,
            onChange: (val) => {
              setTopic(val);
              setPage(1);
            },
            options: [
              { label: 'All Topics', value: 'all' },
              ...topics.map((t) => ({ label: t, value: t })),
            ],
          },
        ]}
      />

      <AdContainer placementId="current-affairs-inline" />

      {filtered.length === 0 ? (
        <EmptyState
          title="No current affairs briefings found"
          description="Try clearing your search or selecting All Topics."
          action={<Button onClick={reset}>Reset Filters</Button>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {paged.map((article) => (
            <Card
              key={article.id}
              interactive="public"
              className="group flex flex-col justify-between"
            >
              <CardHeader>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-primary">{article.topic}</span>
                  <span className="inline-flex items-center gap-1 text-outline tabular-nums">
                    <Clock className="h-3 w-3" />
                    {article.readTimeMinutes} min
                  </span>
                </div>
                <CardTitle className="mt-1">{article.title}</CardTitle>
                {article.tamilTitle && (
                  <p className="font-tamil text-xs text-on-surface-variant">
                    {article.tamilTitle}
                  </p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs leading-relaxed text-on-surface-variant line-clamp-3">
                  {article.summary}
                </p>
                <div className="flex items-center justify-between text-[11px] text-outline tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-primary" />
                    {formatExamDate(article.publishedDate)}
                  </span>
                  <span>{article.examRelevance.join(', ')}</span>
                </div>
                <Link to={`/current-affairs/${article.slug}`} className="block">
                  <Button variant="outline" className="w-full justify-between">
                    <span>Read Full Briefing</span>
                    <ArrowRight className="h-4 w-4 et-arrow-shift" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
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
