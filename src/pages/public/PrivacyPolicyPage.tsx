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
          <strong>Template / Draft Policy — Legal Review Required:</strong> This document is a structural placeholder provided for frontend demonstration and must be reviewed and finalized by qualified legal counsel before public production launch.
        </div>
      </div>

      <Card>
        <CardContent className="space-y-6 p-6 sm:p-8 text-sm leading-relaxed text-on-surface-variant">
          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              1. Information Handled in Browser Storage
            </h2>
            <p>
              In the current frontend platform, only your non-sensitive display theme preference (Light, Dark, or System) is persisted locally in browser storage under the key <code>examthala-theme</code>. No personal account credentials, sensitive identifiers, or mock test answers are transmitted to external servers in this demo build.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              2. Contact Enquiries &amp; Question Issue Reports
            </h2>
            <p>
              Information entered into the Contact Us form or Question Issue Report modal is validated client-side and stored temporarily in memory during your active browser session. When backend APIs are integrated in production, retention timelines and data controller contacts must be specified here.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              3. Advertising &amp; Analytics Transparency
            </h2>
            <p>
              Advertisement containers shown across directory and article pages are non-tracking preview slots controlled by site administrators. Active mock test examination interfaces and administrative routes never render advertisements.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
