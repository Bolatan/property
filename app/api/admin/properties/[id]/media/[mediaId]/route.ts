import { invalidatePropertyCache } from '@/lib/public-cache';
import { listingChanged, syncPropertyListing } from '@/lib/crm-property-sync';
import { ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { getPropertyMediaBucket, requirePropertyAdmin, resolveProperty, writePropertyMediaAudit } from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: { id: string; mediaId: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;
  try {
    const { property, properties, filter } = await resolveProperty(params.id);
    if (!property || !filter) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const media = property.media?.find((item) => item.id === params.mediaId);
    if (!media || media.type !== 'image') return NextResponse.json({ error: 'Choose an uploaded image for the cover.' }, { status: 404 });
    const update = await properties.updateOne({_id:property._id}, { $set: { image: media.url, crmListingPending:true }, $inc:listingChanged });
    if (!update.matchedCount) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    invalidatePropertyCache();
    await syncPropertyListing(property._id);
    await writePropertyMediaAudit(result.auth.user.id, 'property.media.cover_set', property.listingId || params.id, media.id, { fileName: media.name });
    return NextResponse.json({ ok: true, coverUrl: media.url });
  } catch (error) {
    console.error('Admin property media cover update failed', error);
    return NextResponse.json({ error: 'Unable to set this image as the cover.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string; mediaId: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;
  try {
    if (!ObjectId.isValid(params.mediaId)) return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
    const { property, properties, filter } = await resolveProperty(params.id);
    if (!property || !filter) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const media = property.media?.find((item) => item.id === params.mediaId);
    if (!media) return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
    const isCover = property.image === media.url;
    const replacement = (property.media || []).find((item) => item.id !== media.id && item.type === 'image')?.url
      || (property.images || []).find((url) => url !== media.url);
    if (isCover && media.type === 'image' && !replacement) {
      return NextResponse.json({ error: 'Set another image as the cover before removing this one.' }, { status: 409 });
    }

    const update = await properties.updateOne({_id:property._id}, {
      $set:{crmListingPending:true,...(isCover && replacement ? {image:replacement} : {})}, $inc:listingChanged,
      $pull: { media: { id: media.id }, images: media.url },
    });
    if (!update.matchedCount) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    try {
      await (await getPropertyMediaBucket()).delete(new ObjectId(media.id));
    } catch (deleteError) {
      console.error('Property media file cleanup failed', deleteError);
    }
    invalidatePropertyCache();
    await syncPropertyListing(property._id);
    await writePropertyMediaAudit(result.auth.user.id, 'property.media.deleted', property.listingId || params.id, media.id, { fileName: media.name, type: media.type });
    return NextResponse.json({ ok: true, coverUrl: isCover ? replacement : property.image });
  } catch (error) {
    console.error('Admin property media deletion failed', error);
    return NextResponse.json({ error: 'Unable to remove this media file.' }, { status: 500 });
  }
}
