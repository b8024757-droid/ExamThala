---
name: "ExamThala"
description: "Editorial-grade Indian government examination preparation design system built on warm cream, deep forest green, and sage accents across light and dark themes."
---

## Overview

ExamThala is a trustworthy, editorial-first Indian government examination information and preparation platform covering recruitment notifications, examination calendars, syllabus resources, preparation roadmaps, current affairs, and an integrated mock test engine.

The visual language pairs **Editorial Warmth** (Warm Cream `#F5F1E8`, Soft Ivory `#FAF7F0`, Natural Beige `#E8E0D0`) with **Authoritative Forest Depth** (Deep Forest `#051F20`, Forest Green `#163832`, Emerald Forest `#235347`) in light mode, and **Near-Black Clarity** (Midnight Black `#0A0A0A`, Charcoal Black `#141414`, Sage Green `#8EB69B`, Soft Mint `#DAF1DE`) in dark mode. Selective, lightweight glassmorphism is reserved for floating navigation bars and hero search overlays, never for dense reading cards.

### Do's and Don'ts

- **Do** pair light mode surfaces (`#FAF7F0`, `#F5F1E8`, `#E8E0D0`) with Deep Forest (`#051F20`) text and Forest Green (`#163832`) primary actions.
- **Do** pair dark mode surfaces (`#0A0A0A`, `#141414`) with Warm Cream (`#F5F1E8`) text and Sage Green (`#8EB69B`) primary actions.
- **Do** use `Plus Jakarta Sans` for headings, `Inter` for body and UI controls, and `Noto Sans Tamil` for Tamil examination labels and bilingual content.
- **Do** label every advertisement placeholder clearly as `Sponsored` or `Advertisement` with neutral, non-intrusive framing.
- **Don't** use royal blue, bright purple, or neon colors anywhere in the interface.
- **Don't** include plant imagery, e-commerce layouts, shopping carts, or login/registration gates.
- **Don't** fabricate official examination statistics, applicant counts, or external mock test redirects.
- **Don't** use heavy 3D graphics, animated backgrounds, or excessive backdrop-blur layers.

## Colors

The palette preserves all eleven official ExamThala brand colors verbatim while organizing mode-specific surface, primary, and contrast-safe foreground (`on-*`) tokens for Light and Dark themes.

```yaml
colors:
  # Official ExamThala Brand Palette (verbatim)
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

  # Semantic Status & Chart Tokens
  success: "#235347"
  on-success: "#FAF7F0"
  warning: "#9A5B13"
  on-warning: "#FAF7F0"
  error: "#B91C1C"
  on-error: "#FFFFFF"
  info: "#163832"
  on-info: "#FAF7F0"
  chart-1: "#163832"
  chart-2: "#235347"
  chart-3: "#8EB69B"
  chart-4: "#7C554A"
  chart-5: "#5C7E76"

  light:
    primary: "#163832"
    on-primary: "#FAF7F0"
    primary-container: "#DAF1DE"
    on-primary-container: "#051F20"
    secondary: "#235347"
    on-secondary: "#FAF7F0"
    secondary-container: "#E8E0D0"
    on-secondary-container: "#0B2B26"
    surface: "#FAF7F0"
    on-surface: "#051F20"
    surface-dim: "#E8E0D0"
    surface-container-low: "#F5F1E8"
    surface-container: "#EFEAE0"
    surface-container-high: "#E8E0D0"
    surface-variant: "#E8E0D0"
    on-surface-variant: "#2B3230"
    outline: "#59605E"
    outline-variant: "#C1C8C5"

  dark:
    primary: "#8EB69B"
    on-primary: "#051F20"
    primary-container: "#163832"
    on-primary-container: "#DAF1DE"
    secondary: "#DAF1DE"
    on-secondary: "#051F20"
    secondary-container: "#0B2B26"
    on-secondary-container: "#DAF1DE"
    surface: "#0A0A0A"
    on-surface: "#F5F1E8"
    surface-dim: "#051F20"
    surface-container-low: "#141414"
    surface-container: "#1A1E1C"
    surface-container-high: "#222825"
    surface-variant: "#141414"
    on-surface-variant: "#A5ADAA"
    outline: "#717976"
    outline-variant: "#2B3230"
```

## Typography

Headings use **Plus Jakarta Sans** for crisp geometric authority; body copy, tables, and controls use **Inter** for sustained reading comfort; Tamil examination titles and bilingual notices use **Noto Sans Tamil**. Numeric data, dates, cutoffs, and timers apply `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.4px
  tamil-body:
    fontFamily: "Noto Sans Tamil"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
```

## Layout & Spacing

ExamThala uses a **12-column responsive max-width grid** (`max-w-7xl` / `1280px` container) with generous breathing room on desktop (`24px`–`32px` page gutters, `64px` section rhythm), collapsing cleanly to 2 columns on tablet and 1 column on mobile (`16px` page gutters). All spacing derives from a `4px` base unit.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies primarily on **tonal surface stepping** (`surface` → `surface-container-low` → `surface-container-high`) paired with subtle `1px` `outline-variant` borders. Floating headers and hero search overlays use lightweight glassmorphism (`backdrop-blur-md` with 85% surface opacity). Cards use soft, low-opacity forest-tinted shadows (`0 8px 24px -6px rgba(5, 31, 32, 0.08)` in light mode; crisp `1px` `#2B3230` borders in dark mode).

## Shapes

Rounded, approachable geometry inspired by the reference cards: pill-shaped primary CTAs, badges, and search bars (`full`), generous `16px`–`24px` card corners, and `12px` form controls.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, fast, and purposeful—animating only `transform`, `opacity`, and color properties while respecting `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Authoritative, calm, and helpful. Write like a senior mentor—clear dates, direct syllabus paths, zero hype or clickbait.
- **Capitalisation:** Sentence case for all headings, navigation items, buttons, and table headers; uppercase only for official exam acronyms (TNPSC, UPSC, SSC, RRB, IBPS).
- **Button and action labels:** Action-oriented verb phrases (`Start Mock Test`, `View Syllabus`, `Read Notification`, `Explore Calendar`), never generic `Submit` or `Click Here`.
- **Numbers and dates:** Use `DD MMM YYYY` for examination dates and deadlines (e.g., `18 Jan 2027`) and `tabular-nums` for all counts, durations, and cutoffs.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
