# Live Nigerian real-estate market news

The public homepage loads `GET /api/news` when the News & Insights section approaches the viewport and refreshes every fifteen minutes while it remains visible and the tab is active. It is independent of the property database and CRM. No cron job, subscription or API key is needed.

## Publisher feeds
- [Housing TV Africa — Housing News](https://www.housingtvafrica.com/housing-news/feed/)
- [The Punch — Latest News](https://rss.punchng.com/v1/category/latest_news)
- [Nairametrics](https://nairametrics.com/feed/)
- [Nairametrics — Real Estate and Construction](https://nairametrics.com/category/real-estate-and-construction/feed/)
- [BusinessDay](https://businessday.ng/feed/)
- [Vanguard — Homes & Property](https://www.vanguardngr.com/category/homes-property/feed/)

These direct RSS endpoints returned XML during development. Broad feeds are filtered by relevant property topics in the title and Nigerian geographic context in the title or description. Older articles (over 14 days), invalid dates, future-dated entries (beyond a five-minute clock tolerance), invalid/non-HTTPS or off-publisher links, and duplicate URLs/headlines are excluded. Up to three newest qualifying articles are shown. The actual publisher, date and outbound article link are preserved. No full article body or paywalled material is republished. Card images use the publisher-provided URL in RSS media/enclosure tags, embedded story thumbnails, or content fields. If missing or generic, the server checks the original article head for Open Graph or Twitter image metadata (only for the selected three articles). Images load directly from approved publisher or CDN hosts, without copying, storing, or proxying their bytes. Reject generic logos, tracking-sized images, non-HTTPS and non-raster URLs. If images cannot load, show a neutral unavailable state rather than unrelated property photography. Publishers retain their rights; the site owner should confirm permission for display and honor removal requests.

Feeds run concurrently with a 6.5-second timeout and 512KB size limit per feed. Optional article metadata lookups run concurrently with a 2.5-second timeout and 256KB head-read limit per article. URLs are fixed and redirects are rejected. DTDs and malformed XML are rejected. External HTML is not rendered. Successful results are shared through the Next.js Data Cache and CDN for up to fifteen minutes, with TTL derived from the actual check time. The server also coalesces requests per instance. Manual refresh reads the shared snapshot rather than bypassing the cache. Failed refreshes are retried after one minute when visitors are present. During an outage, the last successful shared or local result may be shown for up to six hours (marked cached); otherwise a clear unavailable state links to the OiK blog. If there are fewer than three fresh stories, only those are shown. No synthetic headlines are substituted.

Google News search RSS is not used because its feed terms restrict it to personal, non-commercial use. Check publisher terms and feed availability periodically. The display is an aggregator of links, not a guarantee of publication as soon as a story appears. Relevance filtering is heuristic and the feeds can lag or temporarily fail.
