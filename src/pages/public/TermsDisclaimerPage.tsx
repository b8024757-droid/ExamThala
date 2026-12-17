import { AlertTriangle } from 'lucide-react';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';

export default function TermsDisclaimerPage() {
  usePageSeo({ pageId: 'terms-and-disclaimer' });

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Terms & Disclaimer' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Terms of Use &amp; Examination Disclaimer
        </h1>
      </div>

      <div className="rounded-xl border border-warning/50 bg-warning-container p-4 text-xs text-on-warning-container flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Draft Terms Template — Legal Review Required:</strong> Finalize governing jurisdiction, user conduct clauses, and content licensing notices with legal counsel prior to production deployment.
        </div>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6 sm:p-8 text-sm leading-relaxed text-on-surface-variant">
          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              1. Non-Affiliation with Government Bodies
            </h2>
            <p>
              ExamThala is an independent educational resource. It has no official partnership, endorsement, or agency relationship with TNPSC, UPSC, SSC, IBPS, RRB, or any state/central government examination authority.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              2. Verification of Official Notifications &amp; Cutoffs
            </h2>
            <p>
              Dates, eligibility notes, syllabi, and cutoff figures presented on ExamThala are curated for candidate guidance and practice planning. Cutoff tables marked as "Illustrative Reference" are sample indicators and do not guarantee future selection thresholds. Always rely on official commission gazettes and PDF notifications.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              3. Question Bank &amp; Copyright Responsibility
            </h2>
            <p>
              Mock test questions and study summaries are intended solely for personal exam preparation. Administrators uploading external PDFs must confirm copyright authorization and manually verify every answer key before publishing tests to learners.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
