import { useEffect, useState } from 'react';
import { Info, Megaphone, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { platformApi } from '@/services/platformApi';
import { formatApiErrorMessage } from '@/services/apiClient';
import { usePublicBootstrap } from '@/contexts/PublicBootstrapContext';
import { useAsyncResource } from '@/hooks/useAsyncResource';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/shared/AsyncStateBanner';
import type { AdvertisementPlacementResponse } from '@/types/platformApi';

interface PlacementDraft {
  enabled: boolean;
  desktopEnabled: boolean;
  mobileEnabled: boolean;
  sponsorLabel: string;
  adsenseSlotCode: string;
}

export default function AdvertisementManagementPage() {
  const { adConfig, refreshBootstrap } = usePublicBootstrap();
  const {
    data: placements,
    isLoading,
    error,
    reload,
  } = useAsyncResource(
    (_signal, bypassCache) => platformApi.listAdminAdPlacements({ bypassCache }),
    []
  );

  const [drafts, setDrafts] = useState<Record<string, PlacementDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!placements) return;
    const next: Record<string, PlacementDraft> = {};
    for (const p of placements) {
      next[p.id] = {
        enabled: p.enabled,
        desktopEnabled: p.desktopEnabled,
        mobileEnabled: p.mobileEnabled,
        sponsorLabel: p.sponsorLabel || '',
        adsenseSlotCode: p.adsenseSlotCode || '',
      };
    }
    setDrafts(next);
  }, [placements]);

  const list = placements ?? [];
  const activeCount = list.filter((p) => drafts[p.id]?.enabled ?? p.enabled).length;
  const prohibitedPatterns = adConfig?.prohibitedRoutePatterns ?? [
    '/admin',
    '/admin/**',
    '/mock-tests/*/attempt',
    '/mock-tests/*/attempt/**',
  ];

  const updateDraft = (id: string, patch: Partial<PlacementDraft>, fallback: AdvertisementPlacementResponse) => {
    setDrafts((prev) => {
      const current = prev[id] ?? {
        enabled: fallback.enabled,
        desktopEnabled: fallback.desktopEnabled,
        mobileEnabled: fallback.mobileEnabled,
        sponsorLabel: fallback.sponsorLabel || '',
        adsenseSlotCode: fallback.adsenseSlotCode || '',
      };
      return { ...prev, [id]: { ...current, ...patch } };
    });
  };

  const handleSaveSlot = async (slot: AdvertisementPlacementResponse) => {
    if (savingId) return;
    const draft = drafts[slot.id];
    if (!draft) return;

    const trimmedCode = draft.adsenseSlotCode.trim();
    if (trimmedCode && !/^\d{6,20}$/.test(trimmedCode)) {
      setFeedback({
        kind: 'error',
        text: `Invalid AdSense slot code for "${slot.label}". Use 6–20 digits or leave blank.`,
      });
      return;
    }

    setSavingId(slot.id);
    setFeedback(null);
    try {
      await platformApi.updateAdminAdPlacement(slot.id, {
        enabled: draft.enabled,
        desktopEnabled: draft.desktopEnabled,
        mobileEnabled: draft.mobileEnabled,
        sponsorLabel: draft.sponsorLabel.trim() || 'Advertisement',
        adsenseSlotCode: trimmedCode,
      });
      setFeedback({
        kind: 'success',
        text: `Saved advertisement placement "${slot.label}" (${slot.id}).`,
      });
      toast.success(`Updated placement "${slot.id}".`);
      reload();
      void refreshBootstrap();
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: formatApiErrorMessage(err, `Failed to update placement "${slot.id}".`),
      });
    } finally {
      setSavingId(null);
    }
  };

  const isDirty = (slot: AdvertisementPlacementResponse): boolean => {
    const draft = drafts[slot.id];
    if (!draft) return false;
    return (
      draft.enabled !== slot.enabled ||
      draft.desktopEnabled !== slot.desktopEnabled ||
      draft.mobileEnabled !== slot.mobileEnabled ||
      draft.sponsorLabel !== (slot.sponsorLabel || '') ||
      draft.adsenseSlotCode !== (slot.adsenseSlotCode || '')
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-info/40 bg-info-container/40 p-4 text-xs text-on-surface flex items-start gap-2.5">
        <Info className="h-4 w-4 shrink-0 text-info mt-0.5" />
        <div className="space-y-1">
          <div>
            <strong>Placement &amp; Policy Governance:</strong> Configure visibility, device targeting, sponsor labels, and optional numeric AdSense slot codes for all 11 predefined public placements. No fabricated impressions, publisher IDs, or revenue figures are displayed.
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-on-surface-variant">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            <span>
              <strong>AdSense status:</strong>{' '}
              {adConfig?.adsenseActive ? 'Configured via environment' : 'Disabled by default (no ad scripts loaded)'}
            </span>
            <span>•</span>
            <span>
              <strong>Prohibited routes:</strong> {prohibitedPatterns.join(', ')}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-primary" />
          <h2 className="font-headline text-xl font-bold text-on-surface">
            Advertisement Slots ({activeCount} / {list.length} Enabled)
          </h2>
        </div>
        <Button variant="outline" size="sm" onClick={reload} disabled={isLoading}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.kind === 'success'
              ? 'border-success/40 bg-success-container/30 text-on-surface'
              : 'border-error/40 bg-error-container/30 text-error'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {error && (
        <ErrorState
          error={error}
          title="Unable to load advertisement placements"
          onRetry={reload}
        />
      )}

      {isLoading ? (
        <LoadingState message="Loading advertisement placements..." />
      ) : !error && list.length === 0 ? (
        <EmptyState
          title="No advertisement placements returned"
          description="Verify backend platform seeding for the 11 advertisement slots."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((slot) => {
            const draft = drafts[slot.id] ?? {
              enabled: slot.enabled,
              desktopEnabled: slot.desktopEnabled,
              mobileEnabled: slot.mobileEnabled,
              sponsorLabel: slot.sponsorLabel || '',
              adsenseSlotCode: slot.adsenseSlotCode || '',
            };
            const dirty = isDirty(slot);
            const busy = savingId === slot.id;

            return (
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
                      checked={draft.enabled}
                      disabled={busy}
                      onChange={(e) =>
                        updateDraft(slot.id, { enabled: e.target.checked }, slot)
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    <span>{draft.enabled ? 'Enabled' : 'Disabled'}</span>
                  </label>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="flex flex-wrap gap-4">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.desktopEnabled}
                        disabled={busy}
                        onChange={(e) =>
                          updateDraft(slot.id, { desktopEnabled: e.target.checked }, slot)
                        }
                        className="h-4 w-4 accent-primary"
                      />
                      <span>Desktop Visible</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.mobileEnabled}
                        disabled={busy}
                        onChange={(e) =>
                          updateDraft(slot.id, { mobileEnabled: e.target.checked }, slot)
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
                      maxLength={120}
                      disabled={busy}
                      value={draft.sponsorLabel}
                      onChange={(e) =>
                        updateDraft(slot.id, { sponsorLabel: e.target.value }, slot)
                      }
                      className="h-9 text-xs"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`slot-code-${slot.id}`}
                      className="mb-1 block text-[11px] font-semibold uppercase text-outline"
                    >
                      Optional AdSense Slot Code (6–20 digits)
                    </label>
                    <Input
                      id={`slot-code-${slot.id}`}
                      maxLength={20}
                      inputMode="numeric"
                      disabled={busy}
                      placeholder="Leave empty while AdSense is disabled"
                      value={draft.adsenseSlotCode}
                      onChange={(e) =>
                        updateDraft(slot.id, { adsenseSlotCode: e.target.value }, slot)
                      }
                      className="h-9 text-xs font-mono"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-outline">
                      Updated {new Date(slot.updatedAt).toLocaleDateString('en-GB')}
                    </span>
                    <Button
                      size="sm"
                      disabled={!dirty || busy}
                      onClick={() => void handleSaveSlot(slot)}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {busy ? 'Saving...' : 'Save Slot'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
