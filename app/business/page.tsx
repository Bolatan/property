'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import type { BusinessReport } from '@/lib/business-report';

type BusinessData = { report: BusinessReport; audit: { actorId: string; action: string; targetType: string; targetId: string; createdAt: string }[] };
const label = (value: string) => value.replace(/[A-Z]/g, c => ' ' + c.toLowerCase());

export default function BusinessPage() {
  const [data, setData] = useState<BusinessData | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  useEffect(() => {
    fetch('/api/business', { cache: 'no-store' }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setData(body);
    }).catch(cause => setError(cause.message || 'Unable to load business management.'));
  }, []);
  const report = data?.report;
  const properties = report?.properties.filter(p => (!category || p.category === category) && (p.title + ' ' + p.id).toLowerCase().includes(search.toLowerCase())) || [];
  return <div className="min-h-screen bg-brand-surface"><SiteHeader/><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    <Link href="/account" className="text-sm text-muted-foreground underline">Back to account</Link>
    <div className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><h1 className="font-display text-4xl font-semibold">Business management</h1><p className="mt-2 text-muted-foreground">Manage commercial operations and monitor website performance.</p></div>
    {data && <div className="flex gap-2"><Button asChild variant="outline"><a href="/api/business?format=csv" download>Export CSV</a></Button><Button asChild variant="outline"><a href="/api/business?format=pdf" download>Export PDF</a></Button></div>}</div>
    {error ? <p role="alert" className="mt-5 text-error">{error}</p> : !report || !data ? <p className="mt-5">Loading business data…</p> : <>
      <nav className="mt-6 flex flex-wrap gap-2" aria-label="Business operations">
        <Button asChild><Link href="/admin/properties">Manage properties &amp; CRM sync</Link></Button>
        <Button asChild variant="outline"><Link href="/account/inquiries">Manage enquiries</Link></Button>
        <Button asChild variant="outline"><Link href="/account/inspections">Manage inspections</Link></Button>
        <Button asChild variant="outline"><Link href="/admin/blog">Manage blog</Link></Button>
      </nav>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(report.metrics).map(([key, value]) => <div key={key} className="rounded-xl border bg-card p-5"><p className="text-sm capitalize text-muted-foreground">{label(key)}</p><p className="mt-2 text-3xl font-semibold">{value}{key === 'conversionRate' ? '%' : ''}</p></div>)}</div>
      <section className="mt-7 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Property categories</h2><p className="mt-1 text-sm text-muted-foreground">The four categories match CRM inventory types.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{report.categories.map(c => <button key={c.category} onClick={() => setCategory(category === c.category ? '' : c.category)} aria-pressed={category === c.category} className={'rounded-lg border p-4 text-left ' + (category === c.category ? 'border-primary bg-primary/10' : 'hover:bg-muted')}><p className="capitalize font-semibold">{c.category}</p><p className="text-2xl font-semibold">{c.total}</p><p className="text-sm text-muted-foreground">{c.available} available</p></button>)}</div></section>
      <section className="mt-7 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Property performance</h2><div className="my-4 flex flex-wrap gap-2"><input aria-label="Search properties" className="rounded-md border bg-background p-2" placeholder="Search title or ID" value={search} onChange={e => setSearch(e.target.value)}/><select aria-label="Category" className="rounded-md border bg-background p-2" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{report.categories.map(c => <option key={c.category} value={c.category}>{c.category}</option>)}</select></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{['Property','Category','Status','Enquiries','Converted','Inspections','CRM sync'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{properties.map(p => <tr key={p.id} className="border-b"><td className="p-2 font-medium">{p.title}</td><td className="p-2 capitalize">{p.category}</td><td className="p-2">{p.status}</td><td className="p-2">{p.enquiries}</td><td className="p-2">{p.converted}</td><td className="p-2">{p.inspections}</td><td className="p-2 capitalize">{p.crmStatus}</td></tr>)}</tbody></table>{!properties.length && <p className="py-4 text-muted-foreground">No matching properties.</p>}</div></section>
      <section className="mt-7 rounded-xl border bg-card p-5"><h2 className="text-xl font-semibold">Business audit trail</h2><p className="mt-1 text-sm text-muted-foreground">Latest 50 business activity records. Security and user administration events are excluded.</p><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b">{['Action','Target','Actor ID','Time'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{data.audit.map((event, i) => <tr key={event.createdAt + i} className="border-b"><td className="p-2">{event.action}</td><td className="p-2">{event.targetType}: {event.targetId}</td><td className="p-2">{event.actorId}</td><td className="p-2">{new Date(event.createdAt).toLocaleString()}</td></tr>)}</tbody></table>{!data.audit.length && <p className="py-4 text-muted-foreground">No business audit events yet.</p>}</div></section>
    </>}
  </main><SiteFooter/></div>;
}
