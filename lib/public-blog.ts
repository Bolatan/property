import { unstable_cache } from 'next/cache';
import { BlogPosts, ensureSeededBlogPosts } from './blog';
import { BLOG_CACHE_TAG, PUBLIC_CACHE } from './public-cache-policy';

export const getPublishedBlogList = unstable_cache(async () => {
  const collection = await BlogPosts();
  if (!(await collection.findOne({}, { projection: { _id: 1 } }))) await ensureSeededBlogPosts();
  return collection.find({ status: 'published' }, {
    projection: { _id: 0, slug: 1, title: 1, category: 1, date: 1, excerpt: 1, image: 1 },
  }).sort({ publishedAt: -1, createdAt: -1 }).toArray();
}, ['published-blog-list-v1'], { revalidate: PUBLIC_CACHE.blog, tags: [BLOG_CACHE_TAG] });

export const getPublishedBlogPost = unstable_cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return null;
  const collection = await BlogPosts();
  const filter = { slug, status: 'published' as const };
  const options = { projection: { _id: 0, title: 1, category: 1, intro: 1, sections: 1 } };
  const post = await collection.findOne(filter, options);
  if (post || await collection.findOne({}, { projection: { _id: 1 } })) return post;
  await ensureSeededBlogPosts();
  return collection.findOne(filter, options);
}, ['published-blog-post-v1'], { revalidate: PUBLIC_CACHE.blog, tags: [BLOG_CACHE_TAG] });
