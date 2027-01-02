import { invalidateBlogCache } from '@/lib/public-cache';
import { canAdminister } from '@/lib/business-permissions';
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

export async function PATCH(request: NextRequest, { params }: { params: { slug: string } }) {
  const result = await requireBusinessManager(request);
  if (result.response) return result.response;
  try {
    const validation = validateBlogPost(await request.json());
    if (!validation.post) return NextResponse.json({ error: validation.error }, { status: 400 });
    if (validation.post.slug !== params.slug) return NextResponse.json({ error: 'The slug cannot be changed after creation.' }, { status: 400 });
    await ensureSeededBlogPosts();
    const posts = await BlogPosts();
    const previous = await posts.findOne({ slug: params.slug, status: { $ne: 'deleted' } });
    if (!previous) return NextResponse.json({ error: 'Blog post not found.' }, { status: 404 });
    const now = new Date().toISOString();
    const update = { ...validation.post, updatedAt: now, publishedAt: validation.post.status === 'published' ? previous.publishedAt || now : null };
    await posts.updateOne({ slug: params.slug, status: { $ne: 'deleted' } }, { $set: update });
    invalidateBlogCache(params.slug);
    await (await AuditEvents()).insertOne({ actorId: result.auth!.user.id, action: 'blog.updated', targetType: 'blog', targetId: params.slug, createdAt: now, details: { status: update.status } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Blog update failed', error);
    return NextResponse.json({ error: 'Unable to update blog post.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { slug: string } }) {
  const result = await requireBusinessManager(request);
  if (result.response) return result.response;
  if (!canAdminister(result.auth!.user.role)) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  try {
    await ensureSeededBlogPosts();
    const deleted = await (await BlogPosts()).updateOne({ slug: params.slug, status: { $ne: 'deleted' } }, { $set: { status: 'deleted', updatedAt: new Date().toISOString() } });
    if (!deleted.matchedCount) return NextResponse.json({ error: 'Blog post not found.' }, { status: 404 });
    invalidateBlogCache(params.slug);
    await (await AuditEvents()).insertOne({ actorId: result.auth!.user.id, action: 'blog.deleted', targetType: 'blog', targetId: params.slug, createdAt: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Blog deletion failed', error);
    return NextResponse.json({ error: 'Unable to delete blog post.' }, { status: 500 });
  }
}

