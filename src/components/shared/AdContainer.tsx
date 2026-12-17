import { useLocation } from 'react-router-dom';
import { useExamThalaStore } from '@/store/ExamThalaStore';
import type { AdPlacementId } from '@/types/models';
import { cn } from '@/utils/cn';

interface AdContainerProps {
  placementId: AdPlacementId;
  className?: string;
}

export function AdContainer({ placementId, className }: AdContainerProps) {
  const location = useLocation();
  const { publicAdapter } = useExamThalaStore();

  // Never render ads in admin routes or active examination attempt pages
  if (
    location.pathname.startsWith('/admin') ||
    /^\/mock-tests\/[^/]+\/attempt/.test(location.pathname)
  ) {
    return null;
  }

  const slot = publicAdapter.getAdPlacement(placementId);
  if (!slot || !slot.enabled) {
    return null;
  }

  if (!slot.desktopEnabled && !slot.mobileEnabled) {
    return null;
  }

  const visibilityClass =
    slot.desktopEnabled && slot.mobileEnabled
      ? 'block'
      : slot.desktopEnabled
        ? 'hidden md:block'
        : 'block md:hidden';

  return (
    <aside
      aria-label={`Advertisement slot: ${slot.label}`}
      data-ad-placement={slot.id}
      className={cn(
        visibilityClass,
        'rounded-xl border border-dashed border-outline-variant bg-surface-container-low/80 px-4 py-3 text-center',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wider text-outline">
        <span>Advertisement</span>
        <span>{slot.formatLabel}</span>
      </div>
      <div className="mt-2 rounded-lg bg-surface-container/70 px-4 py-4">
        <p className="text-xs font-semibold text-on-surface">{slot.sponsorLabel}</p>
        <p className="mt-0.5 text-xs text-on-surface-variant">
          Configurable placement preview ({slot.id}) — managed in Admin Advertisement Management.
        </p>
      </div>
    </aside>
  );
}
