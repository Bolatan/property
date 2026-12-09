import { GridFSBucket, ObjectId } from 'mongodb';
import { NextRequest, NextResponse } from 'next/server';
import { Readable } from 'node:stream';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { Properties } from '@/lib/models';
import { getMongoDb } from '@/lib/mongo';

export const dynamic = 'force-dynamic';

function rangeNotSatisfiable(size: number) {
  return new NextResponse(null, { status: 416, headers: { 'Content-Range': `bytes */${size}`, 'Accept-Ranges': 'bytes' } });
}

export async function GET(request: NextRequest, { params }: { params: { id: string; mediaId: string } }) {
  try {
    if (!ObjectId.isValid(params.mediaId)) return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
    const properties = await Properties();
    let property = await properties.findOne({ listingId: params.id });
    if (!property && ObjectId.isValid(params.id)) property = await properties.findOne({ _id: new ObjectId(params.id) });
    if (!property) return NextResponse.json({ error: 'Media not found.' }, { status: 404 });

    const auth = await getAuthenticatedUser(request);
    const isAdmin = auth?.user.role === 'admin';
    if (!isAdmin && (property.status === 'sold' || (property.listingStatus && property.listingStatus !== 'available'))) {
      return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
    }
    const media = property.media?.find((item) => item.id === params.mediaId);
    if (!media) return NextResponse.json({ error: 'Media not found.' }, { status: 404 });

    const bucket = new GridFSBucket(await getMongoDb(), { bucketName: 'property_media' });
    const fileId = new ObjectId(params.mediaId);
    const file = await bucket.find({ _id: fileId }).next();
    if (!file) return NextResponse.json({ error: 'Media file not found.' }, { status: 404 });

    let start = 0;
    let end = file.length;
    let partial = false;
    const range = request.headers.get('range');
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match || (!match[1] && !match[2])) return rangeNotSatisfiable(file.length);
      if (!match[1]) {
        const suffixLength = Number(match[2]);
        if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) return rangeNotSatisfiable(file.length);
        start = Math.max(0, file.length - suffixLength);
      } else {
        start = Number(match[1]);
        if (!Number.isSafeInteger(start) || start < 0) return rangeNotSatisfiable(file.length);
      }
      if (match[2] && match[1]) {
        const inclusiveEnd = Number(match[2]);
        if (!Number.isSafeInteger(inclusiveEnd) || inclusiveEnd < start) return rangeNotSatisfiable(file.length);
        end = Math.min(inclusiveEnd + 1, file.length);
      }
      if (start >= file.length || end <= start) return rangeNotSatisfiable(file.length);
      partial = true;
    }

    const stream = bucket.openDownloadStream(fileId, { start, end });
    const headers = new Headers({
      'Accept-Ranges': 'bytes',
      'Cache-Control': isAdmin ? 'private, no-store' : 'public, max-age=3600, stale-while-revalidate=300',
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(media.name)}`,
      'Content-Length': String(end - start),
      'Content-Type': media.contentType,
      'X-Content-Type-Options': 'nosniff',
    });
    if (partial) headers.set('Content-Range', `bytes ${start}-${end - 1}/${file.length}`);
    return new Response(Readable.toWeb(stream) as ReadableStream, { status: partial ? 206 : 200, headers });
  } catch (error) {
    console.error('Property media load failed', error);
    return NextResponse.json({ error: 'Unable to load this media file.' }, { status: 500 });
  }
}
