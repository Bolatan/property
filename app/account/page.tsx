'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { UserProfile, UserRole } from '@/lib/property-types';

const roleLabels: Record<UserRole, string> = {
  seeker: 'Property seeker', owner: 'Property owner', agent: 'Real estate agent',
  developer: 'Property developer', admin: 'Administrator', business: 'Business management',
};

type DashboardData = { role: UserRole; metrics: Record<string, number | boolean>; message?: string };

export default function AccountPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadAccount() {
    const response = await fetch('/api/auth/me');
    if (!response.ok) { setUser(null); setDashboard(null); return; }
    const data = await response.json();
    setUser(data.user);
    const dashboardResponse = await fetch('/api/dashboard');
    if (dashboardResponse.ok) setDashboard(await dashboardResponse.json());
  }

  useEffect(() => { void loadAccount(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form.entries());
    try {
      const response = await fetch(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error || 'Unable to continue.'); return; }
      setUser(data.user); await loadAccount();
    } catch { setError('Network error. Please try again.'); }
    finally { setBusy(false); }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null); setDashboard(null); setMode('login');
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        {!user ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">OiK account</p>
            <h1 className="mt-2 font-display text-3xl font-semibold">{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1>
            <p className="mt-2 text-sm text-muted-foreground">Sign in to manage your property activity. Privileged staff accounts are provisioned by an administrator.</p>
            <form onSubmit={submit} className="mt-7 space-y-4">
              {mode === 'register' && <>
                <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" name="name" required minLength={2} autoComplete="name" /></div>
                <div className="space-y-2"><Label htmlFor="role">Account type</Label><select id="role" name="role" defaultValue="seeker" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="seeker">Property seeker</option><option value="owner">Property owner</option><option value="agent">Real estate agent</option><option value="developer">Property developer</option></select></div>
                <div className="space-y-2"><Label htmlFor="phone">Phone (optional)</Label><Input id="phone" name="phone" autoComplete="tel" /></div>
                <div className="space-y-2"><Label htmlFor="organization">Organization (optional)</Label><Input id="organization" name="organization" /></div>
              </>}
              <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required autoComplete="email" /></div>
              <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" required minLength={mode === 'register' ? 12 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />{mode === 'register' && <p className="text-xs text-muted-foreground">Use at least 12 characters.</p>}</div>
              {error && <p role="alert" className="rounded-lg bg-error/10 px-4 py-3 text-sm text-error">{error}</p>}
              <Button type="submit" disabled={busy} className="w-full rounded-full">{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</Button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">{mode === 'register' ? 'Already registered?' : 'New to OiK?'}{' '}<button type="button" className="font-semibold text-primary underline" onClick={() => { setError(''); setMode(mode === 'register' ? 'login' : 'register'); }}>{mode === 'register' ? 'Sign in' : 'Create an account'}</button></p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
              <div><p className="text-sm text-primary-foreground/70">{roleLabels[user.role]}</p><h1 className="mt-1 font-display text-3xl font-semibold">Welcome, {user.name}</h1><p className="mt-2 text-sm text-primary-foreground/75">{user.email}</p></div>
              <Button variant="outline" onClick={logout} className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">Sign out</Button>
            </div>
            {dashboard && <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(dashboard.metrics).map(([key, value]) => <div key={key} className="rounded-xl border border-border bg-card p-5"><p className="text-sm capitalize text-muted-foreground">{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</p><p className="mt-2 font-display text-3xl font-semibold">{typeof value === 'boolean' ? value ? 'Yes' : 'No' : value}</p></div>)}
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Your workspace</h2><p className="mt-2 text-sm text-muted-foreground">{dashboard.message || 'Your role-based workspace is ready. Listing submissions are reviewed before they are marked as verified.'}</p><div className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline" className="rounded-full"><Link href="/properties">Browse properties</Link></Button>{['owner', 'agent', 'developer'].includes(user.role) && <Button asChild className="rounded-full"><Link href="/account/listings/new">Submit a listing</Link></Button>}</div></section>
                <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Account trust</h2><p className="mt-2 text-sm text-muted-foreground">{user.verified ? 'Your account is verified.' : 'Account verification is pending. Our team may contact you to confirm your identity or organization.'}</p><p className="mt-4 text-xs text-muted-foreground">Keep your contact details current and only submit accurate property information.</p></section>
              </div>
              {(user.role === 'admin' || user.role === 'business') && <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Operations</h2><p className="mt-2 text-sm text-muted-foreground">Use the secured API to review pending listings and monitor platform totals. Never share administrator credentials or bootstrap keys.</p></section>}
            </>}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
