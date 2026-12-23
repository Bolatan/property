# Business Manager role

Existing users with persisted role `business` automatically receive the Business Manager capabilities after deployment. Administrators can assign it in the existing Users module; public registration is unchanged. Sign in at /account and select Business management (/business).

| Capability | Business Manager | Administrator |
|---|---|---|
| Business analytics, CSV/PDF reports, commercial audit | Yes | Yes |
| Create/edit properties and categories (House, Plot, Flat, Commercial) | Yes | Yes |
| Device images, gallery, CSV preview/skip/update | Yes | Yes |
| Price/availability updates | Yes | Yes |
| Verify or release pending/suspended/rejected listings | No | Yes |
| Retry property CRM upserts, view sync status | Yes | Yes |
| Permanently delete property, retry CRM deletion tombstones | No | Yes |
| Read/assign enquiries to active agents or owners; update status | Yes | Yes |
| Approve, reschedule, reject or cancel inspections | Yes | Yes |
| Create/edit/publish/unpublish blog posts | Yes | Yes |
| Delete blog posts | No | Yes |
| User/role/password management, agent verification, site settings, CRM credentials | No | Yes |

Category values remain the four CRM-compatible inventory types. There is no free-form category creation. New Business Manager listings are marked unverified/pending verification even when commercially available; Business Manager edits preserve verification and existing ownership. Existing pending/suspended/rejected listings cannot be released by that role. CSV imports retain the existing duplicate detection, default skip, update matching and metadata-preservation rules. CRM configuration and payload schemas are unchanged. Website enquiry assignment and status updates are local; the existing CRM lead ingestion is not a two-way CRM workflow.

The business report aggregates overall enquiries, conversions (converted enquiries / total enquiries), inspections, availability, CRM upsert status and per-property counts, matching both historical Mongo IDs and listing IDs. Reports are full-inventory snapshots (not restricted by the on-screen search/filter). PDF is a paginated text report; CSV preserves UTF-8. The audit table shows the most recent 50 allowlisted business actions without private event details or security administration records.

## Verification

- `npm run typecheck`
- `node --import tsx --test tests/*.test.mjs tests/crm-webhook.test.ts`
- `npm run build`
- After deployment, sign in as Business Manager and Administrator and exercise property create/edit/import, media upload, enquiry assignment/status, inspection cancellation, report downloads, and CRM sync; verify that a Business Manager receives HTTP 403 on administrator-only actions.
