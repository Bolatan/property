# Property Marketplace

Next.js frontend and Express API for a real estate marketplace. Set `MONGODB_URI`, `MONGODB_DB`, and a strong `SESSION_SECRET` in deployment settings. Do not expose server secrets through `NEXT_PUBLIC_` variables.

## Accounts and authentication

Registration supports buyers, tenants, owners, agents, and developers. Name, email, phone, and a 12-character minimum password are required. Users must verify their email before signing in. Verification and password-reset links are single-use, time-limited tokens stored as SHA-256 hashes. Passwords are salted and hashed with scrypt; sessions are signed seven-day HttpOnly, SameSite=Lax cookies, Secure in production. Password resets increment the session version, invalidating prior sessions. Profile updates allow name, phone, and organization changes. Non-privileged users can deactivate their own accounts.

Set `APP_URL` to the canonical site origin and a strong random `SESSION_SECRET`. Email (account verification, password resets, enquiry and inspection notifications, and the website contact form) is sent with Nodemailer over SMTP: set `SMTP_HOST`, `SMTP_PORT` (587, or 465 for implicit TLS), `SMTP_USER`, `SMTP_PASS` and `EMAIL_FROM`, and optionally `CONTACT_TO` (the inbox that receives contact-form messages; defaults to `SMTP_USER`). For Gmail use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=<your full Gmail address>`, `SMTP_PASS=<16-character app password>` (requires 2-Step Verification; create it at myaccount.google.com/apppasswords) and `EMAIL_FROM=<the same Gmail address>`. In local development, email verification links are printed to the server log if email delivery is unconfigured. Configure HTTPS in production.

## Payments

Paid featured listings and monthly/annual agency subscriptions use Paystack-hosted checkout. Set `PAYSTACK_SECRET_KEY`, `FEATURED_LISTING_PRICE_KOBO`, `AGENCY_MONTHLY_PRICE_KOBO`, and `AGENCY_ANNUAL_PRICE_KOBO` as server-only environment variables. Values are integer amounts in the smallest NGN unit (kobo); never accept payment amounts from the browser. Configure the Paystack webhook URL as `https://your-site.example/api/payments` and keep webhook signing enabled. `POST /api/payments` creates a pending transaction and returns a hosted checkout URL. `GET /api/payments?reference=...` verifies with Paystack and activates the paid service; it also returns a receipt summary. Payment records persist in MongoDB. For reconciliation, invoke the authenticated verification endpoint after a webhook, since the webhook itself records successful payment but does not activate a service. Set prices only after business approval; no live payment will initialize until credentials and prices are present.

## Deployment and operations

Provision the first administrator using `POST /api/auth/bootstrap-admin` with `ADMIN_BOOTSTRAP_KEY`; disable/rotate the key after setup. Run `npm run dev`, `npm run build`, or `npm run start:api`. Configure MongoDB backups, restore testing, monitoring, rate limits, privacy retention, and accessibility review for production; those operational controls depend on hosting/provider setup and are not guaranteed by application code alone.

## Team page staff

The `/team` page lists the people in `lib/staff.ts`. Edit that file to add, change or remove staff (name, title, bio, optional photo, email, phone and LinkedIn). To use a photo, upload the image to `public/staff/` and set `photo: '/staff/<file name>'`. The three sample profiles marked `placeholder: true` should be replaced with real people. Separately, agents an administrator has marked verified (Admin dashboard, "Verify agent") appear under "Verified property agents".

## CRM-connected website chat

The published native Viber Edge chatbot remains the default. Its embed, bot ID, configuration fetch and session handling are unchanged. For this mode, set `CRM_CHAT_PROVIDER=viber` (or omit it) and remove or disable `CRM_CHAT_ENABLED`. No Chat integration, webhook ID, encryption key or shared bridge secret is required. Configure the CRM Runtime API independently, and verify that it can read a test Viber transcript. See the CRM repository's `docs/botpress-chat.md`.

Native chatbot human handoff is documented through Botpress Desk (Viber Build > Escalation). This code does not intercept Edge traffic or implement undocumented reply endpoints. Native footer branding remains controlled by Botpress; use supported Webchat branding settings where your Viber workspace/plan permits them. The custom widget's linked “Powered by Techtrends Nigeria” footer remains available only for the separate Chat API bridge.

To opt into the custom widget with a different bot that explicitly supports the official Chat integration, configure server-only `CRM_CHAT_PROVIDER=chat-api`, `CRM_CHAT_ENABLED=true`, `CRM_CHAT_URL=https://crm-eight-sigma-12.vercel.app/` and `BOTPRESS_BRIDGE_SECRET` (the matching CRM secret, at least 32 characters). Configure the CRM for Chat API mode first. The flag alone no longer overrides native Viber. Redeploy after changes. The custom widget creates distinct visitor sessions and does not migrate existing Viber sessions. Test AI and human replies before enabling it.


## CRM lead submissions

The contact, property enquiry and inspection request forms forward every validated lead-intake field to the CRM, including the original message, property ID/title, preferred inspection time and submission time. Set server-only `CRM_LEAD_WEBHOOK_URL=https://crm-eight-sigma-12.vercel.app/backend/v1/oik/public/website-leads` and `CRM_LEAD_WEBHOOK_SECRET` (same secret on CRM and site). Existing signed generic URLs still work in OiK mode. Optional `CRM_VERCEL_PROTECTION_BYPASS` is retained for protected deployments.

The original enquiry or inspection is saved first and remains pending until the CRM explicitly acknowledges it. Set a strong random `CRON_SECRET` in Vercel to allow the configured once-daily retry; an authenticated property administrator can also POST to `/api/jobs/crm-leads` for an immediate bounded retry. Repeated delivery of a saved record uses the same source ID, so CRM processing is idempotent. Historical records without a pending flag are not automatically imported. If the website database is unavailable, the contact form also attempts CRM delivery directly and retains its email fallback; submissions delivered only by email must be reconciled manually.

This integration intentionally excludes account credentials, password resets, administrative listing edits, payments and the anti-spam honeypot from CRM lead intake.
