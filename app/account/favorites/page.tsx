'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import { Button } from '@/components/ui/button';
import type { Property } from '@/lib/property-types';
export default function FavoritesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = () => fetch('/api/favorites').then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to load saved properties.'); setProperties(data.properties); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load saved properties.')).finally(() => setLoading(false));
  useEffect(() => { void load(); }, []);
  async function remove(property: Property) {
    const id = property.listingId || property._id;
    const response = await fetch(`/api/favorites?propertyId=${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!response.ok) { const result = await response.json(); setError(result.error || 'Unable to remove property.'); return; }
    setProperties((items) => items.filter((item) => item.listingId !== property.listingId && item._id !== property._id));
  }
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8"><Button asChild variant="ghost" className="mb-4 -ml-3"><Link href="/account">← Back to account</Link></Button><p className="text-sm font-semibold uppercase tracking-widest text-accent">Your shortlist</p><h1 className="mt-2 font-display text-4xl font-semibold">Saved properties</h1>{error && <p role="alert" className="mt-5 text-sm text-error">{error}</p>}{loading ? <p className="mt-8">Loading saved properties…</p> : properties.length ? <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{properties.map((property) => <div key={property.listingId || property._id}><PropertyCard property={{ ...property, _id: typeof property._id === 'string' ? property._id : String(property._id) }} /><Button variant="outline" className="mt-3 w-full" onClick={() => remove(property)}>Remove from saved</Button></div>)}</div> : <div className="mt-8 rounded-2xl border border-dashed p-12 text-center">No saved properties yet. <Link className="underline" href="/properties">Explore listings</Link>.</div>}</main><SiteFooter /></div>;
}
