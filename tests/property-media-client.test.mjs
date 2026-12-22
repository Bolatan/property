import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMediaFiles, uploadPropertyMedia } from '../lib/property-media-client.ts';

const image = new File([new Uint8Array([1,2,3])], 'photo.png', { type: 'image/png' });
test('accepts device images but rejects videos in image-only picker and unsupported files', () => {
  assert.doesNotThrow(() => validateMediaFiles([image], [], true));
  const video = new File(['video'], 'walkthrough.mp4', { type: 'video/mp4' });
  assert.throws(() => validateMediaFiles([video], [], true), /not a supported/);
  assert.doesNotThrow(() => validateMediaFiles([video], []));
  assert.throws(() => validateMediaFiles([new File(['x'], 'x.svg', {type:'image/svg+xml'})], []), /not a supported/);
});
test('enforces per-file, count and total limits', () => {
  assert.throws(() => validateMediaFiles([{type:'image/png',name:'large',size:20*1024*1024+1}], []), /20 MB/);
  assert.throws(() => validateMediaFiles(Array(31).fill(image), []), /30/);
  assert.throws(() => validateMediaFiles([image], [{size:500*1024*1024}]), /500 MB/);
});
test('uploads binary chunks and returns completed media', async () => {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push([url, init.method, init.body?.size]);
    return Response.json(url.endsWith('/media') ? {uploadId:'upload',chunkSize:2,chunkCount:2} : url.endsWith('/complete') ? {media:{id:'media',url:'/api/properties/id/media/media'}} : {ok:true});
  };
  try {
    const media = await uploadPropertyMedia('id',image,()=>{});
    assert.equal(media.id,'media');
    assert.deepEqual(calls.map(call=>call[1]), ['POST','PUT','PUT','POST']);
    assert.deepEqual(calls.slice(1,3).map(call=>call[2]),[2,1]);
  } finally { globalThis.fetch = original; }
});
test('cancels upload session if a chunk fails', async () => {
  const methods = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    methods.push(init.method);
    if (init.method === 'POST') return Response.json({uploadId:'u',chunkSize:3,chunkCount:1});
    if (init.method === 'PUT') return Response.json({error:'Network failure'},{status:500});
    return Response.json({ok:true});
  };
  try { await assert.rejects(uploadPropertyMedia('id', image,()=>{}),/Network failure/); assert.deepEqual(methods,['POST','PUT','DELETE']); } finally { globalThis.fetch = original; }
});
