import { Link } from 'react-router-dom';
import { BookOpenCheck, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export default function AboutPage() {
  usePageSeo({ pageId: 'about' });
  const { settings } = usePublicBootstrap();
  const siteName = settings?.siteName || 'ExamThala';

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />

      <section className="rounded-2xl bg-deep-forest p-8 text-soft-ivory sm:p-10 dark:bg-midnight-green">
        <span className="text-xs font-semibold uppercase tracking-widest text-sage-green">
          About {siteName}
        </span>
        <h1 className="mt-2 font-headline text-3xl font-bold sm:text-4xl">
          Clarity and structured practice for government examination aspirants.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-soft-ivory/90 sm:text-base">
          {siteName} is an independent Indian educational platform built to organize examination notifications, bilingual Tamil-English study resources, and distraction-free CBT mock tests in one calm workspace.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/exams">
            <Button className="bg-soft-ivory text-deep-forest hover:bg-soft-mint">
              Explore Exam Directory
            </Button>
          </Link>
          <Link to="/mock-tests">
            <Button
              variant="outline"
              className="border-soft-mint/40 text-soft-ivory hover:bg-forest-green"
            >
              Start Practising
            </Button>
          </Link>
        </div>
      </section>

      <div className="rounded-xl border border-outline-variant bg-surface-container-low p-5 flex items-start gap-3">
        <Info className="h-5 w-5 shrink-0 text-primary mt-0.5" />
        <div className="text-xs leading-relaxed text-on-surface-variant">
          <strong className="text-on-surface">Independent Platform Notice:</strong>{' '}
          {siteName} is not affiliated with TNPSC, UPSC, SSC, IBPS, RRB, or any central or state government recruiting commission. We compile public syllabus references and study guides for educational preparation; candidates should always verify official notices on commission portals.
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <BookOpenCheck className="h-6 w-6 text-primary mb-2" />
            <CardTitle className="text-base">Bilingual Accessibility</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-on-surface-variant">
            Full support for English and Tamil (Noto Sans Tamil) across syllabi, study digests, and live examination interfaces.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <ShieldCheck className="h-6 w-6 text-primary mb-2" />
            <CardTitle className="text-base">Editorial Verification</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-on-surface-variant">
            Every mock test question requires explicit answer verification before publication so learners never encounter unverified keys.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CheckCircle2 className="h-6 w-6 text-primary mb-2" />
            <CardTitle className="text-base">Distraction-Free CBT</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-on-surface-variant">
            During timed or untimed mock attempts, advertisements and unrelated navigation are strictly removed.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
