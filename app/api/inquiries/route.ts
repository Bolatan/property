import { isPublicListing } from '@/lib/property-discovery';
import { isRequestedOptionAvailable } from '@/lib/property-variants';
import { canManageBusiness, canManageEnquiry, isEnquiryAssignee } from '@/lib/business-permissions';
import { ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Inquiries, Properties, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { emailConfigured, sendMail } from '@/lib/mailer';
import { syncInquiryToCrm } from '@/lib/crm-lead-sync';

export const dynamic = 'force-dynamic';
function jsonError(message: string, status: number) { return NextResponse.json({ error: message }, { status }); }
async function notifyResponsibleParty(email: string | undefined, title: string, name: string) {
  if (!email || !emailConfigured()) return;
  const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  try { await sendMail({ to: email, subject: `New enquiry: ${title}`, text: `${name} sent a property enquiry for ${title}. Sign in to your OiK account to review it${appUrl ? `: ${appUrl}/account/inquiries` : '.'}` }); }
  catch (error) { console.error('Inquiry notification could not be sent', error); }
}
export async function GET(request: NextRequest) {
  const id = request.nextUrl.pathname.split('/').filter(Boolean).pop(); if (!id) return jsonError('Property not found.', 404);
  try {
    const properties = await Properties(); let property = await properties.findOne({ listingId: id });
    if (!property && ObjectId.isValid(id)) property = await properties.findOne({ _id: new ObjectId(id) });
    if (!property || !isPublicListing(property)) return jsonError('Property not found or is no longer available.', 404);
    const partyId = property.agentId || property.ownerId; let responsibleParty: Record<string, unknown> | null = null;
    if (partyId) { const user = await (await Users()).findOne({ id: partyId }); if (user) responsibleParty = { name: user.name, role: user.role, verified: user.verified === true, ...(user.publicContact === true || user.agentProfile?.publicContact ? { email: user.email, phone: user.phone, whatsapp: user.whatsapp || user.phone } : {}) }; }
    return NextResponse.json({ property: { ...property, _id: property._id && typeof property._id === 'object' && 'toHexString' in property._id ? (property._id as ObjectId).toHexString() : id }, responsibleParty });
  } catch (error) { console.error('Property detail load failed', error); return jsonError('Unable to load this property right now.', 500); }
}
export async function POST(request: NextRequest) {
  try {
    const body = await request.json(); const { name, email, phone, message, propertyId } = body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof phone !== 'string' || phone.trim().length < 7 || typeof message !== 'string' || message.trim().length < 5 || typeof propertyId !== 'string' || !propertyId.trim()) return jsonError('Enter your name, valid email and phone, and an enquiry message.', 400);
    const properties = await Properties(); let property = await properties.findOne({ listingId: propertyId });
    if (!property && ObjectId.isValid(propertyId)) property = await properties.findOne({ _id: new ObjectId(propertyId) });
    if (!property || !isPublicListing(property) || !isRequestedOptionAvailable(property, body.optionNumber)) return jsonError('This property or selected option is no longer available for enquiries.', 404);
    const auth = await getAuthenticatedUser(request); const ownerId = property.agentId || property.ownerId || undefined;
    const inquiry = { name: name.trim().slice(0, 200), email: normalizedEmail.slice(0, 320), phone: phone.trim().slice(0, 50), message: message.trim().slice(0, 4000), propertyId, propertyTitle: property.title, ownerId, requesterId: auth?.user.id, createdAt: new Date().toISOString(), status: 'new' as const, crmSyncPending: true };
    const inserted = await (await Inquiries()).insertOne(inquiry);
    await syncInquiryToCrm(inserted.insertedId, inquiry);
    let responsibleEmail: string | undefined; if (ownerId) responsibleEmail = (await (await Users()).findOne({ id: ownerId }))?.email;
    await notifyResponsibleParty(responsibleEmail, property.title, inquiry.name);
    return NextResponse.json({ ok: true, inquiryId: inserted.insertedId?.toString() }, { status: 201 });
  } catch (error) { console.error('Property enquiry submission failed', error); return jsonError('Unable to send your enquiry right now.', 500); }
}
export async function PUT(request: NextRequest) {
  const auth = await getAuthenticatedUser(request); if (!auth) return jsonError('Please sign in to view enquiries.', 401);
  try {
    const currentUser = auth.user; if (!['agent', 'owner', 'admin', 'business'].includes(currentUser.role)) return jsonError('Your account role cannot view enquiry history.', 403);
    const inquiries = await (await Inquiries()).find({}).sort({ createdAt: -1 }).toArray();
    const rows = currentUser.role === 'admin' || currentUser.role === 'business' ? inquiries : inquiries.filter((inquiry) => inquiry.ownerId === currentUser.id);
    const assignees = canManageBusiness(currentUser.role)
      ? await (await Users()).find({ role: { $in: ['agent', 'owner'] }, isActive: { $ne: false } }, { projection: { _id: 0, id: 1, name: 1, role: 1 } }).sort({ name: 1 }).toArray()
      : [];
    return NextResponse.json({ inquiries: rows, assignees, canAssign: canManageBusiness(currentUser.role) });
  } catch (error) { console.error('Enquiry history load failed', error); return jsonError('Unable to load enquiry history.', 500); }
}
export async function PATCH(request: NextRequest) {
  const auth = await getAuthenticatedUser(request); if (!auth) return jsonError('Please sign in to manage enquiries.', 401);
  if (!['agent', 'owner', 'admin', 'business'].includes(auth.user.role)) return jsonError('Your account role cannot update enquiry statuses.', 403);
  try {
    const { inquiryId, status, ownerId } = await request.json();
    const assigning = ownerId !== undefined;
    if (typeof inquiryId !== 'string' || !inquiryId || (assigning ? typeof ownerId !== 'string' || !ownerId || status !== undefined : !['contacted', 'qualified', 'inspection', 'converted', 'closed'].includes(status))) return jsonError('Provide a valid enquiry ID and status or assignee.', 400);
    if (assigning && !canManageBusiness(auth.user.role)) return jsonError('Only management can assign enquiries.', 403);
    const collection = await Inquiries();
    const filter = ObjectId.isValid(inquiryId) ? { _id: new ObjectId(inquiryId) } : { id: inquiryId };
    const inquiry = await collection.findOne(filter);
    if (!inquiry) return jsonError('Enquiry not found.', 404);
    if (!canManageEnquiry(auth.user.role, auth.user.id, inquiry.ownerId)) return jsonError('You are not authorized to update this enquiry.', 403);
    if (assigning) {
      const assignee = await (await Users()).findOne({ id: ownerId, isActive: { $ne: false } });
      if (!assignee || !isEnquiryAssignee(assignee.role)) return jsonError('Choose an active agent or property owner.', 400);
      await collection.updateOne({ _id: inquiry._id }, { $set: { ownerId, updatedAt: new Date().toISOString() } });
      await (await AuditEvents()).insertOne({ actorId: auth.user.id, action: 'inquiry.assigned', targetType: 'inquiry', targetId: inquiryId, details: { ownerId, previousOwnerId: inquiry.ownerId }, createdAt: new Date().toISOString() });
      await notifyResponsibleParty(assignee.email, inquiry.propertyTitle || 'Property enquiry', inquiry.name);
      return NextResponse.json({ ok: true, ownerId });
    }
    // Include ownership in the mutation filter for non-management users.
    const updated = await collection.updateOne({ _id: inquiry._id, ...(!canManageBusiness(auth.user.role) ? { ownerId: auth.user.id } : {}) }, { $set: { status, updatedAt: new Date().toISOString() } });
    if (!updated.matchedCount) return jsonError('Enquiry assignment has changed. Reload the page.', 409);
    if (canManageBusiness(auth.user.role)) await (await AuditEvents()).insertOne({ actorId: auth.user.id, action: 'inquiry.status.changed', targetType: 'inquiry', targetId: inquiryId, details: { status }, createdAt: new Date().toISOString() });
    return NextResponse.json({ ok: true, status });
  } catch (error) { console.error('Enquiry update failed', error); return jsonError('Unable to update enquiry.', 500); }
}

