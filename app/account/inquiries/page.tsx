'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
type Inquiry = { _id?: string; id?: string; name: string; email: string; phone: string; message: string; propertyId?: string; propertyTitle?: string; createdAt?: string; status?: string; ownerId?: string | null };
type Assignee = { id: string; name: string; role: string };
export default function InquiryHistoryPage() {
  const [assignees, setAssignees] = useState<Assignee[]>([]); const [canAssign, setCanAssign] = useState(false); const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [inquiries, setInquiries] = useState<Inquiry[]>([]); const [error, setError] = useState(''); const [loading, setLoading] = useState(true);
  const load = () => fetch('/api/inquiries', { method: 'PUT' }).then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Unable to load enquiries.'); setInquiries(data.inquiries); setAssignees(data.assignees || []); setCanAssign(data.canAssign === true); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load enquiries.')).finally(() => setLoading(false));
  useEffect(() => { void load(); }, []);
  async function update(inquiry: Inquiry, status: string) { const id = inquiry.id || inquiry._id; if (!id) return; const response = await fetch('/api/inquiries', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ inquiryId: id, status }) }); const data = await response.json(); if (!response.ok) setError(data.error || 'Unable to update enquiry.'); else await load(); }
  async function assign(inquiry: Inquiry, ownerId: string) {
    const id = inquiry._id || inquiry.id; if (!id || !ownerId) return;
    setError('');
    try {
      const response = await fetch('/api/inquiries', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ inquiryId: id, ownerId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to assign enquiry.');
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to assign enquiry.'); }
  }
  return <div className="min-h-screen bg-brand-surface"><SiteHeader/><main className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6 lg:px-8"><Button asChild variant="ghost" className="mb-4 -ml-3"><Link href="/account">← Back to account</Link></Button><p className="text-sm font-semibold uppercase tracking-widest text-accent">Lead management</p><h1 className="mt-2 font-display text-4xl font-semibold">Enquiry history</h1><p className="mt-3 text-muted-foreground">Review, assign and track property enquiries.</p>{error && <p role="alert" className="mt-4 text-sm text-error">{error}</p>}{loading ? <p className="mt-8">Loading enquiries…</p> : inquiries.length === 0 ? <div className="mt-8 rounded-2xl border border-dashed bg-card p-12 text-center">No enquiries yet.</div> : <div className="mt-8 space-y-4">{inquiries.map((item,index) => <article key={item._id || item.id || `${item.email}-${index}`} className="rounded-2xl border bg-card p-5 sm:p-6"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">{item.propertyTitle || 'Property enquiry'}</h2><p className="mt-1 text-sm text-muted-foreground">{item.name} · <a className="underline" href={`mailto:${item.email}`}>{item.email}</a> · <a className="underline" href={`tel:${item.phone}`}>{item.phone}</a></p></div><time className="text-sm text-muted-foreground">{item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Date unavailable'}</time></div><p className="mt-4 whitespace-pre-line text-sm">{item.message}</p><div className="mt-4 flex flex-wrap items-center gap-3"><span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold capitalize">{item.status || 'new'}</span>{['contacted','qualified','inspection','converted','closed'].map((status) => <Button key={status} size="sm" variant="outline" onClick={() => update(item,status)}>{status}</Button>)}</div>{canAssign && <div className="mt-4 flex flex-wrap items-end gap-2"><label className="flex flex-col gap-1 text-sm">Assign to active agent or owner<select className="h-10 rounded-md border bg-background px-2" value={assignments[item._id || item.id || ''] ?? item.ownerId ?? ''} onChange={event => setAssignments(previous => ({ ...previous, [item._id || item.id || '']: event.target.value }))}><option value="">Select assignee</option>{item.ownerId && !assignees.some(person => person.id === item.ownerId) && <option value={item.ownerId} disabled>Current assignee (unavailable)</option>}{assignees.map(person => <option key={person.id} value={person.id}>{person.name} ({person.role})</option>)}</select></label><Button variant="outline" disabled={!assignments[item._id || item.id || ''] || assignments[item._id || item.id || ''] === item.ownerId} onClick={() => assign(item, assignments[item._id || item.id || ''])}>Assign</Button></div>}</article>)}</div>}</main><SiteFooter/></div>;
}

