import { NextResponse } from 'next/server';
import { getPublicLocations } from '@/lib/public-properties';

// ISR and the tagged Data Cache share responses across instances; Next's
// revalidation mechanism clears both when property data changes.
export const revalidate = 1800;

export async function GET() {
  try {
    if (!process.env.MONGODB_URI) return NextResponse.json({ error: 'Locations temporarily unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.json({ locations: await getPublicLocations() });
  } catch {
    console.error('Unable to load public property locations');
    return NextResponse.json({ error: 'Locations temporarily unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
