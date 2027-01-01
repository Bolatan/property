import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../components/admin-property-csv-import.tsx';
import { validateCsvProperty, csvNewProperty } from '../lib/property-csv-images.ts';
import { csvUpdateFields } from '../lib/property-csv-duplicates.ts';
import { selectPropertyVariant, propertyPriceRange, propertyVariantLabel } from '../lib/property-variants.ts';
import { COMPANY_CONTACT } from '../lib/company-contact.ts';

const header = 'title,location,state,type,status,price,description';
const row = 'Garden Estate,Lekki,Lagos,house,for-sale,1000000,Sample listing';
const parsed = (extraHeaders = '', extraValues = '', content = row) => parseCsv(header + extraHeaders + '\n' + content + extraValues)[0].property;
const checked = (property) => validateCsvProperty(JSON.parse(JSON.stringify(property)));

test('area is optional, including omitted headers, blank fields and updates', () => {
  for (const input of [parsed(), parsed(',areaSqm', ','), parsed(',areaSqm', ',  ')]) {
    const result = checked(input);
    assert.equal(result.error, undefined);
    assert.equal(result.supplied.includes('areaSqm'), false);
    assert.equal(Object.hasOwn(csvNewProperty(result.property, result.supplied), 'areaSqm'), false);
    assert.equal(Object.hasOwn(csvUpdateFields(result.property, result.supplied), 'areaSqm'), false);
  }
  const result = checked(parsed(',areaSqm', ',200'));
  assert.equal(result.property.areaSqm, 200);
  assert.equal(csvUpdateFields(result.property, result.supplied).areaSqm, 200);
  for (const invalid of ['0', '-1', 'abc', 'Infinity', '300|400']) {
    assert.match(checked(parsed(',areaSqm', ',' + invalid)).error, /area/i);
  }
});

test('plus creates one listing with positional options and shared fields; gallery still uses pipes', () => {
  const input = parsed(',bedrooms,bqRooms,areaSqm,images', ',2+3,1,120+180,/a.jpg|/b.jpg', row.replace('1000000','1500000+1000000'));
  const result = checked(input);
  assert.equal(result.error, undefined);
  assert.deepEqual(input.variants, [
    {price:1500000,bedrooms:2,areaSqm:120},
    {price:1000000,bedrooms:3,areaSqm:180},
  ]);
  const listing = csvNewProperty(result.property, result.supplied);
  assert.equal(listing.price, 1500000);
  assert.equal(listing.bqRooms, 1);
  assert.deepEqual(listing.images, ['/a.jpg','/b.jpg']);
  assert.equal(selectPropertyVariant(listing, 1).price, 1000000);
  assert.equal(selectPropertyVariant(listing, 1).bedrooms, 3);
  assert.equal(selectPropertyVariant(listing, 1).bqRooms, 1);
  assert.equal(selectPropertyVariant(listing, 1).areaSqm, 180);
  assert.equal(propertyPriceRange(listing).min, 1000000);
  assert.equal(propertyPriceRange(listing).max, 1500000);
  assert.match(propertyVariantLabel(listing,1), /3 beds/);
  assert.doesNotMatch(propertyVariantLabel(listing,1), /180|sqm/i);
});

test('malformed option counts, values and listing identities are rejected', () => {
  assert.throws(() => parsed(',bedrooms', ',2+3+4', row.replace('1000000','1000000+1500000')), /same number/);
  assert.throws(() => parsed(',bedrooms', ',2+', row.replace('1000000','1000000+1500000')), /non-blank/);
  assert.throws(() => parsed('', '', row.replace('house','house+flat')), /shared/);
  assert.match(checked(parsed('', '', row.replace('1000000','1000000|2000000'))).error, /price/);
  assert.match(checked(parsed(',areaSqm', ',100+bad')).error, /Option 2.*area/);
  assert.match(checked(parsed(',bedrooms', ',2+-3')).error, /Option 2.*bedrooms/);
  const invalid = { ...parsed(), variants: [{listingStatus:'sold'}, {listingStatus:'available'}] };
  assert.match(checked(invalid).error, /supported variable attributes/);
});

test('updates retain omitted variable attributes and reject destructive option-count changes', () => {
  const previous = checked(parsed(',areaSqm,bedrooms', ',100+200,2+3', row.replace('1000000','1000000+2000000'))).property;
  const update = checked(parsed(',bedrooms', ',4+5', row.replace('1000000','3000000+4000000')));
  const fields = csvUpdateFields(update.property, update.supplied, previous.variants);
  assert.equal(Object.hasOwn(fields, 'areaSqm'), false);
  assert.deepEqual(fields.variants, [
    {price:3000000,bedrooms:4,areaSqm:100},
    {price:4000000,bedrooms:5,areaSqm:200},
  ]);
  const mismatch = checked(parsed('', '', row.replace('1000000','1000000+2000000+3000000')));
  assert.throws(() => csvUpdateFields(mismatch.property, mismatch.supplied, previous.variants), /count changed/);
  const single = checked(parsed(',bedrooms', ',4'));
  assert.deepEqual(csvUpdateFields(single.property,single.supplied,previous.variants).variants, [{areaSqm:100},{areaSqm:200}]);
});

test('area is not rendered in listing forms, detail or cards; footer links exact address to Google Maps', () => {
  for (const path of ['components/admin-properties.tsx','components/property-card.tsx','components/property-detail.tsx','app/account/listings/new/page.tsx']) {
    assert.doesNotMatch(readFileSync(new URL('../'+path,import.meta.url),'utf8'), /areaSqm|m²|sqm/i);
  }
  const map = new URL(COMPANY_CONTACT.mapsHref);
  assert.equal(map.origin, 'https://www.google.com');
  assert.equal(map.pathname, '/maps/search/');
  assert.equal(map.searchParams.get('query'), COMPANY_CONTACT.address + ', Nigeria');
  assert.match(COMPANY_CONTACT.address,/Suite i-257\/271, Road 5, Ikota Shopping Complex, VGC, Lekki Ajah, Lagos/);
  assert.match(readFileSync(new URL('../components/site-footer.tsx', import.meta.url),'utf8'), /href=\{COMPANY_CONTACT\.mapsHref\} target="_blank" rel="noopener noreferrer"/);
});
