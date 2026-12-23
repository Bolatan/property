'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { BlogPost, BlogSection } from '@/lib/blog';

type Editor = Omit<BlogPost, 'createdAt' | 'updatedAt' | 'publishedAt'>;
const blank: Editor = { slug: '', title: '', category: 'Property guides', excerpt: '', intro: '', image: '', date: '', status: 'draft', sections: [{ heading: '', body: '' }] };
const textArea = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed';
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default function AdminBlog() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [editing, setEditing] = useState<Editor | null>(null);
  const [originalSlug, setOriginalSlug] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const visiblePosts = useMemo(() => posts.filter((post) => (filter === 'all' || post.status === filter) && [post.title, post.category, post.slug].some((value) => value.toLowerCase().includes(search.toLowerCase()))), [posts, filter, search]);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch('/api/admin/blog', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not load blog posts.');
      setPosts(result.posts || []);
      setIsAdmin(result.role === "admin");
      setError('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load blog posts.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  function change<K extends keyof Editor>(key: K, value: Editor[K]) { setEditing((prev) => prev ? { ...prev, [key]: value } : null); }
  function changeSection(index: number, key: keyof BlogSection, value: string) { setEditing((prev) => prev ? { ...prev, sections: prev.sections.map((section, i) => i === index ? { ...section, [key]: value } : section) } : null); }
  function create() { setOriginalSlug(null); setEditing({ ...blank, sections: [{ heading: '', body: '' }] }); setError(''); setNotice(''); }
  function edit(post: BlogPost) { setOriginalSlug(post.slug); setEditing({ slug: post.slug, title: post.title, category: post.category, excerpt: post.excerpt, intro: post.intro, image: post.image, date: post.date, sections: post.sections.map((section) => ({ ...section })), status: post.status }); setError(''); setNotice(''); }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch(originalSlug ? `/api/admin/blog/${encodeURIComponent(originalSlug)}` : '/api/admin/blog', { method: originalSlug ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save blog post.');
      setEditing(null); setOriginalSlug(null); setNotice(originalSlug ? 'Blog post updated.' : 'Blog post created.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save blog post.'); }
    finally { setBusy(false); }
  }
  async function remove(post: BlogPost) {
    if (!window.confirm(`Delete “${post.title}”? This cannot be undone.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/admin/blog/${encodeURIComponent(post.slug)}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not delete blog post.');
      setNotice('Blog post deleted.'); await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete blog post.'); }
    finally { setBusy(false); }
  }
  return <div className="min-h-screen bg-muted/30"><SiteHeader/><main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
    <Link href={isAdmin ? "/admin" : "/business"} className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft size={16} className="mr-2"/>Back to dashboard</Link>
    <div className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold uppercase tracking-widest text-accent">Marketing / Content</p><h1 className="mt-2 font-display text-4xl font-semibold">Blog management</h1><p className="mt-2 text-muted-foreground">Create, edit, publish or unpublish articles, including existing posts.</p></div><Button onClick={create} disabled={busy}><Plus className="mr-2 h-4 w-4"/>New article</Button></div>
    {error && <p role="alert" className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-destructive">{error}</p>}
    {notice && <p role="status" className="mt-5 rounded-lg border bg-card p-3">{notice}</p>}
    {editing && <section className="mt-8 rounded-2xl border bg-card p-5 sm:p-7"><h2 className="font-display text-2xl font-semibold">{originalSlug ? 'Edit article' : 'Create article'}</h2><form onSubmit={save} className="mt-5 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Title<Input required maxLength={180} value={editing.title} onChange={(e) => { const title = e.target.value; setEditing((prev) => prev ? { ...prev, title, slug: originalSlug ? prev.slug : slugify(title) } : null); }}/></label>
        <label className="space-y-1 text-sm font-medium">Slug<Input required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" disabled={Boolean(originalSlug)} value={editing.slug} onChange={(e) => change('slug', slugify(e.target.value))}/></label>
        <label className="space-y-1 text-sm font-medium">Category<Input required maxLength={80} value={editing.category} onChange={(e) => change('category', e.target.value)}/></label>
        <label className="space-y-1 text-sm font-medium">Date or label<Input required maxLength={80} value={editing.date} onChange={(e) => change('date', e.target.value)} placeholder="e.g. 19 December 2026"/></label>
        <label className="space-y-1 text-sm font-medium">Cover image URL or path<Input required maxLength={1000} value={editing.image} onChange={(e) => change('image', e.target.value)}/></label>
        <label className="space-y-1 text-sm font-medium">Publication status<select className={textArea} value={editing.status} onChange={(e) => change('status', e.target.value as Editor['status'])}><option value="draft">Draft (private)</option><option value="published">Published (public)</option></select></label>
      </div>
      <label className="block space-y-1 text-sm font-medium">Short excerpt<textarea className={textArea} required rows={3} maxLength={600} value={editing.excerpt} onChange={(e) => change('excerpt', e.target.value)}/></label>
      <label className="block space-y-1 text-sm font-medium">Introduction<textarea className={textArea} required rows={4} maxLength={4000} value={editing.intro} onChange={(e) => change('intro', e.target.value)}/></label>
      <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-display text-xl font-semibold">Article sections</h3><Button variant="outline" type="button" disabled={editing.sections.length >= 30} onClick={() => change('sections', [...editing.sections, { heading: '', body: '' }])}>Add section</Button></div>{editing.sections.map((section, i) => <div key={i} className="rounded-xl border p-4"><div className="mb-3 flex justify-between gap-2"><p className="font-semibold">Section {i + 1}</p><Button type="button" variant="outline" size="sm" disabled={editing.sections.length === 1} onClick={() => change('sections', editing.sections.filter((_, index) => index !== i))}>Remove section</Button></div><label className="block space-y-1 text-sm">Heading<Input required maxLength={180} value={section.heading} onChange={(e) => changeSection(i, 'heading', e.target.value)}/></label><label className="mt-3 block space-y-1 text-sm">Body<textarea className={textArea} required rows={6} maxLength={10000} value={section.body} onChange={(e) => changeSection(i, 'body', e.target.value)}/></label></div>)}</div>
      <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? 'Saving…' : originalSlug ? 'Save changes' : 'Create article'}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button></div>
    </form></section>}
    <section className="mt-8 rounded-2xl border bg-card p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-4"><h2 className="font-display text-2xl font-semibold">Articles ({visiblePosts.length})</h2><div className="flex flex-wrap gap-2"><label className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input aria-label="Search articles" placeholder="Search articles" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)}/></label><select aria-label="Filter posts by status" value={filter} onChange={(e) => setFilter(e.target.value)} className={textArea}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select></div></div>
    {loading ? <p className="py-8 text-muted-foreground">Loading articles…</p> : visiblePosts.length === 0 ? <p className="py-8 text-muted-foreground">No articles found.</p> : <div className="mt-5 divide-y">{visiblePosts.map((post) => <article key={post.slug} className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{post.title}</h3><span className="rounded-full bg-muted px-2 py-1 text-xs capitalize">{post.status}</span></div><p className="mt-1 text-sm text-muted-foreground">{post.category} · /blog/{post.slug}</p><p className="mt-1 text-xs text-muted-foreground">Updated {new Date(post.updatedAt).toLocaleString()}</p></div><div className="flex gap-2">{post.status === 'published' && <Button asChild size="sm" variant="outline"><Link href={`/blog/${post.slug}`} target="_blank">View</Link></Button>}<Button size="sm" variant="outline" disabled={busy} onClick={() => edit(post)}><Pencil className="mr-1 h-4 w-4"/>Edit</Button>{isAdmin && <Button size="sm" variant="destructive" disabled={busy} onClick={() => remove(post)}><Trash2 className="mr-1 h-4 w-4"/>Delete</Button>}</div></article>)}</div>}</section>
  </main><SiteFooter/></div>;
}

