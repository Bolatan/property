import { invalidatePropertyCache } from '@/lib/public-cache';
import { canManageBusiness, canAdminister, canChangeAvailability } from '@/lib/business-permissions';
import { listingChanged, syncPropertyListing, deleteSyncedProperty } from '@/lib/crm-property-sync';
import { ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Properties } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { validateAdminProperty } from '@/lib/admin-properties';
import { variantFields } from '@/lib/property-variants';
import { deletePropertyMediaAssets } from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

async function requireBusinessManager(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (!canManageBusiness(auth.user.role)) return { response: NextResponse.json({ error: 'Business Manager or Administrator access required.' }, { status: 403 }) };
  return { auth };
}

async function resolveProperty(id: string) {
  const properties = await Properties();
  let property = await properties.findOne({ listingId: id });
  if (property) return { properties, property, filter: { listingId: id } as const };
  if (ObjectId.isValid(id)) {
    const objectId = new ObjectId(id);
    property = await properties.findOne({ _id: objectId });
    if (property) return { properties, property, filter: { _id: objectId } as const };
  }
  return { properties, property: null, filter: null };
}

async function writeAudit(actorId: string, action: string, targetId: string, details?: Record<string, unknown>) {
  await (await AuditEvents()).insertOne({ actorId, action, targetType: 'property', targetId, details, createdAt: new Date().toISOString() });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const result = await requireBusinessManager(request);
  if (result.response) return result.response;
  try {
    const validation = validateAdminProperty(await request.json());
    if (!validation.property) return NextResponse.json({ error: validation.error }, { status: 400 });
    const { properties, property, filter } = await resolveProperty(params.id);
    if (!property || !filter) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    validation.property.listingId = property.listingId || params.id;
    if (!canChangeAvailability(result.auth!.user.role, property, validation.property.listingStatus)) return NextResponse.json({ error: 'Administrator approval is required to reactivate this listing.' }, { status: 403 });
    const { virtualTourUrl, verified, verificationStatus, ...fields } = validation.property;
    for (const key of variantFields(property.variants)) if (key !== 'availabilityStatus') delete fields[key];
    const verification = canAdminister(result.auth!.user.role) ? { verified, verificationStatus } : {};
    const update = await properties.updateOne({_id:property._id, ...(!canAdminister(result.auth!.user.role) ? { listingStatus: property.listingStatus, verificationStatus: property.verificationStatus } : {})}, {
      $set: { ...fields, ...verification, ...(virtualTourUrl ? { virtualTourUrl } : {}), crmListingPending: true },
      ...(virtualTourUrl === '' ? { $unset: { virtualTourUrl: '' } } : {}),
      $inc: listingChanged,
    });
    if (!update.matchedCount) return NextResponse.json({ error: 'Property changed or was removed. Reload before editing.' }, { status: 409 });
    invalidatePropertyCache();
    await syncPropertyListing(property._id);
    await writeAudit(result.auth!.user.id, 'property.updated', property.listingId || params.id, { title: validation.property.title });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin property update failed', error);
    return NextResponse.json({ error: 'Unable to update this property.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const result = await requireBusinessManager(request);
  if (result.response) return result.response;
  if (!canAdminister(result.auth!.user.role)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  try {
    const { properties, property, filter } = await resolveProperty(params.id);
    if (!property || !filter) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const deleted = await deleteSyncedProperty(property._id);
    if (!deleted) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    invalidatePropertyCache();
    const targetId = property.listingId || params.id;
    try {
      await deletePropertyMediaAssets(targetId, deleted.media || []);
    } catch (mediaCleanupError) {
      console.error('Deleted property media cleanup failed', mediaCleanupError);
    }
    await writeAudit(result.auth!.user.id, 'property.deleted', targetId, { title: property.title });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin property deletion failed', error);
    return NextResponse.json({ error: 'Unable to delete this property.' }, { status: 500 });
  }
}

