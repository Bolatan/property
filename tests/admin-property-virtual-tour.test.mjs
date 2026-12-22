import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAdminProperty } from '../lib/admin-properties.ts';

const valid = { title:'Test home', location:'Lekki', state:'Lagos', description:'Test description', type:'house', status:'for-sale', listingStatus:'available', price:1000000, areaSqm:100, image:'/images/home.jpg', featured:false };
test('omitted optional virtual tour is not included in the validated patch', () => {
  const {property,error} = validateAdminProperty(valid);
  assert.equal(error,undefined);
  assert.equal(Object.hasOwn(property,'virtualTourUrl'),false);
});
test('legacy null and explicit empty or whitespace values allow save and mark tour for removal', () => {
  for (const value of [null,'','  ']) {
    const {property,error} = validateAdminProperty({...valid,virtualTourUrl:value});
    assert.equal(error,undefined);
    assert.equal(property.virtualTourUrl,'');
  }
});
test('HTTPS and local virtual tour links are trimmed and retained', () => {
  for (const url of ['https://example.com/tour','/tours/home']) {
    const {property,error} = validateAdminProperty({...valid,virtualTourUrl:' '+url+' '});
    assert.equal(error,undefined);
    assert.equal(property.virtualTourUrl,url);
  }
});
test('invalid nonempty URLs and non-string values remain rejected', () => {
  for (const value of ['http://example.com','javascript:alert(1)','//example.com','not a URL',123,{},'https://example.com/'+ 'a'.repeat(1000)]) {
    const {property,error} = validateAdminProperty({...valid,virtualTourUrl:value});
    assert.equal(property,undefined);
    assert.match(error,/virtual tour/);
  }
});
