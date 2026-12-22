'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowLeft, Check, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import AdminPropertyMedia from '@/components/admin-property-media';
import AdminPropertyCsvImport from '@/components/admin-property-csv-import';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Property } from '@/lib/property-types';

 type ManagedProperty = Omit<Property, '_id'> & { _id: string };
 type PropertyFormMode = ManagedProperty | 'new' | null;
 type PropertyPayload = Omit<ManagedProperty, '_id' | 'listingId' | 'verified' | 'verificationStatus'>;

async function fetchProperties(url: string): Promise<ManagedProperty[]> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unable to load property inventory.');
  return data.properties;
}

function formatPrice(price: number) {
  return `₦${price.toLocaleString('en-NG')}`;
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <label htmlFor={id} className="flex flex-col gap-2 text-sm font-medium text-foreground">{label}{children}</label>;
}

export default function AdminProperties() {
  const { data: properties = [], error, isLoading, mutate } = useSWR<ManagedProperty[]>('/api/admin/properties', fetchProperties);
  const [mode, setMode] = useState<PropertyFormMode>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const visibleProperties = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return properties.filter((property) => {
      const matchesQuery = !normalizedQuery || `${property.title} ${property.location} ${property.state} ${property.listingId || ''}`.toLowerCase().includes(normalizedQuery);
      const matchesStatus = status === 'all' || (property.listingStatus || 'pending') === status;
      return matchesQuery && matchesStatus;
    });
  }, [properties, query, status]);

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

  async function saveProperty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode) return;
    const form = new FormData(event.currentTarget);
    const numberValue = (key: string) => Number(form.get(key) || 0);
    const images = String(form.get('images') || '').split('\n').map((image) => image.trim()).filter(Boolean);
    const payload: PropertyPayload = {
      title: String(form.get('title') || '').trim(),
      location: String(form.get('location') || '').trim(),
      state: String(form.get('state') || '').trim(),
      description: String(form.get('description') || '').trim(),
      type: String(form.get('type') || 'house') as Property['type'],
      status: String(form.get('transaction') || 'for-sale') as Property['status'],
      listingStatus: String(form.get('listingStatus') || 'available') as NonNullable<Property['listingStatus']>,
      price: numberValue('price'),
      priceLabel: String(form.get('priceLabel') || '').trim() || undefined,
      bedrooms: numberValue('bedrooms'),
      bathrooms: numberValue('bathrooms'),
      parkingSpaces: numberValue('parkingSpaces'),
      areaSqm: numberValue('areaSqm'),
      image: String(form.get('image') || '').trim(),
      images,
      featured: form.get('featured') === 'on',
    };
    setBusy(true);
    setNotice('');
    setActionError('');
    try {
      const isNew = mode === 'new';
      const endpoint = isNew ? '/api/admin/properties' : `/api/admin/properties/${encodeURIComponent(mode.listingId || mode._id)}`;
      const response = await fetch(endpoint, {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save this property.');
      setMode(null);
      setNotice(isNew ? 'Property created.' : 'Property updated.');
      await mutate();
    } catch (saveError) {
      setActionError(saveError instanceof Error ? saveError.message : 'Unable to save this property.');
    } finally {
      setBusy(false);
    }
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
    setMode(property);
  }

  function startCreating() {
    setCsvImportOpen(false);
    setNotice('');
    setActionError('');
    setMode('new');
  }

  async function refreshSelectedProperty(propertyId: string) {
    const refreshed = await mutate();
    const selected = refreshed?.find((property) => (property.listingId || property._id) === propertyId);
    if (selected) setMode(selected);
  }

  return <div className="min-h-screen bg-muted/30"><SiteHeader /><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" size={16} /> Back to administration</Link>
    <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-sm font-semibold uppercase tracking-widest text-accent">Administration / Inventory</p><h1 className="mt-2 font-display text-4xl font-semibold">Property inventory</h1><p className="mt-2 max-w-2xl text-muted-foreground">Create and maintain the listings shown across the platform.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={syncCrmListings}>Sync to CRM</Button><Button variant="outline" disabled={busy} onClick={() => { setMode(null); setCsvImportOpen(true); setNotice(""); setActionError(""); }}><Upload data-icon="inline-start" /> Import CSV</Button><Button disabled={busy} onClick={startCreating}><Plus data-icon="inline-start" /> Add property</Button></div></div>

    {(error || actionError) && <p role="alert" className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{actionError || error?.message}</p>}
    {notice && <p role="status" className="mt-5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">{notice}</p>}

    {csvImportOpen && <AdminPropertyCsvImport onClose={() => setCsvImportOpen(false)} onImported={async (count) => { setNotice(`${count} ${count === 1 ? "property" : "properties"} added or updated successfully.`); setActionError(""); await mutate(); }} />}

    {mode && <section className="mt-8 rounded-2xl border bg-card p-5 sm:p-7" aria-labelledby="property-form-heading"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{mode === 'new' ? 'New listing' : 'Edit listing'}</p><h2 id="property-form-heading" className="mt-1 font-display text-2xl font-semibold">{mode === 'new' ? 'Add property details' : mode.title}</h2></div><Button type="button" variant="outline" onClick={() => setMode(null)}>Cancel</Button></div>
      <form className="mt-6 flex flex-col gap-5" onSubmit={saveProperty}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Property title" id="title"><Input id="title" name="title" required maxLength={160} defaultValue={mode === 'new' ? '' : mode.title} placeholder="e.g. Three-bedroom family home" /></Field>
          <Field label="Location" id="location"><Input id="location" name="location" required maxLength={160} defaultValue={mode === 'new' ? '' : mode.location} placeholder="Neighborhood or city" /></Field>
          <Field label="State" id="state"><Input id="state" name="state" required maxLength={80} defaultValue={mode === 'new' ? '' : mode.state} placeholder="Lagos" /></Field>
          <Field label="Property type" id="type"><select id="type" name="type" defaultValue={mode === 'new' ? 'house' : mode.type} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="land">Land</option><option value="house">House</option><option value="apartment">Apartment</option><option value="commercial">Commercial</option></select></Field>
          <Field label="Transaction" id="transaction"><select id="transaction" name="transaction" defaultValue={mode === 'new' ? 'for-sale' : mode.status} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="for-sale">For sale</option><option value="rent">Rent</option><option value="lease">Lease</option></select></Field>
          <Field label="Listing status" id="listingStatus"><select id="listingStatus" name="listingStatus" defaultValue={mode === 'new' ? 'available' : mode.listingStatus || 'pending'} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="draft">Draft</option><option value="pending">Pending review</option><option value="available">Available</option><option value="sold">Sold</option><option value="rented">Rented</option><option value="withdrawn">Withdrawn</option><option value="suspended">Suspended</option></select></Field>
          <Field label="Price (₦)" id="price"><Input id="price" name="price" type="number" min="1" step="1" required defaultValue={mode === 'new' ? '' : mode.price} /></Field>
          <Field label="Price label (optional)" id="priceLabel"><Input id="priceLabel" name="priceLabel" maxLength={40} defaultValue={mode === 'new' ? '' : mode.priceLabel || ''} placeholder="e.g. per year" /></Field>
          <Field label="Area (m²)" id="areaSqm"><Input id="areaSqm" name="areaSqm" type="number" min="1" step="0.1" required defaultValue={mode === 'new' ? '' : mode.areaSqm} /></Field>
          <Field label="Bedrooms" id="bedrooms"><Input id="bedrooms" name="bedrooms" type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? 0 : mode.bedrooms} /></Field>
          <Field label="Bathrooms" id="bathrooms"><Input id="bathrooms" name="bathrooms" type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? 0 : mode.bathrooms} /></Field>
          <Field label="Parking spaces" id="parkingSpaces"><Input id="parkingSpaces" name="parkingSpaces" type="number" min="0" max="1000" step="1" defaultValue={mode === 'new' ? 0 : mode.parkingSpaces || 0} /></Field>
        </div>
        <Field label="Primary image URL or site path" id="image"><Input id="image" name="image" required maxLength={1000} defaultValue={mode === 'new' ? '' : mode.image} placeholder="https://… or /images/property.jpg" /></Field>
        <Field label="Gallery image URLs (one per line, optional)" id="images"><textarea id="images" name="images" rows={3} maxLength={12000} defaultValue={mode === 'new' ? '' : (mode.images || []).join('\n')} className="rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed" /></Field>
        <Field label="Description" id="description"><textarea id="description" name="description" required maxLength={4000} rows={5} defaultValue={mode === 'new' ? '' : mode.description} className="rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed" /></Field>
        {mode === 'new' && <p className="text-sm leading-relaxed text-muted-foreground">Save this listing first. Photo and video uploads are available when you edit it.</p>}
        <label className="flex w-fit items-center gap-3 text-sm font-medium"><input type="checkbox" name="featured" defaultChecked={mode !== 'new' && mode.featured} className="size-4 accent-primary" /> Feature this property</label>
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={busy}><Check data-icon="inline-start" />{busy ? 'Saving…' : mode === 'new' ? 'Create property' : 'Save changes'}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setMode(null)}>Cancel</Button></div>
      </form>
      {mode !== 'new' && <AdminPropertyMedia key={mode._id} propertyId={mode.listingId || mode._id} initialMedia={mode.media || []} initialCoverUrl={mode.image} onUpdated={() => refreshSelectedProperty(mode.listingId || mode._id)} />}
    </section>}

    <section className="mt-8" aria-labelledby="inventory-heading"><div className="flex flex-col gap-4 border-b pb-5 md:flex-row md:items-end md:justify-between"><div><h2 id="inventory-heading" className="font-display text-2xl font-semibold">Listings <span className="font-sans text-base font-normal text-muted-foreground">{visibleProperties.length}</span></h2><p className="mt-1 text-sm text-muted-foreground">Search by title, location, state, or listing ID.</p></div><div className="flex flex-col gap-3 sm:flex-row"><label className="relative"><span className="sr-only">Search properties</span><Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search inventory" className="pl-9 sm:w-64" /></label><label><span className="sr-only">Filter by listing status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-48"><option value="all">All statuses</option><option value="available">Available</option><option value="pending">Pending</option><option value="draft">Draft</option><option value="sold">Sold</option><option value="rented">Rented</option><option value="withdrawn">Withdrawn</option><option value="suspended">Suspended</option></select></label></div></div>
      {isLoading && !error ? <p className="py-12 text-center text-sm text-muted-foreground">Loading property inventory…</p> : visibleProperties.length === 0 ? <div className="py-16 text-center"><p className="font-medium">No properties found</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or add a listing.</p></div> : <div className="mt-4 flex flex-col divide-y">{visibleProperties.map((property) => <article key={property._id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center"><img src={property.image} alt="" className="h-28 w-full rounded-lg border bg-muted object-cover sm:w-40" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold">{property.title}</h3><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium capitalize">{property.listingStatus || 'pending'}</span>{property.featured && <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">Featured</span>}</div><p className="mt-1 text-sm text-muted-foreground">{property.location}, {property.state} · {property.type} · {property.status}</p><p className="mt-2 font-semibold">{formatPrice(property.price)}{property.priceLabel ? ` ${property.priceLabel}` : ''}<span className="ml-3 text-sm font-normal text-muted-foreground">{property.areaSqm.toLocaleString()} m²</span></p><p className="mt-1 truncate text-xs text-muted-foreground">ID: {property.listingId || property._id}</p></div><div className="flex shrink-0 gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => startEditing(property)} aria-label={`Edit ${property.title}`}><Pencil data-icon="inline-start" />Edit</Button><Button size="sm" variant="destructive" disabled={busy} onClick={() => deleteProperty(property)} aria-label={`Delete ${property.title}`}><Trash2 data-icon="inline-start" />Delete</Button></div></article>)}</div>}
    </section>
  </main><SiteFooter /></div>;
}
