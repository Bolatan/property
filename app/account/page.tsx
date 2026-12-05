'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { UserProfile, UserRole } from '@/lib/property-types';

const roleLabels: Record<UserRole, string> = { buyer: 'Buyer', tenant: 'Tenant', seeker: 'Property seeker', owner: 'Property owner', agent: 'Real estate agent', developer: 'Property developer', admin: 'Administrator', business: 'Business management' };
type DashboardData = { role: UserRole; metrics: Record<string, number | boolean>; message?: string };
type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

export default function AccountPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [mode, setMode] = useState<Mode>('login');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadAccount() {
    const response = await fetch('/api/auth/me');
    if (!response.ok) { setUser(null); setDashboard(null); return; }
    const data = await response.json(); setUser(data.user);
    const dashboardResponse = await fetch('/api/dashboard');
    if (dashboardResponse.ok) setDashboard(await dashboardResponse.json());
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get('verify');
    const resetToken = params.get('reset');
    if (verifyToken) {
      setMode('verify'); setBusy(true);
      fetch('/api/auth/verify-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: verifyToken }) })
        .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setNotice(data.message); setMode('login'); window.history.replaceState({}, '', '/account'); })
        .catch((cause) => { setError(cause instanceof Error ? cause.message : 'Unable to verify email.'); setMode('login'); })
        .finally(() => setBusy(false));
    } else if (resetToken) setMode('reset');
    void loadAccount();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const form = new FormData(event.currentTarget);
    const body: Record<string, FormDataEntryValue | string> = Object.fromEntries(form.entries());
    const endpoint = mode === 'register' ? '/api/auth/register' : mode === 'forgot' ? '/api/auth/password-reset/request' : mode === 'reset' ? '/api/auth/password-reset/confirm' : '/api/auth/login';
    if (mode === 'reset') body.token = new URLSearchParams(window.location.search).get('reset') || '';
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Unable to continue.');
        if (data.code === 'EMAIL_NOT_VERIFIED') setNotice('Need another verification link?');
        return;
      }
      if (mode === 'login') { setUser(data.user); await loadAccount(); }
      else { setNotice(data.message || (mode === 'reset' ? 'Password updated. You can sign in.' : 'Request received.')); setMode('login'); window.history.replaceState({}, '', '/account'); }
    } catch { setError('Network error. Please try again.'); }
    finally { setBusy(false); }
  }

  async function resendVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const email = new FormData(event.currentTarget).get('email');
    try { const response = await fetch('/api/auth/resend-verification', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setNotice(data.message); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to resend verification.'); }
    finally { setBusy(false); }
  }

  async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); setUser(null); setDashboard(null); setMode('login'); }

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    try { const response = await fetch('/api/auth/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setUser(data.user); setNotice('Profile updated.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update profile.'); }
    finally { setBusy(false); }
  }

  async function deactivate() {
    if (!window.confirm('Deactivate your account? You will be signed out and will need support to restore access.')) return;
    setBusy(true); setError('');
    try { const response = await fetch('/api/auth/deactivate', { method: 'POST' }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setUser(null); setDashboard(null); setNotice(data.message); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to deactivate account.'); }
    finally { setBusy(false); }
  }

  const title = mode === 'register' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : mode === 'reset' ? 'Choose a new password' : mode === 'verify' ? 'Verifying your email…' : 'Welcome back';
  return <div className="min-h-screen bg-muted/30"><SiteHeader /><main className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    {!user ? <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-9">
      <p className="text-sm font-semibold uppercase tracking-widest text-accent">OiK account</p><h1 className="mt-2 font-display text-3xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{mode === 'register' ? 'Register with your contact details. We will verify your email before enabling sign-in.' : mode === 'reset' ? 'Password reset links are time-limited and sent only to verified email addresses.' : 'Manage your property activity with a secure account.'}</p>
      {mode === 'verify' ? <p className="mt-6 text-sm">Checking your verification link…</p> : <form onSubmit={submit} className="mt-7 space-y-4">
        {mode === 'register' && <>
          <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" name="name" required minLength={2} autoComplete="name" /></div>
          <div className="space-y-2"><Label htmlFor="role">Account type</Label><select id="role" name="role" defaultValue="buyer" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="buyer">Buyer</option><option value="tenant">Tenant</option><option value="owner">Property owner</option><option value="agent">Real estate agent</option><option value="developer">Property developer</option></select></div>
          <div className="space-y-2"><Label htmlFor="phone">Phone number</Label><Input id="phone" name="phone" required minLength={7} autoComplete="tel" /></div>
          <div className="space-y-2"><Label htmlFor="organization">Organization (optional)</Label><Input id="organization" name="organization" /></div>
        </>}
        {(mode === 'login' || mode === 'register' || mode === 'forgot') && <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" required autoComplete="email" /></div>}
        {(mode === 'login' || mode === 'register' || mode === 'reset') && <div className="space-y-2"><Label htmlFor="password">{mode === 'reset' ? 'New password' : 'Password'}</Label><Input id="password" name="password" type="password" required minLength={mode === 'login' ? 1 : 12} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />{mode !== 'login' && <p className="text-xs text-muted-foreground">Use at least 12 characters.</p>}</div>}
        {error && <p role="alert" className="rounded-lg bg-error/10 px-4 py-3 text-sm text-error">{error}</p>}{notice && <p role="status" className="rounded-lg bg-secondary px-4 py-3 text-sm">{notice}</p>}
        <Button type="submit" disabled={busy} className="w-full rounded-full">{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : mode === 'reset' ? 'Update password' : 'Sign in'}</Button>
      </form>}
      {mode === 'login' && <><form onSubmit={resendVerification} className="mt-4 flex items-end gap-2"><div className="min-w-0 flex-1 space-y-2"><Label htmlFor="resend-email">Need email verification?</Label><Input id="resend-email" name="email" type="email" required placeholder="you@example.com" /></div><Button type="submit" disabled={busy} variant="outline">Resend</Button></form><button type="button" className="mt-4 block text-sm font-medium text-primary underline" onClick={() => { setError(''); setNotice(''); setMode('forgot'); }}>Forgot password?</button></>}
      {(mode === 'login' || mode === 'register') && <p className="mt-5 text-center text-sm text-muted-foreground">{mode === 'register' ? 'Already registered?' : 'New to OiK?'}{' '}<button type="button" className="font-semibold text-primary underline" onClick={() => { setError(''); setNotice(''); setMode(mode === 'register' ? 'login' : 'register'); }}>{mode === 'register' ? 'Sign in' : 'Create an account'}</button></p>}
      {(mode === 'forgot' || mode === 'reset') && <button type="button" className="mt-5 text-sm font-semibold text-primary underline" onClick={() => { setError(''); setNotice(''); setMode('login'); window.history.replaceState({}, '', '/account'); }}>Back to sign in</button>}
    </div> : <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8"><div><p className="text-sm text-primary-foreground/70">{roleLabels[user.role]}</p><h1 className="mt-1 font-display text-3xl font-semibold">Welcome, {user.name}</h1><p className="mt-2 text-sm text-primary-foreground/75">{user.email}</p></div><Button variant="outline" onClick={logout} className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white">Sign out</Button></div>
      {dashboard && <><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(dashboard.metrics).map(([key, value]) => <div key={key} className="rounded-xl border border-border bg-card p-5"><p className="text-sm capitalize text-muted-foreground">{key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</p><p className="mt-2 font-display text-3xl font-semibold">{typeof value === 'boolean' ? value ? 'Yes' : 'No' : value}</p></div>)}</div>
        <div className="grid gap-5 md:grid-cols-2"><section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Your workspace</h2><p className="mt-2 text-sm text-muted-foreground">{dashboard.message || 'Your role-based workspace is ready. Listing submissions are reviewed before verification.'}</p><div className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline" className="rounded-full"><Link href="/properties">Browse properties</Link></Button>{['owner', 'agent', 'developer'].includes(user.role) && <Button asChild className="rounded-full"><Link href="/account/listings/new">Submit a listing</Link></Button>}</div></section><section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Account trust</h2><p className="mt-2 text-sm text-muted-foreground">Email {user.emailVerified ? 'verified' : 'not verified'} · {user.verified ? 'Profile verified' : 'Profile verification pending'}</p><p className="mt-4 text-xs text-muted-foreground">Keep your contact details current and submit accurate property information.</p></section></div>
        {(user.role === 'admin' || user.role === 'business') && <section className="rounded-2xl border border-border bg-card p-6"><h2 className="font-display text-xl font-semibold">Operations</h2><p className="mt-2 text-sm text-muted-foreground">Review listings and monitor platform totals using administrator-only operations.</p></section>}
      </>}
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-8"><h2 className="font-display text-xl font-semibold">Profile and contact details</h2><form onSubmit={updateProfile} className="mt-5 grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="profile-name">Name</Label><Input id="profile-name" name="name" required minLength={2} defaultValue={user.name} /></div><div className="space-y-2"><Label htmlFor="profile-phone">Phone</Label><Input id="profile-phone" name="phone" required minLength={7} defaultValue={user.phone || ''} /></div><div className="space-y-2 sm:col-span-2"><Label htmlFor="profile-organization">Organization</Label><Input id="profile-organization" name="organization" defaultValue={user.organization || ''} /></div><div className="sm:col-span-2"><Button disabled={busy} className="rounded-full">Save profile</Button></div></form>{notice && <p role="status" className="mt-4 text-sm text-success">{notice}</p>}{error && <p role="alert" className="mt-4 text-sm text-error">{error}</p>}</section>
      {!['admin', 'business'].includes(user.role) && <section className="rounded-2xl border border-error/30 bg-card p-6"><h2 className="font-display text-lg font-semibold">Deactivate account</h2><p className="mt-2 text-sm text-muted-foreground">This signs you out and disables this account. Contact support if you later need access restored.</p><Button variant="destructive" className="mt-4" disabled={busy} onClick={deactivate}>Deactivate my account</Button></section>}
    </div>}
  </main><SiteFooter /></div>;
}
