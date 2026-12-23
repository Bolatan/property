'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PROPERTY_CATEGORIES, propertyCategoryLabel } from '@/lib/property-types';

export default function NewListingPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    body.price = Number(body.price) as unknown as FormDataEntryValue;
    body.areaSqm = Number(body.areaSqm) as unknown as FormDataEntryValue;
    body.bedrooms = Number(body.bedrooms || 0) as unknown as FormDataEntryValue;
    body.bathrooms = Number(body.bathrooms || 0) as unknown as FormDataEntryValue;
    try {
      const response = await fetch('/api/listings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || 'Could not submit listing.'); return; }
      router.push('/account?submitted=1');
    } catch { setError('Network error. Please try again.'); }
    finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-muted/30"><SiteHeader /><main className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6"><div className="rounded-2xl border border-border bg-card p-6 sm:p-9"><p className="text-sm font-semibold uppercase tracking-widest text-accent">Owner and partner portal</p><h1 className="mt-2 font-display text-3xl font-semibold">Submit a property</h1><p className="mt-2 text-sm text-muted-foreground">Listings are reviewed by the platform team before verification.</p><form onSubmit={submit} className="mt-7 grid gap-4 sm:grid-cols-2">
    <div className="space-y-2 sm:col-span-2"><Label htmlFor="title">Listing title</Label><Input id="title" name="title" required maxLength={160} /></div>
    <div className="space-y-2"><Label htmlFor="location">Area / city</Label><Input id="location" name="location" required /></div><div className="space-y-2"><Label htmlFor="state">State</Label><Input id="state" name="state" required /></div>
    <div className="space-y-2"><Label htmlFor="type">Property category</Label><select id="type" name="type" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{PROPERTY_CATEGORIES.map(category => <option key={category} value={category}>{propertyCategoryLabel(category)}</option>)}</select></div><div className="space-y-2"><Label htmlFor="status">Transaction type</Label><select id="status" name="status" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="for-sale">For sale</option><option value="rent">For rent / lease</option></select></div>
    <div className="space-y-2"><Label htmlFor="price">Price (NGN)</Label><Input id="price" name="price" type="number" min="1" required /></div><div className="space-y-2"><Label htmlFor="priceLabel">Price note (optional)</Label><Input id="priceLabel" name="priceLabel" placeholder="per year" /></div>
    <div className="space-y-2"><Label htmlFor="areaSqm">Area (m²)</Label><Input id="areaSqm" name="areaSqm" type="number" min="1" required /></div><div className="space-y-2"><Label htmlFor="image">Image URL</Label><Input id="image" name="image" type="url" required placeholder="https://…" /></div>
    <div className="space-y-2"><Label htmlFor="bedrooms">Bedrooms</Label><Input id="bedrooms" name="bedrooms" type="number" min="0" defaultValue="0" /></div><div className="space-y-2"><Label htmlFor="bathrooms">Bathrooms</Label><Input id="bathrooms" name="bathrooms" type="number" min="0" defaultValue="0" /></div>
    <div className="space-y-2 sm:col-span-2"><Label htmlFor="description">Description</Label><textarea id="description" name="description" required maxLength={4000} rows={5} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></div>
    {error && <p role="alert" className="sm:col-span-2 rounded-lg bg-error/10 px-4 py-3 text-sm text-error">{error}</p>}
    <Button className="rounded-full sm:col-span-2" disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</Button>
  </form></div></main><SiteFooter /></div>;
}
