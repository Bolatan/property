import test from 'node:test';
import assert from 'node:assert/strict';
import { propertyIdentity, planCsvRows, actionForRow, csvUpdateFields } from '../lib/property-csv-duplicates.ts';

const property = { title: 'Garden Estate', location: 'Lekki Phase 1', state: 'Lagos', type: 'land', status: 'for-sale', price: 5000000, listingId: 'new-id', featured: false, verified: true, listingStatus: 'available', images: [], bedrooms: 0 };
const row = (lineNumber, overrides = {}) => ({ lineNumber, property: { ...property }, errors: [], supplied: ['title','location','state','type','status','price'], ...overrides });
const existing = { ...property, id: 'original-id' };
test('normalizes case and whitespace without matching by price', () => {
  assert.equal(propertyIdentity(property), propertyIdentity({ ...property, title: ' garden  ESTATE ', location: ' LEKKI PHASE 1 ', price: 9000000 }));
  assert.notEqual(propertyIdentity(property), propertyIdentity({ ...property, state: 'Ogun' }));
  assert.notEqual(propertyIdentity(property), propertyIdentity({ ...property, status: 'lease' }));
});
test('new rows add; matching rows skip or update according to the selected mode', () => {
  const [match, fresh] = planCsvRows([row(2), row(3, {property: {...property, title:'Other'}})], [existing]);
  assert.equal(match.duplicate, 'existing');
  assert.equal(actionForRow(match,'skip'), 'skip');
  assert.equal(actionForRow(match,'update'), 'update');
  assert.equal(actionForRow(fresh,'skip',true), 'add');
});
test('first CSV occurrence wins, including when an existing listing matches', () => {
  const plans = planCsvRows([row(2), row(3)], [existing]);
  assert.equal(plans[1].duplicate,'file');
  assert.equal(actionForRow(plans[1],'update'), 'skip');
  assert.match(plans[1].warning,/line 2/);
});
test('ambiguous matches are skipped regardless of mode', () => {
  const [plan] = planCsvRows([row(2)], [existing, {...existing,id:'other'}]);
  assert.equal(plan.duplicate,'ambiguous');
  assert.equal(actionForRow(plan,'update',true),'skip');
});
test('writes require a confirmed matching preview target', () => {
  const [unconfirmed] = planCsvRows([row(2)], [existing]);
  assert.equal(actionForRow(unconfirmed,'update',true),'skip');
  const [confirmed] = planCsvRows([row(2,{expectedMatchId:'original-id'})],[existing]);
  assert.equal(actionForRow(confirmed,'update',true),'update');
  const [removed] = planCsvRows([row(2,{expectedMatchId:'original-id'})],[]);
  assert.equal(actionForRow(removed,'update',true),'skip');
});
test('update patch preserves IDs, verification, media, ownership and blank optional values', () => {
  const patch = csvUpdateFields({...property, ownerId:'owner', media:[], crmListingRevision: 2}, ['price','listingId','verified','ownerId','media','crmListingRevision']);
  assert.deepEqual(patch,{price:5000000});
  assert.deepEqual(csvUpdateFields(property,['featured','bedrooms']),{featured:false,bedrooms:0});
});
test('invalid rows fail validation and do not hide later valid rows', () => {
  const [invalid,valid] = planCsvRows([row(2,{property:null,errors:['Invalid']}),row(3)],[]);
  assert.equal(actionForRow(invalid,'skip'),'fail');
  assert.equal(actionForRow(valid,'skip'),'add');
});

test('BQ changes do not change duplicate identity and only supplied BQ values update', () => {
  const withBq = {...property, bqRooms: 2};
  assert.equal(propertyIdentity(withBq), propertyIdentity(property));
  assert.deepEqual(csvUpdateFields(withBq, ['price']), {price: property.price});
  assert.deepEqual(csvUpdateFields(withBq, ['bqRooms']), {bqRooms:2});
  assert.deepEqual(csvUpdateFields({...withBq,bqRooms:0}, ['bqRooms']), {bqRooms:0});
  assert.deepEqual(csvUpdateFields(property, ['bqRooms']), {});
});
