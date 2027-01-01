import { isPublicListing } from '@/lib/property-discovery';
import { isRequestedOptionAvailable } from '@/lib/property-variants';
import { canManageInspection } from '@/lib/business-permissions';
import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Inspections, Properties, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { emailConfigured, sendMail } from '@/lib/mailer';
import { syncInspectionToCrm } from '@/lib/crm-lead-sync';

export const dynamic = 'force-dynamic';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function sendNotice(to: string | undefined, subject: string, text: string) {
  if (!to || !emailConfigured()) return;
  try {
    await sendMail({ to, subject, text });
  } catch (error) {
    console.error('Inspection notification failed', error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { propertyId, name, email, phone, preferredAt, message } = body ?? {};
    const date = typeof preferredAt === 'string' ? new Date(preferredAt) : null;
    if (typeof propertyId !== 'string' || !propertyId.trim() || typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' || !emailPattern.test(email.trim()) || typeof phone !== 'string' || phone.trim().length < 7 || !date || Number.isNaN(date.getTime()) || date.getTime() < Date.now() + 60 * 60 * 1000) {
      return NextResponse.json({ error: 'Provide valid contact details and an inspection date at least one hour in the future.' }, { status: 400 });
    }
    const properties = await Properties();
    let property = await properties.findOne({ listingId: propertyId });
    if (!property && /^[a-f\d]{24}$/i.test(propertyId)) {
      const { ObjectId } = await import('mongodb');
      property = await properties.findOne({ _id: new ObjectId(propertyId) });
    }
    if (!property || !isPublicListing(property) || !isRequestedOptionAvailable(property, body.optionNumber)) {
      return NextResponse.json({ error: 'This property or selected option is not available for inspection requests.' }, { status: 404 });
    }

    const auth = await getAuthenticatedUser(request);
    const ownerId = property.agentId || property.ownerId;
    const now = new Date().toISOString();
    const inspection = {
      id: randomUUID(), propertyId, propertyTitle: property.title,
      requesterId: auth?.user.id, requesterName: name.trim().slice(0, 120),
      requesterEmail: email.trim().toLowerCase().slice(0, 320), requesterPhone: phone.trim().slice(0, 50),
      ownerId, preferredAt: date.toISOString(), message: typeof message === 'string' ? message.trim().slice(0, 1000) : '',
      status: 'requested' as const, createdAt: now, updatedAt: now, crmSyncPending: true,
    };
    await (await Inspections()).insertOne(inspection);
    await syncInspectionToCrm(inspection);
    const responsibleParty = ownerId ? await (await Users()).findOne({ id: ownerId }) : null;
    await sendNotice(responsibleParty?.email, `Inspection requested: ${property.title}`, `${inspection.requesterName} requested an inspection for ${property.title}. Preferred time: ${date.toLocaleString()}. Sign in to manage inspection requests.`);
    return NextResponse.json({ ok: true, inspectionId: inspection.id, status: inspection.status }, { status: 201 });
  } catch (error) {
    console.error('Inspection request creation failed', error);
    return NextResponse.json({ error: 'Unable to submit your inspection request.' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in to view inspection records.' }, { status: 401 });
  try {
    const inspections = await (await Inspections()).find({}).sort({ createdAt: -1 }).toArray();
    const role = auth.user.role;
    const rows = ['admin', 'business'].includes(role)
      ? inspections
      : ['owner', 'agent', 'developer'].includes(role)
        ? inspections.filter((inspection) => inspection.ownerId === auth.user.id)
        : inspections.filter((inspection) => inspection.requesterId === auth.user.id || inspection.requesterEmail === auth.user.email);
    return NextResponse.json({ inspections: rows.map(row => ({ ...row, canManage: canManageInspection(role, auth.user.id, row.ownerId) })) });
  } catch (error) {
    console.error('Inspection history load failed', error);
    return NextResponse.json({ error: 'Unable to load inspection records.' }, { status: 500 });
  }
}

