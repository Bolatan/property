/**
 * Rewrites known stock-photo URLs to route through this app's image
 * proxy (/img?src=...), so visitors' browsers never hit third-party
 * CDNs directly. Non-stock URLs are returned untouched.
 */
export function imgSrc(url: string): string {
  if (
    typeof window !== 'undefined' &&
    window.location.hostname === 'localhost'
  ) {
    // Keep direct URLs during local development for simpler debugging.
    return url;
  }
  try {
    const parsed = new URL(url);
    if (parsed.hostname === 'images.unsplash.com' || parsed.hostname === 'images.pexels.com') {
      return `/img?src=${encodeURIComponent(url)}`;
    }
    return url;
  } catch {
    return url;
  }
}
