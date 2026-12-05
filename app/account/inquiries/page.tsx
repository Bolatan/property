'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';

type Inquiry = { _id?: string; name: string; email: string; phone: string; message: string; propertyId?: string; propertyTitle?: string; createdAt?: string; status?: string };
export default function InquiryHistoryPage() {
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/inquiries', { method: 'PUT' }).then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to load enquiries.'); setInquiries(data.inquiries); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load enquiries.')).finally(() => setLoading(false));
  }, []);
  return <div className="min-h-screen bg-muted/30"><SiteHeader /><main className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6 lg:px-8"><Button asChild variant="ghost" className="mb-4 -ml-3"><Link href="/account">← Back to account</Link></Button><p className="text-sm font-semibold uppercase tracking-widest text-accent">Lead management</p><h1 className="mt-2 font-display text-4xl font-semibold">Enquiry history</h1><p className="mt-3 text-muted-foreground">Property enquiries assigned to your account.</p>{loading ? <p className="mt-8">Loading enquiries…</p> : error ? <div role="alert" className="mt-8 rounded-xl border border-border bg-card p-6">{error}</div> : inquiries.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed bg-card p-12 text-center">No enquiries yet.</div> : <div className="mt-8 space-y-4">{inquiries.map((inquiry, index) => <article key={inquiry._id || `${inquiry.email}-${index}`} className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">{inquiry.propertyTitle || 'Property enquiry'}</h2><p className="mt-1 text-sm text-muted-foreground">{inquiry.name} · <a className="underline" href={`mailto:${inquiry.email}`}>{inquiry.email}</a> · <a className="underline" href={`tel:${inquiry.phone}`}>{inquiry.phone}</a></p></div><time className="text-sm text-muted-foreground">{inquiry.createdAt ? new Date(inquiry.createdAt).toLocaleString() : 'Date unavailable'}</time></div><p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{inquiry.message}</p><p className="mt-4 text-xs font-medium uppercase tracking-wide text-accent">{inquiry.status || 'new'}</p></article>)}</div>}</main><SiteFooter /></div>;
}
