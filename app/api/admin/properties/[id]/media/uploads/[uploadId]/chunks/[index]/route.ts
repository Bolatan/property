import { NextRequest, NextResponse } from 'next/server';
import { PropertyMediaUploadChunks, PropertyMediaUploads } from '@/lib/models';
import {
  PROPERTY_MEDIA_CHUNK_BYTES,
  readLimitedRequestBody,
  RequestBodyTooLargeError,
  requirePropertyAdmin,
  resolveProperty,
} from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

export async function PUT(request: NextRequest, { params }: { params: { id: string; uploadId: string; index: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;
  try {
    const { property } = await resolveProperty(params.id);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const propertyId = property.listingId || String(property._id);
    const uploads = await PropertyMediaUploads();
    const upload = await uploads.findOne({ uploadId: params.uploadId, propertyId, actorId: result.auth.user.id });
    if (!upload || upload.status !== 'uploading' || upload.expiresAt <= new Date()) {
      return NextResponse.json({ error: 'Upload session not found or expired.' }, { status: 404 });
    }
    const index = Number(params.index);
    if (!Number.isInteger(index) || index < 0 || index >= upload.chunkCount) {
      return NextResponse.json({ error: 'Upload chunk index is invalid.' }, { status: 400 });
    }
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > PROPERTY_MEDIA_CHUNK_BYTES) return NextResponse.json({ error: 'Upload chunk is too large.' }, { status: 413 });
    let data: Buffer;
    try {
      data = await readLimitedRequestBody(request, PROPERTY_MEDIA_CHUNK_BYTES);
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) return NextResponse.json({ error: 'Upload chunk is too large.' }, { status: 413 });
      throw error;
    }
    const expectedSize = Math.min(PROPERTY_MEDIA_CHUNK_BYTES, upload.size - index * PROPERTY_MEDIA_CHUNK_BYTES);
    if (data.length !== expectedSize) return NextResponse.json({ error: 'Upload chunk size does not match the expected size.' }, { status: 400 });

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    await (await PropertyMediaUploadChunks()).updateOne(
      { _id: `${upload.uploadId}:${index}` },
      { $set: { uploadId: upload.uploadId, index, data, expiresAt } },
      { upsert: true },
    );
    await uploads.updateOne({ uploadId: upload.uploadId, actorId: result.auth.user.id }, { $set: { updatedAt: now, expiresAt } });
    return NextResponse.json({ ok: true, index });
  } catch (error) {
    console.error('Admin property media chunk upload failed', error);
    return NextResponse.json({ error: 'Unable to save this upload chunk.' }, { status: 500 });
  }
}
