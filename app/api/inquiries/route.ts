import { ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { Inquiries, Properties, Users } from '@/lib/models';
import type { UserProfile } from '@/lib/property-types';

export const dynamic = 'force-dynamic';

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function getCookie(request: NextRequest, name: string) {
  return request.cookies.get(name)?.value;
}

function verifiedSession(request: NextRequest) {
  const token = getCookie(request, 'oik_session');
  if (!token) return null;
  const [encoded, supplied] = token.split('.');
  const key = process.env.SESSION_SECRET;
  if (!encoded || !supplied || !key) return null;
  const expected = require('crypto').createHmac('sha256', key).update(encoded).digest() as Buffer;
  const actual = Buffer.from(supplied, 'base64url');
  if (actual.length !== expected.length || !require('crypto').timingSafeEqual(actual, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as UserProfile & { exp: number; version: number };
    if (session.exp <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch { return null; }
}

async function notifyResponsibleParty(email: string | undefined, propertyTitle: string, inquiryName: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const appUrl = process.env.APP_URL;
  if (!email || !apiKey || !from || !appUrl) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `New enquiry: ${propertyTitle}`,
        text: `${inquiryName} sent a property enquiry for ${propertyTitle}. Sign in to your OiK account to review it: ${appUrl.replace(/\/$/, '')}/account/inquiries`,
      }),
    });
  } catch (error) {
    // Keep the enquiry saved even if the notification provider is temporarily unavailable.
    console.error('Inquiry notification could not be sent', error);
  }
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.pathname.split('/').filter(Boolean).pop();
  if (!id) return jsonError('Property not found.', 404);
  try {
    const properties = await Properties();
    let property = await properties.findOne({ listingId: id });
    if (!property && ObjectId.isValid(id)) property = await properties.findOne({ _id: new ObjectId(id) });
    if (!property || property.status === 'sold' || property.listingStatus && property.listingStatus !== 'available') return jsonError('Property not found or is no longer available.', 404);

    const partyId = property.agentId || property.ownerId;
    let responsibleParty: Record<string, unknown> | null = null;
    if (partyId) {
      const user = await (await Users()).findOne({ id: partyId });
      if (user) {
        responsibleParty = {
          name: user.name,
          role: user.role,
          verified: user.verified === true,
          ...(user.publicContact === true ? { email: user.email, phone: user.phone, whatsapp: user.whatsapp || user.phone } : {}),
        };
      }
    }
    return NextResponse.json({ property: { ...property, _id: property._id && typeof property._id === 'object' && 'toHexString' in property._id ? (property._id as ObjectId).toHexString() : id }, responsibleParty });
  } catch (error) {
    console.error('Property detail load failed', error);
    return jsonError('Unable to load this property right now.', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone, message, propertyId } = body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof phone !== 'string' || phone.trim().length < 7 || typeof message !== 'string' || message.trim().length < 5 || typeof propertyId !== 'string' || !propertyId.trim()) {
      return jsonError('Enter your name, valid email and phone, and an enquiry message.', 400);
    }

    const properties = await Properties();
    let property = await properties.findOne({ listingId: propertyId });
    if (!property && ObjectId.isValid(propertyId)) property = await properties.findOne({ _id: new ObjectId(propertyId) });
    if (!property || property.status === 'sold' || property.listingStatus && property.listingStatus !== 'available') return jsonError('This property is no longer available for enquiries.', 404);

    const ownerId = property.agentId || property.ownerId || null;
    const inquiry = {
      name: name.trim().slice(0, 200), email: normalizedEmail.slice(0, 320), phone: phone.trim().slice(0, 50),
      message: message.trim().slice(0, 4000), propertyId, propertyTitle: property.title,
      ownerId, createdAt: new Date().toISOString(), status: 'new',
    };
    await (await Inquiries()).insertOne(inquiry);
    let responsibleEmail: string | undefined;
    if (ownerId) {
      const user = await (await Users()).findOne({ id: ownerId });
      responsibleEmail = user?.email;
    }
    await notifyResponsibleParty(responsibleEmail, property.title, inquiry.name);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error('Property enquiry submission failed', error);
    return jsonError('Unable to send your enquiry right now.', 500);
  }
}

export async function PUT(request: NextRequest) {
  const session = verifiedSession(request);
  if (!session) return jsonError('Please sign in to view enquiries.', 401);
  try {
    const users = await Users();
    const currentUser = await users.findOne({ id: session.id });
    if (!currentUser || currentUser.isActive === false || (currentUser.tokenVersion ?? 0) !== session.version) return jsonError('Please sign in again.', 401);
    if (!['agent', 'owner', 'admin', 'business'].includes(currentUser.role)) return jsonError('Your account role cannot view enquiry history.', 403);
    const inquiries = await (await Inquiries()).find().sort({ featured: -1 }).toArray();
    const rows = currentUser.role === 'admin' || currentUser.role === 'business'
      ? inquiries
      : inquiries.filter((inquiry) => inquiry.ownerId === currentUser.id);
    return NextResponse.json({ inquiries: rows });
  } catch (error) {
    console.error('Enquiry history load failed', error);
    return jsonError('Unable to load enquiry history.', 500);
  }
}
