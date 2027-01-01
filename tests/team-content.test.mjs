import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cms } from '../lib/cms.ts';

test('published team CMS entries have six real profiles with local portraits', async () => {
  const entries = (await cms.getEntries('team')).map(entry => entry.data).sort((a, b) => a.order - b.order);
  assert.deepEqual(entries.map(({ name, title, email }) => [name, title, email]), [
    ['Oluwaseyi Kudakin', 'Chief Executive Officer', 'seyi.kudakin@oikinvestment.com'],
    ['Mayowa Fagite', 'Operations Manager', 'mayowafagite@oikinvestment.com'],
    ['Omolabake Popoola', 'Acting Human Resources Manager', 'popoolalabake@oikinvestment.com'],
    ['Jennifer Efosa', 'Social Media Manager', 'efosa_jennifer@oikinvestment.com'],
    ['Wisdom Munachisom', 'Technology Lead (IT Department)', 'wisdom.munachisom@oikinvestment.com'],
    ['Smart Doubra', 'Telesales Executive', 'smart.doubra@oikinvestment.com'],
  ]);
  assert.equal(new Set(entries.map(entry => entry.order)).size, 6);
  for (const profile of entries) {
    assert.equal(profile.placeholder, false);
    assert.ok(profile.bio.length > 60);
    assert.match(profile.photo, /^\/staff\/[a-z-]+\.jpg$/);
    const portrait = await readFile(new URL(`../public${profile.photo}`, import.meta.url));
    assert.deepEqual([...portrait.subarray(0, 3)], [0xff, 0xd8, 0xff]);
    assert.deepEqual([...portrait.subarray(-2)], [0xff, 0xd9]);
  }
});

test('team portrait frames preserve aspect ratio and contain the visible subject', async () => {
  const page = await readFile(new URL('../app/team/page.tsx', import.meta.url), 'utf8');
  const card = page.slice(page.indexOf('function ProfileCard'), page.indexOf('const groups'));
  assert.match(card, /aspect-\[4\/3\] w-full shrink-0[^"]*overflow-hidden/);
  assert.match(card, /<img[^>]+className=\{\x60[^\x60]*absolute block object-contain/);
  assert.ok(card.includes("person.staffPortrait ? 'bg-[#bbbbbb]' : 'bg-card'"));
  assert.ok(card.includes("person.photoCompact ? `bottom-[max(0.75rem,calc(5.5556%_+_0.5rem))] sm:bottom-[max(1rem,calc(5.5556%_+_0.6666667rem))] ${compactSize} max-w-none object-bottom p-0` : person.photoPaddedBottom ? 'bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 h-full w-[calc(115.5%_-_1.7325rem)] sm:w-[calc(115.5%_-_2.31rem)] max-w-none object-bottom p-0' : 'inset-0 h-full w-full object-center p-3 sm:p-4'"));
  assert.doesNotMatch(card, /object-cover/);
});

test('team portraits use the uncropped source framing and consistent silver backgrounds', async () => {
  const entries = (await cms.getEntries('team')).map(entry => entry.data);
  assert.equal(entries.find(person => person.name === 'Mayowa Fagite').photo, '/staff/mayowa-fagite-silver.jpg');
  assert.equal(entries.find(person => person.name === 'Omolabake Popoola').photo, '/staff/omolabake-popoola-silver.jpg');
  assert.equal(entries.find(person => person.name === 'Oluwaseyi Kudakin').photo, '/staff/seyi-kudakin-silver.jpg');
  assert.equal(entries.find(person => person.name === 'Jennifer Efosa').photo, '/staff/jennifer-efosa-silver.jpg');
  assert.equal(entries.find(person => person.name === 'Wisdom Munachisom').photo, '/staff/wisdom-munachisom-silver.jpg');
  assert.equal(entries.find(person => person.name === 'Smart Doubra').photo, '/staff/smart-doubra-silver.jpg');
});

test('only Jennifer Efosa and Smart Doubra use the larger, still-contained portrait inset', async () => {
  const entries = (await cms.getEntries('team')).map(entry => entry.data);
  assert.deepEqual(entries.filter(person => person.photoCompact).map(person => person.name).sort(), ['Jennifer Efosa', 'Smart Doubra']);
  assert.ok(entries.filter(person => !person.photoCompact).length === 4);
  const page = await readFile(new URL('../app/team/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /photoCompact: member.photoCompact, photoCompactZoom: member.photoCompactZoom, photoPaddedBottom: member.photoPaddedBottom, staffPortrait: true/);
  assert.doesNotMatch(page, /photoCompact: agent/);
});

test('only Seyi uses a slightly enlarged portrait with the vertical reference bottom inset', async () => {
  const entries = (await cms.getEntries('team')).map(entry => entry.data);
  assert.deepEqual(entries.filter(person => person.photoPaddedBottom).map(person => person.name), ['Oluwaseyi Kudakin']);
  assert.equal(entries.find(person => person.name === 'Mayowa Fagite').photoPaddedBottom, false);
  assert.equal(entries.find(person => person.name === 'Oluwaseyi Kudakin').photoCompact, false);
  const page = await readFile(new URL('../app/team/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /photoPaddedBottom: member.photoPaddedBottom/);
  assert.doesNotMatch(page, /photoPaddedBottom: agent/);
});

test('Jennifer alone has additional compact portrait zoom, leaving Smart at the existing size', async () => {
  const entries = (await cms.getEntries('team')).map(entry => entry.data);
  assert.deepEqual(entries.filter(person => person.photoCompactZoom).map(person => person.name), ['Jennifer Efosa']);
  const page = await readFile(new URL('../app/team/page.tsx', import.meta.url), 'utf8');
  assert.ok(page.includes("person.photoCompactZoom ? '-left-[20.5%] h-[128%] w-[141%]' : '-left-[14%] h-[116%] w-[128%]'"));
});
