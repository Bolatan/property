import { IncomingMessage, ServerResponse } from 'http';
import { Socket } from 'net';
import { NextRequest, NextResponse } from 'next/server';
import expressApp from '@/lib/express-app';

export const dynamic = 'force-dynamic';

/**
 * Adapter: runs a Next.js route request through the Express app (lib/express-app.ts).
 *
 * Express and its middleware (body-parser, finalhandler, ...) expect REAL Node
 * IncomingMessage / ServerResponse objects, so we build real ones instead of
 * hand-made look-alikes. The previous version used plain-object fakes, which
 * crashed body parsing on every request with a body (raw-body -> removeListener)
 * and echoed the request's own headers back on the response.
 */

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

async function runExpress(request: NextRequest): Promise<NextResponse> {
  // Read the body once, as bytes, so it can be replayed to Express as a stream.
  const body = Buffer.from(await request.arrayBuffer());
  const url = new URL(request.url);

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => { headers[key] = value; });
  // The body is fully buffered, so describe it accurately for body-parser.
  delete headers['transfer-encoding'];
  if (body.length > 0) headers['content-length'] = String(body.length);
  else delete headers['content-length'];

  const req = new IncomingMessage(new Socket());
  req.method = request.method;
  req.url = url.pathname + url.search;
  req.headers = headers;
  req._read = () => {};
  if (body.length > 0) req.push(body);
  req.push(null);

  return new Promise<NextResponse>((resolve) => {
    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    let finished = false;

    const toBuffer = (chunk: unknown, encoding: unknown) =>
      typeof chunk === 'string'
        ? Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8')
        : Buffer.from(chunk as Uint8Array);

    // Capture what Express writes instead of sending it down a socket.
    res.write = ((chunk: unknown, encoding?: unknown, callback?: unknown) => {
      if (chunk) chunks.push(toBuffer(chunk, encoding));
      const done = typeof encoding === 'function' ? encoding : callback;
      if (typeof done === 'function') done();
      return true;
    }) as typeof res.write;

    res.writeHead = ((status: number, a?: unknown, b?: unknown) => {
      res.statusCode = status;
      const extra = typeof a === 'string' ? b : a;
      if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
        for (const [name, value] of Object.entries(extra as Record<string, string | string[]>)) res.setHeader(name, value);
      }
      return res;
    }) as typeof res.writeHead;

    res.end = ((chunk?: unknown, encoding?: unknown, callback?: unknown) => {
      if (typeof chunk === 'function') { callback = chunk; chunk = undefined; encoding = undefined; }
      else if (typeof encoding === 'function') { callback = encoding; encoding = undefined; }
      if (chunk) chunks.push(toBuffer(chunk, encoding));
      if (!finished) {
        finished = true;
        const responseHeaders = new Headers();
        for (const [name, value] of Object.entries(res.getHeaders())) {
          if (value === undefined) continue;
          if (Array.isArray(value)) value.forEach((v) => responseHeaders.append(name, String(v))); // keeps multiple Set-Cookie intact
          else responseHeaders.set(name, String(value));
        }
        const status = res.statusCode || 200;
        const noBody = NULL_BODY_STATUSES.has(status) || request.method === 'HEAD';
        resolve(new NextResponse(noBody ? null : new Uint8Array(Buffer.concat(chunks)), { status, headers: responseHeaders }));
      }
      if (typeof callback === 'function') callback();
      return res;
    }) as typeof res.end;

    try {
      expressApp(req, res);
    } catch (err) {
      console.error('Express dispatch failed', err);
      if (!finished) { finished = true; resolve(NextResponse.json({ error: 'Internal server error' }, { status: 500 })); }
    }
  });
}

export async function GET(req: NextRequest) { return runExpress(req); }
export async function POST(req: NextRequest) { return runExpress(req); }
export async function PUT(req: NextRequest) { return runExpress(req); }
export async function PATCH(req: NextRequest) { return runExpress(req); }
export async function DELETE(req: NextRequest) { return runExpress(req); }
