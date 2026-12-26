'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function PaymentsPage() {
  const search = useSearchParams();
  const [listingId, setListingId] = useState('');
  const [reference, setReference] = useState(search.get('reference') || '');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ref = search.get('reference');
    if (!ref) return;
    fetch(`/api/payments?reference=${encodeURIComponent(ref)}`).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Unable to verify payment.'); setNotice(d.status === 'success' ? `Payment confirmed. Receipt reference: ${d.receipt?.reference}` : d.message || 'Payment is pending confirmation.'); }).catch((e) => setError(e.message || 'Unable to verify payment.'));
  }, [search]);
  async function start(kind: 'featured_listing' | 'subscription', plan?: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/payments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kind === 'featured_listing' ? { kind, listingId } : { kind, plan }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to start payment.'); window.location.assign(data.authorizationUrl);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to start payment.'); }
    finally { setBusy(false); }
  }
  return <div className="min-h-screen bg-brand-surface"><SiteHeader/><main className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6"><div className="rounded-2xl border bg-card p-6 sm:p-9"><p className="text-sm font-semibold uppercase tracking-widest text-accent">Promote and grow</p><h1 className="mt-2 font-display text-3xl font-semibold">Payments and plans</h1><p className="mt-3 text-sm text-muted-foreground">Paid features are enabled only when Paystack and server-side prices have been configured.</p>{notice&&<p role="status" className="mt-5 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">{notice}</p>}{error&&<p role="alert" className="mt-5 rounded-lg bg-error/10 p-4 text-sm text-error">{error}</p>}<section className="mt-8 rounded-xl border p-5"><h2 className="font-display text-xl font-semibold">Feature a listing for 30 days</h2><p className="mt-2 text-sm text-muted-foreground">Pricing is configured by the platform and shown at checkout.</p><div className="mt-4 space-y-3"><Label htmlFor="listing-id">Listing ID</Label><Input id="listing-id" value={listingId} onChange={(e)=>setListingId(e.target.value)} placeholder="Your listing ID"/><Button disabled={busy||!listingId} onClick={()=>start('featured_listing')}>Continue to secure checkout</Button></div></section><section className="mt-5 rounded-xl border p-5"><h2 className="font-display text-xl font-semibold">Agent / agency subscriptions</h2><p className="mt-2 text-sm text-muted-foreground">Choose a plan to proceed to the payment provider.</p><div className="mt-4 flex flex-wrap gap-3"><Button disabled={busy} variant="outline" onClick={()=>start('subscription','monthly')}>Monthly plan</Button><Button disabled={busy} variant="outline" onClick={()=>start('subscription','annual')}>Annual plan</Button></div></section></div></main><SiteFooter/></div>;
}
