// Extract only publisher-provided image URLs; never render remote HTML or proxy image bytes.
export type ImageSource = { hosts: readonly string[]; imageHosts?: readonly string[] };

const raster = /\.(?:jpe?g|png|webp|gif|avif)$/i;
const generic = /(?:^|[\W_])(?:logo|logos|placeholder|favicon|avatar|gravatar|default[-_]?image|default[-_]?photo|default[-_]?thumbnail|site[-_]?icon|no[-_]?image|no[-_]?photo|blank|spacer|pixel|tracking|advertisement)(?:$|[\W_])/i;

export function storyImageUrl(value: string, articleUrl: string, source: ImageSource): string | undefined {
  try {
    const url = new URL(value.trim(), articleUrl);
    const path = decodeURIComponent(url.pathname);
    const filename = path.split('/').pop() || '';
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        ![...source.hosts, ...(source.imageHosts ?? [])].includes(url.hostname) ||
        !raster.test(filename) || generic.test(filename) || url.href.length > 2048) return;
    url.hash = '';
    return url.href;
  } catch { return; }
}

function decodeAttribute(value: string): string {
  return value.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, entity => {
    const names: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>' };
    if (names[entity.toLowerCase()]) return names[entity.toLowerCase()];
    const n = entity[2]?.toLowerCase() === 'x' ? parseInt(entity.slice(3, -1), 16) : parseInt(entity.slice(2, -1), 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : entity;
  });
}

// Only inspect bounded img/meta tags, with quoted and unquoted HTML attributes.
// Remove comments and executable/style blocks before scanning. No DOM evaluation.
function tags(html: string, name: 'img' | 'meta'): Record<string, string>[] {
  const clean = html.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, '');
  const pattern = name === 'img'
    ? /<img\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi
    : /<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  return Array.from(clean.matchAll(pattern), match => {
    const attrs: Record<string, string> = Object.create(null);
    const attrPattern = /([^\s=<>/"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g;
    for (const attr of Array.from(match[0].matchAll(attrPattern))) {
      const key = attr[1].toLowerCase();
      if (!(key in attrs)) attrs[key] = decodeAttribute(attr[2] ?? attr[3] ?? attr[4] ?? '');
    }
    return attrs;
  });
}

export function embeddedStoryImage(html: string, articleUrl: string, source: ImageSource): string | undefined {
  const images = tags(html, 'img').filter(attrs => {
    const width = Number.parseInt(attrs.width ?? '', 10);
    const height = Number.parseInt(attrs.height ?? '', 10);
    return !(width > 0 && width < 100) && !(height > 0 && height < 100) &&
      !generic.test(attrs.class || '') && !generic.test(attrs.alt || '');
  });
  // WordPress featured images are preferable to images in the article body.
  images.sort((a, b) => Number(/wp-post-image|post-thumbnail/i.test(b.class || '')) -
    Number(/wp-post-image|post-thumbnail/i.test(a.class || '')));
  for (const attrs of images) {
    for (const candidate of [attrs['data-src'], attrs['data-lazy-src'], attrs.src]) {
      if (candidate) {
        const url = storyImageUrl(candidate, articleUrl, source);
        if (url) return url;
      }
    }
  }
}

export function articlePreviewImage(html: string, articleUrl: string, source: ImageSource): string | undefined {
  // Only accept metadata in a document head, not an ad or a related story in its body.
  const head = /<head\b[^>]*>([\s\S]*?)(?:<\/head\s*>|$)/i.exec(html)?.[1];
  if (!head) return;
  const meta = tags(head, 'meta');
  for (const key of ['og:image:secure_url', 'og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']) {
    for (const attrs of meta) {
      if ((attrs.property || attrs.name || '').toLowerCase() !== key || !attrs.content) continue;
      const url = storyImageUrl(attrs.content, articleUrl, source);
      if (url) return url;
    }
  }
}
