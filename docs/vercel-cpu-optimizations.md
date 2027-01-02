# Public site CPU optimization (Vercel Hobby)

No new cron jobs, Vercel configuration changes, paid services, database credentials or database replacement. The existing daily CRM retry and chat health jobs keep their schedules. Vercel Next.js ISR and the tagged Data Cache are used for public, non-personalized reads only.

| Public read | Cache interval |
| --- | --- |
| Landing page | 15 minutes |
| Search catalogue index and page cards | 10 minutes |
| Category and location navigation | 30 minutes |
| Published blog and article pages | 60 minutes |
| Live RSS results | 15 minutes |

Next.js route and data cache invalidation is triggered by property creations, edits, featured changes, lifecycle moderation, successful bulk imports, verification, media operations, deletes and blog mutations. Existing open browsers may retain previously rendered pages until navigation/refresh; a location menu reuses its result for one minute. The next fresh request uses revalidated data. Inquiries, inspections, favorites, property details, private administration, customer chat requests and writes remain live and uncached. Enquiry and inspection submission still validate current availability against MongoDB. New/edited property revisions are sent to the CRM on the write path; bulk imports try immediately with bounded concurrency and a short time budget and retain durable pending indicators for failed or deferred deliveries. Existing manual and daily retries are unchanged.

The catalogue queries only public listings and caches a slim search index to preserve legacy type aliases, exact LGA/location filtering and autocomplete without storing private records or arbitrary keyword combinations. Only the 12 visible card IDs are fetched on each uncached results page. Homepage reads six featured listings and three representative public locations; existing six-card limit and all inventory remain intact. Public catalogue reads no longer insert demonstration listings if inventory is empty; existing admin/legacy seeding and published blog initialization are retained.

Stock proxy responses use a seven-day Vercel CDN cache and one-day browser cache. Existing local hero/team assets and external image compatibility remain in place. Native Botpress transport is untouched; the optional CRM chat API bridge polls every 15 seconds during recent activity, every 60 seconds while idle or after failure, and stops when hidden/closed (including closed conversations). Messages and resets are submitted immediately. News fetches are deferred until near the visible section, keeps three headlines and truthful source timestamps, and respects shared freshness even on manual refresh.

Additive non-unique lookup/sort indexes are ensured by the existing authenticated daily CRM job **after** synchronization succeeds. No per-visitor index construction, no dropped indexes, no new cron. If MongoDB permissions prevent adding them, the normal queries still work and the job logs that indexing is deferred.

## Verify in Vercel
1. Confirm the GitHub typecheck workflow and Vercel preview/production build succeed.
2. Compare a similar traffic period in Project → Observability → Functions before and after deployment. Sort by Active CPU, compare invocations and CPU per invocation.
3. Inspect CDN cache hits on the homepage, blog, location endpoint, news and stock images; verify a property edit, featured change, CSV update, removal and blog publish appear on a new public request.
4. Verify enquiry/inspection submission, option availability, CRM acknowledgements and admin-only endpoints. Do not use production load testing.

Actual savings depend on traffic and cache hit rate; no fixed percentage reduction is promised. Local CI deliberately has no MongoDB credentials. ISR pages with no configured MongoDB render an empty build-time state or an unavailable response, without inserting data; the configured Vercel environment is required to validate live data and cache behavior.
