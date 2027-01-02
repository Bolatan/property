import { request } from 'node:https';
import { Readable, pipeline } from 'node:stream';
import { createGunzip, createInflate, createBrotliDecompress } from 'node:zlib';

// A direct, bounded HTTPS transport for RSS and article metadata. Do not run
// these outbound requests through Next.js's patched fetch/Data Cache. The
// caller validates each destination before every request and owns the timeout.
export const publisherFetch: typeof fetch = (input, init) => new Promise((resolve, reject) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.protocol !== 'https:' || url.username || url.password || url.port) {
    reject(new Error('Invalid publisher URL')); return;
  }
  const headers = new Headers(init?.headers);
  headers.set('Accept-Encoding', 'identity');
  const req = request(url, {
    method: 'GET',
    headers: Object.fromEntries(headers.entries()),
    signal: init?.signal ?? undefined,
  }, res => {
    try {
      const status = res.statusCode ?? 502;
      const responseHeaders = new Headers();
      for (const [name, value] of Object.entries(res.headers)) {
        if (Array.isArray(value)) for (const entry of value) responseHeaders.append(name, entry);
        else if (value !== undefined) responseHeaders.set(name, value);
      }
      // Prefer uncompressed data; support normal publisher compression too.
      // The feed reader enforces the limit on the decoded byte stream.
      const encoding = (responseHeaders.get('content-encoding') || 'identity').toLowerCase();
      const noBody = status === 204 || status === 205 || status === 304;
      let stream: Readable = res;
      if (!noBody && status >= 200 && status < 300 && encoding !== 'identity') {
        const decoder = encoding === 'gzip' ? createGunzip() : encoding === 'deflate' ? createInflate() : encoding === 'br' ? createBrotliDecompress() : null;
        if (!decoder) { res.destroy(); reject(new Error('Unsupported publisher content encoding')); return; }
        pipeline(res, decoder, () => {});
        stream = decoder;
        responseHeaders.delete('content-encoding');
        responseHeaders.delete('content-length');
      }
      if (noBody) res.resume();
      const body = noBody ? null : Readable.toWeb(stream) as unknown as ReadableStream<Uint8Array>;
      resolve(new Response(body, { status, headers: responseHeaders }));
    } catch (error) { res.destroy(); reject(error); }
  });
  req.on('error', reject);
  req.end();
});
