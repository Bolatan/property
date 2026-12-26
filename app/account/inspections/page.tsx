'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Inspection = { id: string; propertyTitle: string; requesterName: string; requesterEmail: string; requesterPhone: string; preferredAt: string; confirmedAt?: string; message?: string; status: string; canManage?: boolean };
export default function InspectionHistoryPage() {
  const [rows, setRows] = useState<Inspection[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [times, setTimes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const load = () => fetch('/api/inspections').then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to load inspections.'); setRows(data.inspections); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load inspections.')).finally(() => setLoading(false));
  useEffect(() => { void load(); }, []);
  async function update(id: string, status: string) {
    setBusy(id); setError('');
    const chosen = times[id];
    try { const response = await fetch(`/api/inspections/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, confirmedAt: chosen ? new Date(chosen).toISOString() : undefined }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to update inspection.'); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update inspection.'); }
    finally { setBusy(''); }
  }
  const futureMin = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);
  return <div className="min-h-screen bg-brand-surface"><SiteHeader /><main className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6 lg:px-8"><Button asChild variant="ghost" className="mb-4 -ml-3"><Link href="/account">← Back to account</Link></Button><p className="text-sm font-semibold uppercase tracking-widest text-accent">Scheduling</p><h1 className="mt-2 font-display text-4xl font-semibold">Inspection requests</h1><p className="mt-3 text-muted-foreground">Review your requested, confirmed, and changed property visits.</p>{error && <p role="alert" className="mt-5 rounded-lg bg-error/10 p-4 text-sm text-error">{error}</p>}{loading ? <p className="mt-8">Loading inspection records…</p> : rows.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed bg-card p-12 text-center">No inspection requests yet.</div> : <div className="mt-8 space-y-4">{rows.map((row) => <article key={row.id} className="rounded-2xl border border-border bg-card p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="font-display text-xl font-semibold">{row.propertyTitle}</h2><p className="mt-1 text-sm text-muted-foreground">{row.requesterName} · <a className="underline" href={`mailto:${row.requesterEmail}`}>{row.requesterEmail}</a> · <a className="underline" href={`tel:${row.requesterPhone}`}>{row.requesterPhone}</a></p></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold capitalize">{row.status}</span></div><p className="mt-4 text-sm">Preferred: {new Date(row.preferredAt).toLocaleString()}</p>{row.confirmedAt && <p className="mt-1 text-sm font-medium">Confirmed: {new Date(row.confirmedAt).toLocaleString()}</p>}{row.message && <p className="mt-3 text-sm text-muted-foreground">{row.message}</p>}{row.canManage && ['requested', 'approved', 'rescheduled'].includes(row.status) && <div className="mt-5 flex flex-wrap items-end gap-3"><div className="min-w-[220px] space-y-2"><Label htmlFor={`time-${row.id}`}>Reschedule time (optional)</Label><Input id={`time-${row.id}`} type="datetime-local" min={futureMin} value={times[row.id] || ''} onChange={(event) => setTimes((old) => ({ ...old, [row.id]: event.target.value }))} /></div><Button disabled={busy === row.id} onClick={() => update(row.id, times[row.id] ? 'rescheduled' : 'approved')}>{times[row.id] ? 'Reschedule' : 'Approve'}</Button><Button variant="outline" disabled={busy === row.id} onClick={() => update(row.id, 'rejected')}>Reject</Button><Button variant="outline" disabled={busy === row.id} onClick={() => update(row.id, 'cancelled')}>Cancel inspection</Button></div>}</article>)}</div>}</main><SiteFooter /></div>;
}

