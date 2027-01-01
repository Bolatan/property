import { NextResponse } from 'next/server';
import { Properties } from '@/lib/models';
import { categoryLocationOptions } from '@/lib/property-discovery';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Read-only projection: never expose private listing metadata or seed inventory.
    const rows = await (await Properties()).find({ status: { $ne: 'sold' } }, {
      projection: { _id: 0, type: 1, location: 1, state: 1, status: 1, listingStatus: 1, 'variants.availabilityStatus': 1 },
    }).toArray();
    return NextResponse.json({ locations: categoryLocationOptions(rows) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    console.error('Unable to load public property locations');
    return NextResponse.json({ error: 'Locations temporarily unavailable' }, { status: 503 });
  }
}
