import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { Properties } from '@/lib/models';

export const dynamic = 'force-dynamic';

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = params.id;
    const properties = await Properties();
    let property = await properties.findOne({ listingId: id });
    if (!property && ObjectId.isValid(id)) property = await properties.findOne({ _id: new ObjectId(id) });
    if (!property || property.status === 'sold' || property.listingStatus && property.listingStatus !== 'available') {
      return NextResponse.json({ error: 'Property not found or is no longer available.' }, { status: 404 });
    }
    return NextResponse.json({ property: { ...property, _id: property._id && typeof property._id === 'object' && 'toHexString' in property._id ? (property._id as ObjectId).toHexString() : id } });
  } catch (error) {
    console.error('Property detail load failed', error);
    return NextResponse.json({ error: 'Unable to load this property right now.' }, { status: 500 });
  }
}
