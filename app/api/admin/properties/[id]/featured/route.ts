import { invalidatePropertyCache } from '@/lib/public-cache';
import { NextRequest, NextResponse } from 'next/server';
import { requirePropertyAdmin, resolveProperty } from '@/lib/admin-property-media';
import { parseFeaturedUpdate } from '@/lib/admin-properties';
import { crmListingNeedsSync, listingChanged, syncPropertyListing } from '@/lib/crm-property-sync';
import { AuditEvents } from '@/lib/models';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const access = await requirePropertyAdmin(request);
  if (access.response) return access.response;
  const desired = parseFeaturedUpdate(await request.json().catch(() => null));
  if (!desired) return NextResponse.json({ error: 'Provide a boolean featured value only.' }, { status: 400 });

  try {
    const { properties, property } = await resolveProperty(params.id);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });

    // Set the requested state, rather than reversing the stored value, so a
    // duplicate request cannot accidentally toggle the property twice.
    const update = await properties.updateOne(
      { _id: property._id, featured: { $ne: desired.featured } },
      { $set: { featured: desired.featured, crmListingPending: true }, $inc: listingChanged },
    );
    if (!update.matchedCount) {
      const current = await properties.findOne({ _id: property._id });
      if (!current) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
      if (Boolean(current.featured) !== desired.featured) return NextResponse.json({ error: 'Featured status changed. Refresh and try again.' }, { status: 409 });
      return NextResponse.json({ ok: true, featured: desired.featured, crmSynced: !crmListingNeedsSync(current) });
    }

    invalidatePropertyCache();
    try {
      await (await AuditEvents()).insertOne({
        actorId: access.auth.user.id, action: 'property.updated', targetType: 'property',
        targetId: property.listingId || params.id, details: { title: property.title, featured: desired.featured, source: 'featured_toggle' },
        createdAt: new Date().toISOString(),
      });
    } catch (error) { console.error('Property featured update audit failed', error); }

    const crmSynced = await syncPropertyListing(property._id);
    return NextResponse.json({ ok: true, featured: desired.featured, crmSynced });
  } catch (error) {
    console.error('Property featured update failed', error);
    return NextResponse.json({ error: 'Unable to change featured status.' }, { status: 500 });
  }
}
