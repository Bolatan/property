import test from 'node:test';
import assert from 'node:assert/strict';
import { NEWS_CACHE_ID, NEWS_LEASE_MS, readSharedMarketNews } from '../lib/shared-market-news.ts';
import { NEWS_REFRESH_MS, NEWS_RETRY_MS, NEWS_MAX_STALE_MS } from '../lib/market-news-types.ts';
import { newsResponsePolicy } from '../lib/news-cache-policy.ts';

const start = Date.parse('2027-01-02T10:00:00Z');
const article = { title: 'Lagos housing project', url: 'https://example.com/news', source: 'Test', publishedAt: new Date(start).toISOString() };
const fresh = { articles: [article], checkedAt: new Date(start).toISOString(), status: 'fresh' };
const empty = { articles: [], checkedAt: null, status: 'unavailable' };
function memoryStore() {
  let row = null;
  return {
    async read() { return row && structuredClone(row); },
    async init() { row ??= { _id: NEWS_CACHE_ID, nextAttemptAt: 0, leaseUntil: 0 }; },
    async claim(now, token) {
      if (!row || row.leaseUntil > now || row.nextAttemptAt > now) return false;
      row.leaseUntil = now + NEWS_LEASE_MS; row.leaseToken = token; return true;
    },
    async finish(token, nextAttemptAt, snapshot) {
      if (row.leaseToken !== token) return;
      row.nextAttemptAt = nextAttemptAt; row.leaseUntil = 0; delete row.leaseToken;
      if (snapshot) row.lastGood = structuredClone(snapshot);
    },
  };
}
test('fresh result is shared across instances with original publication and check time', async () => {
  const store = memoryStore(); let calls = 0;
  const load = async () => { calls++; return fresh; };
  assert.deepEqual(await readSharedMarketNews(store, load, () => start), fresh);
  assert.deepEqual(await readSharedMarketNews(store, load, () => start + NEWS_REFRESH_MS - 1), fresh);
  assert.equal(calls, 1);
});
test('outage preserves last good news and five minute backoff across cold starts', async () => {
  const store = memoryStore(); let calls = 0;
  await readSharedMarketNews(store, async () => fresh, () => start);
  const fail = async () => { calls++; return empty; };
  const now = start + NEWS_REFRESH_MS;
  const failed = await readSharedMarketNews(store, fail, () => now);
  assert.equal(failed.status, 'cached');
  assert.equal(failed.checkedAt, fresh.checkedAt);
  const retry = await readSharedMarketNews(store, fail, () => now + NEWS_RETRY_MS - 1);
  assert.equal(newsResponsePolicy(retry, now + NEWS_RETRY_MS - 1).news.status, 'cached');
  assert.equal(calls, 1);
  await readSharedMarketNews(store, fail, () => now + NEWS_RETRY_MS);
  assert.equal(calls, 2);
  assert.equal(newsResponsePolicy((await store.read()).lastGood, start + NEWS_MAX_STALE_MS + 1).news.status, 'unavailable');
});
test('first-time failure backoff prevents repeat publisher calls from other instances', async () => {
  const store = memoryStore(); let calls = 0;
  const fail = async () => { calls++; throw Error('network'); };
  assert.deepEqual(await readSharedMarketNews(store, fail, () => start), empty);
  assert.deepEqual(await readSharedMarketNews(store, fail, () => start + 1000), empty);
  assert.equal(calls, 1);
});
test('expired lease is recoverable; a concurrent reader does not fetch', async () => {
  const store = memoryStore(); await store.init();
  await store.claim(start, 'interrupted');
  let calls = 0; const load = async () => { calls++; return fresh; };
  assert.deepEqual(await readSharedMarketNews(store, load, () => start + 1), empty);
  assert.equal(calls, 0);
  assert.deepEqual(await readSharedMarketNews(store, load, () => start + NEWS_LEASE_MS), fresh);
  assert.equal(calls, 1);
});
