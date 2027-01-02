import { invalidateBlogCache } from '@/lib/public-cache';
import { canManageBusiness } from '@/lib/business-permissions';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { BlogPosts, ensureSeededBlogPosts, validateBlogPost } from '@/lib/blog';

export const dynamic = 'force-dynamic';

async function requireBusinessManager(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (!canManageBusiness(auth.user.role)) return { response: NextResponse.json({ error: 'Business Manager or Administrator access required.' }, { status: 403 }) };
  return { auth };
}

export async function GET(request: NextRequest) {
  const result = await requireBusinessManager(request);
  if (result.response) return result.response;
  try {
    await ensureSeededBlogPosts();
    const posts = await (await BlogPosts()).find({ status: { $ne: 'deleted' } }).sort({ updatedAt: -1 }).toArray();
    return NextResponse.json({ role: result.auth!.user.role, posts: posts.map(({ _id, ...post }) => post) });
  } catch (error) {
    console.error('Blog listing failed', error);
    return NextResponse.json({ error: 'Unable to load blog posts.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const result = await requireBusinessManager(request);
  if (result.response) return result.response;
  try {
    const validated = validateBlogPost(await request.json());
    if (!validated.post) return NextResponse.json({ error: validated.error }, { status: 400 });
    await ensureSeededBlogPosts();
    const posts = await BlogPosts();
    const now = new Date().toISOString();
    const post = { ...validated.post, createdAt: now, updatedAt: now, publishedAt: validated.post.status === 'published' ? now : null };
    try { await posts.insertOne(post); }
    catch (error) { if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) return NextResponse.json({ error: 'This slug is already in use.' }, { status: 409 }); throw error; }
    invalidateBlogCache(post.slug);
    await (await AuditEvents()).insertOne({ actorId: result.auth!.user.id, action: 'blog.created', targetType: 'blog', targetId: post.slug, createdAt: now });
    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (error) {
    console.error('Blog creation failed', error);
    return NextResponse.json({ error: 'Unable to create blog post.' }, { status: 500 });
  }
}

