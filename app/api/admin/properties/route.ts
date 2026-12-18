import { listingCreated, syncPropertyListing } from '@/lib/crm-property-sync';
import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Properties } from '@/lib/models';
import { validateAdminProperty } from '@/lib/admin-properties';
import { ensureSeededProperties } from '@/lib/express-app';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

async function requireAdmin(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (auth.user.role !== 'admin') return { response: NextResponse.json({ error: 'Administrator access required.' }, { status: 403 }) };
  return { auth };
}

async function writeAudit(actorId: string, action: string, targetId: string, details?: Record<string, unknown>) {
  await (await AuditEvents()).insertOne({ actorId, action, targetType: 'property', targetId, details, createdAt: new Date().toISOString() });
}

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if (result.response) return result.response;
  try {
    await ensureSeededProperties();
    const documents = await (await Properties()).find({}).sort({ listingId: 1 }).toArray();
    const properties = documents.map((document) => ({ ...document, _id: String(document._id) }));
    return NextResponse.json({ properties });
  } catch (error) {
    console.error('Admin properties load failed', error);
    return NextResponse.json({ error: 'Unable to load properties.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const result = await requireAdmin(request);
  if (result.response) return result.response;
  try {
    const validation = validateAdminProperty(await request.json());
    if (!validation.property) return NextResponse.json({ error: validation.error }, { status: 400 });
    validation.property.listingStatus ??= 'available';
    validation.property.listingId ??= randomUUID();
    const inserted = await (await Properties()).insertOne({ ...validation.property, ...listingCreated });
    await syncPropertyListing(inserted.insertedId);
    const listingId = validation.property.listingId;
    await writeAudit(result.auth!.user.id, 'property.created', listingId, { title: validation.property.title });
    return NextResponse.json({ ok: true, property: { ...validation.property, _id: String(inserted.insertedId) } }, { status: 201 });
  } catch (error) {
    console.error('Admin property creation failed', error);
    return NextResponse.json({ error: 'Unable to create this property.' }, { status: 500 });
  }
}
