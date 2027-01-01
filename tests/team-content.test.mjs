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

test('team portrait frames fit entire photographs without cropping or stretching', async () => {
  const page = await readFile(new URL('../app/team/page.tsx', import.meta.url), 'utf8');
  const card = page.slice(page.indexOf('function ProfileCard'), page.indexOf('const groups'));
  assert.match(card, /aspect-\[4\/3\]/);
  assert.match(card, /<img[^>]+className="[^"]*h-full w-full[^"]*object-contain object-center"/);
  assert.doesNotMatch(card, /object-cover/);
});
