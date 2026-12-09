'use client';

/* eslint-disable @next/next/no-img-element */

import { useState, type ChangeEvent } from 'react';
import { ImagePlus, LoaderCircle, Star, Trash2, Upload, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PropertyMedia } from '@/lib/property-types';

const CHUNK_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_PROPERTY_BYTES = 500 * 1024 * 1024;
const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime';

type AdminPropertyMediaProps = {
  propertyId: string;
  initialMedia: PropertyMedia[];
  initialCoverUrl: string;
  onUpdated: () => Promise<void>;
};

async function readResponse(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to complete this media action.');
  return data;
}

function formatBytes(size: number) {
  return size >= 1024 * 1024 ? `${(size / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(size / 1024))} KB`;
}

export default function AdminPropertyMedia({ propertyId, initialMedia, initialCoverUrl, onUpdated }: AdminPropertyMediaProps) {
  const [media, setMedia] = useState(initialMedia);
  const [coverUrl, setCoverUrl] = useState(initialCoverUrl);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const usedBytes = media.reduce((total, item) => total + item.size, 0);

  async function uploadFile(file: File) {
    const mediaType = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : null;
    if (!mediaType || !ACCEPTED_TYPES.split(',').includes(file.type)) throw new Error(`${file.name} is not a supported image or video.`);
    const sizeLimit = mediaType === 'image' ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
    if (file.size <= 0 || file.size > sizeLimit) throw new Error(`${file.name} exceeds the ${sizeLimit / (1024 * 1024)} MB per-file limit.`);
    if (usedBytes + file.size > MAX_PROPERTY_BYTES) throw new Error('This upload would exceed the 500 MB media limit for this property.');

    const initialized = await readResponse(await fetch(`/api/admin/properties/${encodeURIComponent(propertyId)}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: file.name, contentType: file.type, size: file.size }),
    }));
    const uploadId: string = initialized.uploadId;
    const chunkCount: number = initialized.chunkCount;
    try {
      for (let index = 0; index < chunkCount; index += 1) {
        const start = index * CHUNK_BYTES;
        const chunk = file.slice(start, Math.min(start + CHUNK_BYTES, file.size));
        await readResponse(await fetch(`/api/admin/properties/${encodeURIComponent(propertyId)}/media/uploads/${encodeURIComponent(uploadId)}/chunks/${index}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: chunk,
        }));
        setProgress(`Uploading ${file.name} · ${Math.round(((index + 1) / chunkCount) * 100)}%`);
      }
      const completeUrl = `/api/admin/properties/${encodeURIComponent(propertyId)}/media/uploads/${encodeURIComponent(uploadId)}/complete`;
      try {
        const completed = await readResponse(await fetch(completeUrl, { method: 'POST' }));
        return completed.media as PropertyMedia;
      } catch (finalizeError) {
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        const retry = await fetch(completeUrl, { method: 'POST' });
        if (retry.ok) return (await retry.json()).media as PropertyMedia;
        throw finalizeError;
      }
    } catch (uploadError) {
      await fetch(`/api/admin/properties/${encodeURIComponent(propertyId)}/media/uploads/${encodeURIComponent(uploadId)}`, { method: 'DELETE' }).catch(() => undefined);
      throw uploadError;
    }
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files || []);
    input.value = '';
    if (!files.length) return;
    if (media.length + files.length > 30) {
      setError('A property can have up to 30 uploaded media files.');
      return;
    }

    setBusy(true);
    setNotice('');
    setError('');
    const completed: PropertyMedia[] = [];
    try {
      for (const file of files) {
        setProgress(`Preparing ${file.name}`);
        completed.push(await uploadFile(file));
      }
      setMedia((current) => [...current, ...completed]);
      setNotice(`${completed.length} file${completed.length === 1 ? '' : 's'} uploaded.`);
      await onUpdated();
    } catch (uploadError) {
      setMedia((current) => [...current, ...completed]);
      setError(uploadError instanceof Error ? uploadError.message : 'Unable to upload this file.');
      if (completed.length) await onUpdated();
    } finally {
      setBusy(false);
      setProgress('');
    }
  }

  async function setCover(item: PropertyMedia) {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const data = await readResponse(await fetch(`/api/admin/properties/${encodeURIComponent(propertyId)}/media/${encodeURIComponent(item.id)}`, { method: 'PATCH' }));
      setCoverUrl(data.coverUrl);
      setNotice('Cover image updated.');
      await onUpdated();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to update the cover image.');
    } finally {
      setBusy(false);
    }
  }

  async function removeMedia(item: PropertyMedia) {
    if (!window.confirm(`Remove “${item.name}” from this property?`)) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const data = await readResponse(await fetch(`/api/admin/properties/${encodeURIComponent(propertyId)}/media/${encodeURIComponent(item.id)}`, { method: 'DELETE' }));
      setMedia((current) => current.filter((entry) => entry.id !== item.id));
      setCoverUrl(data.coverUrl || '');
      setNotice('Media removed.');
      await onUpdated();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to remove this media file.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-8 border-t pt-6" aria-labelledby="property-media-heading">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Property gallery</p>
        <h3 id="property-media-heading" className="mt-1 font-display text-xl font-semibold">Photos and videos</h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">Upload directly from your device. Images can be up to 20 MB and videos up to 200 MB each; each property has a 500 MB total limit.</p>
      </div>
      <label htmlFor={`property-media-${propertyId}`} className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
        <input id={`property-media-${propertyId}`} type="file" accept={ACCEPTED_TYPES} multiple disabled={busy} onChange={handleFiles} className="sr-only" aria-describedby={`property-media-help-${propertyId}`} />
        {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <Upload aria-hidden="true" className="size-4" />}
        {busy ? 'Working…' : 'Choose files'}
      </label>
    </div>
    <p id={`property-media-help-${propertyId}`} className="mt-2 text-xs text-muted-foreground">JPEG, PNG, WebP, AVIF, MP4, WebM, and MOV. Uploads are stored in MongoDB.</p>
    {(error || notice || progress) && <p role={error ? 'alert' : 'status'} className={`mt-4 rounded-lg border px-3 py-2 text-sm ${error ? 'border-destructive/30 bg-destructive/5 text-destructive' : 'border-primary/20 bg-primary/5 text-primary'}`}>{error || progress || notice}</p>}
    {media.length > 0 ? <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{media.map((item) => <article key={item.id} className="overflow-hidden rounded-xl border bg-card">
      <div className="relative aspect-[4/3] bg-muted">
        {item.type === 'image' ? <img src={item.url} alt={`${item.name} for this property`} className="size-full object-cover" /> : <video src={item.url} controls preload="metadata" className="size-full object-cover" aria-label={`${item.name} property video`} />}
        {item.url === coverUrl && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-background/95 px-2.5 py-1 text-xs font-semibold text-foreground"><Star aria-hidden="true" className="size-3 fill-current" />Cover</span>}
      </div>
      <div className="flex items-center justify-between gap-3 p-3">
        <div className="min-w-0"><p className="truncate text-sm font-medium" title={item.name}>{item.name}</p><p className="mt-1 text-xs text-muted-foreground">{item.type === 'image' ? 'Photo' : 'Video'} · {formatBytes(item.size)}</p></div>
        <div className="flex shrink-0 items-center gap-1">
          {item.type === 'image' && item.url !== coverUrl && <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label={`Set ${item.name} as cover`} onClick={() => setCover(item)}><ImagePlus className="size-4" /></Button>}
          <Button type="button" size="icon" variant="ghost" disabled={busy} aria-label={`Remove ${item.name}`} onClick={() => removeMedia(item)}><Trash2 className="size-4" /></Button>
        </div>
      </div>
    </article>)}</div> : <div className="mt-5 rounded-xl border border-dashed p-8 text-center"><Video aria-hidden="true" className="mx-auto size-5 text-muted-foreground" /><p className="mt-2 text-sm font-medium">No uploaded media yet</p><p className="mt-1 text-sm text-muted-foreground">Add photos or a video walkthrough to enrich this listing.</p></div>}
  </section>;
}
