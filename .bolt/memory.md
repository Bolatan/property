# Project memory

## Product intent & audience

- Real estate investment platform ("property" repo) with property listings/investments focus; targets investors browsing properties ("Find your next investment").
- Includes blog, team pages, user dashboards, inspections, and payments flows — a full-featured production product, not a simple marketing site.

## Brand personality & voice

- Investment-oriented, confident tone; uses accent-colored uppercase eyebrow text (e.g., "Find your next investment") for section labels.

## Visual design & UX direction

- Next.js App Router with Tailwind + shadcn/ui; layout pattern: `SiteHeader` + `<main>` with `mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`, min-height paddings, `pt-28` to clear fixed header.
- Page header pattern: back link via `Button asChild variant="ghost"` with ArrowLeft, uppercase eyebrow, flex-wrap heading row with `items-end justify-between gap-5`.
- Uses `text-muted-foreground`, `text-accent` shadcn tokens; Lucide icons (ArrowLeft) for navigation.

## Decisions, constraints & rationale

- Deploys to Vercel; build must pass type-checking (no lint step runs).
- Data layer is MongoDB via `MONGODB_URI`; when unset, app falls back to built-in sample listings rather than DB content.
- Optional string fields must be set to `undefined` (not `null`) to satisfy DB/type layer — empty org fields cleared cleanly.
- Always use `className`, never `class` (TS strictness + avoids server/client attribute mismatch).

## Open questions & assumptions

- Assume MongoDB connection is configured in Vercel project settings for live data.
- Auth/user model details (profile saving, verified flags, listingId references) exist but schema specifics not fully confirmed.