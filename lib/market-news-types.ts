export const NEWS_REFRESH_MS = 15 * 60 * 1000;
export const NEWS_RETRY_MS = 5 * 60 * 1000;
export const NEWS_MAX_STALE_MS = 24 * 60 * 60 * 1000;

export interface MarketArticle {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  imageUrl?: string;
}

export interface MarketNews {
  articles: MarketArticle[];
  checkedAt: string | null;
  status: 'fresh' | 'cached' | 'unavailable';
}
