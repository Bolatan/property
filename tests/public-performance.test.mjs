import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { PUBLIC_CACHE, PROPERTY_PAGE_SIZE, cataloguePage, readCataloguePage } from '../lib/public-cache-policy.ts';
import { chatPollDelay, CHAT_ACTIVE_POLL_MS, CHAT_IDLE_POLL_MS } from '../lib/chat-poll-policy.ts';
import { newsResponsePolicy } from '../lib/news-cache-policy.ts';
import { NEWS_MAX_STALE_MS, NEWS_REFRESH_MS, NEWS_RETRY_MS } from '../lib/market-news-types.ts';
import { filterPublicProperties, readPropertyFilters } from '../lib/property-discovery.ts';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Hobby cache and chat timings match the agreed settings', () => {
  assert.deepEqual(PUBLIC_CACHE, { home: 900, catalogue: 600, locations: 1800, blog: 3600 });
  assert.equal(NEWS_REFRESH_MS, 900_000);
  assert.equal(CHAT_ACTIVE_POLL_MS, 15_000);
  assert.equal(CHAT_IDLE_POLL_MS, 60_000);
  assert.equal(chatPollDelay(1000, 60_999), 15_000);
  assert.equal(chatPollDelay(1000, 61_000), 60_000);
  assert.equal(chatPollDelay(1000, 1001, true), 60_000);
  const chat = read('components/techtrends-webchat.tsx');
  assert.doesNotMatch(chat, /setInterval\(/);
  assert.match(chat, /document.visibilityState==='visible'/);
  assert.match(chat, /statusRef.current!=='closed'/);
  assert.match(chat, /wakePolling.current\(\)/);
});

test('RSS freshness is based on the original shared check, rather than extending on a cache hit', () => {
  const checked = 1_800_000_000_000;
  const article = { title: 'Lagos housing', url: 'https://example.test/article', source: 'Test', publishedAt: new Date(checked).toISOString() };
  const fresh = { articles: [article], checkedAt: new Date(checked).toISOString(), status: 'fresh' };
  assert.deepEqual(newsResponsePolicy(fresh, checked), { news: fresh, ttl: 900 });
  assert.equal(newsResponsePolicy(fresh, checked + 14 * 60_000).ttl, 60);
  const expired = newsResponsePolicy(fresh, checked + NEWS_REFRESH_MS);
  assert.equal(expired.news.status, 'cached');
  assert.equal(expired.news.checkedAt, fresh.checkedAt);
  assert.equal(expired.ttl, NEWS_RETRY_MS / 1000);
  assert.equal(newsResponsePolicy(fresh, checked + NEWS_MAX_STALE_MS - 1000).ttl, 1);
  assert.deepEqual(newsResponsePolicy(fresh, checked + NEWS_MAX_STALE_MS + 1), { news: { articles: [], checkedAt: null, status: 'unavailable' }, ttl: 0 });
  assert.equal(newsResponsePolicy({ ...fresh, status: 'unavailable' }, checked).ttl, 0);
});

test('catalogue pagination preserves filtering and hides unavailable variable listings', () => {
  const rows = Array.from({length: 30}, (_, i) => ({
    _id: String(i), title: 'Lagos Home ' + i, description: 'Family house', location: 'Ikeja', state: 'Lagos',
    type: 'house', status: 'for-sale', listingStatus: 'available',
    ...(i === 0 ? { variants: [{ availabilityStatus: 'not available' }] } : {}),
    ...(i === 1 ? { listingStatus: 'withdrawn' } : {}),
  }));
  const visible = filterPublicProperties(rows, readPropertyFilters({ q: 'family', state: 'Lagos', category: 'house' }));
  assert.equal(visible.length, 28);
  assert.equal(PROPERTY_PAGE_SIZE, 12);
  assert.deepEqual(cataloguePage(visible, 1).rows.map(r => r._id), Array.from({ length: 12 }, (_, i) => String(i + 2)));
  assert.deepEqual(cataloguePage(visible, 2).rows.map(r => r._id), Array.from({ length: 12 }, (_, i) => String(i + 14)));
  assert.equal(cataloguePage(visible, 99).page, 3);
  assert.equal(cataloguePage(visible, 99).rows.length, 4);
  assert.deepEqual(cataloguePage([], 4), { total: 0, page: 1, pages: 1, rows: [] });
  for (const bad of [undefined, '0', '-1', ['2'], 'Infinity', '1e6', '100000000', '2x']) assert.equal(readCataloguePage(bad), 1);
  assert.equal(readCataloguePage('2'), 2);
});

test('public catalogue only reads projected fields and paged cards, while the homepage limits featured to six', () => {
  const code = read('lib/public-properties.ts');
  assert.match(code, /featured: true.*projection: cardProjection.*limit\(6\)/);
  assert.match(code, /\$match: publicListingFilter/);
  assert.match(code, /\$limit: 3/);
  assert.match(code, /_id: \{ \$in: ids.map/);
  assert.match(code, /'variants.availabilityStatus': 1/);
  assert.match(code, /tags: \[PROPERTY_CACHE_TAG\]/);
  const page = read('app/properties/page.tsx');
  assert.match(page, /cataloguePage\(filterPublicProperties/);
  assert.match(page, /getCatalogueCards\(result.rows.map/);
  assert.match(page, /pageHref\(page \+ 1\)/);
  assert.doesNotMatch(page, /insertMany/);
  assert.match(read('app/page.tsx'), /export const revalidate = 900/);
  assert.match(read('app/api/properties/locations/route.ts'), /export const revalidate = 1800/);
  assert.match(read('app/blog/page.tsx'), /export const revalidate = 3600/);
  assert.match(read('app/blog/[slug]/page.tsx'), /export const revalidate = 3600/);
});

test('property modifications invalidate tagged public cache, and private actions still use live data', () => {
  const mutationPaths = [
    'app/api/admin/properties/route.ts',
    'app/api/admin/properties/[id]/route.ts',
    'app/api/admin/properties/[id]/featured/route.ts',
    'app/api/admin/properties/import/route.ts',
    'app/api/admin/properties/[id]/media/[mediaId]/route.ts',
    'app/api/admin/properties/[id]/media/uploads/[uploadId]/complete/route.ts',
    'app/api/admin/route.ts',
    'lib/role-routes.ts',
  ];
  for (const path of mutationPaths) assert.match(read(path), /invalidatePropertyCache\(\)/, path);
  assert.match(read('lib/public-cache.ts'), /revalidateTag\(PROPERTY_CACHE_TAG\)/);
  for (const path of ['app/api/admin/blog/route.ts','app/api/admin/blog/[slug]/route.ts']) assert.match(read(path), /invalidateBlogCache\(/);
  for (const path of ['app/api/inquiries/route.ts','app/api/inspections/route.ts','app/api/favorites/route.ts','app/api/customer-chat/route.ts','app/api/properties/[id]/route.ts','app/api/admin/properties/route.ts']) {
    assert.doesNotMatch(read(path), /unstable_cache/, path);
  }
  const csv = read('app/api/admin/properties/import/route.ts');
  assert.match(csv, /crmListingPending: true/);
  assert.match(csv, /changedIds.slice\(offset, offset \+ 8\).map\(syncPropertyListing\)/);
  assert.match(read('app/api/admin/properties/[id]/featured/route.ts'), /await syncPropertyListing\(property._id\)/);
  const cron = JSON.parse(read('vercel.json')).crons;
  assert.deepEqual(cron, [{ path: '/api/jobs/crm-leads', schedule: '0 4 * * *' }, { path: '/api/jobs/chat-health', schedule: '0 5 * * *' }]);
  assert.match(read('app/api/jobs/crm-leads/route.ts'), /const response = await retry\(\)/);
  assert.match(read('lib/performance-indexes.ts'), /collection.createIndex\(key\)/);
  assert.doesNotMatch(read('lib/performance-indexes.ts'), /dropIndex|unique:\s*true/);
});
