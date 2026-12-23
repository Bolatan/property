import assert from 'node:assert/strict';
import test from 'node:test';
import { PROPERTY_CATEGORIES, normalizePropertyType, propertyCategoryLabel } from '../lib/property-types.ts';
import { validateAdminProperty } from '../lib/admin-properties.ts';
import { planCsvRows, actionForRow } from '../lib/property-csv-duplicates.ts';

const base = {title:'Test listing',location:'Lekki',state:'Lagos',description:'Test description',status:'for-sale',listingStatus:'available',price:1000000,areaSqm:100,image:'/images/home.jpg',featured:false};
test('canonical categories match CRM inventory and legacy values normalize', () => {
  assert.deepEqual(PROPERTY_CATEGORIES, ['house','plot','flat','commercial']);
  for (const [raw, expected] of [['house','house'],['plot','plot'],['flat','flat'],['commercial','commercial'],['Land','plot'],[' APARTMENT ','flat']]) {
    assert.equal(normalizePropertyType(raw), expected);
    assert.equal(validateAdminProperty({...base, type:raw}).property.type, expected);
    assert.equal(propertyCategoryLabel(raw), expected[0].toUpperCase() + expected.slice(1));
  }
  for (const type of ['villa','__proto__','constructor','',null,{},42]) {
    assert.equal(normalizePropertyType(type), undefined);
    assert.ok(validateAdminProperty({...base,type}).error);
  }
});
test('legacy and canonical listings match during CSV preview and import', () => {
  for (const [legacy, canonical] of [['land','plot'],['apartment','flat']]) {
    const property = validateAdminProperty({...base,type:canonical}).property;
    const rows = [2,3].map(lineNumber=>({lineNumber, property, errors:[], supplied:['type'], expectedMatchId:'original'}));
    const [first,second] = planCsvRows(rows, [{...base,type:legacy,id:'original'}]);
    assert.equal(first.matchId,'original');
    assert.equal(actionForRow(first,'skip'), 'skip');
    assert.equal(actionForRow(first,'update',true), 'update');
    assert.equal(second.duplicate,'file');
    assert.equal(actionForRow(second,'update',true), 'skip');
  }
});
