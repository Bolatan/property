import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterAdminProperties } from '../lib/admin-property-filters.ts';

const listings = [
  { listingId:'A', title:'Lekki home', location:'Lekki', state:'Lagos', listingStatus:'available', type:'house', featured:true },
  { listingId:'B', title:'Lekki flat', location:'Lekki', state:'Lagos', listingStatus:'sold', type:'apartment', featured:true },
  { listingId:'C', title:'Abuja flat', location:'Wuse', state:'FCT', listingStatus:'available', type:'flat', featured:false },
  { listingId:'D', title:'Lagos plot', location:'Ajah', state:'Lagos', type:'land' },
];
const defaults = {query:'',status:'all',category:'all',featured:'all'};
const select = (filters,rows=listings) => filterAdminProperties(rows,{...defaults,...filters}).map(p=>p.listingId);
test('featured filter separates featured and non-featured including legacy records',()=>{
  assert.deepEqual(select({}),['A','B','C','D']);
  assert.deepEqual(select({featured:'featured'}),['A','B']);
  assert.deepEqual(select({featured:'not-featured'}),['C','D']);
});
test('featured filter combines with search, category and listing status',()=>{
  assert.deepEqual(select({featured:'featured',query:' LEKKI ',category:'flat',status:'sold'}),['B']);
  assert.deepEqual(select({featured:'not-featured',query:'lagos',category:'plot',status:'pending'}),['D']);
  assert.deepEqual(select({featured:'featured',status:'available',category:'flat'}),[]);
});
test('toggle changes are immediately reflected in both filtered views',()=>{
  const changed=listings.map(p=>p.listingId==='A'?{...p,featured:false}:p);
  assert.deepEqual(select({featured:'featured'},changed),['B']);
  assert.deepEqual(select({featured:'not-featured'},changed),['A','C','D']);
});
test('filter is accessible and the landing page limit remains six available featured properties',()=>{
  const ui=readFileSync(new URL('../components/admin-properties.tsx',import.meta.url),'utf8');
  assert.match(ui,/Filter by featured status/);
  assert.match(ui,/value=\{featuredFilter\}/);
  assert.match(ui,/featured: featuredFilter/);
  assert.match(ui,/<option value="not-featured">Not featured<\/option>/);
  const landing=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
  assert.match(landing,/getHomeListings\(\)/);
  const publicReads=readFileSync(new URL('../lib/public-properties.ts',import.meta.url),'utf8');
  assert.match(publicReads,/find\(\{ \.\.\.publicListingFilter, featured: true \}.*limit\(6\)/);
  assert.match(publicReads,/featured.filter\(isPublicListing\)/);
});
