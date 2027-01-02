import { SaxesParser } from 'saxes';
import { publisherFetch } from './publisher-fetch';
import { articlePreviewImage, embeddedStoryImage, storyImageUrl } from './market-news-images';
import { NEWS_MAX_STALE_MS, NEWS_REFRESH_MS, NEWS_RETRY_MS, type MarketArticle, type MarketNews } from './market-news-types';

export type FeedSource = { name: string; url: string; hosts: readonly string[]; imageHosts?: readonly string[] };

// Direct publisher RSS feeds only. No aggregator restricted to personal use.
export const MARKET_FEEDS: readonly FeedSource[] = [
  { name: 'Housing TV Africa', url: 'https://www.housingtvafrica.com/housing-news/feed/', hosts: ['www.housingtvafrica.com', 'housingtvafrica.com'] },
  { name: 'The Punch', url: 'https://rss.punchng.com/v1/category/latest_news', hosts: ['punchng.com', 'www.punchng.com'], imageHosts: ['cdn.punchng.com'] },
  { name: 'Nairametrics', url: 'https://nairametrics.com/feed/', hosts: ['nairametrics.com', 'www.nairametrics.com'], imageHosts: ['cdn.nairametrics.com'] },
  { name: 'BusinessDay', url: 'https://businessday.ng/feed/', hosts: ['businessday.ng', 'www.businessday.ng'], imageHosts: ['cdn.businessday.ng'] },
  { name: 'Nairametrics', url: 'https://nairametrics.com/category/real-estate-and-construction/feed/', hosts: ['nairametrics.com', 'www.nairametrics.com'], imageHosts: ['cdn.nairametrics.com'] },
  { name: 'Vanguard', url: 'https://www.vanguardngr.com/category/homes-property/feed/', hosts: ['www.vanguardngr.com', 'vanguardngr.com'], imageHosts: ['cdn.vanguardngr.com'] },
];

const MAX_FEED_BYTES = 512_000;
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 6500;
const MAX_FEED_REDIRECTS = 2;
const TOPIC = /\b(?:real[\s-]+estate|housing|(?:construction|development|delivery|building)\s+(?:of\s+)?(?:\d[\d,]*\s+)?(?:houses|homes|housing\s+units)|(?:new|affordable|student)\s+(?:hostels?|accommodation)|(?:buy(?:ing)?|sell(?:ing)?|rent(?:ing)?|furnish(?:ing)?|build(?:ing)?|affordable)\b.{0,60}\bapartments?|apartments?\s+(?:for sale|for rent|prices?|costs?|market|development)|homes?\s+(?:priced|prices?|sales|for sale|ownership)|mortgages?|home[\s-]?ownership|property\s+(?:market|prices?|development|developers?|investment|sector|sales|rental|tax|rights|firms?|industry|regulation)|land\s+(?:titles?|ownership|allocation|registry|registration|acquisition)|tenancy|landlords?|tenants?|rent(?:al)?\s+(?:market|housing|prices?|costs?|increases?)|residential\s+(?:estate|development|property)|estate\s+developers?|building\s+permits?)\b/i;
const LOCAL = /\b(?:Nigeria(?:n|ns)?|Abia|Adamawa|Akwa Ibom|Anambra|Bauchi|Bayelsa|Benue|Borno|Cross River|Delta State|Ebonyi|Edo|Ekiti|Enugu|Gombe|Imo|Jigawa|Kaduna|Kano|Katsina|Kebbi|Kogi|Kwara|Lagos|Nasarawa|Niger State|Ogun|Ondo|Osun|Oyo|Plateau State|Rivers State|Sokoto|Taraba|Yobe|Zamfara|Abuja|FCT|Ibadan|Abeokuta|Lekki|Ikoyi|Ajah|Port Harcourt|Federal Housing Authority|Federal Mortgage Bank)\b/i;
const FOREIGN = /\b(?:Egypt|Ghana|Kenya|South Africa|Morocco|Saudi Arabia|Makkah|Dubai|United Arab Emirates|London|United Kingdom|United States|Malaysia|Canada|Australia|China|India)\b/i;

type RawField = 'title' | 'link' | 'pubDate' | 'description' | 'content:encoded';
type RawItem = Partial<Record<RawField, string>> & { media: string[]; thumbnails: string[] };

function plainText(value = ''): string {
  // XML entities are decoded by saxes. Remove HTML from CDATA/escaped markup,
  // then decode common HTML entities; React renders all output as text.
  return value.replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|quot|apos|lt|gt|ndash|mdash|lsquo|rsquo|ldquo|rdquo|#\d+|#x[\da-f]+);/gi, entity => {
      const named: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&ndash;': '–', '&mdash;': '—', '&lsquo;': '‘', '&rsquo;': '’', '&ldquo;': '“', '&rdquo;': '”' };
      if (named[entity]) return named[entity];
      if (entity.startsWith('&#')) {
        const n = entity[2].toLowerCase() === 'x' ? parseInt(entity.slice(3, -1), 16) : parseInt(entity.slice(2, -1), 10);
        if (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff)) return String.fromCodePoint(n);
      }
      return entity;
    }).replace(/\s+/g, ' ').trim();
}

function canonicalArticleUrl(value: string, source: FeedSource): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !source.hosts.includes(url.hostname) || url.pathname === '/') return null;
    url.hash = '';
    for (const key of Array.from(url.searchParams.keys())) if (/^utm_|^(?:fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    return url.toString();
  } catch { return null; }
}

function normalize(item: RawItem, source: FeedSource, now: number): MarketArticle | null {
  const title = plainText(item.title);
  if (!title || title.length > 300 || !TOPIC.test(title)) return null;
  const description = plainText((item.description ?? '').slice(0, 5000));
  if (!LOCAL.test(title + ' ' + description) || (FOREIGN.test(title) && !LOCAL.test(title))) return null;
  const timestamp = Date.parse(item.pubDate ?? '');
  if (!Number.isFinite(timestamp) || timestamp > now + 5 * 60 * 1000 || timestamp < now - MAX_AGE_MS) return null;
  const url = canonicalArticleUrl(item.link ?? '', source);
  if (!url) return null;
  const imageUrl = item.media.map(candidate => storyImageUrl(candidate, url, source)).find(Boolean)
    || embeddedStoryImage(item.description || '', url, source)
    || embeddedStoryImage(item['content:encoded'] || '', url, source)
    || item.thumbnails.map(candidate => storyImageUrl(candidate, url, source)).find(Boolean);
  return { title, url, source: source.name, publishedAt: new Date(timestamp).toISOString(), ...(imageUrl ? { imageUrl } : {}) };
}

export function parseMarketFeed(xml: string, source: FeedSource, now = Date.now()): MarketArticle[] {
  if (Buffer.byteLength(xml, 'utf8') > MAX_FEED_BYTES) throw new Error('RSS feed too large');
  const parser = new SaxesParser({ xmlns: false });
  let depth = 0;
  let root = '';
  let itemDepth = 0;
  let current: RawItem | null = null;
  let field: RawField | null = null;
  const results: MarketArticle[] = [];
  parser.on('doctype', () => { throw new Error('RSS DTDs are not permitted'); });
  parser.on('error', error => { throw error; });
  parser.on('opentag', tag => {
    depth++;
    if (depth === 1) root = tag.name;
    if (root !== 'rss') return;
    if (tag.name === 'item' && depth === 3) { current = { media: [], thumbnails: [] }; itemDepth = depth; }
    else if (current && depth === itemDepth + 1) {
      field = (['title', 'link', 'pubDate', 'description', 'content:encoded'].includes(tag.name) ? tag.name : null) as RawField | null;
    }
    if (current && depth > itemDepth && !field) {
      const attrs = tag.attributes;
      const isImage = /^image\//i.test(attrs.type || '') || attrs.medium === 'image';
      const width = Number(attrs.width), height = Number(attrs.height);
      const usableSize = !(width > 0 && width < 100) && !(height > 0 && height < 100);
      if (attrs.url && usableSize) {
        if (tag.name === 'media:thumbnail' && current.thumbnails.length < 20) current.thumbnails.push(attrs.url);
        if ((tag.name === 'media:content' && (isImage || (!attrs.type && !attrs.medium))) ||
            (tag.name === 'enclosure' && isImage)) {
          if (current.media.length < 20) current.media.push(attrs.url);
        }
      }
    }
  });
  const append = (value: string) => {
    if (current && field) current[field] = ((current[field] ?? '') + value).slice(0, field === 'content:encoded' || field === 'description' ? 48000 : 6000);
  };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', tag => {
    if (current && depth === itemDepth + 1) field = null;
    if (current && depth === itemDepth && tag.name === 'item') {
      const article = normalize(current, source, now);
      if (article) results.push(article);
      current = null; field = null;
    }
    depth--;
  });
  parser.write(xml).close();
  if (root !== 'rss') throw new Error('Expected an RSS document');
  return results;
}

function titleKey(title: string): string {
  return title.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function selectMarketArticles(articles: MarketArticle[]): MarketArticle[] {
  const sorted = articles.slice().sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.url.localeCompare(b.url));
  const urls = new Set<string>();
  const titles = new Set<string>();
  const result: MarketArticle[] = [];
  for (const article of sorted) {
    const k = titleKey(article.title);
    if (urls.has(article.url) || titles.has(k)) continue;
    urls.add(article.url); titles.add(k); result.push(article);
    if (result.length === 3) break;
  }
  return result;
}

export async function fetchMarketFeed(source: FeedSource, now: number, request: typeof fetch = publisherFetch): Promise<MarketArticle[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const allowedHosts = new Set([new URL(source.url).hostname, ...source.hosts]);
    let url = new URL(source.url);
    let response: Response;
    for (let redirects = 0; ; redirects++) {
      if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowedHosts.has(url.hostname)) {
        throw new Error('Unapproved RSS redirect');
      }
      response = await request(url.toString(), {
        signal: controller.signal, cache: 'no-store', redirect: 'manual',
        headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': 'OiK-Investment-NewsReader/1.0' },
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get('location');
      void response.body?.cancel().catch(() => {});
      if (!location || redirects >= MAX_FEED_REDIRECTS) throw new Error('RSS redirect limit or missing location');
      url = new URL(location, url);
    }
    if (!response.ok) { void response.body?.cancel().catch(() => {}); throw new Error('RSS HTTP ' + response.status); }
    if (!response.body) throw new Error('RSS missing response body');
    if (Number(response.headers.get('content-length')) > MAX_FEED_BYTES) {
      void response.body.cancel().catch(() => {}); throw new Error('RSS feed too large');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let size = 0;
    let xml = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_FEED_BYTES) { controller.abort(); throw new Error('RSS feed too large'); }
        xml += decoder.decode(value, { stream: true });
      }
      xml += decoder.decode();
    } finally { void reader.cancel().catch(() => {}); reader.releaseLock(); }
    return parseMarketFeed(xml, source, now);
  } finally { clearTimeout(timer); }
}

// Only look up missing images for the three selected stories, not every feed entry.
export async function fetchStoryPreview(article: MarketArticle, source: FeedSource, request: typeof fetch = publisherFetch): Promise<string | undefined> {
  const url = canonicalArticleUrl(article.url, source);
  if (!url) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await request(url, {
      signal: controller.signal, cache: 'no-store', redirect: 'error',
      headers: { Accept: 'text/html', 'User-Agent': 'OiK-Investment-NewsReader/1.0' },
    });
    if (!response.ok || !response.body || !/^text\/html\b/i.test(response.headers.get('content-type') || '')) return;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = '', size = 0;
    try {
      while (size < 256_000) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value.subarray(0, 256_000 - size);
        size += chunk.byteLength;
        html += decoder.decode(chunk, { stream: true });
        if (/<\/head\s*>/i.test(html)) break;
      }
      html += decoder.decode();
      return articlePreviewImage(html, url, source);
    } finally {
      void reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  } catch { return; } finally { clearTimeout(timer); }
}

export async function enrichMarketArticles(articles: MarketArticle[], sources: readonly FeedSource[] = MARKET_FEEDS): Promise<MarketArticle[]> {
  return Promise.all(articles.map(async article => {
    if (article.imageUrl) return article;
    const source = sources.find(feed => feed.name === article.source);
    const imageUrl = source ? await fetchStoryPreview(article, source) : undefined;
    return imageUrl ? { ...article, imageUrl } : article;
  }));
}

// Single-flight cache per server instance; the public API additionally shares successful results.
// Never mark old cached articles as newly published or invent fallback news.
export function createMarketNewsLoader(
  sources: readonly FeedSource[] = MARKET_FEEDS,
  readFeed = fetchMarketFeed,
  clock = Date.now,
  enrich = enrichMarketArticles,
) {
  let lastGood: MarketNews | null = null;
  let checked: MarketNews | null = null;
  let nextAttempt = 0;
  let pending: Promise<MarketNews> | null = null;
  return async function load(): Promise<MarketNews> {
    const now = clock();
    if (checked && now < nextAttempt) return checked;
    if (pending) return pending;
    pending = (async () => {
      const outcomes = await Promise.allSettled(sources.map(source => readFeed(source, now)));
      const failed = outcomes.flatMap((outcome, index) => outcome.status === 'rejected'
        ? [{ host: new URL(sources[index].url).hostname, reason: String(outcome.reason instanceof Error ? outcome.reason.message : outcome.reason).slice(0, 180) }]
        : []);
      if (failed.length) console.warn('Market news: RSS feeds unavailable', failed);
      if (outcomes.every(outcome => outcome.status === 'rejected')) console.warn('Market news: every publisher request failed');
      const articles = selectMarketArticles(outcomes.flatMap(outcome => outcome.status === 'fulfilled' ? outcome.value : []));
      if (articles.length) {
        const enriched = await enrich(articles, sources).catch(() => articles);
        checked = { articles: enriched, checkedAt: new Date(now).toISOString(), status: 'fresh' };
        lastGood = checked;
        nextAttempt = now + NEWS_REFRESH_MS;
      } else {
        checked = lastGood && now - Date.parse(lastGood.checkedAt!) <= NEWS_MAX_STALE_MS
          ? { ...lastGood, status: 'cached' }
          : { articles: [], checkedAt: null, status: 'unavailable' };
        nextAttempt = now + NEWS_RETRY_MS;
      }
      return checked;
    })().finally(() => { pending = null; });
    return pending;
  };
}

export const getMarketNews = createMarketNewsLoader();
