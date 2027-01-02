'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ImageOff, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { NEWS_MAX_STALE_MS, NEWS_REFRESH_MS, NEWS_RETRY_MS, type MarketNews, type MarketArticle } from '@/lib/market-news-types';

const formatDate = (value: string) => new Intl.DateTimeFormat('en-NG', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos',
}).format(new Date(value));

const formatCheckTime = (value: string) => new Intl.DateTimeFormat('en-NG', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Lagos',
}).format(new Date(value));

function StoryImage({ article }: { article: MarketArticle }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="aspect-[16/10] overflow-hidden bg-muted">
      {article.imageUrl && !failed ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={article.imageUrl} alt="" className="h-full w-full object-cover motion-image" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
          <ImageOff className="h-8 w-8" aria-hidden="true" />
          <span>Image unavailable</span>
        </div>
      )}
    </div>
  );
}

export default function NewsInsights() {
  const [news, setNews] = useState<MarketNews | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const refreshRef = useRef<() => void>(() => {});

  useEffect(() => {
    let controller: AbortController | null = null;
    let nextRefreshAt = 0;
    let disposed = false;
    let inView = false;
    async function refresh() {
      if (controller || document.visibilityState === 'hidden') return;
      nextRefreshAt = Date.now() + NEWS_REFRESH_MS;
      setRefreshing(true);
      const current = new AbortController();
      controller = current;
      const timeout = window.setTimeout(() => current.abort(), 15_000);
      try {
        const response = await fetch('/api/news', { signal: current.signal });
        if (!response.ok) throw new Error('News temporarily unavailable');
        const result = await response.json() as MarketNews;
        // Use the server's actual check time, not the browser request time.
        // This avoids waiting another full refresh interval for a near-expiry response.
        nextRefreshAt = result.status === 'fresh' && result.checkedAt
          ? Math.max(Date.now() + NEWS_RETRY_MS, Date.parse(result.checkedAt) + NEWS_REFRESH_MS + 1000)
          : Date.now() + NEWS_RETRY_MS;
        if (!disposed) setNews(result);
      } catch {
        nextRefreshAt = Date.now() + NEWS_RETRY_MS;
        if (!disposed) setNews(previous => previous?.checkedAt && previous.articles.length &&
          Date.now() - Date.parse(previous.checkedAt) <= NEWS_MAX_STALE_MS
          ? { ...previous, status: 'cached' }
          : { articles: [], checkedAt: null, status: 'unavailable' });
      } finally {
        window.clearTimeout(timeout);
        controller = null;
        if (!disposed) setRefreshing(false);
      }
    }
    const onVisible = () => {
      if (inView && document.visibilityState === 'visible' && Date.now() >= nextRefreshAt) void refresh();
    };
    refreshRef.current = () => void refresh();
    const section = document.getElementById('insights');
    const observer = typeof IntersectionObserver !== 'undefined' && section
      ? new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) onVisible(); }, { rootMargin: '320px' })
      : null;
    if (observer && section) observer.observe(section);
    else { inView = true; onVisible(); }
    const interval = window.setInterval(onVisible, 60_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      disposed = true;
      controller?.abort();
      observer?.disconnect();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      refreshRef.current = () => {};
    };
  }, []);

  return (
    <section id="insights" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8" aria-labelledby="market-news-title">
      <div className="animate-fade-up mb-12 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">Latest from the market</p>
        <h2 id="market-news-title" className="mt-3 font-display text-4xl font-medium sm:text-5xl">News &amp; Insights</h2>
        <p className="mt-4 text-sm text-muted-foreground">Nigerian real estate, housing and mortgage headlines.</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          {news?.checkedAt && <p role="status">Last successful check: <time dateTime={news.checkedAt}>{formatCheckTime(news.checkedAt)} WAT</time></p>}
          <button type="button" onClick={() => refreshRef.current()} disabled={refreshing} aria-busy={refreshing} className="inline-flex items-center gap-2 rounded-sm border border-input bg-card px-3 py-2 font-medium text-primary hover:bg-brand-surface disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Checking headlines…' : 'Refresh headlines'}
          </button>
        </div>
      </div>
      {!news ? (
        <>
          <p role="status" className="sr-only">Loading news headlines</p>
          <div className="grid gap-8 md:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map(i => <div key={i} className="overflow-hidden rounded-sm border border-border bg-card motion-safe:animate-pulse">
              <div className="aspect-[16/10] bg-muted" />
              <div className="space-y-3 p-6"><div className="h-3 w-1/3 bg-muted" /><div className="h-5 w-full bg-muted" /><div className="h-5 w-3/4 bg-muted" /></div>
            </div>)}
          </div>
        </>
      ) : news.articles.length ? (
        <>
          <div className="grid gap-8 md:grid-cols-3">
            {news.articles.slice(0, 3).map((article, i) => (
              <article key={article.url} className={`animate-fade-up reveal-delay-${i + 1} group overflow-hidden rounded-sm border border-border bg-card transition-colors hover:border-accent`}>
                <a href={article.url} target="_blank" rel="noopener noreferrer" className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                  <StoryImage key={article.imageUrl || article.url} article={article} />
                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="font-semibold uppercase tracking-wider text-accent">{article.source}</span>
                      <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
                    </div>
                    <h3 className="mt-3 font-display text-xl font-medium leading-snug">{article.title}</h3>
                    <span className="mt-auto flex items-center gap-2 pt-5 text-sm font-medium text-primary">Read article <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></span>
                  </div>
                </a>
              </article>
            ))}
          </div>
          {news.status === 'cached' && <p role="status" className="mt-4 text-center text-sm text-muted-foreground">Showing saved headlines from the last successful check while feeds reconnect.</p>}
          {news.articles.length < 3 && <p className="mt-4 text-center text-sm text-muted-foreground">Only {news.articles.length} recent matching {news.articles.length === 1 ? 'story is' : 'stories are'} currently available.</p>}
        </>
      ) : (
        <div role="status" className="rounded-sm border border-border bg-card p-8 text-center">
          <p className="text-muted-foreground">Live headlines are temporarily unavailable. Please check back shortly.</p>
          <Link href="/blog" className="mt-4 inline-flex items-center gap-2 font-medium text-primary underline underline-offset-4">Browse OiK insights</Link>
        </div>
      )}
    </section>
  );
}
