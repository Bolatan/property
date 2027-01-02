import { NextResponse } from 'next/server';
import { getMarketNews } from '@/lib/market-news';
import { getSharedMarketNews } from '@/lib/market-news-store';
import { NEWS_RETRY_MS } from '@/lib/market-news-types';
import { newsResponsePolicy } from '@/lib/news-cache-policy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  // MongoDB provides the cross-instance snapshot and lease, rather than
  // wrapping network work in Next's Data Cache. The CDN still shields the
  // endpoint for the remaining successful refresh interval.
  let result;
  try { result = await getSharedMarketNews(); }
  catch (error) {
    console.warn('Market news: shared snapshot unavailable', error instanceof Error ? error.name : 'unknown');
    result = await getMarketNews();
  }
  const { news, ttl } = newsResponsePolicy(result);
  return NextResponse.json(news, {
    status: news.status === 'unavailable' ? 503 : 200,
    headers: {
      'Cache-Control': ttl ? 'public, max-age=0, must-revalidate' : 'no-store',
      'Vercel-CDN-Cache-Control': ttl ? `public, s-maxage=${ttl}` : 'no-store',
      ...(news.status === 'unavailable' ? { 'Retry-After': String(NEWS_RETRY_MS / 1000) } : {}),
    },
  });
}
