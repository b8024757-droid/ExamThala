import { cn } from '@/utils/cn';

export const BRAND_ASSETS = {
  fullLogo: '/assets/brand/examthala-logo-full.png',
  symbolLogo: '/assets/brand/examthala-logo-symbol.png',
  socialShare: '/assets/brand/examthala-social-share.png',
} as const;

export type BrandLogoVariant = 'full' | 'symbol';
export type BrandLogoSurface = 'auto' | 'on-dark';

export interface BrandLogoProps {
  /** Use 'full' for wordmark placements (footer, login) and 'symbol' for compact bars/sidebars. */
  variant?: BrandLogoVariant;
  /**
   * Controls contrast backing while preserving the original green logo palette verbatim.
   * - 'auto': transparent in light mode, soft-ivory backing in dark mode.
   * - 'on-dark': always uses a soft-ivory backing for permanently dark surfaces.
   */
  surface?: BrandLogoSurface;
  alt?: string;
  className?: string;
  imgClassName?: string;
}

const VARIANT_META: Record<
  BrandLogoVariant,
  { src: string; width: number; height: number; paddingClass: string }
> = {
  full: {
    src: BRAND_ASSETS.fullLogo,
    width: 551,
    height: 564,
    paddingClass: 'p-1.5 dark:p-2',
  },
  symbol: {
    src: BRAND_ASSETS.symbolLogo,
    width: 474,
    height: 474,
    paddingClass: 'p-0.5 dark:p-1',
  },
};

export function BrandLogo({
  variant = 'full',
  surface = 'auto',
  alt = 'ExamThala',
  className,
  imgClassName,
}: BrandLogoProps) {
  const meta = VARIANT_META[variant];

  const surfaceClass =
    surface === 'on-dark'
      ? cn(
          'rounded-xl bg-soft-ivory shadow-xs',
          variant === 'full' ? 'p-2.5' : 'p-1'
        )
      : cn(
          'rounded-xl transition-colors dark:bg-soft-ivory dark:shadow-xs',
          meta.paddingClass
        );

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        surfaceClass,
        className
      )}
    >
      <img
        src={meta.src}
        alt={alt}
        width={meta.width}
        height={meta.height}
        decoding="async"
        className={cn(
          'h-full w-auto max-w-full object-contain select-none',
          imgClassName
        )}
      />
    </span>
  );
}
