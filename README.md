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

## Deploying to Vercel (Demonstration)

The repository includes `vercel.json` configured for a static demonstration deployment with no environment variables, backend services, or database connections required.

| Setting | Value |
| --- | --- |
| **Framework Preset** | `Vite` |
| **Root Directory** | `./` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `22.x` (Vite 8 requires `^20.19.0` or `>=22.12.0`) |
| **Environment Variables** | None required |

### What `vercel.json` Configures

- **SPA Rewrites (`/(.*)` → `/index.html`)**: Ensures all 43 routes (23 public and 20 admin, including `/admin`, `/admin/login`, and nested dynamic routes) load cleanly on direct access or page refresh. Static assets inside `dist/` are served directly before the rewrite applies.
- **Indexing Protection (`X-Robots-Tag: noindex, nofollow`)**: Applied to all routes (`/(.*)`) to prevent search engines from indexing demonstration content.
- **Clean npm Install**: Dependencies resolve cleanly with standard `npm install` (no `--force` or `--legacy-peer-deps`).

### Demonstration Notes

- All data lives in the client-side in-memory store (`src/store/ExamThalaStore.tsx`); changes reset on full page reload.
- `/admin` opens with the preview admin session active, and `/admin/login` exposes the standalone demonstration sign-in form (not production authentication).
- The `/references/` directory is preserved in the repository and is not copied into the `dist/` build output.

## Key Documentation

- `docs/SHARED_DATA_CONTRACT.md` — Shared entity schemas, editorial vs recruitment status rules, and mock test validation gates.
- `docs/ROUTE_MAP.md` — Complete 43-route directory (23 public + 20 admin).
- `docs/FRONTEND_HANDOVER.md` — Backend integration boundaries, CBT security notes, and design system overview.

> **Note**: `/references/` preserves the original Google Stitch HTML exports and Markdown design system guidelines unmodified.
