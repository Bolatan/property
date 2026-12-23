import assert from 'node:assert/strict';
import test from 'node:test';
import { NIGERIAN_STATES, canonicalState, canonicalLga, lgasForState, listingLga } from '../lib/nigeria-lgas.ts';
import { filterPublicProperties, readPropertyFilters } from '../lib/property-discovery.ts';
import { validateAdminProperty } from '../lib/admin-properties.ts';
import { csvUpdateFields, propertyIdentity } from '../lib/property-csv-duplicates.ts';

const row={title:'Home',description:'Modern home',type:'house',status:'for-sale',listingStatus:'available',location:'Lekki Phase 1',state:'Lagos',price:1000,areaSqm:100,image:'/home.jpg',featured:false};
test('state and LGA directory contains 37 subdivisions and 774 councils; dependent choices stay within state',()=>{
 assert.equal(NIGERIAN_STATES.length,37);assert.equal(NIGERIAN_STATES.reduce((n,state)=>n+lgasForState(state).length,0),774);
 for(const state of NIGERIAN_STATES)assert.equal(new Set(lgasForState(state)).size,lgasForState(state).length);
 assert.equal(lgasForState('Lagos').length,20);
 assert.ok(lgasForState('Lagos').includes('Ikeja'));assert.ok(!lgasForState('Ogun').includes('Ikeja'));
 assert.equal(canonicalState('Lagos State'),'Lagos');assert.equal(canonicalState('Abuja'),'FCT');assert.equal(lgasForState('FCT').length,6);
 assert.equal(canonicalLga('Lagos','Eti Osa'),'Eti-Osa');
 assert.equal(canonicalLga('Ogun','Ikeja'),undefined);
});
test('state and LGA filter combine with query and type; unknown neighbourhoods are not guessed',()=>{
 const rows=[{...row,lga:'Eti-Osa'},{...row,title:'Unknown LGA'},{...row,title:'Legacy exact location',location:'Ikeja, Lagos'},{...row,title:'Ogun home',state:'Ogun',location:'Ifo',lga:'Ifo'}];
 assert.equal(listingLga(rows[1]),undefined);
 assert.equal(listingLga(rows[2]),'Ikeja');
 assert.equal(filterPublicProperties(rows,readPropertyFilters({state:'Lagos'})).length,3);
 assert.deepEqual(filterPublicProperties(rows,readPropertyFilters({state:'Lagos',lga:'Eti-Osa',category:'house',q:'modern'})).map(x=>x.title),['Home']);
 assert.deepEqual(filterPublicProperties(rows,readPropertyFilters({state:'Ogun',lga:'Ifo'})).map(x=>x.title),['Ogun home']);
});
test('website-only LGA validation is optional, verifies state, and remains outside duplicate identity',()=>{
 const existing=validateAdminProperty(row).property;
 assert.ok(existing);assert.equal(Object.hasOwn(existing,'lga'),false);
 const result=validateAdminProperty({...row,lga:'Eti Osa'}).property;
 assert.equal(result.lga,'Eti-Osa');
 assert.ok(validateAdminProperty({...row,lga:'Ifo'}).error);
 assert.equal(validateAdminProperty({...row,lga:null}).property.lga,null);
 assert.equal(propertyIdentity(existing),propertyIdentity(result));
 assert.deepEqual(csvUpdateFields(result,['lga']),{lga:'Eti-Osa'});
 assert.deepEqual(csvUpdateFields(result,['price']),{price:row.price});
});
