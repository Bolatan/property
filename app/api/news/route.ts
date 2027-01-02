import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { getMarketNews } from '@/lib/market-news';
import { NEWS_REFRESH_MS } from '@/lib/market-news-types';
import { newsResponsePolicy } from '@/lib/news-cache-policy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// Persist successful refreshes across cold starts/instances. Failed refreshes
// must not replace the last successful result or extend its freshness.
const getSharedNews = unstable_cache(async () => {
  const news = await getMarketNews();
  if (news.status !== 'fresh') throw new Error('No new qualifying news');
  return news;
}, ['market-news-v2'], { revalidate: NEWS_REFRESH_MS / 1000 });

export async function GET() {
  let result;
  try { result = await getSharedNews(); } catch { result = await getMarketNews(); }
  let response = newsResponsePolicy(result);
  // If the shared stale value is past the six-hour cutoff, seek a live result.
  if (response.news.status === 'unavailable' && result.status !== 'unavailable') {
    response = newsResponsePolicy(await getMarketNews());
  }
  const { news, ttl } = response;
  return NextResponse.json(news, {
    status: news.status === 'unavailable' ? 503 : 200,
    headers: {
      'Cache-Control': ttl ? 'public, max-age=0, must-revalidate' : 'no-store',
      'Vercel-CDN-Cache-Control': ttl ? `public, s-maxage=${ttl}` : 'no-store',
    },
  });
}
