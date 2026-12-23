import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../components/admin-property-csv-import.tsx';
import { validateAdminProperty } from '../lib/admin-properties.ts';
import { validateCsvProperty, csvNewProperty, csvImageWarning, canPublishCsvUpdate } from '../lib/property-csv-images.ts';
import { csvUpdateFields } from '../lib/property-csv-duplicates.ts';
import { PROPERTY_UPLOAD_PLACEHOLDER, PROPERTY_CSV_PLACEHOLDER, isPropertyPlaceholder } from '../lib/property-upload-placeholder.ts';

import { isPublicListing } from '../lib/property-discovery.ts';

const header = 'title,location,state,type,status,price,areaSqm,description';
const row = 'Garden Estate,Lekki,Lagos,house,for-sale,1000000,120,Sample house';
const valid = parseCsv(header + '\n' + row)[0].property;

test('CSV parser accepts omission of the cover column and blank or whitespace cells', () => {
  for (const csv of [header + '\n' + row, header + ',image\n' + row + ',', header + ',image\n' + row + ',   ']) {
    const parsed = parseCsv(csv)[0].property;
    assert.equal(Object.hasOwn(parsed, 'image'), false);
    assert.equal(validateCsvProperty(parsed).error, undefined);
  }
  assert.throws(() => parseCsv(header.replace(',description', '') + '\n' + row.replace(',Sample house', '')), /description/);
});

test('server validates optional missing images, publishes available listings with a placeholder, and previews the policy', () => {
  for (const payload of [valid, {...valid,image:''}, {...valid,image:'   '}, {...valid,image:null}]) {
    const result = validateCsvProperty(payload);
    assert.equal(result.error, undefined);
    assert.equal(result.supplied.includes('image'), false);
    const inserted = csvNewProperty(result.property, result.supplied);
    assert.equal(inserted.image, PROPERTY_CSV_PLACEHOLDER);
    assert.equal(inserted.listingStatus, 'available');
    assert.equal(isPublicListing(inserted), true);
    assert.match(csvImageWarning(result.property, result.supplied), /placeholder/);
    assert.equal(Object.hasOwn(csvUpdateFields(result.property, result.supplied), 'image'), false);
    assert.equal(Object.hasOwn(csvUpdateFields(result.property, result.supplied), 'listingStatus'), false);
  }
});

test('optional galleries can provide a new cover without replacing existing cover in update mode', () => {
  const result = validateCsvProperty({...valid,images:['https://example.com/house.jpg','/second.jpg']});
  assert.equal(result.error, undefined);
  assert.equal(csvNewProperty(result.property, result.supplied).image, 'https://example.com/house.jpg');
  assert.equal(csvNewProperty(result.property, result.supplied).listingStatus, 'available');
  assert.deepEqual(csvUpdateFields(result.property, result.supplied).images, ['https://example.com/house.jpg','/second.jpg']);
  assert.equal(Object.hasOwn(csvUpdateFields(result.property, result.supplied), 'image'), false);
});

test('provided image URLs are still validated and retain normal availability', () => {
  for (const image of ['http://example.com/house.jpg','javascript:alert(1)',123,{},PROPERTY_UPLOAD_PLACEHOLDER]) {
    assert.ok(validateCsvProperty({...valid,image}).error);
  }
  assert.ok(validateCsvProperty({...valid,listingStatus:'invalid'}).error);
  const result = validateCsvProperty({...valid,image:'/house.jpg'});
  assert.equal(result.error, undefined);
  assert.equal(csvNewProperty(result.property, result.supplied).listingStatus, 'available');
  assert.equal(csvUpdateFields(result.property, result.supplied).image, '/house.jpg');
  assert.ok(validateAdminProperty({...valid,listingStatus:'available',featured:false}).error);
});

test('publishing a temporary device-upload draft still requires a real cover', () => {
  const draft = {listingStatus:'draft',image:PROPERTY_UPLOAD_PLACEHOLDER};
  const result = validateCsvProperty({...valid,listingStatus:'available'});
  const fields = csvUpdateFields(result.property,result.supplied);
  assert.equal(canPublishCsvUpdate(draft, fields), false);
  assert.equal(canPublishCsvUpdate(draft, {price:123}), true);
  assert.equal(canPublishCsvUpdate(draft, {...fields,image:'/real.jpg'}), true);
  assert.equal(canPublishCsvUpdate({...draft,image:'/existing.jpg'},fields), true);
  assert.match(csvImageWarning(result.property,result.supplied,draft),/real cover/);
});

test('downloadable template contains valid sample with blank image fields', () => {
  const contents = readFileSync(new URL('../public/property-import-template.csv', import.meta.url),'utf8');
  const [sample] = parseCsv(contents);
  assert.equal(Object.hasOwn(sample.property,'image'), false);
  assert.equal(validateCsvProperty(sample.property).error, undefined);
  const placeholder = readFileSync(new URL('../public/property-image-pending.svg',import.meta.url),'utf8');
  assert.match(placeholder,/Property photos coming soon/);
});


test('CSV public placeholder respects explicitly requested nonpublic statuses', () => {
  for (const listingStatus of ['draft','pending','sold','rented','withdrawn','suspended']) {
    const result = validateCsvProperty({...valid,listingStatus});
    assert.equal(result.error, undefined);
    const inserted = csvNewProperty(result.property,result.supplied);
    assert.equal(inserted.image, PROPERTY_CSV_PLACEHOLDER);
    assert.equal(inserted.listingStatus, listingStatus);
    assert.equal(isPublicListing(inserted), false);
  }
});

test('existing published placeholder can be saved or replaced with a real cover', () => {
  const result = validateCsvProperty(valid);
  const inserted = csvNewProperty(result.property,result.supplied);
  const initial = validateAdminProperty(inserted);
  assert.equal(initial.error, undefined);
  assert.equal(initial.property.image, PROPERTY_CSV_PLACEHOLDER);
  const replacement = validateAdminProperty({...inserted,image:'/api/properties/listing-id/media/123'});
  assert.equal(replacement.error, undefined);
  assert.equal(replacement.property.listingId, inserted.listingId);
  assert.equal(replacement.property.image,'/api/properties/listing-id/media/123');
  assert.equal(replacement.property.listingStatus,'available');
  assert.equal(isPropertyPlaceholder(PROPERTY_CSV_PLACEHOLDER),true);
  assert.equal(isPropertyPlaceholder(PROPERTY_UPLOAD_PLACEHOLDER),true);
  assert.equal(isPropertyPlaceholder(replacement.property.image),false);
  const ui = readFileSync(new URL('../components/admin-properties.tsx',import.meta.url),'utf8');
  assert.match(ui,/isPropertyPlaceholder\(coverUrl\)\)\) setCoverFile\(next\[0\]/);
  assert.match(ui,/isPropertyPlaceholder\(payload.image\)\) \? photos\[0\]/);
  assert.match(ui,/payload.image = item.url/);
});
