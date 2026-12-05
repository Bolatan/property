import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Inquiries, Inspections, Properties, SiteContent, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';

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
    const [userDocs, listingDocs, inquiryDocs, inspectionDocs, auditDocs] = await Promise.all([users.find({}).toArray(), properties.find({}).toArray(), inquiries.find({}).toArray(), inspections.find({}).toArray(), events.find({}).sort({ createdAt: -1 }).limit(50).toArray()]);
    return NextResponse.json({ metrics: { users: userDocs.length, activeListings: listingDocs.filter((item) => item.status !== 'sold' && (!item.listingStatus || item.listingStatus === 'available')).length, totalListings: listingDocs.length, pendingListings: listingDocs.filter((item) => item.listingStatus === 'pending' || item.verificationStatus === 'pending').length, inquiries: inquiryDocs.length, inspections: inspectionDocs.length }, users: userDocs.map(({ passwordHash: _hash, passwordSalt: _salt, ...user }) => user), listings: listingDocs, audit: auditDocs });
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
      const update = await (await Properties()).updateOne({ listingId: targetId }, { $set: { listingStatus: status, moderatedAt: new Date().toISOString() } });
      if (!update.matchedCount) return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
      await audit(result.auth!.user.id, 'listing.status.changed', 'property', targetId, { status });
    } else if (action === 'user-role') {
      const role = body.role;
      if (!['buyer', 'tenant', 'owner', 'agent', 'developer', 'business', 'admin'].includes(role)) return NextResponse.json({ error: 'Unsupported user role.' }, { status: 400 });
      if (targetId === result.auth!.user.id) return NextResponse.json({ error: 'You cannot change your own administrator role.' }, { status: 400 });
      const update = await (await Users()).updateOne({ id: targetId }, { $set: { role, tokenVersion: (body.tokenVersion || 0) + 1 } });
      if (!update.matchedCount) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      await audit(result.auth!.user.id, 'user.role.changed', 'user', targetId, { role });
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
