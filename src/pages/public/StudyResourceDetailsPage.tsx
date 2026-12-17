import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, FileText } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

export default function StudyResourceDetailsPage() {
  const { slug = '' } = useParams();
  const { publicAdapter } = useExamThalaStore();

  const resource = publicAdapter.getPublishedStudyResourceBySlug(slug);
  const exams = publicAdapter.getPublishedExaminations();

  usePageSeo({
    title: resource
      ? `${resource.title} | ExamThala`
      : 'Study Resource Not Found | ExamThala',
    description: resource?.summary,
  });

  if (!resource) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          title="Study resource not found"
          description="This resource guide is not published or may have been moved."
          action={
            <Link to="/study-resources">
              <Button>Back to Resource Library</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const exam = exams.find((e) => e.id === resource.examinationId);
  const relatedMockTests = exam
    ? publicAdapter
        .getPublishedMockTests()
        .filter((m) => m.examinationId === exam.id)
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'Study Resources', to: '/study-resources' },
          { label: resource.subject },
        ]}
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-primary">
              <span>{resource.subject}</span>
              <span>•</span>
              <span className="uppercase">{resource.language}</span>
              <span>•</span>
              <span className="tabular-nums text-on-surface-variant">
                Updated {formatExamDate(resource.publishedDate)}
              </span>
            </div>

            <h1 className="mt-3 font-headline text-2xl font-bold text-on-surface sm:text-3xl">
              {resource.title}
            </h1>
            {resource.tamilTitle && (
              <p className="font-tamil mt-1 text-base font-medium text-primary">
                {resource.tamilTitle}
              </p>
            )}
            <p className="mt-4 text-sm leading-relaxed text-on-surface-variant">
              {resource.summary}
            </p>

            <div className="mt-6 border-t border-outline-variant pt-6">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-outline">
                Included Study Highlights
              </h2>
              <ul className="mt-4 space-y-3">
                {resource.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-on-surface"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 rounded-xl bg-surface-container-low p-4 text-xs text-on-surface-variant">
              <FileText className="mb-1.5 h-4 w-4 text-primary" />
              Study material metadata & structured outline view. In production, verified PDF packs and downloadable worksheets connect via secure storage URLs.
            </div>
          </div>
        </div>

        <aside className="min-w-0 space-y-6 lg:col-span-4">
          {exam && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Target Examination</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
                  <BookOpen className="h-4 w-4 text-primary" />
                  <span>{exam.title}</span>
                </div>
                <Link to={`/exams/${exam.slug}`} className="block">
                  <Button variant="outline" className="w-full justify-between">
                    <span>View Exam Guide</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {relatedMockTests.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Practice Mock Tests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {relatedMockTests.map((mt) => (
                  <Link
                    key={mt.id}
                    to={`/mock-tests/${mt.slug}`}
                    className="et-card-interactive group flex items-center justify-between gap-2 rounded-lg border border-outline-variant p-3 text-xs"
                  >
                    <span className="min-w-0 font-semibold text-on-surface">{mt.title}</span>
                    <ArrowRight className="h-4 w-4 text-primary shrink-0 et-arrow-shift" />
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}

          <AdContainer placementId="resource-details-sidebar" />
        </aside>
      </div>
    </div>
  );
}
