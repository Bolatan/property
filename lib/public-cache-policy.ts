// Seconds. ISR/Data Cache revalidate on demand; no additional cron jobs.
export const PUBLIC_CACHE = {
  home: 900, catalogue: 600, locations: 1800, blog: 3600,
} as const;
export const PROPERTY_CACHE_TAG = 'public-properties-v1';
export const BLOG_CACHE_TAG = 'public-blog-v1';
export const PROPERTY_PAGE_SIZE = 12;

export function readCataloguePage(value: unknown) {
  if (typeof value !== 'string' || !/^\d{1,7}$/.test(value)) return 1;
  return Math.max(1, Number(value));
}
export function cataloguePage<T>(rows: readonly T[], requestedPage: number) {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PROPERTY_PAGE_SIZE));
  const page = Math.max(1, Math.min(requestedPage, pages));
  return { total, pages, page, rows: rows.slice((page - 1) * PROPERTY_PAGE_SIZE, page * PROPERTY_PAGE_SIZE) };
}
