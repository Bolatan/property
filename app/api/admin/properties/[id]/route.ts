import { listingChanged, syncPropertyListing, deleteSyncedProperty } from '@/lib/crm-property-sync';
import { ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Properties } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { validateAdminProperty } from '@/lib/admin-properties';
import { deletePropertyMediaAssets } from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

async function requireAdmin(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (auth.user.role !== 'admin') return { response: NextResponse.json({ error: 'Administrator access required.' }, { status: 403 }) };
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
  const result = await requireAdmin(request);
  if (result.response) return result.response;
  try {
    const validation = validateAdminProperty(await request.json());
    if (!validation.property) return NextResponse.json({ error: validation.error }, { status: 400 });
    const { properties, property, filter } = await resolveProperty(params.id);
    if (!property || !filter) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    validation.property.listingId = property.listingId || params.id;
    const { virtualTourUrl, ...fields } = validation.property;
    const update = await properties.updateOne({_id:property._id}, {
      $set: { ...fields, ...(virtualTourUrl ? { virtualTourUrl } : {}), crmListingPending: true },
      ...(virtualTourUrl === '' ? { $unset: { virtualTourUrl: '' } } : {}),
      $inc: listingChanged,
    });
    if (!update.matchedCount) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    await syncPropertyListing(property._id);
    await writeAudit(result.auth!.user.id, 'property.updated', property.listingId || params.id, { title: validation.property.title });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin property update failed', error);
    return NextResponse.json({ error: 'Unable to update this property.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const result = await requireAdmin(request);
  if (result.response) return result.response;
  try {
    const { properties, property, filter } = await resolveProperty(params.id);
    if (!property || !filter) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const deleted = await deleteSyncedProperty(property._id);
    if (!deleted) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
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
