'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import useSWR from 'swr';
import { ArrowLeft, ChevronLeft, ChevronRight, KeyRound, Pencil, Plus, Search } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { UserRole } from '@/lib/property-types';

type ManagedUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string | null;
  organization: string | null;
  createdAt: string;
  isActive: boolean;
  emailVerified: boolean | null;
  agentVerified: boolean | null;
};

type UserDirectory = {
  users: ManagedUser[];
  total: number;
  offset: number;
  pageSize: number;
  viewerId: string;
  summary: { total: number; active: number; disabled: number; admins: number };
  roles: UserRole[];
};

type UserChange = { role: UserRole } | { isActive: boolean } | { name: string; phone: string; organization: string };

const ROLE_LABELS: Record<UserRole, string> = {
  seeker: 'Seeker',
  buyer: 'Buyer',
  tenant: 'Tenant',
  owner: 'Owner',
  agent: 'Agent',
  developer: 'Developer',
  admin: 'Administrator',
  business: 'Business Manager',
};

async function fetchDirectory(url: string): Promise<UserDirectory> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Unable to load users.');
  return data;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminUsers() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [offset, setOffset] = useState(0);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>({});
  const [pendingId, setPendingId] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createRole, setCreateRole] = useState<UserRole>('buyer');
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFormError, setPasswordFormError] = useState('');
  const [passwordFormNotice, setPasswordFormNotice] = useState('');

  const params = new URLSearchParams({ search, role, status, offset: String(offset) });
  const { data, error, isLoading, mutate } = useSWR<UserDirectory>(`/api/admin/users?${params}`, fetchDirectory);

  async function updateUser(id: string, change: UserChange, successMessage: string) {
    setPendingId(id);
    setActionError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...change }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to update this account.');
      setNotice(successMessage);
      setRoleDrafts((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      await mutate();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Unable to update this account.');
    } finally {
      setPendingId('');
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get('name') || '').trim();
    if (createRole === 'admin' && !window.confirm(`Create ${name || 'this user'} with administrator access? This grants full platform access.`)) return;

    setCreating(true);
    setActionError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email: formData.get('email'),
          role: createRole,
          phone: formData.get('phone'),
          organization: formData.get('organization'),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to create this account.');
      setNotice(result.message || 'Account created and setup email sent.');
      form.reset();
      setCreateRole('buyer');
      setCreateOpen(false);
      setOffset(0);
      await mutate();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Unable to create this account.');
    } finally {
      setCreating(false);
    }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser) return;

    const formData = new FormData(event.currentTarget);
    setSavingProfile(true);
    setActionError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          name: String(formData.get('name') || ''),
          phone: String(formData.get('phone') || ''),
          organization: String(formData.get('organization') || ''),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to update this profile.');
      setNotice(`${editingUser.name || 'User'}’s profile was updated.`);
      setEditingUser(null);
      setPasswordFormError('');
      setPasswordFormNotice('');
      await mutate();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Unable to update this profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  function saveRole(user: ManagedUser, nextRole: UserRole) {
    if (user.id === data?.viewerId) return;
    if (nextRole === 'admin' && user.role !== 'admin' && !window.confirm(`Grant administrator access to ${user.name}? This gives full platform access.`)) {
      setRoleDrafts((current) => ({ ...current, [user.id]: user.role }));
      return;
    }
    void updateUser(user.id, { role: nextRole }, `${user.name} now has the ${ROLE_LABELS[nextRole]} role.`);
  }

  function toggleAccount(user: ManagedUser) {
    if (user.id === data?.viewerId) return;
    const nextIsActive = !user.isActive;
    if (!nextIsActive && !window.confirm(`Deactivate ${user.name}? Their current sessions will be revoked.`)) return;
    void updateUser(user.id, { isActive: nextIsActive }, nextIsActive ? `${user.name} was reactivated.` : `${user.name} was deactivated.`);
  }

  async function resetPassword(user: ManagedUser) {
    if (user.id === data?.viewerId || !user.isActive || user.emailVerified !== true) return;
    if (!window.confirm(`Send a secure password reset link to ${user.email}?`)) return;

    setPendingId(user.id);
    setActionError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}/password-reset`, {
        method: 'POST',
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to send a password reset link.');
      setNotice(result.message || `A password reset link was sent to ${user.email}.`);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Unable to send a password reset link.');
    } finally {
      setPendingId('');
    }
  }

  async function setUserPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser || editingUser.id === data?.viewerId || pendingId === editingUser.id || !editingUser.isActive || editingUser.emailVerified !== true) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = String(formData.get('password') || '');
    const confirmPassword = String(formData.get('confirmPassword') || '');
    if (password !== confirmPassword) {
      setPasswordFormError('The passwords do not match.');
      setPasswordFormNotice('');
      return;
    }
    if (!window.confirm(`Set a new password for ${editingUser.name || editingUser.email}? Their existing sessions will be revoked.`)) return;

    setSavingPassword(true);
    setPasswordFormError('');
    setPasswordFormNotice('');
    setActionError('');
    setNotice('');
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(editingUser.id)}/password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to set this password.');
      form.reset();
      setPasswordFormNotice(`${result.message} Share the temporary password through a separate secure channel.`);
    } catch (cause) {
      setPasswordFormError(cause instanceof Error ? cause.message : 'Unable to set this password.');
    } finally {
      setSavingPassword(false);
    }
  }

  const visibleStart = data?.total ? offset + 1 : 0;
  const visibleEnd = Math.min(offset + (data?.users.length || 0), data?.total || 0);

  return <div className="min-h-screen bg-muted/30"><SiteHeader /><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" size={16} /> Back to administration</Link>
    <div className="mt-6"><p className="text-sm font-semibold uppercase tracking-widest text-accent">Administration / Accounts</p><h1 className="mt-2 font-display text-4xl font-semibold">User management</h1><p className="mt-2 max-w-2xl text-muted-foreground">Review platform accounts, manage roles, and control access.</p></div>

    {data && <div className="mt-8 grid gap-4 sm:grid-cols-3" aria-label="User account summary">
      <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Total accounts</p><p className="mt-2 font-display text-3xl font-semibold">{data.summary.total}</p></div>
      <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Active accounts</p><p className="mt-2 font-display text-3xl font-semibold">{data.summary.active}</p></div>
      <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Administrators</p><p className="mt-2 font-display text-3xl font-semibold">{data.summary.admins}</p></div>
    </div>}

    {(error || actionError) && <p role="alert" className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{actionError || error?.message}</p>}
    {notice && <p role="status" className="mt-5 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">{notice}</p>}

    <section className="mt-8" aria-labelledby="user-directory-heading">
      <div className="flex flex-col gap-4 border-b pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 id="user-directory-heading" className="font-display text-2xl font-semibold">Account directory</h2><p className="mt-1 text-sm text-muted-foreground">Search by name, email, or organization. Access changes revoke existing sessions.</p></div><Button type="button" onClick={() => setCreateOpen((open) => !open)} aria-expanded={createOpen}><Plus data-icon="inline-start" />{createOpen ? 'Cancel' : 'Add user'}</Button></div>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <label className="relative"><span className="sr-only">Search users</span><Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => { setSearch(event.target.value); setOffset(0); }} placeholder="Search accounts" className="pl-9 sm:w-64" maxLength={120} /></label>
          <label className="sr-only" htmlFor="user-role-filter">Filter by role</label><Select value={role} onValueChange={(value) => { setRole(value); setOffset(0); }}><SelectTrigger id="user-role-filter" aria-label="Filter by role" className="sm:w-48"><SelectValue placeholder="All roles" /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="all">All roles</SelectItem>{data?.roles.map((item) => <SelectItem key={item} value={item}>{ROLE_LABELS[item]}</SelectItem>)}</SelectGroup></SelectContent></Select>
          <label className="sr-only" htmlFor="user-status-filter">Filter by account status</label><Select value={status} onValueChange={(value) => { setStatus(value); setOffset(0); }}><SelectTrigger id="user-status-filter" aria-label="Filter by account status" className="sm:w-48"><SelectValue placeholder="All statuses" /></SelectTrigger><SelectContent><SelectGroup><SelectItem value="all">All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="disabled">Disabled</SelectItem></SelectGroup></SelectContent></Select>
        </div>
      </div>

      {createOpen && <form onSubmit={createUser} className="mt-5 rounded-xl border bg-card p-5" aria-label="Add user form"><div><h3 className="font-semibold">Create an account</h3><p className="mt-1 text-sm text-muted-foreground">The user will receive a secure link to set their password.</p></div><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><label className="flex flex-col gap-2 text-sm font-medium">Full name<Input name="name" autoComplete="name" minLength={2} maxLength={120} required /></label><label className="flex flex-col gap-2 text-sm font-medium">Email address<Input name="email" type="email" autoComplete="email" maxLength={254} required /></label><label className="flex flex-col gap-2 text-sm font-medium">Phone number<Input name="phone" type="tel" autoComplete="tel" minLength={7} maxLength={40} /></label><label className="flex flex-col gap-2 text-sm font-medium">Organization <span className="font-normal text-muted-foreground">Optional</span><Input name="organization" autoComplete="organization" maxLength={160} /></label><label className="flex flex-col gap-2 text-sm font-medium">Account role<Select value={createRole} onValueChange={(value) => setCreateRole(value as UserRole)}><SelectTrigger aria-label="New account role"><SelectValue /></SelectTrigger><SelectContent><SelectGroup>{(data?.roles || []).map((item) => <SelectItem key={item} value={item}>{ROLE_LABELS[item]}</SelectItem>)}</SelectGroup></SelectContent></Select></label></div><div className="mt-5 flex justify-end"><Button type="submit" disabled={creating}>{creating ? 'Creating account…' : 'Create user'}</Button></div></form>}

      <Dialog open={Boolean(editingUser)} onOpenChange={(open) => { if (!open && !savingProfile && !savingPassword) { setEditingUser(null); setPasswordFormError(''); setPasswordFormNotice(''); } }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit user profile</DialogTitle>
            <DialogDescription>Update profile details for {editingUser?.name || 'this account'} or set a temporary password. Email stays unchanged.</DialogDescription>
          </DialogHeader>
          {editingUser && <form key={editingUser.id} onSubmit={saveProfile} className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{editingUser.email}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="self-start"
              disabled={pendingId === editingUser.id || editingUser.id === data?.viewerId || !editingUser.isActive || editingUser.emailVerified !== true}
              title={!editingUser.isActive || editingUser.emailVerified !== true ? 'Password reset links require an active, verified account.' : undefined}
              onClick={() => void resetPassword(editingUser)}
            >
              <KeyRound data-icon="inline-start" />
              {pendingId === editingUser.id ? 'Sending reset link…' : 'Send password reset link'}
            </Button>
            <label className="flex flex-col gap-2 text-sm font-medium">Full name<Input name="name" autoComplete="name" defaultValue={editingUser.name} minLength={2} maxLength={120} required /></label>
            <label className="flex flex-col gap-2 text-sm font-medium">Phone number<Input name="phone" type="tel" autoComplete="tel" defaultValue={editingUser.phone || ''} minLength={7} maxLength={40} /></label>
            <label className="flex flex-col gap-2 text-sm font-medium">Organization <span className="font-normal text-muted-foreground">Optional</span><Input name="organization" autoComplete="organization" defaultValue={editingUser.organization || ''} maxLength={160} /></label>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={savingProfile} onClick={() => setEditingUser(null)}>Cancel</Button>
              <Button type="submit" disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</Button>
            </DialogFooter>
          </form>}
          {editingUser && <form onSubmit={setUserPassword} className="flex flex-col gap-4 border-t pt-5" aria-label="Set user password">
            <div>
              <h3 className="font-semibold">Set password directly</h3>
              <p className="mt-1 text-sm text-muted-foreground">Use a temporary password and share it separately. This immediately replaces the current password and revokes existing sessions.</p>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">New password<Input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required disabled={savingPassword || pendingId === editingUser.id || editingUser.id === data?.viewerId || !editingUser.isActive || editingUser.emailVerified !== true} onChange={() => { setPasswordFormError(''); setPasswordFormNotice(''); }} /></label>
            <label className="flex flex-col gap-2 text-sm font-medium">Confirm new password<Input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={256} required disabled={savingPassword || pendingId === editingUser.id || editingUser.id === data?.viewerId || !editingUser.isActive || editingUser.emailVerified !== true} onChange={() => { setPasswordFormError(''); setPasswordFormNotice(''); }} /></label>
            {passwordFormError && <p role="alert" className="text-sm text-destructive">{passwordFormError}</p>}
            {passwordFormNotice && <p role="status" className="text-sm text-primary">{passwordFormNotice}</p>}
            {(!editingUser.isActive || editingUser.emailVerified !== true) && <p className="text-sm text-muted-foreground">Password changes require an active, verified account.</p>}
            {editingUser.id === data?.viewerId && <p className="text-sm text-muted-foreground">Use account recovery to change your own password.</p>}
            <DialogFooter>
              <Button type="submit" disabled={savingPassword || pendingId === editingUser.id || editingUser.id === data?.viewerId || !editingUser.isActive || editingUser.emailVerified !== true}>{savingPassword ? 'Setting password…' : 'Set password'}</Button>
            </DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>

      {isLoading && !data ? <p className="py-12 text-center text-sm text-muted-foreground">Loading user accounts…</p> : !data ? null : data.users.length === 0 ? <div className="py-16 text-center"><p className="font-medium">No accounts found</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or filter.</p></div> : <div className="mt-4 rounded-xl border bg-card">
        <Table>
          <TableHeader><TableRow><TableHead>User</TableHead><TableHead>Role</TableHead><TableHead>Account</TableHead><TableHead>Email</TableHead><TableHead>Joined</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
          <TableBody>{data.users.map((user) => {
            const isSelf = user.id === data.viewerId;
            const selectedRole = roleDrafts[user.id] || user.role;
            const busy = pendingId === user.id;
            return <TableRow key={user.id}>
              <TableCell className="min-w-52"><p className="font-medium">{user.name || 'Unnamed user'}{isSelf && <span className="ml-2 text-xs text-muted-foreground">You</span>}</p><p className="mt-1 text-xs text-muted-foreground">{user.email}</p>{user.organization && <p className="mt-1 text-xs text-muted-foreground">{user.organization}</p>}</TableCell>
              <TableCell><Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>{ROLE_LABELS[user.role]}</Badge></TableCell>
              <TableCell><Badge variant={user.isActive ? 'secondary' : 'destructive'}>{user.isActive ? 'Active' : 'Disabled'}</Badge></TableCell>
              <TableCell><Badge variant={user.emailVerified === true ? 'secondary' : 'outline'}>{user.emailVerified === true ? 'Verified' : user.emailVerified === false ? 'Unverified' : 'Unknown'}</Badge>{user.agentVerified !== null && <p className="mt-1 text-xs text-muted-foreground">Agent {user.agentVerified ? 'verified' : 'unverified'}</p>}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
              <TableCell><div className="flex min-w-60 flex-wrap justify-end gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setPasswordFormError(''); setPasswordFormNotice(''); setEditingUser(user); }} aria-label={`Edit profile for ${user.name}`}><Pencil data-icon="inline-start" />Edit</Button>
                <Select value={selectedRole} onValueChange={(value) => setRoleDrafts((current) => ({ ...current, [user.id]: value as UserRole }))} disabled={isSelf || busy}>
                  <SelectTrigger aria-label={`Role for ${user.name}`} className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectGroup>{data.roles.map((item) => <SelectItem key={item} value={item}>{ROLE_LABELS[item]}</SelectItem>)}</SelectGroup></SelectContent>
                </Select>
                {selectedRole !== user.role && <Button size="sm" variant="outline" disabled={busy || isSelf} onClick={() => saveRole(user, selectedRole)}>{busy ? 'Saving…' : 'Save role'}</Button>}
                <Button type="button" size="sm" variant="outline" disabled={busy || isSelf || !user.isActive || user.emailVerified !== true} title={!user.isActive || user.emailVerified !== true ? 'Password reset links require an active, verified account.' : undefined} aria-label={`Send password reset link to ${user.email}`} onClick={() => void resetPassword(user)}><KeyRound data-icon="inline-start" />{busy ? 'Sending…' : 'Reset password'}</Button>
                <Button size="sm" variant={user.isActive ? 'outline' : 'default'} disabled={busy || isSelf} onClick={() => toggleAccount(user)}>{busy ? 'Saving…' : user.isActive ? 'Deactivate' : 'Reactivate'}</Button>
              </div></TableCell>
            </TableRow>;
          })}</TableBody>
        </Table>
        <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><p>Showing {visibleStart}–{visibleEnd} of {data.total} matching accounts</p><div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - data.pageSize))}><ChevronLeft data-icon="inline-start" />Previous</Button><Button size="sm" variant="outline" disabled={offset + data.users.length >= data.total} onClick={() => setOffset(offset + data.pageSize)}>Next<ChevronRight data-icon="inline-end" /></Button></div></div>
      </div>}
    </section>
  </main><SiteFooter /></div>;
}

