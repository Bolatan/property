import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ObjectId} from 'mongodb';
import {parseCsv} from '../components/admin-property-csv-import.tsx';
import {validateCsvProperty,csvNewProperty} from '../lib/property-csv-images.ts';
import {csvUpdateFields,propertyIdentity,DEFAULT_CSV_IMPORT_MODE,planCsvRows,actionForRow} from '../lib/property-csv-duplicates.ts';
import {isPublicListing} from '../lib/property-discovery.ts';
import {propertyListingSnapshot} from '../lib/crm-property-sync.ts';
import {availableOptionIndices,propertyOptionAvailability,isRequestedOptionAvailable,propertyPriceRange} from '../lib/property-variants.ts';
import {canChangeAvailability} from '../lib/business-permissions.ts';

const header='title,location,state,type,status,price,description';
const row='Garden Estate,Lekki,Lagos,house,for-sale,1000000,Sample';
const parse=(columns='',values='',source=row)=>parseCsv(header+columns+'\n'+source+values)[0].property;
const validate=(p)=>validateCsvProperty(JSON.parse(JSON.stringify(p)));
const check=(columns,values)=>validate(parse(columns,values));

test('the new availability column accepts both values and header aliases',()=>{
 for(const heading of ['availabilityStatus','Availability Status','availability_status']){
  for(const [value,status,visible] of [[' AVAILABLE ','available',true],['Not Available','withdrawn',false]]){
   const result=check(','+heading,','+value);
   assert.equal(result.error,undefined);
   assert.equal(result.property.listingStatus,status);
   assert.equal(isPublicListing(csvNewProperty(result.property,result.supplied)),visible);
   assert.equal(Object.hasOwn(result.property,'availabilityStatus'),false);
   assert.equal(csvUpdateFields(result.property,result.supplied,[],'available').listingStatus,status);
   const snapshot=propertyListingSnapshot({_id:new ObjectId(),...result.property});
   assert.equal(snapshot.listingStatus,status);
  }
 }
 assert.throws(()=>parse(',Availability Status,availabilityStatus',',available,available'),/duplicate column/);
});

test('omitted or blank availability preserves existing statuses and defaults new properties to available',()=>{
 for(const result of [check('',''),check(',availabilityStatus',','),check(',availabilityStatus',',  ')]){
  assert.equal(result.error,undefined);
  assert.equal(result.property.listingStatus,'available');
  assert.equal(Object.hasOwn(csvUpdateFields(result.property,result.supplied,[],'sold'),'listingStatus'),false);
 }
});

test('invalid values and contradictory explicit workflow statuses are rejected',()=>{
 for(const value of ['sold','yes','true','unavailable','not_available']){
  assert.match(check(',availabilityStatus',','+value).error,/available or not available/);
 }
 assert.match(validate({...parse(),availabilityStatus:42}).error,/available or not available/);
 for(const [value,status] of [['available','sold'],['not available','available']]){
  assert.match(check(',availabilityStatus,listingStatus',','+value+','+status).error,/conflict/);
 }
 assert.equal(check(',availabilityStatus,listingStatus',',not available,sold').property.listingStatus,'sold');
 assert.equal(check(',availabilityStatus,listingStatus',',available,available').property.listingStatus,'available');
 assert.equal(check(',availabilityStatus,listingStatus',',not available,invalid').property,undefined);
});

test('binary not available preserves specific existing nonpublic statuses and detailed statuses stay editable',()=>{
 const result=check(',availabilityStatus',',not available');
 for(const previous of ['sold','rented','suspended','pending','draft','withdrawn']){
  assert.equal(Object.hasOwn(csvUpdateFields(result.property,result.supplied,[],previous),'listingStatus'),false);
 }
 const explicit=check(',availabilityStatus,listingStatus',',not available,withdrawn');
 assert.equal(csvUpdateFields(explicit.property,explicit.supplied,[],'sold').listingStatus,'withdrawn');
 const available=check(',availabilityStatus',',available');
 const patch=csvUpdateFields(available.property,available.supplied,[],'suspended');
 assert.equal(patch.listingStatus,'available');
 assert.equal(canChangeAvailability('business',{listingStatus:'suspended'},patch.listingStatus),false);
 assert.equal(canChangeAvailability('admin',{listingStatus:'suspended'},patch.listingStatus),true);
 assert.equal(propertyIdentity(result.property),propertyIdentity(available.property));
});

test('individual availability aligns by position and controls public visibility, options and CRM',()=>{
 const property=parse(',availabilityStatus,bedrooms',',not available+AVAILABLE,2+3',row.replace('1000000','1000000+2000000'));
 const result=validate(property);
 assert.equal(result.error,undefined);
 assert.equal(result.property.variants.length,2);
 assert.equal(result.property.listingStatus,'available');
 assert.equal(Object.hasOwn(result.property,'availabilityStatus'),false);
 assert.deepEqual(result.property.variants.map(v=>v.availabilityStatus),['not available','available']);
 assert.deepEqual(availableOptionIndices(result.property),[1]);
 assert.equal(isPublicListing(result.property),true);
 assert.equal(isRequestedOptionAvailable(result.property,1),false);
 assert.equal(isRequestedOptionAvailable(result.property,2),true);
 assert.equal(isRequestedOptionAvailable(result.property,3),false);
 assert.equal(isRequestedOptionAvailable(result.property,'2'),false);
 assert.equal(isRequestedOptionAvailable(result.property,undefined),true);
 const snapshot=propertyListingSnapshot({_id:new ObjectId(),...result.property});
 assert.deepEqual(snapshot.variants.map(v=>v.availabilityStatus),['not available','available']);
 assert.equal(snapshot.listingStatus,'available');
 assert.equal(snapshot.variantSyncVersion,2);
 const available=availableOptionIndices(result.property).map(i=>result.property.variants[i]);
 assert.equal(propertyPriceRange({...result.property,variants:available}).min,2000000);
 const allUnavailable=check(',availabilityStatus',',not available+not available');
 assert.equal(allUnavailable.property.listingStatus,'withdrawn');
 assert.equal(isPublicListing(allUnavailable.property),false);
 assert.equal(isPublicListing({...allUnavailable.property,listingStatus:'available'}),false);
 assert.equal(propertyListingSnapshot({_id:new ObjectId(),...allUnavailable.property,listingStatus:'available'}).listingStatus,'withdrawn');
 const withdrawn={...result.property,listingStatus:'suspended'};
 assert.deepEqual(availableOptionIndices(withdrawn),[]);
 assert.equal(propertyOptionAvailability(withdrawn,1),'not available');
 assert.deepEqual(propertyListingSnapshot({_id:new ObjectId(),...withdrawn}).variants.map(v=>v.availabilityStatus),['not available','not available']);
});

test('invalid or mismatched individual availability is rejected',()=>{
 assert.throws(()=>parse(',availabilityStatus,bedrooms',',available+not available,2+3+4'),/same number/);
 assert.throws(()=>parse(',availabilityStatus',',available+'),/non-blank/);
 assert.match(check(',availabilityStatus',',available+unknown').error,/availability status/);
 assert.match(check(',availabilityStatus,listingStatus',',available+not available,withdrawn').error,/conflict/);
 assert.match(check(',availabilityStatus,listingStatus',',not available+not available,available').error,/conflict/);
 assert.match(validate({...parse(),variants:[{availabilityStatus:'available'},{price:300}]}).error,/availability status/);
 assert.match(validate({...parse(',availabilityStatus',',available'),variants:[{availabilityStatus:'available'},{availabilityStatus:'not available'}]}).error,/either shared/);
});

test('blank option availability is retained and scalar availability resets overrides on update',()=>{
 const previous=check(',availabilityStatus,bedrooms',',not available+available,2+3').property;
 const noAvailability=check(',bedrooms',',4+5');
 const preserved=csvUpdateFields(noAvailability.property,noAvailability.supplied,previous.variants,previous.listingStatus);
 assert.deepEqual(preserved.variants,[{bedrooms:4,availabilityStatus:'not available'},{bedrooms:5,availabilityStatus:'available'}]);
 assert.equal(Object.hasOwn(preserved,'listingStatus'),false);
 const mismatch=check(',bedrooms',',4+5+6');
 assert.throws(()=>csvUpdateFields(mismatch.property,mismatch.supplied,previous.variants,previous.listingStatus),/count changed/);
 for(const status of ['available','not available']){
  const update=check(',availabilityStatus',','+status);
  const patch=csvUpdateFields(update.property,update.supplied,previous.variants,previous.listingStatus);
  assert.deepEqual(patch.variants,[{bedrooms:2},{bedrooms:3}]);
  assert.deepEqual(availableOptionIndices({...previous,...patch}),status==='available'?[0,1]:[]);
 }
 const mixed=check(',availabilityStatus',',available+not available');
 const patch=csvUpdateFields(mixed.property,mixed.supplied,previous.variants,previous.listingStatus);
 assert.deepEqual(patch.variants,[{bedrooms:2,availabilityStatus:'available'},{bedrooms:3,availabilityStatus:'not available'}]);
});

test('downloadable CSV template includes individual availability and a valid example',()=>{
 const template=readFileSync(new URL('../public/property-import-template.csv',import.meta.url),'utf8');
 const [example]=parseCsv(template);
 assert.deepEqual(example.property.variants.map(v=>v.availabilityStatus),['available','not available']);
 assert.equal(validate(example.property).error,undefined);
});

test('update is the default, selection does not reset mode and preview uses the current mode',()=>{
 assert.equal(DEFAULT_CSV_IMPORT_MODE,'update');
 const result=check(',availabilityStatus',',available');
 const [plan]=planCsvRows([{lineNumber:2,property:result.property,supplied:result.supplied,errors:[]}],[{...result.property,id:'existing'}]);
 assert.equal(actionForRow(plan,DEFAULT_CSV_IMPORT_MODE),'update');
 assert.equal(actionForRow(plan,'skip'),'skip');
 const source=readFileSync(new URL('../components/admin-property-csv-import.tsx',import.meta.url),'utf8');
 assert.match(source,/useState<ImportMode>\(DEFAULT_CSV_IMPORT_MODE\)/);
 assert.doesNotMatch(source,/setMode\('skip'\)/);
 assert.match(source,/await previewRows\(parsedRows, mode\)/);
 assert.match(source,/await previewRows\(rows, nextMode\)/);
 assert.match(source,/Import new and update existing \(default\)/);
});
