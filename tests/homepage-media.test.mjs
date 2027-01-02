import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const asset = path => new URL('../public' + path, import.meta.url);

test('hero uses three distinct local Lagos video/poster pairs', () => {
  const component = read('components/hero-video-slider.tsx');
  const videos = [...component.matchAll(/video:\s*'([^']+)'/g)].map(match => match[1]);
  const posters = [...component.matchAll(/poster:\s*'([^']+)'/g)].map(match => match[1]);
  assert.equal(videos.length, 3);
  assert.equal(new Set(videos).size, 3);
  assert.deepEqual(posters, videos.map(video => video.replace(/\.mp4$/, '.jpg')));
  for (const video of videos) {
    assert.match(video, /^\/hero\/lagos-[a-z]+\.mp4$/);
    assert.ok(statSync(asset(video)).size < 2_000_000, 'video is optimized for the homepage');
    assert.equal(readFileSync(asset(video)).subarray(4, 8).toString(), 'ftyp');
  }
  for (const poster of posters) assert.equal(readFileSync(asset(poster)).subarray(0, 2).toString('hex'), 'ffd8');
  for (const attr of ['autoPlay', 'muted', 'loop', 'playsInline']) assert.ok(component.includes(attr));
});


test('live insights preserve the three-card layout with story-specific images and neutral failure state', () => {
  const homepage = read('app/page.tsx');
  const sections = read('components/home-sections.tsx');
  const news = read('components/news-insights.tsx');
  assert.doesNotMatch(homepage, /const insights =/);
  assert.match(sections, /<NewsInsights \/>/);
  assert.match(news, /md:grid-cols-3/);
  assert.match(news, /articles.slice\(0, 3\)/);
  assert.match(news, /src=\{article.imageUrl\}/);
  assert.match(news, /onError=\{\(\) => setFailed\(true\)\}/);
  assert.match(news, /Image unavailable/);
  assert.doesNotMatch(news, /\/insights\/seyi|\/hero\/lagos|Images are illustrative/);
  assert.doesNotMatch(news, /Illustrative photo:|cropped for display|imageCredit|dangerouslySetInnerHTML/);
  assert.match(news, /href=\{article.url\}/);
  assert.match(news, /article.source/);
  assert.match(news, /article.publishedAt/);
});

test('news refresh shares server and CDN caches, respects checkedAt and retries', () => {
  const news = read('components/news-insights.tsx');
  assert.match(news, /fetch\('\/api\/news', \{ signal: current.signal/);
  assert.match(news, /IntersectionObserver/);
  assert.match(news, /Date.parse\(result.checkedAt\) \+ NEWS_REFRESH_MS/);
  assert.match(news, /Date.now\(\) \+ NEWS_RETRY_MS/);
  assert.match(news, /visibilitychange/);
  assert.match(news, /addEventListener\('focus'/);
  assert.match(news, /Refresh headlines/);
  assert.match(news, /Last successful check/);
  const api = read('app/api/news/route.ts');
  assert.match(api, /unstable_cache/);
  assert.match(api, /'Vercel-CDN-Cache-Control': ttl/);
  assert.match(api, /s-maxage=/);
  assert.match(api, /: 'no-store'/);
});
