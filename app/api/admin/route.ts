import { listingChanged, syncPropertyListing } from '@/lib/crm-property-sync';
import { invalidatePropertyCache } from '@/lib/public-cache';
import { isPublicListing } from '@/lib/property-discovery';
import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Inquiries, Inspections, Properties, SiteContent, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { isAdminUserRole, updateManagedUser } from '@/lib/admin-users';

export const dynamic = 'force-dynamic';
async function admin(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (auth.user.role !== 'admin') return { response: NextResponse.json({ error: 'Administrator access required.' }, { status: 403 }) };
  return { auth };
}
async function audit(actorId: string, action: string, targetType: string, targetId: string, details?: Record<string, unknown>) {
  await (await AuditEvents()).insertOne({ actorId, action, targetType, targetId, details, createdAt: new Date().toISOString() });
}
export async function GET(request: NextRequest) {
  const result = await admin(request); if (result.response) return result.response;
  try {
    const [users, properties, inquiries, inspections, events] = await Promise.all([Users(), Properties(), Inquiries(), Inspections(), AuditEvents()]);
    const [userDocs, listingDocs, inquiryDocs, inspectionDocs, auditDocs] = await Promise.all([users.find({}, { projection: { id: 1, name: 1, email: 1, role: 1, verified: 1 } }).toArray(), properties.find({}).toArray(), inquiries.find({}).toArray(), inspections.find({}).toArray(), events.find({}).sort({ createdAt: -1 }).limit(50).toArray()]);
    return NextResponse.json({ metrics: { users: userDocs.length, activeListings: listingDocs.filter(isPublicListing).length, totalListings: listingDocs.length, pendingListings: listingDocs.filter((item) => item.listingStatus === 'pending' || item.verificationStatus === 'pending').length, inquiries: inquiryDocs.length, inspections: inspectionDocs.length }, users: userDocs.map(({ id, name, email, role, verified }) => ({ id, name, email, role, verified })), listings: listingDocs, audit: auditDocs });
  } catch (error) { console.error('Admin dashboard load failed', error); return NextResponse.json({ error: 'Unable to load administration data.' }, { status: 500 }); }
}
export async function PATCH(request: NextRequest) {
  const result = await admin(request); if (result.response) return result.response;
  try {
    const body = await request.json();
    const { action, targetId } = body;
    if (typeof targetId !== 'string' || !targetId) return NextResponse.json({ error: 'Target ID is required.' }, { status: 400 });
    if (action === 'listing-status') {
      const status = body.status;
      if (!['available', 'suspended', 'withdrawn', 'sold', 'rented', 'pending'].includes(status)) return NextResponse.json({ error: 'Unsupported listing status.' }, { status: 400 });
      const collection = await Properties();
      const property = await collection.findOne({ listingId: targetId }, { projection: { _id: 1 } });
      if (!property) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
      const update = await collection.updateOne({ _id: property._id }, { $set: { listingStatus: status, moderatedAt: new Date().toISOString(), crmListingPending: true }, $inc: listingChanged });
      if (!update.matchedCount) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
      invalidatePropertyCache();
      await syncPropertyListing(property._id);
      await audit(result.auth!.user.id, 'listing.status.changed', 'property', targetId, { status });
    } else if (action === 'user-role') {
      if (!isAdminUserRole(body.role)) return NextResponse.json({ error: 'Unsupported user role.' }, { status: 400 });
      const updated = await updateManagedUser(result.auth!.user.id, targetId, { role: body.role });
      if (!updated.ok) return NextResponse.json({ error: updated.error }, { status: updated.status });
    } else if (action === 'agent-verify') {
      const verified = body.verified === true;
      const update = await (await Users()).updateOne({ id: targetId, role: 'agent' }, { $set: { verified } });
      if (!update.matchedCount) return NextResponse.json({ error: 'Agent not found.' }, { status: 404 });
      await audit(result.auth!.user.id, 'agent.verification.changed', 'user', targetId, { verified });
    } else return NextResponse.json({ error: 'Unsupported admin action.' }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) { console.error('Admin action failed', error); return NextResponse.json({ error: 'Unable to complete admin action.' }, { status: 500 }); }
}

export async function PUT(request: NextRequest) {
  const result = await admin(request); if (result.response) return result.response;
  try {
    const { key, value } = await request.json();
    if (typeof key !== 'string' || !/^[a-z0-9_-]{2,64}$/i.test(key)) return NextResponse.json({ error: 'Content key is invalid.' }, { status: 400 });
    const document = { key, value, updatedAt: new Date().toISOString(), updatedBy: result.auth!.user.id };
    await (await SiteContent()).updateOne({ key }, { $set: document }, { upsert: true });
    await audit(result.auth!.user.id, 'site-content.updated', 'content', key);
    return NextResponse.json({ ok: true });
  } catch (error) { console.error('Content update failed', error); return NextResponse.json({ error: 'Unable to update site content.' }, { status: 500 }); }
}
