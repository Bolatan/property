import type { PropertyMedia } from './property-types';

export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/avif';
export const ACCEPTED_TYPES = IMAGE_TYPES + ',video/mp4,video/webm,video/quicktime';
export const MAX_PROPERTY_MEDIA_BYTES = 500 * 1024 * 1024;

export function validateMediaFiles(files: File[], existing: PropertyMedia[], imagesOnly = false) {
  if (existing.length + files.length > 30) throw new Error('A property can have up to 30 uploaded media files.');
  let total = existing.reduce((sum, item) => sum + item.size, 0);
  for (const file of files) {
    if (!(imagesOnly ? IMAGE_TYPES : ACCEPTED_TYPES).split(',').includes(file.type)) throw new Error(file.name + ' is not a supported file.');
    const limit = (file.type.startsWith('image/') ? 20 : 200) * 1024 * 1024;
    if (file.size <= 0 || file.size > limit) throw new Error(file.name + ' must be between 1 byte and ' + limit / (1024 * 1024) + ' MB.');
    total += file.size;
  }
  if (total > MAX_PROPERTY_MEDIA_BYTES) throw new Error('This upload would exceed the 500 MB media limit for this property.');
}

export async function readMediaResponse(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to complete this media action.');
  return data;
}

export async function uploadPropertyMedia(propertyId: string, file: File, onProgress: (message: string) => void): Promise<PropertyMedia> {
  const base = '/api/admin/properties/' + encodeURIComponent(propertyId) + '/media';
  const initialized = await readMediaResponse(await fetch(base, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: file.name, contentType: file.type, size: file.size }),
  }));
  const session = base + '/uploads/' + encodeURIComponent(initialized.uploadId);
  const size: number = initialized.chunkSize;
  try {
    if (!Number.isSafeInteger(size) || size <= 0 || initialized.chunkCount !== Math.ceil(file.size / size)) throw new Error('Invalid upload session.');
    for (let index = 0; index < initialized.chunkCount; index++) {
      const start = index * size;
      await readMediaResponse(await fetch(session + '/chunks/' + index, {
        method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: file.slice(start, start + size),
      }));
      onProgress('Uploading ' + file.name + ' · ' + Math.round((index + 1) / initialized.chunkCount * 100) + '%');
    }
    const complete = () => fetch(session + '/complete', { method: 'POST' });
    try { return (await readMediaResponse(await complete())).media as PropertyMedia; }
    catch (error) {
      await new Promise(resolve => setTimeout(resolve, 300));
      const retry = await complete();
      if (retry.ok) return (await retry.json()).media as PropertyMedia;
      throw error;
    }
  } catch (error) {
    await fetch(session, { method: 'DELETE' }).catch(() => undefined);
    throw error;
  }
}
