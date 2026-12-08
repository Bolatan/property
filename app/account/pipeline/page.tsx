'use client';

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  formatMoney,
  type CurrencyCode,
  type Deal,
  type PipelineStage,
  type SalesPipeline,
} from '@/lib/pipeline-types';
import { LayoutGrid, List, Plus, RefreshCw, TrendingUp } from 'lucide-react';

type ForecastPayload = {
  period: string;
  currency: string;
  totals: { openDeals: number; weightedValue: number; committedValue: number };
  byOwner: Array<{ ownerId: string; ownerName: string; openDeals: number; weightedValue: number; committedValue: number }>;
};

export default function PipelinePage() {
  const [pipelines, setPipelines] = useState<SalesPipeline[]>([]);
  const [pipelineId, setPipelineId] = useState('');
  const [deals, setDeals] = useState<Deal[]>([]);
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Deal | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [forecast, setForecast] = useState<ForecastPayload | null>(null);
  const [showForecast, setShowForecast] = useState(false);
  const [busy, setBusy] = useState(false);

  const activePipeline = useMemo(
    () => pipelines.find((p) => p._id === pipelineId) || pipelines[0],
    [pipelines, pipelineId],
  );
  const stages: PipelineStage[] = useMemo(
    () => [...(activePipeline?.stages || [])].sort((a, b) => a.order - b.order),
    [activePipeline],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, dRes] = await Promise.all([fetch('/api/pipelines'), fetch('/api/deals')]);
      if (pRes.status === 401 || dRes.status === 401) {
        setError('Please sign in with a staff account (agent, admin, or business) to use the sales pipeline.');
        setLoading(false);
        return;
      }
      if (pRes.status === 403 || dRes.status === 403) {
        setError('Pipeline access is limited to staff roles (agent, developer, admin, business).');
        setLoading(false);
        return;
      }
      const pData = await pRes.json();
      const dData = await dRes.json();
      if (!pRes.ok) throw new Error(pData.error || 'Unable to load pipelines');
      if (!dRes.ok) throw new Error(dData.error || 'Unable to load deals');
      const list: SalesPipeline[] = pData.pipelines || [];
      setPipelines(list);
      const pid = pipelineId || list.find((p) => p.isDefault)?._id || list[0]?._id || '';
      setPipelineId(pid);
      setDeals(dData.deals || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load pipeline');
    } finally {
      setLoading(false);
    }
  }, [pipelineId]);

  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadForecast() {
    const res = await fetch(`/api/forecast?period=quarter&currency=NGN${pipelineId ? `&pipelineId=${pipelineId}` : ''}`);
    if (res.ok) setForecast(await res.json());
    setShowForecast(true);
  }

  async function moveDeal(dealId: string, stageKey: string, extra?: Record<string, string>) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stageKey, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not move deal');
        return;
      }
      setDeals((prev) => prev.map((d) => (d._id === dealId ? data.deal : d)));
      setNotice(`Moved to ${stages.find((s) => s.key === stageKey)?.name || stageKey}`);
    } catch {
      setError('Network error while moving deal');
    } finally {
      setBusy(false);
      setDragId(null);
    }
  }

  async function saveDeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const payload = {
      pipelineId: pipelineId || activePipeline?._id,
      title: String(form.get('title') || ''),
      contactName: String(form.get('contactName') || ''),
      contactEmail: String(form.get('contactEmail') || ''),
      contactPhone: String(form.get('contactPhone') || ''),
      value: Number(form.get('value') || 0),
      currency: String(form.get('currency') || 'NGN') as CurrencyCode,
      expectedCloseDate: String(form.get('expectedCloseDate') || '') || undefined,
      nextStep: String(form.get('nextStep') || ''),
      notes: String(form.get('notes') || ''),
      stageKey: String(form.get('stageKey') || stages[0]?.key || 'lead'),
      lossReason: String(form.get('lossReason') || '') || undefined,
    };
    try {
      const url = editing ? `/api/deals/${editing._id}` : '/api/deals';
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to save deal');
        return;
      }
      if (editing) {
        setDeals((prev) => prev.map((d) => (d._id === editing._id ? data.deal : d)));
      } else {
        setDeals((prev) => [data.deal, ...prev]);
      }
      setShowForm(false);
      setEditing(null);
      setNotice(editing ? 'Deal updated' : 'Deal created');
    } catch {
      setError('Network error while saving deal');
    } finally {
      setBusy(false);
    }
  }

  function onDropStage(stageKey: string) {
    if (!dragId) return;
    const deal = deals.find((d) => d._id === dragId);
    if (!deal || deal.stageKey === stageKey) {
      setDragId(null);
      return;
    }
    if (stageKey === 'lost') {
      const reason = window.prompt('Loss reason (required):');
      if (!reason || !reason.trim()) {
        setError('Loss reason is required to mark a deal as lost.');
        setDragId(null);
        return;
      }
      void moveDeal(dragId, stageKey, { lossReason: reason.trim() });
      return;
    }
    void moveDeal(dragId, stageKey);
  }

  const dealsForPipeline = deals.filter((d) => !pipelineId || d.pipelineId === pipelineId || !d.pipelineId);

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <main className="mx-auto max-w-[1400px] px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Sales operations</p>
            <h1 className="mt-1 font-display text-3xl font-semibold sm:text-4xl">Pipeline</h1>
            <p className="mt-1 text-sm text-muted-foreground">Kanban and list views · multi-currency · stage history · forecast</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={pipelineId}
              onChange={(e) => setPipelineId(e.target.value)}
            >
              {pipelines.map((p) => (
                <option key={p._id} value={p._id}>{p.name}{p.isDefault ? ' (default)' : ''}</option>
              ))}
            </select>
            <Button variant={view === 'kanban' ? 'default' : 'outline'} size="sm" onClick={() => setView('kanban')}>
              <LayoutGrid className="mr-1 h-4 w-4" /> Kanban
            </Button>
            <Button variant={view === 'list' ? 'default' : 'outline'} size="sm" onClick={() => setView('list')}>
              <List className="mr-1 h-4 w-4" /> List
            </Button>
            <Button variant="outline" size="sm" onClick={() => void loadForecast()}>
              <TrendingUp className="mr-1 h-4 w-4" /> Forecast
            </Button>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw className="mr-1 h-4 w-4" /> Refresh
            </Button>
            <Button size="sm" onClick={() => { setEditing(null); setShowForm(true); }}>
              <Plus className="mr-1 h-4 w-4" /> New deal
            </Button>
            <Button asChild variant="ghost" size="sm"><Link href="/account">Account</Link></Button>
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-error/10 px-4 py-3 text-sm text-error">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

        {loading ? (
          <div className="mt-10 grid gap-4 md:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-64 animate-pulse rounded-xl bg-muted" />)}
          </div>
        ) : view === 'kanban' ? (
          <div className="mt-8 flex gap-4 overflow-x-auto pb-4">
            {stages.map((stage) => {
              const columnDeals = dealsForPipeline.filter((d) => d.stageKey === stage.key);
              const columnValue = columnDeals.reduce((s, d) => s + (d.value || 0), 0);
              return (
                <div
                  key={stage.key}
                  className="w-72 shrink-0 rounded-xl border bg-card"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDropStage(stage.key)}
                >
                  <div className="flex items-center justify-between border-b px-3 py-3">
                    <div>
                      <p className="text-sm font-semibold" style={{ color: stage.color }}>{stage.name}</p>
                      <p className="text-xs text-muted-foreground">{columnDeals.length} · {stage.winProbability}% · {formatMoney(columnValue, 'NGN')}</p>
                    </div>
                  </div>
                  <div className="max-h-[calc(100vh-16rem)] space-y-2 overflow-y-auto p-2">
                    {columnDeals.map((deal) => (
                      <article
                        key={deal._id}
                        draggable
                        onDragStart={() => setDragId(deal._id)}
                        onDragEnd={() => setDragId(null)}
                        onClick={() => { setEditing(deal); setShowForm(true); }}
                        className={`cursor-grab rounded-lg border bg-background p-3 shadow-sm transition hover:border-accent active:cursor-grabbing ${
                          dragId === deal._id ? 'opacity-50' : ''
                        }`}
                      >
                        <p className="text-sm font-semibold leading-snug">{deal.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{deal.contactName}</p>
                        <p className="mt-2 text-sm font-medium">{formatMoney(deal.value, deal.currency)}</p>
                        {deal.nextStep && <p className="mt-1 truncate text-xs text-muted-foreground">Next: {deal.nextStep}</p>}
                        {deal.expectedCloseDate && (
                          <p className="mt-1 text-xs text-muted-foreground">Close: {deal.expectedCloseDate.slice(0, 10)}</p>
                        )}
                      </article>
                    ))}
                    {columnDeals.length === 0 && (
                      <p className="px-2 py-6 text-center text-xs text-muted-foreground">Drop deals here</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-8 overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Deal</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Value</th>
                  <th className="px-4 py-3">Close</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Next step</th>
                </tr>
              </thead>
              <tbody>
                {dealsForPipeline.map((deal) => (
                  <tr key={deal._id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <button className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => { setEditing(deal); setShowForm(true); }}>
                        {deal.title}
                      </button>
                    </td>
                    <td className="px-4 py-3">{deal.contactName}<div className="text-xs text-muted-foreground">{deal.contactPhone || deal.contactEmail}</div></td>
                    <td className="px-4 py-3">
                      <select
                        className="h-8 rounded border bg-background px-2 text-xs"
                        value={deal.stageKey}
                        disabled={busy}
                        onChange={(e) => {
                          const key = e.target.value;
                          if (key === 'lost') {
                            const reason = window.prompt('Loss reason (required):');
                            if (!reason?.trim()) return;
                            void moveDeal(deal._id, key, { lossReason: reason.trim() });
                          } else void moveDeal(deal._id, key);
                        }}
                      >
                        {stages.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">{formatMoney(deal.value, deal.currency)}</td>
                    <td className="px-4 py-3">{deal.expectedCloseDate?.slice(0, 10) || '—'}</td>
                    <td className="px-4 py-3">{deal.ownerName || deal.ownerId}</td>
                    <td className="px-4 py-3 max-w-[200px] truncate">{deal.nextStep || '—'}</td>
                  </tr>
                ))}
                {dealsForPipeline.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">No deals yet. Create one to start the pipeline.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {showForecast && forecast && (
          <section className="mt-10 rounded-2xl border bg-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Forecast · {forecast.period}</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowForecast(false)}>Close</Button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Open deals</p><p className="mt-1 font-display text-2xl font-semibold">{forecast.totals.openDeals}</p></div>
              <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Weighted pipeline</p><p className="mt-1 font-display text-2xl font-semibold">{formatMoney(forecast.totals.weightedValue, forecast.currency as CurrencyCode)}</p></div>
              <div className="rounded-xl border p-4"><p className="text-xs text-muted-foreground">Committed (≥80%)</p><p className="mt-1 font-display text-2xl font-semibold">{formatMoney(forecast.totals.committedValue, forecast.currency as CurrencyCode)}</p></div>
            </div>
            {forecast.byOwner.length > 0 && (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-left text-xs uppercase text-muted-foreground"><th className="py-2">Owner</th><th className="py-2">Open</th><th className="py-2">Weighted</th><th className="py-2">Committed</th></tr></thead>
                  <tbody>
                    {forecast.byOwner.map((row) => (
                      <tr key={row.ownerId} className="border-b last:border-0">
                        <td className="py-2">{row.ownerName}</td>
                        <td className="py-2">{row.openDeals}</td>
                        <td className="py-2">{formatMoney(row.weightedValue, row.currency as CurrencyCode || 'NGN')}</td>
                        <td className="py-2">{formatMoney(row.committedValue, row.currency as CurrencyCode || 'NGN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={() => { setShowForm(false); setEditing(null); }}>
            <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border bg-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <h2 className="font-display text-2xl font-semibold">{editing ? 'Edit deal' : 'New deal'}</h2>
              <form onSubmit={saveDeal} className="mt-5 space-y-4">
                <div className="space-y-2"><Label htmlFor="title">Title</Label><Input id="title" name="title" required defaultValue={editing?.title || ''} placeholder="Lekki plot — Adaeze Okafor" /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="contactName">Contact name</Label><Input id="contactName" name="contactName" required defaultValue={editing?.contactName || ''} /></div>
                  <div className="space-y-2"><Label htmlFor="contactPhone">Phone</Label><Input id="contactPhone" name="contactPhone" defaultValue={editing?.contactPhone || ''} /></div>
                </div>
                <div className="space-y-2"><Label htmlFor="contactEmail">Email</Label><Input id="contactEmail" name="contactEmail" type="email" defaultValue={editing?.contactEmail || ''} /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="value">Value</Label><Input id="value" name="value" type="number" min={0} step={1000} defaultValue={editing?.value || 0} /></div>
                  <div className="space-y-2"><Label htmlFor="currency">Currency</Label>
                    <select id="currency" name="currency" defaultValue={editing?.currency || 'NGN'} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                      <option value="NGN">NGN</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label htmlFor="expectedCloseDate">Expected close</Label><Input id="expectedCloseDate" name="expectedCloseDate" type="date" defaultValue={editing?.expectedCloseDate?.slice(0, 10) || ''} /></div>
                  <div className="space-y-2"><Label htmlFor="stageKey">Stage</Label>
                    <select id="stageKey" name="stageKey" defaultValue={editing?.stageKey || stages[0]?.key} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                      {stages.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-2"><Label htmlFor="nextStep">Next step</Label><Input id="nextStep" name="nextStep" defaultValue={editing?.nextStep || ''} placeholder="Schedule site inspection" /></div>
                <div className="space-y-2"><Label htmlFor="lossReason">Loss reason (if lost)</Label><Input id="lossReason" name="lossReason" defaultValue={editing?.lossReason || ''} /></div>
                <div className="space-y-2"><Label htmlFor="notes">Notes</Label><Textarea id="notes" name="notes" rows={3} defaultValue={editing?.notes || ''} /></div>
                {editing?.stageHistory && editing.stageHistory.length > 0 && (
                  <div className="rounded-lg border bg-muted/30 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Stage history</p>
                    <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs">
                      {editing.stageHistory.map((h, i) => (
                        <li key={i}>{h.fromStageKey || '—'} → {h.toStageKey} · {new Date(h.changedAt).toLocaleString()}{h.note ? ` · ${h.note}` : ''}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="flex gap-2 pt-2">
                  <Button type="submit" disabled={busy} className="flex-1">{busy ? 'Saving…' : editing ? 'Save changes' : 'Create deal'}</Button>
                  <Button type="button" variant="outline" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
