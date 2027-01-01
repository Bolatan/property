import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ObjectId} from 'mongodb';
import {parseCsv} from '../components/admin-property-csv-import.tsx';
import {validateCsvProperty,csvNewProperty} from '../lib/property-csv-images.ts';
import {csvUpdateFields,propertyIdentity} from '../lib/property-csv-duplicates.ts';
import {isPublicListing} from '../lib/property-discovery.ts';
import {propertyListingSnapshot} from '../lib/crm-property-sync.ts';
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

test('availability is shared across all positional property options',()=>{
 const property=parse(',availabilityStatus,bedrooms',',not available,2+3',row.replace('1000000','1000000+2000000'));
 const result=validate(property);
 assert.equal(result.error,undefined);
 assert.equal(result.property.variants.length,2);
 assert.equal(result.property.listingStatus,'withdrawn');
 const snapshot=propertyListingSnapshot({_id:new ObjectId(),...result.property});
 assert.equal(snapshot.variants.length,2);
 assert.equal(snapshot.listingStatus,'withdrawn');
 assert.throws(()=>parse(',availabilityStatus',',available+not available'),/shared by all options/);
 const malicious=validate({...property,variants:[{availabilityStatus:'available'},{availabilityStatus:'not available'}]});
 assert.match(malicious.error,/supported variable attributes/);
});

test('downloadable CSV template includes availabilityStatus and a valid example',()=>{
 const template=readFileSync(new URL('../public/property-import-template.csv',import.meta.url),'utf8');
 const [example]=parseCsv(template);
 assert.equal(example.property.availabilityStatus,'available');
 assert.equal(validate(example.property).error,undefined);
});
