import { ObjectId } from 'mongodb';
import { isPublicListing } from '@/lib/property-discovery';
import { NextRequest, NextResponse } from 'next/server';
import { Properties, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in to view saved properties.' }, { status: 401 });
  try {
    const ids = auth.user.savedPropertyIds || [];
    const objectIds = ids.filter(id => ObjectId.isValid(id)).map(id => new ObjectId(id));
    const all = ids.length ? await (await Properties()).find({ $or: [{ listingId: { $in: ids } }, { _id: { $in: objectIds } }] }).toArray() : [];
    const properties = all.filter((property) => ids.includes(property.listingId || String(property._id)) && isPublicListing(property));
    return NextResponse.json({ properties, savedPropertyIds: ids });
  } catch (error) {
    console.error('Favorites load failed', error);
    return NextResponse.json({ error: 'Unable to load saved properties.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in to save properties.' }, { status: 401 });
  try {
    const { propertyId } = await request.json();
    if (typeof propertyId !== 'string' || !propertyId.trim()) return NextResponse.json({ error: 'Property ID is required.' }, { status: 400 });
    const properties = await Properties();
    const property = await properties.findOne({ listingId: propertyId }) || (ObjectId.isValid(propertyId) ? await properties.findOne({ _id: new ObjectId(propertyId) }) : null);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const canonicalId = property.listingId || String(property._id);
    const saved = new Set(auth.user.savedPropertyIds || []);
    saved.add(canonicalId);
    const savedPropertyIds = Array.from(saved);
    await (await Users()).updateOne({ id: auth.user.id }, { $set: { savedPropertyIds } });
    return NextResponse.json({ ok: true, savedPropertyIds });
  } catch (error) {
    console.error('Favorite save failed', error);
    return NextResponse.json({ error: 'Unable to save property.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in to manage saved properties.' }, { status: 401 });
  try {
    const propertyId = request.nextUrl.searchParams.get('propertyId');
    if (!propertyId) return NextResponse.json({ error: 'Property ID is required.' }, { status: 400 });
    const saved = (auth.user.savedPropertyIds || []).filter((id) => id !== propertyId);
    await (await Users()).updateOne({ id: auth.user.id }, { $set: { savedPropertyIds: saved } });
    return NextResponse.json({ ok: true, savedPropertyIds: saved });
  } catch (error) {
    console.error('Favorite removal failed', error);
    return NextResponse.json({ error: 'Unable to remove saved property.' }, { status: 500 });
  }
}
