import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFeaturedUpdate } from '../lib/admin-properties.ts';
import { propertyListingSnapshot } from '../lib/crm-property-sync.ts';
import { ObjectId } from 'mongodb';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('featured update accepts both boolean states and no other listing attributes', () => {
  for (const featured of [true, false]) assert.deepEqual(parseFeaturedUpdate({ featured }), { featured });
  for (const value of [null, undefined, true, 'true', [], {}, { featured: 1 }, { featured: 'false' }, { featured: true, listingStatus: 'available' }, { featured: false, verified: true }]) {
    assert.equal(parseFeaturedUpdate(value), null);
  }
});

test('inventory has a single stateful per-property toggle using the dedicated endpoint', () => {
  const ui = read('components/admin-properties.tsx');
  assert.match(ui, /aria-pressed=\{!!property\.featured\}/);
  assert.match(ui, /onClick=\{\(\) => void toggleFeatured\(property\)\}/);
  assert.match(ui, /property\.featured \? 'Featured' : 'Not featured'/);
  assert.match(ui, /\/featured`/);
  assert.match(ui, /body: JSON\.stringify\(\{ featured \}\)/);
  assert.match(ui, /setFormFeatured\(result\.featured\)/);
  assert.match(ui, /checked=\{formFeatured\}/);
});

test('featured route is authorized, idempotent, audited and only alters featured plus CRM bookkeeping', () => {
  const api = read('app/api/admin/properties/[id]/featured/route.ts');
  assert.match(api, /await requirePropertyAdmin\(request\)/);
  assert.match(api, /\$ne: desired\.featured/);
  assert.match(api, /\$set: \{ featured: desired\.featured, crmListingPending: true \}, \$inc: listingChanged/);
  assert.match(api, /source: 'featured_toggle'/);
  assert.match(api, /await syncPropertyListing\(property\._id\)/);
  assert.doesNotMatch(api, /validateAdminProperty\(|\$set:.*listingStatus|\$set:.*verified/);
  const home = read('app/page.tsx');
  assert.match(home, /getHomeListings\(\)/);
  assert.match(read('lib/public-properties.ts'), /find\(\{ \.\.\.publicListingFilter, featured: true \}/);
  assert.match(read('lib/public-properties.ts'), /featured.filter\(isPublicListing\)/);
});

test('the CRM snapshot preserves either featured state', () => {
  const listing = { _id: new ObjectId('0123456789abcdef01234567'), title: 'Sample listing', location: 'Lekki', state: 'Lagos', type: 'house', status: 'for-sale', listingStatus: 'available', price: 1000000, bedrooms: 2, bathrooms: 2, description: 'Sample listing', image: '/cover.jpg' };
  for (const featured of [true, false]) assert.equal(propertyListingSnapshot({ ...listing, featured }).featured, featured);
});
