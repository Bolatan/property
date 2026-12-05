# Project memory

## Product intent & audience

- Real estate investment platform for Oikinvestment; targets investors browsing properties ("Find your next investment").
- Full production product: property listings, blog, team pages, user dashboards, inspections, payments, plus an admin role/dashboard.
- Stack: Next.js (App Router), Express.js, MongoDB.

## Brand personality & voice

- Investment-oriented, confident tone; uppercase accent-colored eyebrow text for section labels.

## Visual design & UX direction

- Tailwind + shadcn/ui, Lucide icons. Layout: `SiteHeader` + `<main>` with `mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`, `pt-28` to clear fixed header.
- Page header pattern: ghost Button back link with ArrowLeft, uppercase eyebrow, flex-wrap heading row (`items-end justify-between gap-5`).
- Nav bar requirements: fixed header with black link font color that must remain black on scroll (no color shift on scroll); "About" is a dropdown menu containing "Our Team" and "Contact" as sub-items.
- Hero uses a video slider; should feature investment/property-relevant video content.

## Decisions, constraints & rationale

- Deploys to Vercel; build must pass type-checking (no lint step).
- Auth: users in `users` collection, salted scrypt password hashes, session cookies signed with a session secret. Admin creation via one-time bootstrap route guarded by `ADMIN_BOOTSTRAP_KEY` env var, or direct DB insert script.
- Data layer: MongoDB via `MONGODB_URI`; when unset, app errors on home page instead of falling back cleanly (earlier sample-listing fallback no longer holds).
- Optional string fields set to `undefined` (not `null`) to satisfy DB/type layer.
- Always `className`, never `class` (avoids server attribute mismatch).

## Open questions & assumptions

- **Blocked on user input:** `MONGODB_URI` and session secret not yet provided; admin credentials cannot be created until they are. `ADMIN_BOOTSTRAP_KEY` may also be needed for the bootstrap route.
- Assume MongoDB Atlas; connection string to be set in project `.env` and Vercel settings.
- Auth/schema specifics (profile saving, verified flags, listingId references, admin role field) not fully confirmed.