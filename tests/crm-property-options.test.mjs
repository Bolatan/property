import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { propertyListingSnapshot, crmListingAcknowledged, crmListingNeedsSync, pendingListingFilter, needsVariantResync, PROPERTY_VARIANT_SYNC_VERSION } from '../lib/crm-property-sync.ts';
import { parseCsv } from '../components/admin-property-csv-import.tsx';
import { validateCsvProperty, csvNewProperty } from '../lib/property-csv-images.ts';

const csv = 'title,location,state,type,status,price,bedrooms,bqRooms,bathrooms,parkingSpaces,description,areaSqm,images\nGarden Estate,Lekki,Lagos,house,for-sale,45000000+65000000,2+3,0+1,2+3,2,Two bed+Three bed,,/cover.jpg|/gallery.jpg';
const parsed = validateCsvProperty(parseCsv(csv)[0].property);
const listing = { _id: new ObjectId('0123456789abcdef01234567'), ...csvNewProperty(parsed.property,parsed.supplied), crmListingRevision:1, crmListingPending:false };

test('CSV options are individually serialized with currency, inherited values and optional area', () => {
  const snapshot = JSON.parse(JSON.stringify(propertyListingSnapshot(listing)));
  assert.equal(snapshot.priceMinor, 4500000000);
  assert.equal(snapshot.listingId, listing.listingId);
  assert.deepEqual(snapshot.variants, [
    {optionNumber:1,priceMinor:4500000000,bedrooms:2,bqRooms:0,bathrooms:2,parkingSpaces:2,description:'Two bed',availabilityStatus:'available'},
    {optionNumber:2,priceMinor:6500000000,bedrooms:3,bqRooms:1,bathrooms:3,parkingSpaces:2,description:'Three bed',availabilityStatus:'available'},
  ]);
  assert.equal(snapshot.currency,'NGN');
  assert.equal(snapshot.images.length,2);
  assert.equal(snapshot.variants[1].areaSqm,undefined);
  assert.equal(snapshot.variants[0].images,undefined);
});

test('shared and individually overridden price labels and areas survive synchronization', () => {
  const snapshot = propertyListingSnapshot({...listing,priceLabel:'per year',areaSqm:250,variants:[{price:100,areaSqm:300},{price:200,priceLabel:'per month'}]});
  assert.deepEqual(snapshot.variants.map(v=>[v.priceMinor,v.priceLabel,v.areaSqm]), [[10000,'per year',300],[20000,'per month',250]]);
});

test('single listings and removal of all options serialize an explicit empty array', () => {
  for(const variants of [undefined,[]]){
    const snapshot = propertyListingSnapshot({...listing,variants});
    assert.deepEqual(snapshot.variants,[]);
    assert.equal(snapshot.priceMinor,4500000000);
  }
});

test('legacy receiver acknowledgements never mark previously variable listings as synced', () => {
  assert.equal(crmListingAcknowledged({ok:true},true),false);
  assert.equal(crmListingAcknowledged({ok:true,variantSyncVersion:1},true),false);
  assert.equal(crmListingAcknowledged({ok:true,variantSyncVersion:PROPERTY_VARIANT_SYNC_VERSION},true),true);
  assert.equal(crmListingAcknowledged({ok:true,variantSyncVersion:PROPERTY_VARIANT_SYNC_VERSION},false),true);
  assert.equal(crmListingAcknowledged({ok:false,variantSyncVersion:PROPERTY_VARIANT_SYNC_VERSION},true),false);
  assert.equal(crmListingAcknowledged(null,true),false);
  assert.equal(crmListingAcknowledged({ok:true},false),true);
});

test('already-synced variable records enter one-time backfill; ordinary records and prepared successful ones do not', () => {
  assert.equal(crmListingNeedsSync(listing),true);
  assert.equal(crmListingNeedsSync({...listing,variants:undefined}),false);
  assert.equal(crmListingNeedsSync({...listing,crmListingVariantSyncVersion:1}),true);
  assert.equal(crmListingNeedsSync({...listing,crmListingVariantSyncVersion:2}),false);
  assert.equal(crmListingNeedsSync({...listing,crmListingVariantSyncVersion:2,crmListingPending:true}),true);
  assert.deepEqual(needsVariantResync,{'variants.1':{$exists:true},crmListingVariantSyncVersion:{$ne:2}});
  assert.deepEqual(pendingListingFilter,{$or:[{crmListingPending:{$ne:false}},needsVariantResync]});
});
