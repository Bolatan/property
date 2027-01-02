import { NEWS_MAX_STALE_MS, NEWS_REFRESH_MS, NEWS_RETRY_MS, type MarketNews } from './market-news-types';

// Data Cache can return a stale result while regenerating. Preserve the source
// timestamp, label stale results honestly and never serve beyond the cutoff.
export function newsResponsePolicy(news: MarketNews, now = Date.now()) {
  const checked = news.checkedAt ? Date.parse(news.checkedAt) : NaN;
  const age = now - checked;
  if (!news.articles.length || !Number.isFinite(age) || age > NEWS_MAX_STALE_MS || news.status === 'unavailable') {
    return { news: { articles: [], checkedAt: null, status: 'unavailable' } as MarketNews, ttl: 0 };
  }
  const fresh = news.status === 'fresh' && age < NEWS_REFRESH_MS;
  const ttl = fresh ? Math.floor((NEWS_REFRESH_MS - Math.max(0, age)) / 1000)
    : Math.floor(Math.min(NEWS_RETRY_MS, NEWS_MAX_STALE_MS - age) / 1000);
  return { news: fresh ? news : { ...news, status: 'cached' as const }, ttl: Math.max(0, ttl) };
}
