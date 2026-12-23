import { NextResponse } from 'next/server';
import { getMarketNews } from '@/lib/market-news';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const news = await getMarketNews();
  return NextResponse.json(news, {
    status: news.status === 'unavailable' ? 503 : 200,
    headers: {
      'Cache-Control': news.status === 'fresh'
        ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=600'
        : 'no-store',
    },
  });
}
