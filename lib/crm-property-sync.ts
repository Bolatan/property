import { createHmac } from 'node:crypto';
import type { ObjectId, WithId } from 'mongodb';
import { Properties, PropertyTombstones, type PropertyDoc } from './models';
import { getMongoClient } from './mongo';
import { normalizePropertyType } from './property-types';
import { selectPropertyVariant, propertyOptionAvailability, availableOptionIndices } from './property-variants';

export const listingCreated = { crmListingRevision: 1, crmListingPending: true };
export const listingChanged = { crmListingRevision: 1 };
const site = process.env.PROPERTY_PUBLIC_URL || 'https://property-five-puce.vercel.app';
function url(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value || value.length > 2000) return;
  try { const u = new URL(value, site); if (u.protocol === 'https:' && !u.username && !u.password) return u.href; } catch {}
}
const strings = (values: string[] = []) => values.slice(0,50).map(url).filter((v): v is string => !!v);
export const PROPERTY_VARIANT_SYNC_VERSION = 2;
// Bump an existing variable listing's revision once, even if its old scalar
// snapshot was marked synced. Retries share that revision until a normal edit.
export const needsVariantResync = { 'variants.1': { $exists: true }, crmListingVariantSyncVersion: { $ne: PROPERTY_VARIANT_SYNC_VERSION } };
export const pendingListingFilter = { $or: [{ crmListingPending: { $ne: false } }, needsVariantResync] };
export function crmListingNeedsSync(p: Pick<PropertyDoc, 'crmListingPending' | 'variants' | 'crmListingVariantSyncVersion'>): boolean {
  return p.crmListingPending !== false || ((p.variants?.length || 0) > 1 && p.crmListingVariantSyncVersion !== PROPERTY_VARIANT_SYNC_VERSION);
}
function optionAttributes(p: PropertyDoc) {
  return {
    priceMinor: Math.round(p.price * 100), priceLabel: p.priceLabel,
    bedrooms: p.bedrooms, bqRooms: p.bqRooms ?? undefined, bathrooms: p.bathrooms,
    parkingSpaces: p.parkingSpaces, areaSqm: p.areaSqm, description: p.description,
  };
}
export function propertyListingSnapshot(p: WithId<PropertyDoc>) {
  let listingStatus = p.listingStatus || (p.verificationStatus === 'pending' ? 'pending' : p.verificationStatus === 'rejected' ? 'suspended' : p.status === 'sold' ? 'sold' : 'available');
  if (listingStatus === 'available' && p.variants?.length && !availableOptionIndices({ ...p, listingStatus }).length) listingStatus = 'withdrawn';
  return {
    listingId: p.listingId || String(p._id), title: p.title, location: p.location, state: p.state,
    type: normalizePropertyType(p.type) ?? p.type, status: p.status, listingStatus,
    ...optionAttributes(p), currency: 'NGN',
    // Explicit [] clears any previous options. Each option inherits shared values.
    variantSyncVersion: PROPERTY_VARIANT_SYNC_VERSION,
    variants: (p.variants || []).map((_, index) => ({ optionNumber: index + 1, ...optionAttributes(selectPropertyVariant(p, index)), availabilityStatus: propertyOptionAvailability({...p, listingStatus}, index) })),
    featured: !!p.featured, verified: !!p.verified, verificationStatus: p.verificationStatus,
    image: url(p.image), images: strings(p.images), virtualTourUrl: url(p.virtualTourUrl),
    media: (p.media || []).slice(0,50).flatMap(m => {
      const link = url(m.url);
      return link ? [{id:m.id,type:m.type,name:m.name,contentType:m.contentType,size:m.size,url:link,uploadedAt:m.uploadedAt}] : [];
    }),
  };
}
export function crmListingAcknowledged(result: unknown, requireOptionAck: boolean): boolean {
  if (!result || typeof result !== 'object') return false;
  const response = result as { ok?: boolean; variantSyncVersion?: number };
  return response.ok === true && (!requireOptionAck || response.variantSyncVersion === PROPERTY_VARIANT_SYNC_VERSION);
}
async function send(event: object, requireOptionAck = false): Promise<boolean> {
  const secret = process.env.CRM_PROPERTY_WEBHOOK_SECRET?.trim();
  if (!secret || secret.length < 32) return false;
  const target = new URL(process.env.CRM_PROPERTY_WEBHOOK_URL || 'https://crm-eight-sigma-12.vercel.app/backend/v1/oik/public/website-properties');
  if (target.protocol !== 'https:' || target.username || target.password) return false;
  const body = JSON.stringify(event);
  const bypass = process.env.CRM_VERCEL_PROTECTION_BYPASS;
  const response = await fetch(target, { method:'POST', redirect:'manual', signal:AbortSignal.timeout(4000), headers:{
    'Content-Type':'application/json', 'x-oik-signature':createHmac('sha256',secret).update(body).digest('hex'),
    ...(bypass ? {'x-vercel-protection-bypass':bypass} : {}),
  },body });
  if (!response.ok) return false;
  const result = await response.json();
  return crmListingAcknowledged(result, requireOptionAck);
}
export async function syncPropertyListing(id: ObjectId): Promise<boolean> {
  try {
    const collection = await Properties();
    // Atomic, idempotent preparation includes listings synced before options
    // were added. Do not increment on delivery failure or every retry.
    await collection.updateOne({_id:id,...needsVariantResync}, {
      $inc: listingChanged, $set: { crmListingVariantSyncVersion: PROPERTY_VARIANT_SYNC_VERSION, crmListingPending: true },
    });
    const row = await collection.findOne({_id:id});
    if (!row) return false;
    const revision = row.crmListingRevision ?? 0;
    const filter = {_id:id, ...(revision === 0 ? {$or:[{crmListingRevision:0},{crmListingRevision:{$exists:false}}]} : {crmListingRevision:revision})};
    await collection.updateOne(filter,{$set:{crmListingAttemptedAt:new Date().toISOString()}});
    // A formerly variable listing also requires acknowledgement when clearing
    // its options; ordinary listings remain compatible with older receivers.
    const requiresOptions = (row.crmListingVariantSyncVersion || 0) >= 1 || (row.variants?.length || 0) > 1;
    const ok = await send({sourceId:String(id),revision,operation:'upsert',snapshot:propertyListingSnapshot(row)}, requiresOptions);
    if (ok) await collection.updateOne(filter,{$set:{crmListingPending:false}});
    return ok;
  } catch { console.error('CRM property listing delivery pending'); return false; }
}
async function syncTombstone(id: ObjectId): Promise<boolean> {
  try {
    const collection = await PropertyTombstones();
    const row = await collection.findOne({_id:id});
    if (!row) return false;
    await collection.updateOne({_id:id},{$set:{crmListingAttemptedAt:new Date().toISOString()}});
    const ok = await send({sourceId:String(id),revision:row.revision,operation:'delete'});
    if (ok) await collection.updateOne({_id:id,revision:row.revision},{$set:{crmListingPending:false}});
    return ok;
  } catch { console.error('CRM property removal delivery pending'); return false; }
}
/** Persist the removal event atomically with deletion, before sending it to CRM. */
export async function deleteSyncedProperty(id: ObjectId): Promise<WithId<PropertyDoc> | null> {
  const client = await getMongoClient();
  const properties = await Properties();
  const tombstones = await PropertyTombstones();
  const session = client.startSession();
  let deleted: WithId<PropertyDoc> | null = null;
  try {
    await session.withTransaction(async () => {
      deleted = await properties.findOne({_id:id},{session});
      if (!deleted) return;
      await properties.deleteOne({_id:id},{session});
      await tombstones.insertOne({_id:id,revision:(deleted.crmListingRevision ?? 0)+1,crmListingPending:true},{session});
    });
  } finally { await session.endSession(); }
  if (deleted) await syncTombstone(id);
  return deleted;
}
export async function retryPendingCrmListings(includeRemovals = true) {
  const properties = await Properties();
  const tombstones = await PropertyTombstones();
  const [listings, removals] = await Promise.all([
    properties.find(pendingListingFilter).sort({crmListingAttemptedAt:1,_id:1}).limit(20).toArray(),
    includeRemovals ? tombstones.find({crmListingPending:true}).sort({crmListingAttemptedAt:1,_id:1}).limit(10).toArray() : Promise.resolve([]),
  ]);
  const results = await Promise.all([...listings.map(p=>syncPropertyListing(p._id)),...removals.map(p=>syncTombstone(p._id))]);
  return {attempted:results.length,synced:results.filter(Boolean).length,pending:await properties.countDocuments(pendingListingFilter)+(includeRemovals ? await tombstones.countDocuments({crmListingPending:true}) : 0)};
}

