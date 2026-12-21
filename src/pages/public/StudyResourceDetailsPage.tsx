import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Download, FileText } from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { platformApi } from '@/services/platformApi';
import { formatFileSize, triggerSafeBlobDownload } from '@/services/platformPolicy';
import { ApiError, formatApiErrorMessage } from '@/services/apiClient';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { AdContainer } from '@/components/shared/AdContainer';
import { formatExamDate } from '@/utils/format';

export default function StudyResourceDetailsPage() {
  const { slug = '' } = useParams();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const { data: resource, isLoading, error, reload } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getStudyResourceBySlug(slug, { signal, bypassCache }),
    [slug],
    { enabled: Boolean(slug) }
  );

  const { data: fileMeta, error: fileMetaError } = useAsyncResource(
    (signal) => platformApi.getPublicStudyResourceFileMetadata(slug, signal),
    [slug],
    { enabled: Boolean(slug && resource) }
  );

  const { data: examsPage } = useAsyncResource(
    (signal) => publicContentApi.getExaminations({ size: 100 }, { signal }),
    []
  );

  usePageSeo({
    title: resource
      ? `${resource.title} | ExamThala`
      : 'Study Resource Details | ExamThala',
    description: resource?.summary,
  });

  const handleDownloadPdf = async () => {
    if (!fileMeta || downloading) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const blob = await platformApi.downloadPublicStudyResourceFile(slug);
      triggerSafeBlobDownload(blob, fileMeta.fileName);
    } catch (err) {
      setDownloadError(
        formatApiErrorMessage(err, 'Unable to download the study resource PDF right now.')
      );
    } finally {
      setDownloading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <LoadingState message="Loading study resource guide..." />
      </div>
    );
  }

  if (error) {
    if (error instanceof ApiError && error.isNotFound) {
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
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <ErrorState error={error} title="Unable to load study resource" onRetry={reload} />
      </div>
    );
  }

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

  const exam = (examsPage?.content ?? []).find((e) => e.id === resource.examinationId);
  const nonMissingFileError =
    fileMetaError && !(fileMetaError instanceof ApiError && fileMetaError.isNotFound)
      ? fileMetaError
      : null;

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

            {resource.highlights.length > 0 && (
              <div className="mt-6 border-t border-outline-variant pt-6">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-outline">
                  Included Study Highlights
                </h2>
                <ul className="mt-4 space-y-3">
                  {resource.highlights.map((item, idx) => (
                    <li
                      key={`${item}-${idx}`}
                      className="flex items-start gap-2.5 text-sm text-on-surface"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-6 rounded-xl border border-outline-variant bg-surface-container-low p-4">
              {fileMeta ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
                      <FileText className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{fileMeta.fileName}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-on-surface-variant">
                      PDF Document • {formatFileSize(fileMeta.fileSizeBytes)}
                      {fileMeta.pageCount ? ` • ${fileMeta.pageCount} pages` : ''}
                    </div>
                  </div>
                  <Button
                    type="button"
                    disabled={downloading}
                    onClick={() => void handleDownloadPdf()}
                  >
                    <Download className="h-4 w-4" />
                    {downloading ? 'Downloading...' : 'Download PDF'}
                  </Button>
                </div>
              ) : nonMissingFileError ? (
                <div className="text-xs text-error">
                  {formatApiErrorMessage(
                    nonMissingFileError,
                    'Unable to check PDF attachment availability.'
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                  <FileText className="h-4 w-4 shrink-0 text-outline" />
                  <span>
                    No downloadable PDF attachment has been uploaded for this study resource yet.
                  </span>
                </div>
              )}

              {downloadError && (
                <p role="alert" className="mt-2 text-xs text-error">
                  {downloadError}
                </p>
              )}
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

          <AdContainer placementId="resource-details-sidebar" />
        </aside>
      </div>
    </div>
  );
}
