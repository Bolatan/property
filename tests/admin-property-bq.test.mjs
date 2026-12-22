import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAdminProperty } from '../lib/admin-properties.ts';
const valid = {title:'Test home',location:'Lekki',state:'Lagos',description:'Test description',type:'house',status:'for-sale',listingStatus:'available',price:1000000,areaSqm:100,image:'/images/home.jpg',featured:false};
test('legacy payload omits BQ, preserving existing fields on edit',()=>{
  const {property,error}=validateAdminProperty(valid);
  assert.equal(error,undefined);
  assert.equal(Object.hasOwn(property,'bqRooms'),false);
});
test('accept BQ room counts, including zero and explicit clearing',()=>{
  for(const bqRooms of [0,1,3,1000,null]){
    const {property,error}=validateAdminProperty({...valid,bqRooms});
    assert.equal(error,undefined);assert.equal(property.bqRooms,bqRooms);
  }
});
test('reject invalid BQ counts',()=>{
  for(const bqRooms of [-1,1.5,1001,NaN,Infinity,'2','',true,{}]){
    const {property,error}=validateAdminProperty({...valid,bqRooms});
    assert.equal(property,undefined);assert.match(error,/BQ/);
  }
});
