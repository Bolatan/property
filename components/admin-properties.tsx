'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowLeft, Check, Pencil, Plus, Search, Star, Trash2, Upload, X } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import AdminPropertyMedia from '@/components/admin-property-media';
import AdminPropertyCsvImport from '@/components/admin-property-csv-import';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IMAGE_TYPES, uploadPropertyMedia, validateMediaFiles } from '@/lib/property-media-client';
import { PROPERTY_UPLOAD_PLACEHOLDER, PROPERTY_CSV_PLACEHOLDER, isPropertyPlaceholder } from '@/lib/property-upload-placeholder';
import StateLgaFields from '@/components/state-lga-fields';
import { PROPERTY_CATEGORIES, normalizePropertyType, propertyCategoryLabel, type Property, type PropertyMedia } from '@/lib/property-types';

import { propertyPriceRange, variantFields, availableOptionIndices, type PropertyVariantField } from '@/lib/property-variants';
import { filterAdminProperties, type FeaturedFilter } from '@/lib/admin-property-filters';

 type ManagedProperty = Omit<Property, '_id'> & { _id: string; crmListingPending?: boolean; crmListingAttemptedAt?: string };
 type PropertyFormMode = ManagedProperty | 'new' | null;
 type PropertyPayload = Omit<Property, '_id' | 'listingId' | 'verified' | 'verificationStatus'>;

async function fetchProperties(url: string): Promise<{ properties: ManagedProperty[]; role: 'admin' | 'business' }> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unable to load property inventory.');
  return data;
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <label htmlFor={id} className="flex flex-col gap-2 text-sm font-medium text-foreground">{label}{children}</label>;
}

function SelectedPhoto({ file, index, cover, onCover, onRemove, disabled }: { file: File; index: number; cover: boolean; onCover: () => void; onRemove: () => void; disabled: boolean }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return <div className="overflow-hidden rounded-lg border bg-card">
    {url && <img src={url} alt={file.name} className="aspect-[4/3] w-full object-cover" />}
    <div className="space-y-2 p-2">
      <p className="truncate text-xs font-medium" title={file.name}>{file.name}</p>
      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1 text-xs"><input type="radio" name="device-cover" checked={cover} onChange={onCover} disabled={disabled} /> Use as cover</label>
        <Button type="button" variant="ghost" size="icon" disabled={disabled} onClick={onRemove} aria-label={`Remove selected photo ${index + 1}`}><X size={16}/></Button>
      </div>
    </div>
  </div>;
}

export default function AdminProperties() {
  const { data, error, isLoading, mutate } = useSWR('/api/admin/properties', fetchProperties);
  const properties = data?.properties || [];
  const isAdmin = data?.role === 'admin';
  const [mode, setMode] = useState<PropertyFormMode>(null);
  const [formFeatured, setFormFeatured] = useState(false);
  const variantLocked = (field: PropertyVariantField) => !!mode && mode !== 'new' && variantFields(mode.variants).includes(field);
  const editFormRef = useRef<HTMLElement>(null);
  const [editScrollRequest, setEditScrollRequest] = useState(0);

  // Run after the editor is mounted. Only explicit Edit clicks trigger this,
  // not background refreshes or media uploads while the administrator is editing.
  useEffect(() => {
    if (!editScrollRequest || !editFormRef.current) return;
    const editor = editFormRef.current;
    editor.focus({ preventScroll: true });
    editor.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  }, [editScrollRequest]);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [category, setCategory] = useState('all');
  const [featuredFilter, setFeaturedFilter] = useState<FeaturedFilter>('all');
  const [busy, setBusy] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [galleryUrls, setGalleryUrls] = useState('');
  const [uploadProgress, setUploadProgress] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const visibleProperties = useMemo(() => filterAdminProperties(properties, {
    query, status, category, featured: featuredFilter,
  }), [properties, query, status, category, featuredFilter]);

  async function syncCrmListings() {
    setBusy(true); setNotice(''); setActionError('');
    try {
      let total = 0, pending = 0;
      // Bounded loop; avoid repeated requests when no progress can be made.
      for (let batch = 0; batch < 5; batch += 1) {
        const response = await fetch('/api/admin/properties/crm-sync', {method:'POST'});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'CRM sync failed.');
        total += data.synced; pending = data.pending;
        if (!pending || !data.synced) break;
      }
      setNotice(`${total} listings/removals acknowledged by CRM. ${pending} pending.${pending ? ' Click Sync to CRM again or wait for the daily retry.' : ''}`);
      await mutate();
    } catch (e) { setActionError(e instanceof Error ? e.message : 'CRM sync failed.'); }
    finally { setBusy(false); }
  }

  function selectPhotos(files: File[]) {
    if (!files.length) return;
    const next = [...selectedPhotos, ...files].filter((file, index, all) => all.findIndex(other => other.name === file.name && other.size === file.size && other.lastModified === file.lastModified) === index);
    try {
      validateMediaFiles(next, mode && mode !== 'new' ? mode.media || [] : [], true);
      setSelectedPhotos(next);
      if (!coverFile && (!coverUrl || isPropertyPlaceholder(coverUrl))) setCoverFile(next[0] || null);
      setActionError('');
    } catch (error) { setActionError(error instanceof Error ? error.message : 'Invalid image selection.'); }
  }

  function removeSelectedPhoto(file: File) {
    const next = selectedPhotos.filter(item => item !== file);
    setSelectedPhotos(next);
    if (coverFile === file) setCoverFile(!coverUrl || isPropertyPlaceholder(coverUrl) ? next[0] || null : null);
  }

  async function saveProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || busy || mediaBusy) return;
    const form = new FormData(event.currentTarget);
    const numberValue = (key: string) => Number(form.get(key) || 0);
    const images = String(form.get('images') || '').split('\n').map((image) => image.trim()).filter(Boolean);
    const tour = String(form.get('virtualTourUrl') || '').trim();
    const bqInput = String(form.get('bqRooms') || '').trim();
    const currentTour = mode !== 'new' && typeof mode.virtualTourUrl === 'string' ? mode.virtualTourUrl.trim() : '';
    const payload: PropertyPayload = {
      title: String(form.get('title') || '').trim(),
      location: String(form.get('location') || '').trim(),
      state: String(form.get('state') || '').trim(),
      lga: String(form.get('lga') || '').trim() || null,
      description: String(form.get('description') || '').trim(),
      type: String(form.get('type') || 'house') as Property['type'],
      status: String(form.get('transaction') || 'for-sale') as Property['status'],
      listingStatus: String(form.get('listingStatus') || 'available') as NonNullable<Property['listingStatus']>,
      price: numberValue('price'),
      priceLabel: String(form.get('priceLabel') || '').trim() || undefined,
      bedrooms: numberValue('bedrooms'),
      ...(bqInput !== '' ? { bqRooms: Number(bqInput) } : mode !== 'new' && mode.bqRooms != null ? { bqRooms: null } : {}),
      bathrooms: numberValue('bathrooms'),
      parkingSpaces: numberValue('parkingSpaces'),
      image: coverUrl.trim(),
      images,
      featured: form.get('featured') === 'on',
      ...(tour !== currentTour ? { virtualTourUrl: tour } : {}),
    };
    const originalMode = mode;
    const photos = [...selectedPhotos];
    const chosenCover = coverFile || ((!payload.image || isPropertyPlaceholder(payload.image)) ? photos[0] : undefined);
    if (!payload.image && !chosenCover) { setActionError('Choose a cover image from your device or enter an image URL.'); return; }
    if (payload.image === PROPERTY_UPLOAD_PLACEHOLDER && !chosenCover && payload.listingStatus !== 'draft') {
      setActionError('Choose a real cover image before publishing this draft.'); return;
    }
    setBusy(true);
    setNotice('');
    setActionError('');
    let savedDraft: ManagedProperty | null = null;
    let propertyId = originalMode === 'new' ? '' : originalMode.listingId || originalMode._id;
    const uploaded: PropertyMedia[] = [];
    let remaining = photos;
    async function save(endpoint: string, method: 'POST' | 'PATCH', body: PropertyPayload) {
      const response = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save this property.');
      return data;
    }
    try {
      validateMediaFiles(photos, originalMode === 'new' ? [] : originalMode.media || [], true);
      if (originalMode === 'new' && photos.length) {
        // The existing upload API needs a listing ID. Create an unpublished draft
        // first, then attach photos and apply the intended listing status.
        const data = await save('/api/admin/properties', 'POST', { ...payload, image: chosenCover ? PROPERTY_UPLOAD_PLACEHOLDER : payload.image, listingStatus: 'draft' });
        savedDraft = data.property as ManagedProperty;
        propertyId = savedDraft.listingId || savedDraft._id;
      }
      for (const file of photos) {
        setUploadProgress('Preparing ' + file.name);
        const item = await uploadPropertyMedia(propertyId, file, setUploadProgress);
        uploaded.push(item);
        remaining = remaining.filter(entry => entry !== file);
        setSelectedPhotos(remaining);
        if (file === chosenCover) {
          payload.image = item.url;
          setCoverUrl(item.url);
          setCoverFile(null);
        }
      }
      setUploadProgress('Saving property details…');
      if (propertyId) {
        await save('/api/admin/properties/' + encodeURIComponent(propertyId), 'PATCH', payload);
      } else {
        await save('/api/admin/properties', 'POST', payload);
      }
      setMode(null);
      setSelectedPhotos([]);
      setCoverFile(null);
      setNotice(originalMode === 'new' ? 'Property created.' : 'Property updated.');
      await mutate().catch(() => undefined);
    } catch (saveError) {
      setSelectedPhotos(remaining);
      const message = saveError instanceof Error ? saveError.message : 'Unable to save this property.';
      if (savedDraft) {
        // Retain the draft and successful photos; retry only remaining files.
        setMode({ ...savedDraft, media: uploaded });
        if (!payload.image || payload.image === PROPERTY_UPLOAD_PLACEHOLDER) setCoverUrl('');
        if (remaining.length && !coverFile && !payload.image) setCoverFile(remaining[0]);
        setActionError(message + ' The listing has been saved as a draft. Retry the remaining uploads and choose its final status when ready.');
      } else {
        if (uploaded.length && originalMode !== 'new') setMode({ ...originalMode, media: [...(originalMode.media || []), ...uploaded] });
        setActionError(message + (uploaded.length ? ' Uploaded photos were retained; retry the remaining files.' : ''));
      }
      if (savedDraft || uploaded.length) await mutate().catch(() => undefined);
    } finally {
      setBusy(false);
      setUploadProgress('');
    }
  }

  async function toggleFeatured(property: ManagedProperty) {
    if (busy || mediaBusy) return;
    setBusy(true);
    setNotice('');
    setActionError('');
    const featured = !property.featured;
    try {
      const response = await fetch(`/api/admin/properties/${encodeURIComponent(property.listingId || property._id)}/featured`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ featured }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || 'Unable to change featured status.');
      // Update the row immediately and keep any open editor in sync without
      // discarding its unsaved fields.
      await mutate(current => current ? { ...current, properties: current.properties.map(row => row._id === property._id ? { ...row, featured: result.featured, crmListingPending: !result.crmSynced } : row) } : current, { revalidate: false });
      if (mode && mode !== 'new' && mode._id === property._id) {
        setFormFeatured(result.featured);
        setMode(current => current && current !== 'new' && current._id === property._id ? { ...current, featured: result.featured } : current);
      }
      setNotice(result.featured ? 'Property marked as featured.' : 'Property removed from featured.');
      await mutate().catch(() => undefined);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to change featured status.');
      await mutate().catch(() => undefined);
    } finally { setBusy(false); }
  }

  async function deleteProperty(property: ManagedProperty) {
    const id = property.listingId || property._id;
    if (!window.confirm(`Delete “${property.title}”? This cannot be undone.`)) return;
    setBusy(true);
    setNotice('');
    setActionError('');
    try {
      const response = await fetch(`/api/admin/properties/${encodeURIComponent(id)}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to delete this property.');
      setNotice('Property deleted.');
      await mutate();
    } catch (deleteError) {
      setActionError(deleteError instanceof Error ? deleteError.message : 'Unable to delete this property.');
    } finally {
      setBusy(false);
    }
  }

  function startEditing(property: ManagedProperty) {
    setCsvImportOpen(false);
    setNotice('');
    setActionError('');
    setSelectedPhotos([]); setCoverFile(null); setCoverUrl(property.image); setGalleryUrls((property.images || []).join('\n'));
    setFormFeatured(!!property.featured);
    setMode(property);
    setEditScrollRequest(request => request + 1);
  }

  function startCreating() {
    setCsvImportOpen(false);
    setNotice('');
    setActionError('');
    setSelectedPhotos([]); setCoverFile(null); setCoverUrl(''); setGalleryUrls('');
    setFormFeatured(false);
    setMode('new');
  }

  async function refreshSelectedProperty(propertyId: string) {
    const refreshed = await mutate();
    const selected = refreshed?.properties.find((property) => (property.listingId || property._id) === propertyId);
    if (selected) {
      // Refresh the URL fields if a media action changed the persisted cover/gallery.
      if (mode && mode !== 'new') {
        if (selected.image !== mode.image) { setCoverUrl(selected.image); setCoverFile(null); }
        if (JSON.stringify(selected.images || []) !== JSON.stringify(mode.images || [])) setGalleryUrls((selected.images || []).join('\n'));
      }
      setMode(selected);
    }
  }

  return <div className="min-h-screen bg-muted/30"><SiteHeader /><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    <Link href={isAdmin ? "/admin" : "/business"} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" size={16} /> Back to dashboard</Link>
    <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-semibold uppercase tracking-widest text-accent">Property management</p><h1 className="mt-2 font-display text-4xl font-semibold">Property inventory</h1><p className="mt-2 max-w-2xl text-muted-foreground">Create and maintain the listings shown across the platform.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || mediaBusy} onClick={syncCrmListings}>Sync to CRM</Button><Button variant="outline" disabled={busy || mediaBusy} onClick={() => { setMode(null); setSelectedPhotos([]); setCoverFile(null); setCsvImportOpen(true); setNotice(""); setActionError(""); }}><Upload data-icon="inline-start" /> Import CSV</Button><Button disabled={busy || mediaBusy} onClick={startCreating}><Plus data-icon="inline-start" /> Add property</Button></div></div>

    {(error || actionError) && <p role="alert" className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{actionError || error?.message}</p>}
    {notice && <p role="status" className="mt-5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">{notice}</p>}

    {csvImportOpen && <AdminPropertyCsvImport onClose={() => setCsvImportOpen(false)} onImported={async (count) => { setNotice(`${count} ${count === 1 ? "property" : "properties"} added or updated successfully.`); setActionError(""); await mutate(); }} />}

    {mode && <section ref={editFormRef} tabIndex={-1} className="mt-8 scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-7" aria-labelledby="property-form-heading"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{mode === 'new' ? 'New listing' : 'Edit listing'}</p><h2 id="property-form-heading" className="mt-1 font-display text-2xl font-semibold">{mode === 'new' ? 'Add property details' : mode.title}</h2></div><Button type="button" variant="outline" disabled={busy || mediaBusy} onClick={() => setMode(null)}>Cancel</Button></div>
      {mode !== 'new' && (mode.variants?.length || 0)>1 && <p className="mt-4 rounded-lg bg-muted p-3 text-sm">This listing has {mode.variants!.length} options. Use CSV import in Update mode to change option-specific fields; shared details can be edited here.</p>}
      <form key={mode === 'new' ? 'new' : mode._id} className="mt-6 flex flex-col gap-5" onSubmit={saveProperty}>
        <fieldset disabled={busy || mediaBusy} className="flex min-w-0 flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Property title" id="title"><Input id="title" name="title" required maxLength={160} defaultValue={mode === 'new' ? '' : mode.title} placeholder="e.g. Three-bedroom family home" /></Field>
          <Field label="Location" id="location"><Input id="location" name="location" required maxLength={160} defaultValue={mode === 'new' ? '' : mode.location} placeholder="Neighborhood or city" /></Field>
          <StateLgaFields required initialState={mode === 'new' ? '' : mode.state} initialLga={mode === 'new' ? '' : mode.lga ?? ''} />
          <Field label="Property category" id="type"><select id="type" name="type" required defaultValue={mode === 'new' ? 'house' : normalizePropertyType(mode.type) ?? ''} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="" disabled>Select category</option>{PROPERTY_CATEGORIES.map(category => <option key={category} value={category}>{propertyCategoryLabel(category)}</option>)}</select></Field>
          <Field label="Transaction" id="transaction"><select id="transaction" name="transaction" defaultValue={mode === 'new' ? 'for-sale' : mode.status} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="for-sale">For sale</option><option value="rent">Rent</option><option value="lease">Lease</option></select></Field>
          <Field label="Listing status" id="listingStatus"><select id="listingStatus" name="listingStatus" defaultValue={mode === 'new' ? 'available' : mode.listingStatus || 'pending'} className="h-10 rounded-md border border-input bg-background px-3 text-sm">{(['draft','pending','available','sold','rented','withdrawn','suspended'] as const).map(value => <option key={value} value={value} disabled={!isAdmin && mode !== 'new' && (mode.listingStatus === 'pending' || mode.listingStatus === 'suspended' || mode.verificationStatus === 'rejected') && value !== mode.listingStatus}>{value === 'pending' ? 'Pending review' : value.charAt(0).toUpperCase() + value.slice(1)}</option>)}</select></Field>
          <Field label="Price (₦)" id="price"><Input id="price" name="price" readOnly={variantLocked('price')} type="number" min="1" step="1" required defaultValue={mode === 'new' ? '' : mode.price} /></Field>
          <Field label="Price label (optional)" id="priceLabel"><Input id="priceLabel" name="priceLabel" readOnly={variantLocked('priceLabel')} maxLength={40} defaultValue={mode === 'new' ? '' : mode.priceLabel || ''} placeholder="e.g. per year" /></Field>
          <Field label="Bedrooms" id="bedrooms"><Input id="bedrooms" name="bedrooms" readOnly={variantLocked('bedrooms')} type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? 0 : mode.bedrooms} /></Field>
          <Field label="Boys’ Quarters (BQ, optional)" id="bqRooms"><Input id="bqRooms" name="bqRooms" readOnly={variantLocked('bqRooms')} type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? '' : mode.bqRooms ?? ''} placeholder="Not specified" /><span className="text-xs font-normal text-muted-foreground">Enter the number of rooms; 0 means no BQ.</span></Field>
          <Field label="Bathrooms" id="bathrooms"><Input id="bathrooms" name="bathrooms" readOnly={variantLocked('bathrooms')} type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? 0 : mode.bathrooms} /></Field>
          <Field label="Parking spaces" id="parkingSpaces"><Input id="parkingSpaces" name="parkingSpaces" readOnly={variantLocked('parkingSpaces')} type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? 0 : mode.parkingSpaces || 0} /></Field>
        </div>
        <section className="space-y-4 rounded-xl border p-4" aria-labelledby="device-photo-heading">
          <div><h3 id="device-photo-heading" className="font-semibold">Property images</h3><p className="mt-1 text-sm text-muted-foreground">Choose multiple photos from your device, or supply an image URL. JPEG, PNG, WebP and AVIF, up to 20 MB per photo.</p></div>
          <Input type="file" id="device-photos" aria-label="Choose property images from device" accept={IMAGE_TYPES} multiple onChange={event => { selectPhotos(Array.from(event.currentTarget.files || [])); event.currentTarget.value = ''; }} />
          {selectedPhotos.length > 0 && <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{selectedPhotos.map((file, index) => <SelectedPhoto key={file.name + file.size + file.lastModified} file={file} index={index} cover={coverFile === file} onCover={() => setCoverFile(file)} onRemove={() => removeSelectedPhoto(file)} disabled={busy || mediaBusy} />)}</div>}
          <Field label="Primary image URL or site path (optional when selecting a cover photo)" id="image"><Input id="image" name="image" maxLength={1000} value={isPropertyPlaceholder(coverUrl) ? '' : coverUrl} onChange={event => { setCoverUrl(event.target.value); if (event.target.value.trim()) setCoverFile(null); }} placeholder="https://… or /images/property.jpg" /></Field>
          {coverUrl === PROPERTY_CSV_PLACEHOLDER && <p className="text-sm text-muted-foreground">Property photos are pending. Select photos from your device or enter a cover URL to replace the placeholder when saving.</p>}
          {coverUrl && !isPropertyPlaceholder(coverUrl) && coverFile && <Button type="button" variant="outline" size="sm" onClick={() => setCoverFile(null)}>Keep current URL as cover</Button>}
          <Field label="Gallery image URLs (one per line, optional)" id="images"><textarea id="images" name="images" rows={3} maxLength={12000} value={galleryUrls} onChange={event => setGalleryUrls(event.target.value)} className="rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed" /></Field>
          {uploadProgress && <p role="status" className="text-sm text-primary">{uploadProgress}</p>}
        </section>
        <Field label="Virtual tour URL (optional)" id="virtualTourUrl"><Input id="virtualTourUrl" name="virtualTourUrl" maxLength={1000} defaultValue={mode !== 'new' && typeof mode.virtualTourUrl === 'string' ? mode.virtualTourUrl : ''} placeholder="https://… or /tours/property" /></Field>
        <Field label="Description" id="description"><textarea id="description" name="description" readOnly={variantLocked('description')} required maxLength={4000} rows={5} defaultValue={mode === 'new' ? '' : mode.description} className="rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed" /></Field>

        <label className="flex w-fit items-center gap-3 text-sm font-medium"><input type="checkbox" name="featured" checked={formFeatured} onChange={event => setFormFeatured(event.target.checked)} className="size-4 accent-primary" /> Feature this property</label>
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={busy || mediaBusy}><Check data-icon="inline-start" />{busy ? 'Saving…' : mode === 'new' ? 'Create property' : 'Save changes'}</Button><Button type="button" variant="outline" disabled={busy || mediaBusy} onClick={() => setMode(null)}>Cancel</Button></div>
        </fieldset>
      </form>
      {mode !== 'new' && <AdminPropertyMedia key={mode._id} propertyId={mode.listingId || mode._id} initialMedia={mode.media || []} initialCoverUrl={mode.image} disabled={busy} onBusyChange={setMediaBusy} onUpdated={() => refreshSelectedProperty(mode.listingId || mode._id)} />}
    </section>}

    <section className="mt-8" aria-labelledby="inventory-heading"><div className="flex flex-col gap-4 border-b pb-5 xl:flex-row xl:items-end xl:justify-between"><div><h2 id="inventory-heading" className="font-display text-2xl font-semibold">Listings <span className="font-sans text-base font-normal text-muted-foreground">{visibleProperties.length}</span></h2><p className="mt-1 text-sm text-muted-foreground">Search by title, location, state, or listing ID.</p></div><div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap"><label className="relative"><span className="sr-only">Search properties</span><Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search inventory" className="pl-9 sm:w-64" /></label><label><span className="sr-only">Filter by property category</span><select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-40"><option value="all">All categories</option>{PROPERTY_CATEGORIES.map(category => <option key={category} value={category}>{propertyCategoryLabel(category)}</option>)}</select></label><label><span className="sr-only">Filter by listing status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-48"><option value="all">All statuses</option><option value="available">Available</option><option value="pending">Pending</option><option value="draft">Draft</option><option value="sold">Sold</option><option value="rented">Rented</option><option value="withdrawn">Withdrawn</option><option value="suspended">Suspended</option></select></label><label><span className="sr-only">Filter by featured status</span><select value={featuredFilter} onChange={(event) => setFeaturedFilter(event.target.value as FeaturedFilter)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-44"><option value="all">All featured statuses</option><option value="featured">Featured</option><option value="not-featured">Not featured</option></select></label></div></div>
      {isLoading && !error ? <p className="py-12 text-center text-sm text-muted-foreground">Loading property inventory…</p> : visibleProperties.length === 0 ? <div className="py-16 text-center"><p className="font-medium">No properties found</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or add a listing.</p></div> : <div className="mt-4 flex flex-col divide-y">{visibleProperties.map((property) => <article key={property._id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center"><img src={property.image} alt="" className="h-28 w-full rounded-lg border bg-muted object-cover sm:w-40" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold">{property.title}</h3><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium capitalize">{property.listingStatus || 'pending'}</span></div><p className="mt-1 text-sm text-muted-foreground">{property.location}{property.lga ? `, ${property.lga}` : ''}, {property.state} · {propertyCategoryLabel(property.type)} · {property.status}</p><p className="mt-2 font-semibold">{propertyPriceRange(property).display}{property.priceLabel && !variantFields(property.variants).includes('priceLabel') ? ` ${property.priceLabel}` : ''}{(property.variants?.length || 0)>1 ? <span className="ml-3 text-sm font-normal text-muted-foreground">{availableOptionIndices(property).length} of {property.variants!.length} options available</span> : property.bqRooms != null && <span className="ml-3 text-sm font-normal text-muted-foreground">{property.bqRooms} BQ</span>}</p><p className="mt-1 truncate text-xs text-muted-foreground">ID: {property.listingId || property._id} · CRM: {property.crmListingPending === false ? "Synced" : "Pending"}{property.crmListingAttemptedAt ? " · Last attempt " + new Date(property.crmListingAttemptedAt).toLocaleString() : ""}</p></div><div className="flex shrink-0 flex-wrap gap-2"><Button type="button" size="sm" variant={property.featured ? 'default' : 'outline'} aria-pressed={!!property.featured} aria-label={`Featured status of ${property.title}`} title={property.featured ? 'Remove from featured' : 'Mark as featured'} disabled={busy || mediaBusy} onClick={() => void toggleFeatured(property)}><Star data-icon="inline-start" className={property.featured ? 'fill-current' : ''} />{property.featured ? 'Featured' : 'Not featured'}</Button><Button size="sm" variant="outline" disabled={busy || mediaBusy} onClick={() => startEditing(property)} aria-label={`Edit ${property.title}`}><Pencil data-icon="inline-start" />Edit</Button>{isAdmin && <Button size="sm" variant="destructive" disabled={busy || mediaBusy} onClick={() => deleteProperty(property)} aria-label={`Delete ${property.title}`}><Trash2 data-icon="inline-start" />Delete</Button>}</div></article>)}</div>}
    </section>
  </main><SiteFooter /></div>;
}

