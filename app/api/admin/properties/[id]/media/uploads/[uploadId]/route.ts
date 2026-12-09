import { NextRequest, NextResponse } from 'next/server';
import { PropertyMediaUploadChunks, PropertyMediaUploads } from '@/lib/models';
import { requirePropertyAdmin, resolveProperty } from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

export async function DELETE(request: NextRequest, { params }: { params: { id: string; uploadId: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;
  try {
    const { property } = await resolveProperty(params.id);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const propertyId = property.listingId || String(property._id);
    const uploads = await PropertyMediaUploads();
    const upload = await uploads.findOne({ uploadId: params.uploadId, propertyId, actorId: result.auth.user.id });
    if (!upload) return NextResponse.json({ error: 'Upload session not found.' }, { status: 404 });
    if (upload.status !== 'uploading') return NextResponse.json({ error: 'This upload can no longer be cancelled.' }, { status: 409 });
    await (await PropertyMediaUploadChunks()).deleteMany({ uploadId: upload.uploadId });
    await uploads.deleteOne({ uploadId: upload.uploadId, actorId: result.auth.user.id, status: 'uploading' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin property media upload cancellation failed', error);
    return NextResponse.json({ error: 'Unable to cancel this upload.' }, { status: 500 });
  }
}
