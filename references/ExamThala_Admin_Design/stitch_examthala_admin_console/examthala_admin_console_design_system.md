---
name: "ExamThala Admin Console"
description: "An editorial-grade, forest-and-cream administrative design system built for high-density Indian government examination content management, bilingual Tamil/English workflows, and structured mock-test authoring."
---

## Overview

ExamThala Admin Console is an internal enterprise content management system for an Indian government examination information and preparation platform (TNPSC, UPSC, SSC, Banking, and State PSC). It pairs the calm authority of the ExamThala public brand—deep forest greens, warm cream, and soft ivory—with crisp, high-density productivity patterns.

The design style blends **Corporate / Modern** precision with **Editorial** warmth:
- **Light Mode (Default):** Warm Cream (`#F5F1E8`) canvas, Soft Ivory (`#FAF7F0`) elevated cards, Natural Beige (`#E8E0D0`) hairline borders, and Forest Green (`#163832`) / Midnight Green (`#0B2B26`) primary actions.
- **Dark Mode:** Midnight Black (`#0A0A0A`) ground, Charcoal Black (`#141414`) elevated cards, subtle forest-tinted borders, and Sage Green (`#8EB69B`) primary actions.
- **Restraint:** Minimal shadows, crisp 1px borders, no heavy glassmorphism or decorative gradients, and high-contrast bilingual legibility for English and Tamil (`Noto Sans Tamil`) content.

## Colors

Official ExamThala brand tokens are preserved verbatim alongside mode-adaptive `light:` and `dark:` semantic roles and WCAG AA status indicators.

```yaml
colors:
  warm-cream: "#F5F1E8"
  soft-ivory: "#FAF7F0"
  natural-beige: "#E8E0D0"
  deep-forest: "#051F20"
  midnight-green: "#0B2B26"
  forest-green: "#163832"
  emerald-forest: "#235347"
  sage-green: "#8EB69B"
  soft-mint: "#DAF1DE"
  midnight-black: "#0A0A0A"
  charcoal-black: "#141414"

  success: "#1B6B44"
  on-success: "#FFFFFF"
  success-container: "#DAF1DE"
  on-success-container: "#0B2B26"

  warning: "#A15C07"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#451A03"

  error: "#B91C1C"
  on-error: "#FFFFFF"
  error-container: "#FEE2E2"
  on-error-container: "#450A0A"

  info: "#1E5670"
  on-info: "#FFFFFF"
  info-container: "#E0F2FE"
  on-info-container: "#0C4A6E"

  light:
    primary: "#163832"
    on-primary: "#FAF7F0"
    primary-hover: "#235347"
    primary-container: "#DAF1DE"
    on-primary-container: "#051F20"
    secondary: "#235347"
    on-secondary: "#FAF7F0"
    surface: "#F5F1E8"
    on-surface: "#051F20"
    surface-container-lowest: "#FAF7F0"
    surface-container-low: "#EFE9DC"
    surface-container: "#E8E0D0"
    surface-container-high: "#DFD5C2"
    on-surface-variant: "#3D4F49"
    outline: "#7A7364"
    outline-variant: "#E8E0D0"

  dark:
    primary: "#8EB69B"
    on-primary: "#051F20"
    primary-hover: "#A5C8B0"
    primary-container: "#163832"
    on-primary-container: "#DAF1DE"
    secondary: "#8EB69B"
    on-secondary: "#051F20"
    surface: "#0A0A0A"
    on-surface: "#F5F1E8"
    surface-container-lowest: "#141414"
    surface-container-low: "#1A1D1B"
    surface-container: "#1F2421"
    surface-container-high: "#282E2A"
    on-surface-variant: "#B4C2B9"
    outline: "#6E7B73"
    outline-variant: "#262D29"
    error: "#F87171"
    on-error: "#450A0A"
    warning: "#FCD34D"
    on-warning: "#451A03"
    success: "#6EE7B7"
    on-success: "#051F20"
```

## Typography

Three Google Font families establish clear hierarchy across administrative English UI and Tamil examination content:
- **Headings (`Plus Jakarta Sans`):** Geometric clarity and authority for page titles, KPI figures, and section headers.
- **Body & UI (`Inter`):** High x-height and tabular numerals (`tabular-nums`) for dense tables, forms, and metadata.
- **Tamil Content (`Noto Sans Tamil`):** Clean, balanced Tamil script rendering for bilingual exam notifications, syllabi, and question banks.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
  tamil-md:
    fontFamily: "Noto Sans Tamil"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  tamil-sm:
    fontFamily: "Noto Sans Tamil"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The administrative shell uses a collapsible 256px left sidebar (collapsing to 72px icon rail on desktop or slide-over drawer on tablet/mobile), a sticky 64px top bar, and a fluid main workspace constrained to `max-w-[1440px]` with a 12-column CSS Grid. Spacing follows a strict 4px/8px base rhythm for compact yet comfortable enterprise density.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on tonal surface stepping and crisp 1px borders (`outline-variant`) rather than heavy drop shadows or frosted-glass blurs:
- **Ground (`surface`):** Warm Cream `#F5F1E8` (light) / Midnight Black `#0A0A0A` (dark).
- **Primary Cards & Panels (`surface-container-lowest`):** Soft Ivory `#FAF7F0` (light) / Charcoal Black `#141414` (dark) with `1px solid` `outline-variant` and minimal shadow (`0 1px 2px rgba(5, 31, 32, 0.04)`).
- **Recessed / Nested Wells (`surface-container-low` / `surface-container`):** Natural Beige `#E8E0D0` (light) / `#1F2421` (dark) for table headers, code/PDF wells, and secondary containers.
- **Overlays (Modals, Drawers, Dropdowns):** Solid `surface-container-lowest` with crisp border and subtle `0 12px 28px -8px rgba(5, 31, 32, 0.12)` shadow. No heavy `backdrop-blur`.

## Shapes

Structured, approachable enterprise geometry—neither sharp brutalism nor overly bubbly consumer pills.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Micro-interactions are crisp, restrained, and strictly functional—never decorative or distracting during long editorial sessions.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Authoritative, concise, and operational. No marketing fluff.
- **Capitalisation:** Title Case for navigation items, page titles, and primary button verbs; Sentence case for helper text, descriptions, and table cells.
- **Action Labels:** Explicit verb-object pairs (`Publish Notification`, `Assign Answer Key`, `Review Extraction`, `Sign In`).
- **Numbers & Dates:** Always use `tabular-nums` for counts, percentages, and timestamps; format Indian exam dates clearly (`18 Dec 2026`, `31 Jan 2027`).
- **Bilingual Support:** English primary UI labels paired cleanly with Tamil (`Noto Sans Tamil`) exam titles and question previews where applicable.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
