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

test('insights use three local Nigerian images with descriptive alt text and credits', () => {
  const homepage = read('app/page.tsx');
  const images = [...homepage.matchAll(/'([^']*\/insights\/(?:lagos|southwest)-[a-z-]+\.jpg)'/g)].map(match => match[1]);
  assert.equal(new Set(images).size, 3);
  assert.ok(images.includes('/insights/southwest-oil-palm-plantation.jpg'));
  assert.ok(!homepage.includes('/insights/lagos-palm-oil-market.jpg'));
  assert.match(homepage, /Oil palm plantation at Obafemi Awolowo University, Ile-Ife, Osun State/);
  assert.match(homepage, /OAU_Palm_farm.jpg/);
  assert.match(homepage, /CC BY-SA 2.0/);
  for (const image of images) assert.equal(readFileSync(asset(image)).subarray(0, 2).toString('hex'), 'ffd8');
  assert.equal((homepage.match(/imageAlt:/g) || []).length, 3);
  assert.equal((homepage.match(/imageCredit:/g) || []).length, 3);
  assert.match(read('components/home-sections.tsx'), /alt=\{a.imageAlt\}/);
  assert.match(read('components/home-sections.tsx'), /a.imageCredit.licenseUrl/);
  assert.match(read('docs/homepage-media.md'), /CC BY-SA 4.0/);
});
