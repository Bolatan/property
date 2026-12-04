import { NextRequest, NextResponse } from 'next/server';
import expressApp from '@/lib/express-app';
import { Readable } from 'stream';


export const dynamic = 'force-dynamic';

/**
 * Thin adapter: hands the incoming request to the Express app and
 * converts its reply into a Next.js response. All backend logic
 * lives in Express (lib/express-app.ts), exactly as it would in a
 * standalone Express server.
 */

async function runExpress(req: NextRequest): Promise<NextResponse> {
  const stream = new Readable({
    read() {
      this.push(awaitBody);
    },
  });
  let awaitBody = '';
  try {
    awaitBody = await req.text();
  } catch {
    awaitBody = '';
  }

  return new Promise<NextResponse>((resolve) => {
    const headers: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      headers[key] = value;
    });

    const fakeRes = {
      statusCode: 200,
      setHeader(name: string, value: string | string[]) {
        headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : value;
      },
      removeHeader(name: string) {
        delete headers[name.toLowerCase()];
      },
      end(body?: string) {
        const res = NextResponse.json(
          body ? JSON.parse(body) : {},
          { status: this.statusCode }
        );
        for (const [k, v] of Object.entries(headers)) {
          if (k !== 'content-type') res.headers.set(k, v);
        }
        resolve(res);
      },
      writeHead(statusCode: number, headerObj?: Record<string, string>) {
        this.statusCode = statusCode;
        if (headerObj) {
          for (const [k, v] of Object.entries(headerObj)) {
            headers[k.toLowerCase()] = v;
          }
        }
      },
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(body: unknown) {
        headers['content-type'] = 'application/json';
        this.end(JSON.stringify(body));
      },
      send(body: unknown) {
        if (typeof body === 'string' || body === undefined) {
          this.end(body);
        } else {
          headers['content-type'] = 'application/json';
          this.end(JSON.stringify(body));
        }
      },
      on() {
        return this;
      },
      once() {
        return this;
      },
      emit() {
        return this;
      },
      write() {
        return true;
      },
    };

    const url = new URL(req.url);
    const fakeReq = {
      method: req.method,
      url: url.pathname + url.search,
      headers,
      body: stream,
      on: stream.on.bind(stream),
      pipe: stream.pipe.bind(stream),
      resume: stream.resume.bind(stream),
      read: stream.read.bind(stream),
    };

    try {
      expressApp(fakeReq as never, fakeRes as never);
    } catch (err) {
      console.error('Express dispatch failed', err);
      resolve(NextResponse.json({ error: 'Internal server error' }, { status: 500 }));
    }
  });
}

export async function GET(req: NextRequest) {
  return runExpress(req);
}

export async function POST(req: NextRequest) {
  return runExpress(req);
}

export async function PUT(req: NextRequest) {
  return runExpress(req);
}

export async function PATCH(req: NextRequest) {
  return runExpress(req);
}

export async function DELETE(req: NextRequest) {
  return runExpress(req);
}
