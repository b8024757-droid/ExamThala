# ExamThala — Unified Public Portal & Admin Console

ExamThala is a bilingual (English + Tamil) Indian government examination preparation platform featuring a **Public Website (23 primary pages)** and an **Internal Admin Console (20 primary pages + 4 supporting mock test workflow interfaces)** built from a shared TypeScript data contract and design system.

## Tech Stack

- **Framework**: React 19 + TypeScript + Vite + React Router DOM
- **Styling**: Tailwind CSS v4 with centralized Light (Cream / Forest Green) and Dark (Charcoal / Sage Green) design tokens
- **UI & Forms**: Lucide React, React Hook Form + Zod, TanStack Table v9, Recharts, Sonner
- **State**: Centralized in-memory store (`src/store/ExamThalaStore.tsx`) with `publicAdapter` and `adminAdapter`

## Running Locally

```bash
npm install
npm run dev      # Starts Vite dev server on http://0.0.0.0:3000
npm run lint     # Runs TypeScript type-checking (tsc --noEmit)
npm run build    # Creates production bundle in dist/
```

## Key Documentation

- `docs/SHARED_DATA_CONTRACT.md` — Shared entity schemas, editorial vs recruitment status rules, and mock test validation gates.
- `docs/ROUTE_MAP.md` — Complete 43-route directory (23 public + 20 admin).
- `docs/FRONTEND_HANDOVER.md` — Backend integration boundaries, CBT security notes, and design system overview.

> **Note**: `/references/` preserves the original Google Stitch HTML exports and Markdown design system guidelines unmodified.
