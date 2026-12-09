import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { PropertyMediaUploads } from '@/lib/models';
import {
  cleanupExpiredPropertyMediaUploads,
  PROPERTY_IMAGE_MAX_BYTES,
  PROPERTY_MEDIA_CONTENT_TYPES,
  PROPERTY_MEDIA_MAX_BYTES,
  PROPERTY_MEDIA_MAX_FILES,
  PROPERTY_MEDIA_UPLOAD_TTL_MS,
  PROPERTY_VIDEO_MAX_BYTES,
  PROPERTY_MEDIA_CHUNK_BYTES,
  requirePropertyAdmin,
  resolveProperty,
  sanitizePropertyMediaName,
} from '@/lib/admin-property-media';
import { ObjectId } from 'mongodb';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;
  try {
    const { property } = await resolveProperty(params.id);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    return NextResponse.json({ media: property.media || [], coverUrl: property.image });
  } catch (error) {
    console.error('Admin property media load failed', error);
    return NextResponse.json({ error: 'Unable to load property media.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !['name', 'contentType', 'size'].includes(key))) {
      return NextResponse.json({ error: 'Upload details are invalid.' }, { status: 400 });
    }
    const fileName = sanitizePropertyMediaName(body.name);
    const contentType = typeof body.contentType === 'string' ? body.contentType.trim().toLowerCase() : '';
    const size = body.size;
    if (!fileName || !PROPERTY_MEDIA_CONTENT_TYPES.has(contentType) || !Number.isSafeInteger(size) || size <= 0) {
      return NextResponse.json({ error: 'Choose a supported image or video file.' }, { status: 400 });
    }
    const mediaType = contentType.startsWith('image/') ? 'image' : 'video';
    const sizeLimit = mediaType === 'image' ? PROPERTY_IMAGE_MAX_BYTES : PROPERTY_VIDEO_MAX_BYTES;
    if (size > sizeLimit) {
      return NextResponse.json({ error: `This ${mediaType} exceeds the ${Math.floor(sizeLimit / (1024 * 1024))} MB per-file limit.` }, { status: 413 });
    }

    const { property } = await resolveProperty(params.id);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    if ((property.media?.length || 0) >= PROPERTY_MEDIA_MAX_FILES) {
      return NextResponse.json({ error: `A property can have up to ${PROPERTY_MEDIA_MAX_FILES} uploaded media files.` }, { status: 400 });
    }

    await cleanupExpiredPropertyMediaUploads();
    const propertyId = property.listingId || String(property._id);
    const uploads = await PropertyMediaUploads();
    const activeUploads = await uploads.find({ propertyId, status: { $ne: 'completed' }, expiresAt: { $gt: new Date() } }).toArray();
    if (activeUploads.filter((upload) => upload.actorId === result.auth.user.id).length >= 4) return NextResponse.json({ error: 'Finish or cancel an existing upload before starting another.' }, { status: 409 });
    if ((property.media?.length || 0) + activeUploads.length >= PROPERTY_MEDIA_MAX_FILES) {
      return NextResponse.json({ error: `A property can have up to ${PROPERTY_MEDIA_MAX_FILES} uploaded media files.` }, { status: 400 });
    }
    const storedBytes = (property.media || []).reduce((total, media) => total + media.size, 0);
    const pendingBytes = activeUploads.reduce((total, upload) => total + upload.size, 0);
    if (storedBytes + pendingBytes + size > PROPERTY_MEDIA_MAX_BYTES) {
      return NextResponse.json({ error: 'This upload would exceed the 500 MB media limit for this property.' }, { status: 413 });
    }

    const now = new Date();
    const uploadId = randomUUID();
    const chunkCount = Math.ceil(size / PROPERTY_MEDIA_CHUNK_BYTES);
    const expiresAt = new Date(now.getTime() + PROPERTY_MEDIA_UPLOAD_TTL_MS);
    await uploads.insertOne({
      uploadId,
      fileId: new ObjectId().toHexString(),
      propertyId,
      actorId: result.auth.user.id,
      fileName,
      contentType,
      mediaType,
      size,
      chunkCount,
      status: 'uploading',
      createdAt: now.toISOString(),
      updatedAt: now,
      expiresAt,
    });
    return NextResponse.json({ uploadId, chunkSize: PROPERTY_MEDIA_CHUNK_BYTES, chunkCount, expiresAt: expiresAt.toISOString() }, { status: 201 });
  } catch (error) {
    console.error('Admin property media upload initialization failed', error);
    return NextResponse.json({ error: 'Unable to start this upload.' }, { status: 500 });
  }
}
