import { randomUUID } from 'node:crypto';
import { NEWS_REFRESH_MS, NEWS_RETRY_MS, type MarketNews } from './market-news-types';

export const NEWS_CACHE_ID = 'market-news-v3';
export const NEWS_LEASE_MS = 30_000;
export interface NewsCacheState {
  _id: string;
  nextAttemptAt: number;
  leaseUntil: number;
  leaseToken?: string;
  lastGood?: MarketNews;
}
export interface NewsCacheStore {
  read(): Promise<NewsCacheState | null>;
  init(): Promise<void>;
  claim(now: number, token: string): Promise<boolean>;
  finish(token: string, nextAttemptAt: number, snapshot?: MarketNews): Promise<void>;
}
const emptyNews = (): MarketNews => ({ articles: [], checkedAt: null, status: 'unavailable' });

// The single MongoDB row makes refresh and failure backoff global across
// serverless instances. An expired lease is recoverable after a crash.
// Never replace a nonempty last-good snapshot with an outage response.
export async function readSharedMarketNews(
  store: NewsCacheStore,
  load: () => Promise<MarketNews>,
  clock = Date.now,
  makeToken = randomUUID,
): Promise<MarketNews> {
  let state = await store.read();
  if (!state) { await store.init(); state = await store.read(); }
  const now = clock();
  if (!state) throw new Error('News cache initialization failed');
  const snapshot = (): MarketNews => state?.lastGood ?? emptyNews();
  if (state.nextAttemptAt > now || state.leaseUntil > now) return snapshot();
  const token = makeToken();
  if (!await store.claim(now, token)) {
    state = await store.read();
    return snapshot();
  }
  let result: MarketNews;
  try { result = await load(); } catch { result = emptyNews(); }
  if (result.status === 'fresh' && result.articles.length && result.checkedAt && Number.isFinite(Date.parse(result.checkedAt))) {
    const next = Math.max(clock() + 1000, Date.parse(result.checkedAt) + NEWS_REFRESH_MS);
    await store.finish(token, next, result);
    return result;
  }
  await store.finish(token, clock() + NEWS_RETRY_MS);
  // A previous deployment/instance may have a valid snapshot even when this
  // instance's in-memory loader has never succeeded.
  return state.lastGood ? { ...state.lastGood, status: 'cached' } : result;
}
