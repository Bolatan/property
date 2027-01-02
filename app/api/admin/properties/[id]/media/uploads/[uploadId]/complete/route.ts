import { invalidatePropertyCache } from '@/lib/public-cache';
import { listingChanged, syncPropertyListing } from '@/lib/crm-property-sync';
import { GridFSBucket, ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { PropertyMediaUploadChunks, PropertyMediaUploads } from '@/lib/models';
import type { PropertyMedia } from '@/lib/property-types';
import { getMongoDb } from '@/lib/mongo';
import {
  getPropertyMediaBucket,
  hasValidMediaSignature,
  toPropertyMediaChunkBuffer,
  requirePropertyAdmin,
  resolveProperty,
  writePropertyMediaAudit,
} from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, { params }: { params: { id: string; uploadId: string } }) {
  const result = await requirePropertyAdmin(request);
  if (result.response) return result.response;

  let bucket: GridFSBucket | null = null;
  let fileId: ObjectId | null = null;
  let claimed = false;
  let attached = false;
  let completedMedia: PropertyMedia | null = null;
  let propertyId = '';
  try {
    const initialProperty = await resolveProperty(params.id);
    if (!initialProperty.property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    propertyId = initialProperty.property.listingId || String(initialProperty.property._id);
    const uploads = await PropertyMediaUploads();
    const upload = await uploads.findOne({ uploadId: params.uploadId, propertyId, actorId: result.auth.user.id });
    if (!upload || upload.expiresAt <= new Date()) return NextResponse.json({ error: 'Upload session not found or expired.' }, { status: 404 });
    if (upload.status === 'completed' && upload.media) return NextResponse.json({ ok: true, media: upload.media });

    const chunks = await PropertyMediaUploadChunks();
    const chunkCount = await chunks.countDocuments({ uploadId: upload.uploadId });
    if (chunkCount !== upload.chunkCount) return NextResponse.json({ error: 'Upload is incomplete. Send all file chunks before finishing.' }, { status: 409 });
    const firstChunk = await chunks.findOne({ uploadId: upload.uploadId, index: 0 });
    if (!firstChunk || !hasValidMediaSignature(upload.contentType, toPropertyMediaChunkBuffer(firstChunk.data))) {
      return NextResponse.json({ error: 'The file contents do not match a supported image or video format.' }, { status: 415 });
    }

    const now = new Date();
    const staleBefore = new Date(now.getTime() - 15 * 60 * 1000);
    const claim = await uploads.updateOne(
      {
        uploadId: upload.uploadId,
        actorId: result.auth.user.id,
        propertyId,
        $or: [
          { status: 'uploading' },
          { status: 'finalizing', updatedAt: { $lt: staleBefore } },
        ],
      },
      { $set: { status: 'finalizing', updatedAt: now } },
    );
    if (!claim.modifiedCount) {
      const current = await uploads.findOne({ uploadId: upload.uploadId, actorId: result.auth.user.id, propertyId });
      if (current?.status === 'completed' && current.media) return NextResponse.json({ ok: true, media: current.media });
      if (current?.status === 'finalizing') return NextResponse.json({ error: 'This upload is already being finalized.' }, { status: 409 });
      return NextResponse.json({ error: 'Upload session is no longer available.' }, { status: 404 });
    }
    claimed = true;

    fileId = new ObjectId(upload.fileId);
    bucket = await getPropertyMediaBucket();
    const existingFile = await bucket.find({ _id: fileId }).next();
    if (!existingFile) {
      const dbChunks = await PropertyMediaUploadChunks();
      const source = Readable.from((async function* () {
        let expectedIndex = 0;
        let totalBytes = 0;
        for await (const chunk of dbChunks.find({ uploadId: upload.uploadId }).sort({ index: 1 })) {
          if (chunk.index !== expectedIndex) throw new Error('Upload chunks are missing or out of order.');
          const bytes = toPropertyMediaChunkBuffer(chunk.data);
          const expectedBytes = Math.min(2 * 1024 * 1024, upload.size - expectedIndex * 2 * 1024 * 1024);
          if (bytes.length !== expectedBytes) throw new Error('Upload chunk size is invalid.');
          expectedIndex += 1;
          totalBytes += bytes.length;
          yield bytes;
        }
        if (expectedIndex !== upload.chunkCount || totalBytes !== upload.size) throw new Error('Upload size does not match its metadata.');
      })());
      const sink = bucket.openUploadStream(upload.fileName, {
        id: fileId,
        contentType: upload.contentType,
        metadata: { propertyId, actorId: result.auth.user.id, contentType: upload.contentType, mediaType: upload.mediaType },
      });
      try {
        await pipeline(source, sink);
      } catch (streamError) {
        try {
          await bucket.delete(fileId);
        } catch {
          // A failed stream may not have created a complete GridFS file record.
        }
        throw streamError;
      }
    }

    const latestProperty = await resolveProperty(params.id);
    if (!latestProperty.property || !latestProperty.filter) throw new Error('PROPERTY_NOT_FOUND');
    const media: PropertyMedia = {
      id: upload.fileId,
      type: upload.mediaType,
      name: upload.fileName,
      contentType: upload.contentType,
      size: upload.size,
      url: `/api/properties/${encodeURIComponent(propertyId)}/media/${upload.fileId}`,
      uploadedAt: upload.createdAt,
    };
    completedMedia = media;
    const update = await latestProperty.properties.updateOne({_id:latestProperty.property._id}, { $addToSet: { media }, $set:{crmListingPending:true}, $inc:listingChanged });
    if (!update.matchedCount) throw new Error('PROPERTY_NOT_FOUND');
    attached = true;
    invalidatePropertyCache();
    await syncPropertyListing(latestProperty.property._id);

    await writePropertyMediaAudit(result.auth.user.id, 'property.media.uploaded', propertyId, upload.fileId, {
      uploadId: upload.uploadId,
      fileName: upload.fileName,
      contentType: upload.contentType,
      size: upload.size,
      type: upload.mediaType,
    });
    await uploads.updateOne(
      { uploadId: upload.uploadId, actorId: result.auth.user.id },
      { $set: { status: 'completed', media, updatedAt: new Date() } },
    );
    await chunks.deleteMany({ uploadId: upload.uploadId });
    return NextResponse.json({ ok: true, media });
  } catch (error) {
    if (attached && completedMedia) {
      try {
        await (await PropertyMediaUploads()).updateOne(
          { uploadId: params.uploadId, actorId: result.auth.user.id, propertyId },
          { $set: { status: 'completed', media: completedMedia, updatedAt: new Date() } },
        );
        await (await PropertyMediaUploadChunks()).deleteMany({ uploadId: params.uploadId });
        return NextResponse.json({ ok: true, media: completedMedia });
      } catch (recoveryError) {
        console.error('Property media completion recovery failed', recoveryError);
      }
    }
    if (!attached && bucket && fileId) {
      try {
        await bucket.delete(fileId);
      } catch {
        // Incomplete uploads may not have a GridFS file record.
      }
    }
    if (claimed && !attached) {
      try {
        await (await PropertyMediaUploads()).updateOne(
          { uploadId: params.uploadId, actorId: result.auth.user.id, propertyId, status: 'finalizing' },
          { $set: { status: 'uploading', updatedAt: new Date() } },
        );
      } catch (resetError) {
        console.error('Property media finalization state reset failed', resetError);
      }
    }
    if (error instanceof Error && error.message === 'PROPERTY_NOT_FOUND') return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    console.error('Admin property media finalization failed', error);
    return NextResponse.json({ error: 'Unable to finish this property media upload.' }, { status: 500 });
  }
}
