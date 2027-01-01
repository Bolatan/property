'use client';

import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export default function InspectionRequestForm({ propertyId, propertyTitle, variantLabel, optionNumber }: { propertyId: string; propertyTitle: string; variantLabel?: string; optionNumber?: number }) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setStatus('');
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const preferredAt = new Date(String(data.preferredAt || ''));
      if (Number.isNaN(preferredAt.getTime())) throw new Error('Select a valid inspection date and time.');
      const response = await fetch('/api/inspections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, optionNumber, ...(variantLabel ? { message: String(data.message || '') + '\nSelected option: ' + variantLabel } : {}), propertyId, preferredAt: preferredAt.toISOString() }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to request inspection.');
      setStatus('Your request has been sent. The agent or owner will confirm the time.');
      event.currentTarget.reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to request inspection.'); }
    finally { setBusy(false); }
  }

  const earliest = new Date(Date.now() + 60 * 60 * 1000);
  const minDate = new Date(earliest.getTime() - earliest.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  return <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Request a property inspection</h2><p className="mt-2 text-sm text-muted-foreground">Choose a preferred date and time; this request is not confirmed until the responsible contact approves it.</p>{status ? <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-900">{status}</p> : <form onSubmit={submit} className="mt-5 space-y-4"><div className="space-y-2"><Label htmlFor="inspection-name">Your name</Label><Input id="inspection-name" name="name" required minLength={2} autoComplete="name" /></div><div className="space-y-2"><Label htmlFor="inspection-email">Email</Label><Input id="inspection-email" name="email" type="email" required autoComplete="email" /></div><div className="space-y-2"><Label htmlFor="inspection-phone">Phone number</Label><Input id="inspection-phone" name="phone" required minLength={7} autoComplete="tel" /></div><div className="space-y-2"><Label htmlFor="inspection-date">Preferred date and time</Label><Input id="inspection-date" name="preferredAt" type="datetime-local" min={minDate} required /></div><div className="space-y-2"><Label htmlFor="inspection-message">Additional notes (optional)</Label><Textarea id="inspection-message" name="message" rows={3} placeholder={`Questions about ${propertyTitle}?`} /></div>{error && <p role="alert" className="text-sm text-error">{error}</p>}<Button className="w-full rounded-full" disabled={busy}>{busy ? 'Sending request…' : 'Request inspection'}</Button></form>}</section>;
}
