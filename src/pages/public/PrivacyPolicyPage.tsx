import { AlertTriangle } from 'lucide-react';
import { usePageSeo } from '@/hooks/usePageSeo';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Card, CardContent } from '@/components/ui/Card';

export default function PrivacyPolicyPage() {
  usePageSeo({ pageId: 'privacy-policy' });

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Breadcrumb
          items={[{ label: 'Home', to: '/' }, { label: 'Privacy Policy' }]}
        />
        <h1 className="font-headline text-3xl font-bold text-on-surface">
          Privacy Policy
        </h1>
      </div>

      <div className="rounded-xl border border-warning/50 bg-warning-container p-4 text-xs text-on-warning-container flex items-start gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Draft Policy — Legal Review Required:</strong> This document is a draft policy provided for frontend preview and must be reviewed and finalized by qualified legal counsel before public production launch.
        </div>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6 sm:p-8 text-sm leading-relaxed text-on-surface-variant">
          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              1. Information Handled in Browser Storage
            </h2>
            <p>
              Your non-sensitive display theme preference (Light, Dark, or System) is saved in <code>localStorage</code> under <code>examthala-theme</code>. During an active anonymous mock test attempt, only the minimum attempt identifier and attempt credential are kept in <code>sessionStorage</code> so you can refresh or resume the attempt without creating an account. Administrative access tokens are kept strictly in memory.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              2. Contact Enquiries &amp; Question Issue Reports
            </h2>
            <p>
              Contact enquiries and learner question issue reports submitted through the portal are transmitted to the configured backend API for editorial review. Before public production launch, retention timelines, grievance contacts, and data controller details must be finalized by legal counsel.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              3. Advertising &amp; Analytics Transparency
            </h2>
            <p>
              Google AdSense remains disabled by default unless valid production configuration is explicitly supplied and approved. Advertisement placement slots are controlled by administrators, and active mock test examination interfaces and administrative routes never render advertisements.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
