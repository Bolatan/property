import { canManageBusiness } from '@/lib/business-permissions';
import { createHash } from 'node:crypto';
import { GridFSBucket, ObjectId, type Filter } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Properties, PropertyMediaUploadChunks, PropertyMediaUploads, type AuditEvent, type PropertyDoc } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { getMongoDb } from '@/lib/mongo';
import type { PropertyMedia } from '@/lib/property-types';

export const PROPERTY_MEDIA_CHUNK_BYTES = 2 * 1024 * 1024;
export const PROPERTY_IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const PROPERTY_VIDEO_MAX_BYTES = 200 * 1024 * 1024;
export const PROPERTY_MEDIA_MAX_BYTES = 500 * 1024 * 1024;
export const PROPERTY_MEDIA_MAX_FILES = 30;
export const PROPERTY_MEDIA_UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;

export const PROPERTY_MEDIA_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

export class RequestBodyTooLargeError extends Error {
  constructor() {
    super('Request body exceeds the allowed size.');
    this.name = 'RequestBodyTooLargeError';
  }
}

export async function requirePropertyAdmin(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (!canManageBusiness(auth.user.role)) return { response: NextResponse.json({ error: 'Business Manager or Administrator access required.' }, { status: 403 }) };
  return { auth };
}

export async function resolveProperty(id: string) {
  const properties = await Properties();
  const byListingId = await properties.findOne({ listingId: id });
  if (byListingId) return { properties, property: byListingId, filter: { listingId: id } as Filter<PropertyDoc> };
  if (ObjectId.isValid(id)) {
    const objectId = new ObjectId(id);
    const byObjectId = await properties.findOne({ _id: objectId });
    if (byObjectId) return { properties, property: byObjectId, filter: { _id: objectId } as Filter<PropertyDoc> };
  }
  return { properties, property: null, filter: null };
}

export async function getPropertyMediaBucket() {
  return new GridFSBucket(await getMongoDb(), { bucketName: 'property_media' });
}

export function sanitizePropertyMediaName(value: unknown) {
  if (typeof value !== 'string') return '';
  return value.replace(/\\/g, '/').split('/').pop()?.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 180) || '';
}

export function toPropertyMediaChunkBuffer(value: unknown) {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value && typeof value === 'object' && 'buffer' in value && 'position' in value) {
    const binary = value as { buffer: Uint8Array; position: number };
    if (binary.buffer instanceof Uint8Array && Number.isInteger(binary.position) && binary.position >= 0 && binary.position <= binary.buffer.length) {
      return Buffer.from(binary.buffer.subarray(0, binary.position));
    }
  }
  throw new Error('Stored media upload chunk has an invalid binary representation.');
}

export function hasValidMediaSignature(contentType: string, bytes: Buffer) {
  const ascii = (start: number, end: number) => bytes.toString('ascii', start, end);
  if (contentType === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (contentType === 'image/webp') return bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
  if (contentType === 'image/avif') return bytes.length >= 12 && ascii(4, 8) === 'ftyp' && ['avif', 'avis'].includes(ascii(8, 12));
  if (contentType === 'video/mp4' || contentType === 'video/quicktime') return bytes.length >= 12 && ascii(4, 8) === 'ftyp';
  if (contentType === 'video/webm') return bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  return false;
}

export async function readLimitedRequestBody(request: NextRequest, maxBytes: number) {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const parts: Buffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new RequestBodyTooLargeError();
      }
      parts.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(parts, total);
}

export async function cleanupExpiredPropertyMediaUploads() {
  const now = new Date();
  const uploads = await PropertyMediaUploads();
  const stale = await uploads.find({ expiresAt: { $lte: now } }).toArray();
  if (!stale.length) return;
  const ids = stale.map((upload) => upload.uploadId);
  const chunks = await PropertyMediaUploadChunks();
  await chunks.deleteMany({ uploadId: { $in: ids } });
  const bucket = await getPropertyMediaBucket();
  for (const upload of stale) {
    if (upload.status !== 'completed' && ObjectId.isValid(upload.fileId)) {
      try {
        await bucket.delete(new ObjectId(upload.fileId));
      } catch {
        // Expired sessions can have no GridFS file if finalization never started.
      }
    }
  }
  await uploads.deleteMany({ uploadId: { $in: ids } });
}

export async function deletePropertyMediaAssets(propertyId: string, media: PropertyMedia[]) {
  const uploads = await PropertyMediaUploads();
  const pending = await uploads.find({ propertyId }).toArray();
  const uploadIds = pending.map((upload) => upload.uploadId);
  if (uploadIds.length) {
    await (await PropertyMediaUploadChunks()).deleteMany({ uploadId: { $in: uploadIds } });
    await uploads.deleteMany({ uploadId: { $in: uploadIds } });
  }
  const fileIds = media.map((item) => item.id)
    .concat(pending.filter((upload) => upload.status !== 'completed').map((upload) => upload.fileId))
    .filter((id, index, all) => all.indexOf(id) === index);
  const bucket = await getPropertyMediaBucket();
  for (const id of fileIds) {
    if (!ObjectId.isValid(id)) continue;
    try {
      await bucket.delete(new ObjectId(id));
    } catch {
      // Deleted or incomplete uploads may not have a GridFS file record.
    }
  }
}

export async function writePropertyMediaAudit(actorId: string, action: string, targetId: string, mediaId: string, details: Record<string, unknown>) {
  const dedupeId = new ObjectId(createHash('sha256').update(`${action}:${actorId}:${mediaId}`).digest('hex').slice(0, 24));
  const event: AuditEvent & { _id: ObjectId } = {
    _id: dedupeId,
    actorId,
    action,
    targetType: 'property',
    targetId,
    details,
    createdAt: new Date().toISOString(),
  };
  try {
    await (await AuditEvents()).insertOne(event);
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) return;
    throw error;
  }
}

