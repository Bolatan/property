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

test('insights use plantation and kitchen photos on the intended cards without stock captions', () => {
  const homepage = read('app/page.tsx');
  const images = [...homepage.matchAll(/'([^']*\/insights\/[^']+\.(?:webp|jpg))'/g)].map(match => match[1]);
  assert.deepEqual(images, ['/insights/seyi1.webp', '/insights/oil-palm-plantation.jpg', '/insights/seyi2.webp']);
  assert.match(homepage, /tag: 'Agro Investment'[\s\S]*?image:\s*'\/insights\/oil-palm-plantation\.jpg'/);
  assert.match(homepage, /tag: 'Wealth Strategy'[\s\S]*?image:\s*'\/insights\/seyi2\.webp'/);
  for (const image of [images[0], images[2]]) {
    const bytes = readFileSync(asset(image));
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP');
  }
  assert.equal(readFileSync(asset(images[1])).subarray(0, 2).toString('hex'), 'ffd8');
  assert.equal((homepage.match(/imageAlt:/g) || []).length, 3);
  assert.doesNotMatch(homepage, /imageCredit:|seyi3\.webp|southwest-oil-palm-plantation\.jpg/);
  assert.match(homepage, /Illustrative oil palm plantation in Cambodia/);
  const sections = read('components/home-sections.tsx');
  assert.match(sections, /alt=\{a.imageAlt\}/);
  assert.doesNotMatch(sections, /Illustrative photo:|cropped for display|imageCredit/);
  assert.match(read('docs/homepage-media.md'), /Unsplash License/);
});
