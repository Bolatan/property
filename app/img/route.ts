import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Image proxy: streams remote stock photos through this app so browsers
 * fetch from the site's own domain rather than third-party CDNs that
 * may time out in some networks.
 */

const ALLOWED_HOSTS = new Set(['images.unsplash.com', 'images.pexels.com']);

export async function GET(req: NextRequest) {
  const src = req.nextUrl.searchParams.get('src');
  if (!src || src.length > 4096) {
    return NextResponse.json({ error: 'Missing or invalid src parameter.' }, { status: 400 });
  }

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return NextResponse.json({ error: 'Invalid src parameter.' }, { status: 400 });
  }

  if (url.protocol !== 'https:' || url.username || url.password || url.port || !ALLOWED_HOSTS.has(url.hostname)) {
    return NextResponse.json({ error: 'Host not allowed.' }, { status: 400 });
  }

  try {
    const upstream = await fetch(url.toString(), {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; OiKSite/1.0)' },
      signal: AbortSignal.timeout(15000),
      cache: 'force-cache',
      redirect: 'error',
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: 'Upstream image could not be fetched.' },
        { status: 502 }
      );
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'image/jpeg',
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        'Vercel-CDN-Cache-Control': 'public, s-maxage=604800, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    console.error('Image proxy failed', err);
    return NextResponse.json({ error: 'Image fetch failed.' }, { status: 502 });
  }
}
