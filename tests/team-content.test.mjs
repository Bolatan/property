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
  assert.ok(card.includes("person.photoCompact ? 'bottom-0 -left-[9.5%] h-[108%] w-[119%] max-w-none object-bottom p-0' : 'inset-0 h-full w-full object-center p-3 sm:p-4'"));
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
  assert.match(page, /photoCompact: member.photoCompact, photoLift: member.photoLift, staffPortrait: true/);
  assert.doesNotMatch(page, /photoCompact: agent/);
});

test('Jennifer and Smart have individual upward offsets, retaining their compact portrait scale', async () => {
  const entries = (await cms.getEntries('team')).map(entry => entry.data);
  assert.deepEqual(entries.filter(person => person.photoLift > 0).map(person => [person.name, person.photoLift]).sort(), [['Jennifer Efosa', 22], ['Smart Doubra', 16]]);
  const page = await readFile(new URL('../app/team/page.tsx', import.meta.url), 'utf8');
  assert.ok(page.includes('style={person.photoCompact && person.photoLift ? { bottom: `${person.photoLift}%` } : undefined}'));
  assert.doesNotMatch(page, /photoLift: agent/);
});
