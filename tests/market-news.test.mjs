import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKET_FEEDS, parseMarketFeed, selectMarketArticles, fetchMarketFeed, fetchStoryPreview, createMarketNewsLoader } from '../lib/market-news.ts';
import { NEWS_REFRESH_MS, NEWS_MAX_STALE_MS, NEWS_RETRY_MS } from '../lib/market-news-types.ts';

const now = Date.parse('2026-12-23T12:00:00Z');
const source = MARKET_FEEDS[0];
const base = 'https://www.housingtvafrica.com/';
const item = (title, slug, date = new Date(now - 60000).toUTCString(), description = '', url = base + slug) =>
  '<item><title>' + title + '</title><link>' + url + '</link><pubDate>' + date + '</pubDate><description>' + description + '</description></item>';
const rss = (...items) => '<?xml version="1.0"?><rss version="2.0"><channel>' + items.join('') + '</channel></rss>';

test('filters RSS articles by topic, geography, freshness and publisher link', () => {
  const xml = rss(
    item('Lagos housing &amp; mortgage plan', 'lagos', undefined, '', base + 'lagos?utm_source=rss&amp;id=2#section'),
    item('<![CDATA[<b>New housing scheme</b>]]>', 'scheme', undefined, 'The government of Oyo announced it'),
    item('Nigeria football news', 'sports'),
    item('Ghana housing scheme', 'foreign', undefined, 'Nigeria has other plans'),
    item('Housing in London', 'london'),
    item('Lagos housing plan', 'stale', '2026-08-01T00:00:00Z'),
    item('Lagos housing plan', 'future', '2027-01-01T00:00:00Z'),
    item('Lagos housing plan', 'bad-date', 'unknown'),
    item('Lagos housing plan', 'bad-url', undefined, '', 'javascript:alert(1)'),
    item('Lagos housing plan', 'foreign-url', undefined, '', 'https://evil.example/news'),
    item('Lagos housing plan', 'http-url', undefined, '', 'http://www.housingtvafrica.com/news'),
  );
  const result = parseMarketFeed(xml, source, now);
  assert.deepEqual(result.map(a => a.title), ['Lagos housing & mortgage plan', 'New housing scheme']);
  assert.equal(result[0].url, base + 'lagos?id=2');
  assert.equal(result[0].source, source.name);
  assert.equal(result[0].publishedAt, '2026-12-23T11:59:00.000Z');
  assert.equal('description' in result[1], false);
});

test('rejects malformed XML, non-RSS, DTDs and oversized feeds', () => {
  for (const xml of ['<rss><channel>', '<html></html>', '<!DOCTYPE rss [<!ENTITY e SYSTEM "file:///etc/passwd">]><rss>&e;</rss>', 'x'.repeat(512001)]) {
    assert.throws(() => parseMarketFeed(xml, source, now));
  }
});

test('deduplicates URLs and normalized headlines, selects newest three', () => {
  const make = (title, slug, mins) => ({ title, url: base + slug, source: source.name, publishedAt: new Date(now - mins * 60000).toISOString() });
  const articles = [make('Lagos housing plan!', 'old-duplicate', 5), make('Lagos Housing Plan', 'one', 1),
    make('Different headline', 'one', 6), make('Abuja housing', 'two', 2), make('Oyo mortgage', 'three', 3), make('Kano housing', 'four', 4)];
  assert.deepEqual(selectMarketArticles(articles).map(a => a.url), [base + 'one', base + 'two', base + 'three']);
});

test('fetch validates status, byte limit, and uses fixed source and manual redirects', async () => {
  const result = await fetchMarketFeed(source, now, async (url, init) => {
    assert.equal(url, source.url);
    assert.equal(init.redirect, 'manual');
    assert.equal(init.cache, 'no-store');
    assert.ok(init.signal);
    return new Response(rss(item('Lagos housing scheme', 'news')));
  });
  assert.equal(result.length, 1);
  await assert.rejects(fetchMarketFeed(source, now, async () => new Response('Forbidden', { status: 403 })));
  await assert.rejects(fetchMarketFeed(source, now, async () => new Response('x'.repeat(512001))));
});

test('loader isolates feed failures, coalesces requests, caches and expires old headlines', async () => {
  let time = now;
  let calls = 0;
  let fail = false;
  const loader = createMarketNewsLoader(MARKET_FEEDS.slice(0, 2), async feed => {
    calls++;
    if (fail || feed !== source) throw new Error('network unavailable');
    return parseMarketFeed(rss(item('Lagos housing scheme', 'news')), source, now);
  }, () => time, async articles => articles);
  const [first, second] = await Promise.all([loader(), loader()]);
  assert.equal(first.status, 'fresh');
  assert.deepEqual(first, second);
  assert.equal(calls, 2);
  time += NEWS_REFRESH_MS - 1;
  assert.deepEqual(await loader(), first);
  assert.equal(calls, 2);
  time += 1;
  fail = true;
  const cached = await loader();
  assert.equal(cached.status, 'cached');
  assert.equal(cached.checkedAt, first.checkedAt);
  assert.deepEqual(cached.articles, first.articles);
  assert.equal(calls, 4);
  time = now + NEWS_MAX_STALE_MS + 1;
  assert.deepEqual(await loader(), { status: 'unavailable', articles: [], checkedAt: null });
});

test('RSS image extraction supports media, enclosure, embedded HTML and content fields', () => {
  const media = item('Lagos housing one', 'one').replace('</item>', '<media:group><media:content url="' + base + 'one.webp" type="image/webp" /></media:group></item>');
  const enclosure = item('Lagos housing two', 'two').replace('</item>', '<enclosure url="' + base + 'two.jpg" type="image/jpeg"/></item>');
  const embedded = item('Lagos housing three', 'three', undefined, '<![CDATA[<p><img src="/three.jpg" class="wp-post-image"></p>]]>');
  const content = item('Lagos housing four', 'four').replace('</item>', '<content:encoded><![CDATA[<img src="/four.png">]]></content:encoded></item>');
  const thumb = item('Lagos housing five', 'five').replace('</item>', '<media:thumbnail url="' + base + 'five.jpg"/></item>');
  assert.deepEqual(parseMarketFeed(rss(media, enclosure, embedded, content, thumb), source, now).map(a => a.imageUrl),
    ['one.webp', 'two.jpg', 'three.jpg', 'four.png', 'five.jpg'].map(path => base + path));
});

test('unsafe, generic, non-image, and tiny RSS images do not become story images', () => {
  const invalid = [
    '<enclosure url="' + base + 'publisher-logo.png" type="image/png"/>',
    '<media:content url="' + base + 'movie.mp4" type="video/mp4"/>',
    '<media:thumbnail url="https://evil.example/a.jpg"/>',
    '<media:thumbnail url="http://www.housingtvafrica.com/a.jpg"/>',
    '<media:thumbnail url="' + base + 'beacon.png" width="1" height="1"/>',
    '<media:thumbnail url="' + base + 'vector.svg"/>',
  ].join('');
  const xml = rss(item('Lagos housing one', 'one', undefined, '<![CDATA[<img src="javascript:alert(1)"><img src="data:image/png;base64,AAA"><img src="/placeholder.png">]]>').replace('</item>', invalid + '</item>'));
  assert.equal(parseMarketFeed(xml, source, now)[0].imageUrl, undefined);
});

test('publisher preview metadata is read only from the approved article head', async () => {
  const punch = MARKET_FEEDS[1];
  const article = { title: 'Oyo housing fund', url: 'https://punchng.com/oyo-housing-fund/', source: punch.name, publishedAt: new Date(now).toISOString() };
  const html = '<html><head><!-- <meta property="og:image" content="https://cdn.punchng.com/fake.jpg"> --><meta property="og:image" content="https://cdn.punchng.com/punch-logo.png"><meta content=\'https://cdn.punchng.com/story.webp?size=1200&amp;crop=1\' property="og:image"><script>var a = \'<meta property="og:image:secure_url" content="https://cdn.punchng.com/advert.jpg">\'</script></head><body><meta property="og:image:secure_url" content="https://cdn.punchng.com/incorrect.jpg"></body></html>';
  const result = await fetchStoryPreview(article, punch, async (url, init) => {
    assert.equal(url, article.url);
    assert.equal(init.redirect, 'error');
    assert.ok(init.signal);
    return new Response(html, { headers: { 'content-type': 'text/html; charset=UTF-8' } });
  });
  assert.equal(result, 'https://cdn.punchng.com/story.webp?size=1200&crop=1');
  assert.equal(await fetchStoryPreview({ ...article, url: 'https://evil.example/story' }, punch, async () => { assert.fail('unapproved URL fetched'); }), undefined);
  assert.equal(await fetchStoryPreview(article, punch, async () => { throw Error('network'); }), undefined);
  assert.equal(await fetchStoryPreview(article, punch, async () => new Response('<html><head><meta property="og:image" content="https://evil.example/a.jpg"></head></html>', { headers: { 'content-type': 'text/html' } })), undefined);
});

test('loader enriches only three selected headlines and preserves results when enrichment fails', async () => {
  const inputs = Array.from({ length: 4 }, (_, i) => ({ title: 'Lagos housing ' + i, url: base + i, source: source.name, publishedAt: new Date(now - i * 1000).toISOString() }));
  const loader = createMarketNewsLoader([source], async () => inputs, () => now, async articles => {
    assert.equal(articles.length, 3);
    return articles.map(article => ({ ...article, imageUrl: article.url + '.jpg' }));
  });
  assert.equal((await loader()).articles[0].imageUrl, base + '0.jpg');
  const failure = createMarketNewsLoader([source], async () => inputs, () => now, async () => { throw Error('metadata unavailable'); });
  assert.equal((await failure()).articles.length, 3);
});


test('property-specific publisher feed recognises apartment and home pricing headlines without accepting unrelated news', () => {
  const targeted = MARKET_FEEDS.find(feed => feed.url.includes('/real-estate-and-construction/feed/'));
  assert.ok(targeted);
  const url = 'https://nairametrics.com/';
  const article = (title, slug) => item(title, slug, undefined, '', url + slug);
  const matches = parseMarketFeed(rss(
    article('How much it costs to furnish a 2-bedroom apartment in Lagos', 'furnish'),
    article('Lagos has over 750 homes priced above $1 million in pipeline – Report', 'pricing'),
    article('Lagos rent increases in 2026', 'rent'),
    article('Lagos football news', 'sport'),
    article('Police arrest suspects in Lagos apartment', 'crime'),
    article('How much it costs to furnish an apartment in London', 'foreign')
  ), targeted, now);
  assert.deepEqual(matches.map(article => article.url), ['furnish', 'pricing', 'rent'].map(slug => url + slug));
});

test('RSS follows limited same-publisher HTTPS redirects and rejects unsafe destinations before fetching', async () => {
  const requests = [];
  const redirected = 'https://housingtvafrica.com/housing-news/feed/';
  const articles = await fetchMarketFeed(source, now, async url => {
    requests.push(url);
    return requests.length === 1 ? new Response(null, { status: 301, headers: { location: redirected } }) : new Response(rss(item('Lagos housing', 'news')));
  });
  assert.deepEqual(requests, [source.url, redirected]);
  assert.equal(articles.length, 1);
  for (const location of ['https://evil.example/feed', 'http://housingtvafrica.com/feed', 'https://housingtvafrica.com:8080/feed', 'https://user@housingtvafrica.com/feed']) {
    let calls = 0;
    await assert.rejects(fetchMarketFeed(source, now, async () => {
      calls++;
      return new Response(null, { status: 302, headers: { location } });
    }), /Unapproved RSS redirect/);
    assert.equal(calls, 1);
  }
  let loops = 0;
  await assert.rejects(fetchMarketFeed(source, now, async () => {
    loops++;
    return new Response(null, { status: 302, headers: { location: '/housing-news/feed/' } });
  }), /RSS redirect limit/);
  assert.equal(loops, 3);
});

test('newly published headlines replace older ones after cache expiry and failures retry after the configured backoff', async () => {
  let time = now, calls = 0, fail = false;
  let xml = rss(item('Lagos housing first story', 'first'));
  const loader = createMarketNewsLoader([source], async (_, timestamp) => {
    calls++;
    if (fail) throw Error('temporary publisher error');
    return parseMarketFeed(xml, source, timestamp);
  }, () => time, async articles => articles);
  const first = await loader();
  xml = rss(item('Lagos housing first story', 'first'), item('Lagos housing newer story', 'newer', new Date(now + 60000).toUTCString()));
  time += NEWS_REFRESH_MS - 1;
  assert.deepEqual(await loader(), first);
  time++;
  const second = await loader();
  assert.equal(second.articles[0].url, base + 'newer');
  assert.equal(second.articles[0].publishedAt, new Date(now + 60000).toISOString());
  assert.equal(second.checkedAt, new Date(time).toISOString());
  time += NEWS_REFRESH_MS;
  fail = true;
  assert.equal((await loader()).status, 'cached');
  assert.equal(calls, 3);
  fail = false;
  time += NEWS_RETRY_MS - 1;
  assert.equal((await loader()).status, 'cached');
  assert.equal(calls, 3);
  time++;
  assert.equal((await loader()).status, 'fresh');
  assert.equal(calls, 4);
});


test('housing construction headlines with clear local geography pass, unlike unrelated events', () => {
  const result = parseMarketFeed(rss(
    item('Adamawa Begins Construction of 108 Houses', 'adamawa'),
    item('New student accommodation for Nigeria', 'students'),
    item('Lagos football news', 'sport'),
    item('Construction of 100 houses in London', 'foreign')
  ), source, now);
  assert.deepEqual(result.map(article => article.url), [base + 'adamawa', base + 'students']);
});
