import { Info, Megaphone } from 'lucide-react';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

export default function AdvertisementManagementPage() {
  const { state, adminAdapter } = useExamThalaStore();

  const activeCount = state.adPlacements.filter((p) => p.enabled).length;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <div>
          <strong>Placement &amp; Policy Governance:</strong> Toggle slots below to control live advertisement preview containers on public pages. Active mock test attempt interfaces, submission modals, and all admin pages strictly forbid ads. No fabricated revenue or CTR telemetry is shown.
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-primary" />
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Advertisement Slots ({activeCount} / {state.adPlacements.length} Enabled)
          </h2>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {state.adPlacements.map((slot) => (
          <Card key={slot.id} interactive="admin">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  {slot.pageGroup} • {slot.id}
                </div>
                <CardTitle className="mt-0.5 text-base">{slot.label}</CardTitle>
                <div className="text-xs text-outline">{slot.formatLabel}</div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={slot.enabled}
                  onChange={(e) =>
                    adminAdapter.updateAdPlacement(slot.id, {
                      enabled: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-primary"
                />
                <span>{slot.enabled ? 'Enabled' : 'Disabled'}</span>
              </label>
            </CardHeader>

            <CardContent className="space-y-3 text-xs">
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={slot.desktopEnabled}
                    onChange={(e) =>
                      adminAdapter.updateAdPlacement(slot.id, {
                        desktopEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Desktop Visible</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={slot.mobileEnabled}
                    onChange={(e) =>
                      adminAdapter.updateAdPlacement(slot.id, {
                        mobileEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Mobile Visible</span>
                </label>
              </div>

              <div>
                <label
                  htmlFor={`sponsor-${slot.id}`}
                  className="mb-1 block text-[11px] font-semibold uppercase text-outline"
                >
                  Sponsor / Label Text
                </label>
                <Input
                  id={`sponsor-${slot.id}`}
                  value={slot.sponsorLabel}
                  onChange={(e) =>
                    adminAdapter.updateAdPlacement(slot.id, {
                      sponsorLabel: e.target.value,
                    })
                  }
                  className="h-9 text-xs"
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
