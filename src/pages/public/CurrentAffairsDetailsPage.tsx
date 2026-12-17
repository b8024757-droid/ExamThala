import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2, Clock } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

export default function CurrentAffairsDetailsPage() {
  const { slug = '' } = useParams();
  const { publicAdapter } = useExamThalaStore();

  const article = publicAdapter.getPublishedCurrentAffairsBySlug(slug);
  const allArticles = publicAdapter.getPublishedCurrentAffairs();

  usePageSeo({
    title: article ? `${article.title} | ExamThala` : 'Briefing Not Found | ExamThala',
    description: article?.summary,
  });

  if (!article) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Current affairs briefing not found"
          description="This article is either unpublished or has been archived."
          action={
            <Link to="/current-affairs">
              <Button>All Current Affairs</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const related = allArticles.filter((a) => a.id !== article.id).slice(0, 3);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Current Affairs', to: '/current-affairs' },
          { label: article.topic },
        ]}
      />

      <article className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-on-surface-variant">
          <span className="font-semibold text-primary uppercase tracking-wider">
            {article.topic}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Calendar className="h-3.5 w-3.5" />
            {formatExamDate(article.publishedDate)}
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {article.readTimeMinutes} min read
          </span>
          <span>•</span>
          <span>Relevance: {article.examRelevance.join(', ')}</span>
        </div>

        <h1 className="font-headline text-2xl font-bold text-on-surface sm:text-4xl leading-tight">
          {article.title}
        </h1>
        {article.tamilTitle && (
          <p className="font-tamil text-base font-medium text-primary">
            {article.tamilTitle}
          </p>
        )}

        <p className="text-base leading-relaxed text-on-surface-variant">
          {article.summary}
        </p>

        <div className="space-y-4 border-t border-outline-variant pt-6 text-sm leading-relaxed text-on-surface sm:text-base">
          {article.bodyParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        {article.tamilSummary && (
          <div className="rounded-xl border border-outline-variant bg-surface-container-low p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-primary">
              Tamil Summary (தமிழ் சுருக்கம்)
            </h2>
            <p className="font-tamil mt-2 text-sm leading-relaxed text-on-surface">
              {article.tamilSummary}
            </p>
          </div>
        )}

        <div className="rounded-xl bg-primary-container/40 p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-on-primary-container">
            Key Examination Takeaways
          </h2>
          <ul className="mt-3 space-y-2">
            {article.keyTakeaways.map((point) => (
              <li
                key={point}
                className="flex items-start gap-2.5 text-sm text-on-surface"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </article>

      <AdContainer placementId="article-inline" />

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-headline text-xl font-bold text-on-surface">
            More Briefings
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.id}
                to={`/current-affairs/${r.slug}`}
                className="group block rounded-xl"
              >
                <Card interactive="public" className="h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-primary">
                      <span>{r.topic}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 et-arrow-shift" />
                    </div>
                    <CardTitle className="text-base group-hover:text-primary transition-colors">
                      {r.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-on-surface-variant line-clamp-2">
                    {r.summary}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
