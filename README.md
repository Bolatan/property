# Property Marketplace

Next.js frontend and Express API for a real estate marketplace. Set `MONGODB_URI`, `MONGODB_DB`, and a strong `SESSION_SECRET` in deployment settings. Do not expose server secrets through `NEXT_PUBLIC_` variables.

## Roles and accounts

Public account registration supports property seekers, owners, agents, and developers. Administrators/business-management accounts cannot be self-registered. Provision the first administrator once using `POST /api/auth/bootstrap-admin`, set `ADMIN_BOOTSTRAP_KEY` in the server environment, and send it in the `X-Admin-Bootstrap-Key` header. Protect and rotate that key; the bootstrap endpoint stops accepting setup after an administrator exists.

Run `npm run dev` for Next.js and `npm run start:api` for a standalone API (port 4000 by default). The API routes are also mounted under Next `/api/*`. The account UI is at `/account`; listing submissions are at `/account/listings/new`.

Role API overview:

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/dashboard` returns role-scoped counts
- `POST /api/listings` is limited to owners, agents, and developers; new listings are pending review
- `PATCH /api/admin/listings/:listingId/verification` is administrator-only
- `POST /api/inquiries` submits a buyer/tenant lead

Passwords are salted and hashed with scrypt. Sessions are signed, seven-day HttpOnly, SameSite=Lax cookies; production requires a strong `SESSION_SECRET` and sets Secure cookies. Use HTTPS in production. The no-Mongo in-memory store is for local development only and does not persist across serverless invocations. Configure MongoDB for persistent accounts, listings, and leads.

Use `FRONTEND_ORIGIN` to configure the standalone Express API's CORS allow-origin. Payments, paid subscription billing, media uploads, email verification, and external identity verification still require provider credentials and integration work; this implementation provides the role foundation, listing submission, and admin review flow, not live billing or verified legal claims.
