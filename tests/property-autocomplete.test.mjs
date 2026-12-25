import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPropertySuggestionIndex, getPropertySuggestions, MAX_PROPERTY_SUGGESTIONS } from '../lib/property-autocomplete.ts';
import { filterPublicProperties, readPropertyFilters } from '../lib/property-discovery.ts';

const row = (title, overrides = {}) => ({
  title, type:'house', location:'Lekki Phase 1', state:'Lagos', lga:'Eti-Osa',
  status:'for-sale', listingStatus:'available', description:'Serviced property with parking',
  _id:'private-id', ownerId:'private-owner', ...overrides,
});
const rows = [
  row('Lekki Skyline Residences'),
  row('Skyline Gardens', { type:'apartment' }),
  row(' lekki skyline residences ', { location:'LEKKI PHASE 1' }),
  row('Lekki Central Estate', { location:'Ikeja', lga:'Ikeja' }),
  row('Lekki Office', {type:'commercial'}),
  row('Lekki Plot', {type:'land', state:'Ogun', location:'Ifo', lga:'Ifo'}),
  row('Lekki Private Draft', {listingStatus:'draft', location:'Hidden area'}),
  row('Lekki Sold', {status:'sold'}),
  row('Lekki Withdrawn', {listingStatus:'withdrawn'}),
];
const index = buildPropertySuggestionIndex(rows);
const suggest = (query, params = {}) => getPropertySuggestions(index, query, readPropertyFilters(params));

test('autocomplete searches title and location case-insensitively with prefix ranking and deduplication', () => {
  const suggestions = suggest('  LEKKI  ');
  assert.ok(suggestions.some(s => s.value === 'Lekki Skyline Residences' && s.kind === 'Property'));
  assert.ok(suggestions.some(s => s.value === 'Lekki Phase 1' && s.kind === 'Location'));
  assert.equal(suggestions.filter(s => s.value.toLowerCase() === 'lekki skyline residences').length, 1);
  assert.equal(suggest('lekki skyline')[0].value, 'Lekki Skyline Residences');
  assert.deepEqual(suggest('lag'), [{value:'Lagos',kind:'State'}]);
  assert.deepEqual(suggest('eti'), [{value:'Eti-Osa',kind:'LGA'}]);
  assert.deepEqual(suggest('l'), []);
  assert.deepEqual(suggest('nonexistent'), []);
});

test('suggestions obey category, state and LGA filters including legacy aliases', () => {
  assert.deepEqual(suggest('skyline', { category:'flat',state:'Lagos',lga:'Eti Osa' }).map(s => s.value), ['Skyline Gardens']);
  assert.deepEqual(suggest('lekki', { category:'plot',state:'Ogun',lga:'Ifo' }).map(s => s.value), ['Lekki Plot']);
  assert.deepEqual(suggest('lekki', { category:'house',state:'Lagos',lga:'Ikeja' }).map(s => s.value), ['Lekki Central Estate']);
  assert.deepEqual(suggest('lekki', { category:'commercial',state:'Ogun' }), []);
});

test('only public inventory contributes and the serialized index contains no private metadata', () => {
  assert.equal(index.length, 6);
  const json = JSON.stringify(index);
  for (const hidden of ['Hidden area','Private Draft','Lekki Sold','Withdrawn','private-id','private-owner','parking']) assert.ok(!json.includes(hidden), hidden);
  assert.ok(!getPropertySuggestions(rows,'lekki',readPropertyFilters()).some(s => /Draft|Sold|Withdrawn/.test(s.value)));
});

test('suggestions are bounded and every selected value matches the existing server search', () => {
  const many = Array.from({length:30}, (_,i) => row('Estate ' + i, {location:'Ikeja',lga:'Ikeja'}));
  assert.equal(getPropertySuggestions(many,'estate',readPropertyFilters()).length, MAX_PROPERTY_SUGGESTIONS);
  const scope = {category:'house',state:'Lagos',lga:'Eti-Osa'};
  for (const suggestion of suggest('lekki', scope)) {
    assert.ok(filterPublicProperties(rows,readPropertyFilters({...scope,q:suggestion.value})).length > 0);
  }
});

test('active page connects autocomplete to the existing GET form and preserves keyboard selection and free text', () => {
  const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
  const page = read('app/properties/page.tsx');
  const form = read('components/property-search-form.tsx');
  const input = read('components/property-search-autocomplete.tsx');
  assert.match(page, /buildPropertySuggestionIndex\(inventory\)/);
  assert.match(page, /<PropertySearchForm/);
  assert.match(form, /action="\/properties" method="get"/);
  assert.match(form, /onSelectionChange=/);
  assert.match(input, /name="q"/);
  for (const token of ['role="combobox"','role="listbox"','role="option"','aria-activedescendant','ArrowUp','ArrowDown','Escape','Enter','requestSubmit','onPointerDown']) assert.ok(input.includes(token), token);
});
