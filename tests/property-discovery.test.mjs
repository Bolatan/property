import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryLocationOptions, filterPublicProperties, filteredPropertyHref, propertyLocationOptions, readPropertyFilters } from '../lib/property-discovery.ts';

const row = (title, type, location, state, listingStatus = 'available', status = 'for-sale') => ({ title, type, location, state, listingStatus, status, description: 'Modern serviced property' });
const rows = [
  row('Family home', 'house', 'Ikeja', 'Lagos'),
  row('Garden home', 'house', ' ikeja ', ' LAGOS '),
  row('Abuja duplex', 'house', 'Wuye, Abuja', 'FCT'),
  row('Old plot', 'land', 'Ibeju-Lekki, Lagos', 'Lagos'),
  row('City flat', 'apartment', 'Ikeja', 'Lagos'),
  row('Office', 'commercial', 'Ilorin', 'Kwara', 'available', 'rent'),
  row('Draft property', 'house', 'Hidden area', 'Ogun', 'draft'),
  row('Sold property', 'house', 'Private area', 'Oyo', 'available', 'sold'),
  row('Removed property', 'flat', 'Secret area', 'Osun', 'withdrawn'),
];
test('category menus include only available locations with normalized duplicates removed', () => {
  const menus = categoryLocationOptions(rows);
  assert.deepEqual(menus.house.filter(option=>option.kind==='area').map(option=>option.label), ['Ikeja, Lagos','Wuye, Abuja, FCT']);
  assert.deepEqual(menus.plot.map(option=>option.label), ['Lagos','Ibeju-Lekki, Lagos']);
  assert.deepEqual(menus.flat.map(option=>option.label), ['Lagos','Ikeja, Lagos']);
  assert.deepEqual(menus.commercial.map(option=>option.label), ['Kwara','Ilorin, Kwara']);
  assert.equal(JSON.stringify(menus).includes('Hidden area'), false);
  assert.equal(JSON.stringify(menus).includes('Private area'), false);
});
test('category + location navigation links round trip and filter matched listings', () => {
  const menus = categoryLocationOptions(rows);
  for (const [category,options] of Object.entries(menus)) {
    for (const option of options) {
      const url = new URL(filteredPropertyHref(category, option.value), 'https://example.com');
      assert.equal(url.pathname, '/properties');
      const filters = readPropertyFilters(Object.fromEntries(url.searchParams));
      const matches = filterPublicProperties(rows, filters);
      assert.ok(matches.length > 0);
      assert.ok(matches.every(row=>propertyLocationOptions([row],category).some(match=>match.value===option.value)));
    }
  }
});
test('search, category and location filters combine, including legacy types', () => {
  const ikeja = propertyLocationOptions(rows).find(option=>option.label==='Ikeja, Lagos').value;
  const filters = readPropertyFilters({category:'house',location:ikeja,q:'  family   modern  '});
  assert.deepEqual(filterPublicProperties(rows,filters).map(x=>x.title),['Family home']);
  assert.deepEqual(filterPublicProperties(rows,readPropertyFilters({category:'flat',location:ikeja,q:'flat'})).map(x=>x.title),['City flat']);
  assert.deepEqual(filterPublicProperties(rows,readPropertyFilters({category:'commercial',location:ikeja})),[]);
});
test('state filtering spans areas; equal area names in different states stay distinct', () => {
  const sameName = [...rows,row('Another Ikeja','house','Ikeja','Ogun')];
  assert.deepEqual(filterPublicProperties(sameName,readPropertyFilters({location:'state:lagos'})).map(x=>x.title),['Family home','Garden home','Old plot','City flat']);
  const ikejas = propertyLocationOptions(sameName).filter(option=>option.label.startsWith('Ikeja,'));
  assert.equal(ikejas.length,2);
  assert.notEqual(ikejas[0].value,ikejas[1].value);
});
test('invalid or unavailable location never silently returns unrelated listings; unfiltered retains visibility rule', () => {
  assert.deepEqual(filterPublicProperties(rows,readPropertyFilters({location:'area:missing'})),[]);
  assert.equal(filterPublicProperties(rows,readPropertyFilters()).length,6);
  assert.equal(readPropertyFilters({q:['a','b'],location:['a','b']}).query,'');
});
