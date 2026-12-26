import { NextResponse } from 'next/server';
import { getMarketNews } from '@/lib/market-news';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const news = await getMarketNews();
  return NextResponse.json(news, {
    status: news.status === 'unavailable' ? 503 : 200,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
      'Vercel-CDN-Cache-Control': 'no-store',
    },
  });
}
