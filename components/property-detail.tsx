'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, BadgeCheck, Bath, BedDouble, MapPin, Maximize, Phone, Car, Video } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { formatNaira, type Property } from '@/lib/property-types';

type Party = { name: string; role: string; verified?: boolean; email?: string; phone?: string; whatsapp?: string };

export default function PropertyDetail({ propertyId }: { propertyId: string }) {
  const [property, setProperty] = useState<Property | null>(null);
  const [party, setParty] = useState<Party | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/properties/${encodeURIComponent(propertyId)}`)
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to load property.'); return data; })
      .then((data) => { if (active) { setProperty(data.property); setParty(data.responsibleParty); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to load property.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [propertyId]);

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSending(true); setFormError('');
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch('/api/inquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, propertyId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to send enquiry.');
      setSent(true);
    } catch (cause) { setFormError(cause instanceof Error ? cause.message : 'Unable to send enquiry.'); }
    finally { setSending(false); }
  }

  return <div className="min-h-screen bg-muted/20"><SiteHeader /><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    <Button asChild variant="ghost" className="mb-5 -ml-3"><Link href="/properties"><ArrowLeft className="mr-2 h-4 w-4" />Back to properties</Link></Button>
    {loading ? <div className="rounded-2xl border bg-card p-12 text-center">Loading property details…</div> : error || !property ? <div className="rounded-2xl border bg-card p-12 text-center"><h1 className="font-display text-2xl font-semibold">Property unavailable</h1><p className="mt-2 text-muted-foreground">{error || 'This listing could not be found.'}</p><Button asChild className="mt-5 rounded-full"><Link href="/properties">Browse available properties</Link></Button></div> : <>
      <div className="grid gap-8 lg:grid-cols-[1.55fr_0.85fr]">
        <section>
          <div className="overflow-hidden rounded-2xl bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}<img src={property.images?.[0] || property.image} alt={property.title} className="aspect-[16/10] w-full object-cover" />
            {property.images && property.images.length > 1 && <div className="mt-3 grid grid-cols-3 gap-3">{property.images.slice(1, 4).map((image, index) => <div key={`${image}-${index}`} className="overflow-hidden rounded-xl">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={image} alt={`${property.title} view ${index + 2}`} className="aspect-[4/3] w-full object-cover" /></div>)}</div>}
          </div>
          <div className="mt-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-accent" />{property.location}, {property.state}</p><h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{property.title}</h1></div><div className="text-right"><p className="font-display text-3xl font-semibold text-primary">{formatNaira(property.price)}</p><p className="text-sm text-muted-foreground">{property.priceLabel || (property.status === 'rent' ? 'per year' : 'For sale')}</p></div></div>
            <div className="mt-6 flex flex-wrap gap-3">{property.featured && <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent-foreground">Featured listing</span>}{property.verified && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800"><BadgeCheck className="h-4 w-4" />Verified listing</span>}</div>
            <h2 className="mt-8 font-display text-xl font-semibold">About this property</h2><p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{property.description}</p>
            <h2 className="mt-8 font-display text-xl font-semibold">Property details</h2><div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">{property.bedrooms > 0 && <Spec icon={<BedDouble className="h-4 w-4" />} label="Bedrooms" value={property.bedrooms} />}{property.bathrooms > 0 && <Spec icon={<Bath className="h-4 w-4" />} label="Bathrooms" value={property.bathrooms} />}{property.parkingSpaces !== undefined && <Spec icon={<Car className="h-4 w-4" />} label="Parking" value={property.parkingSpaces} />}{property.areaSqm > 0 && <Spec icon={<Maximize className="h-4 w-4" />} label={property.type === 'land' ? 'Land size' : 'Building area'} value={`${property.areaSqm} m²`} />}{property.type && <Spec icon={<MapPin className="h-4 w-4" />} label="Property type" value={property.type} />}</div>
            {property.virtualTourUrl && <a className="mt-7 inline-flex items-center gap-2 rounded-full border border-primary px-5 py-3 text-sm font-semibold text-primary hover:bg-primary hover:text-white" href={property.virtualTourUrl} target="_blank" rel="noreferrer"><Video className="h-4 w-4" />View virtual tour</a>}
          </div>
        </section>
        <aside className="space-y-5">
          <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Contact the {party?.role === 'agent' ? 'agent' : 'owner'}</h2><div className="mt-4"><p className="font-semibold">{party?.name || 'OiK Property Team'}</p>{party?.verified && <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><BadgeCheck className="h-4 w-4" />Verified profile</p>}<p className="mt-1 text-sm text-muted-foreground">{party?.role || 'property advisor'}</p></div>
            {party?.phone && <div className="mt-5 flex flex-wrap gap-2"><a href={`tel:${party.phone}`} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium"><Phone className="h-4 w-4" />Call</a>{party.whatsapp && <a href={`https://wa.me/${party.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-medium text-white">WhatsApp</a>}</div>}
            {party && !party.phone && <p className="mt-3 text-sm text-muted-foreground">Direct contact details are private. Send an enquiry and the responsible party will follow up.</p>}
          </section>
          <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Send an enquiry</h2>{sent ? <div role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Thanks — your enquiry has been sent to the responsible property contact.</div> : <form onSubmit={submitInquiry} className="mt-5 space-y-4"><div className="space-y-2"><Label htmlFor="inquiry-name">Your name</Label><Input id="inquiry-name" name="name" required minLength={2} autoComplete="name" /></div><div className="space-y-2"><Label htmlFor="inquiry-email">Email</Label><Input id="inquiry-email" name="email" type="email" required autoComplete="email" /></div><div className="space-y-2"><Label htmlFor="inquiry-phone">Phone number</Label><Input id="inquiry-phone" name="phone" required minLength={7} autoComplete="tel" /></div><div className="space-y-2"><Label htmlFor="inquiry-message">Message</Label><Textarea id="inquiry-message" name="message" required minLength={5} rows={4} defaultValue={`I would like to know more about ${property.title}.`} /></div>{formError && <p role="alert" className="text-sm text-error">{formError}</p>}<Button className="w-full rounded-full" disabled={sending}>{sending ? 'Sending…' : 'Send enquiry'}</Button></form>}</section>
        </aside>
      </div>
    </>}
  </main><SiteFooter /></div>;
}

function Spec({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3"><span className="text-accent">{icon}</span><div><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm font-semibold capitalize">{value}</p></div></div>;
}
