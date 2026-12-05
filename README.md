# Property Marketplace

Next.js frontend and Express API for a real estate marketplace. Set `MONGODB_URI`, `MONGODB_DB`, and a strong `SESSION_SECRET` in deployment settings. Do not expose server secrets through `NEXT_PUBLIC_` variables.

## Accounts and authentication

Registration supports buyers, tenants, owners, agents, and developers. Name, email, phone, and a 12-character minimum password are required. Users must verify their email before signing in. Verification and password-reset links are single-use, time-limited tokens stored as SHA-256 hashes. Passwords are salted and hashed with scrypt; sessions are signed seven-day HttpOnly, SameSite=Lax cookies, Secure in production. Password resets increment the session version, invalidating prior sessions. Profile updates allow name, phone, and organization changes; email remains immutable so its verified identity cannot be silently changed. Non-privileged users can deactivate their own accounts.

Set `APP_URL` to the canonical site origin, `RESEND_API_KEY` and `EMAIL_FROM` to deliver verification/reset emails with Resend, and a strong random `SESSION_SECRET`. In local development, email links are printed to the server log when email credentials are not configured. Configure HTTPS in production. Password reset requests intentionally return the same response for existing and unknown email addresses.

Administrator/business-management accounts cannot self-register. Provision the first administrator once using `POST /api/auth/bootstrap-admin`, set `ADMIN_BOOTSTRAP_KEY` in the server environment, and send it in the `X-Admin-Bootstrap-Key` header. Keep the key secret; the endpoint stops provisioning after an administrator exists.

Run `npm run dev` for Next.js and `npm run start:api` for a standalone API (port 4000 by default). The API routes are also mounted under Next `/api/*`. The account UI is at `/account`; listing submissions are at `/account/listings/new`.

Account endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/verify-email`, `POST /api/auth/resend-verification`, `POST /api/auth/password-reset/request`, `POST /api/auth/password-reset/confirm`, `PATCH /api/auth/profile`, and `POST /api/auth/deactivate`.

The role dashboard is at `GET /api/dashboard`; listing creation is limited to owners, agents, and developers. Listing moderation remains administrator-only. Configure `FRONTEND_ORIGIN` for standalone Express CORS. Billing, uploads, legal identity verification, and external trust-provider integrations require provider credentials and separate integration work.
