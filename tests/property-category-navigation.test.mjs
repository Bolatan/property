import assert from 'node:assert/strict';
import test from 'node:test';
import { PROPERTY_CATEGORIES, normalizePropertyType, propertyCategoryHref, filterPropertiesByCategory } from '../lib/property-types.ts';

const listings = ['house','plot','land','flat','apartment','commercial'].map(type => ({type}));
test('all navigation URLs round trip to the intended listing category', () => {
  for (const category of PROPERTY_CATEGORIES) {
    const href = new URL(propertyCategoryHref(category), 'https://example.com');
    assert.equal(href.pathname, '/properties');
    assert.equal(normalizePropertyType(href.searchParams.get('category')), category);
    const results = filterPropertiesByCategory(listings, category);
    assert.ok(results.length);
    assert.ok(results.every(row => normalizePropertyType(row.type) === category));
  }
});
test('Plot and Flat include previous Land and Apartment listings', () => {
  assert.deepEqual(filterPropertiesByCategory(listings, 'plot').map(row => row.type), ['plot','land']);
  assert.deepEqual(filterPropertiesByCategory(listings, 'flat').map(row => row.type), ['flat','apartment']);
});
test('missing, unknown, and repeated category parameters safely show all listings', () => {
  for (const query of [undefined, 'unknown', ['plot','house'], 'constructor']) {
    assert.deepEqual(filterPropertiesByCategory(listings, normalizePropertyType(query)), listings);
  }
});
test('a category with no matching listings is empty, not the unfiltered inventory', () => {
  assert.deepEqual(filterPropertiesByCategory([{type:'house'}], 'commercial'), []);
});
