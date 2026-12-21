import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { publicContentApi } from '@/services/publicContentApi';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Accordion } from '@/components/ui/Accordion';
import { Select } from '@/components/ui/Input';
import { EmptyState, ErrorState, LoadingState } from '@/components/shared/AsyncStateBanner';
import { PaginationBar } from '@/components/shared/PaginationBar';

const PAGE_SIZE = 10;

export default function SyllabusPage() {
  usePageSeo({ pageId: 'syllabus' });

  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [page, setPage] = useState(0);

  const { data: examsPage } = useAsyncResource(
    (signal) => publicContentApi.getExaminations({ size: 100 }, { signal }),
    []
  );
  const exams = examsPage?.content ?? [];

  const examParam = selectedExamId === 'all' ? undefined : selectedExamId;

  const {
    data: syllabiPage,
    isLoading: syllabiLoading,
    error: syllabiError,
    reload: reloadSyllabi,
  } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getSyllabi(
        { examinationId: examParam, page, size: PAGE_SIZE },
        { signal, bypassCache }
      ),
    [examParam, page]
  );

  const {
    data: patternsData,
    isLoading: patternsLoading,
    error: patternsError,
    reload: reloadPatterns,
  } = useAsyncResource(
    (signal, bypassCache) =>
      publicContentApi.getExamPatterns({ examinationId: examParam }, { signal, bypassCache }),
    [examParam]
  );

  const syllabi = syllabiPage?.content ?? [];
  const patterns = patternsData ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Syllabus & Exam Pattern' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Syllabus &amp; Examination Pattern
        </h1>
        <p className="max-w-2xl text-sm text-on-surface-variant">
          Explore structured unit-by-unit topics, bilingual Tamil-English syllabus notes, and paper-wise marking schemes.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-container-lowest p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
          <BookOpen className="h-4 w-4 text-primary" />
          <span>Select Examination Track</span>
        </div>
        <div className="w-full sm:w-80">
          <Select
            aria-label="Select examination"
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">All Published Examinations</option>
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.shortCode} — {e.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {patternsError && (
        <ErrorState
          error={patternsError}
          title="Unable to load exam patterns"
          onRetry={reloadPatterns}
        />
      )}

      {!patternsLoading && patterns.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Examination Pattern &amp; Marking Scheme
          </h2>
          {patterns.map((pat) => (
            <Card key={pat.id}>
              <CardHeader>
                <CardTitle>{pat.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-outline-variant text-xs uppercase text-outline">
                        <th className="py-2.5 pr-4">Paper / Stage</th>
                        <th className="py-2.5 pr-4">Subjects Covered</th>
                        <th className="py-2.5 pr-4">Questions</th>
                        <th className="py-2.5 pr-4">Max Marks</th>
                        <th className="py-2.5 pr-4">Duration</th>
                        <th className="py-2.5">Negative Marking</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60">
                      {pat.papers.map((paper) => (
                        <tr key={paper.paperName}>
                          <td className="py-3 pr-4 font-semibold text-on-surface">
                            {paper.paperName}
                          </td>
                          <td className="py-3 pr-4 text-on-surface-variant">
                            {paper.subjects}
                          </td>
                          <td className="py-3 pr-4 tabular-nums">{paper.questionCount}</td>
                          <td className="py-3 pr-4 tabular-nums">{paper.maxMarks}</td>
                          <td className="py-3 pr-4 tabular-nums">
                            {paper.durationMinutes} mins
                          </td>
                          <td className="py-3">{paper.negativeMarking}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="rounded-lg bg-surface-container-low p-3 text-xs text-on-surface-variant">
                  <strong>Qualifying Note:</strong> {pat.qualifyingNotes}
                </p>
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-headline text-xl font-bold text-on-surface">
          Detailed Unit-by-Unit Syllabus
        </h2>
        {syllabiError && (
          <ErrorState
            error={syllabiError}
            title="Unable to load syllabi"
            onRetry={reloadSyllabi}
          />
        )}
        {syllabiLoading ? (
          <LoadingState message="Loading published syllabi..." />
        ) : !syllabiError && syllabi.length === 0 ? (
          <EmptyState
            title="No published syllabus available for this selection"
            description="Select All Published Examinations above or explore our study resources."
          />
        ) : (
          <div className="space-y-6">
            {syllabi.map((syl) => {
              const exam = exams.find((e) => e.id === syl.examinationId);
              return (
                <Card key={syl.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                        {exam?.shortCode || 'Syllabus'} • Stage: {syl.stage.replace('_', ' ')}
                      </span>
                      {exam && (
                        <Link
                          to={`/exams/${exam.slug}`}
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          View Exam Overview →
                        </Link>
                      )}
                    </div>
                    <CardTitle>{syl.title}</CardTitle>
                    <p className="text-sm text-on-surface-variant">{syl.overview}</p>
                  </CardHeader>
                  <CardContent>
                    <Accordion
                      defaultOpenId={syl.units[0]?.id || null}
                      items={syl.units.map((u) => ({
                        id: u.id,
                        title: `${u.unitNumber}: ${u.title}`,
                        subtitle: u.tamilTitle
                          ? `${u.tamilTitle} • ${u.weightageHint}`
                          : u.weightageHint,
                        content: (
                          <ul className="list-disc space-y-1.5 pl-5 text-sm text-on-surface">
                            {u.topics.map((topic, idx) => (
                              <li key={`${topic}-${idx}`}>{topic}</li>
                            ))}
                          </ul>
                        ),
                      }))}
                    />
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {syllabiPage && (
        <PaginationBar
          page={syllabiPage.page}
          size={syllabiPage.size}
          totalElements={syllabiPage.totalElements}
          totalPages={syllabiPage.totalPages}
          onPageChange={setPage}
          disabled={syllabiLoading}
        />
      )}
    </div>
  );
}
