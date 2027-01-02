import Link from 'next/link';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { notFound } from 'next/navigation';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { getPublishedBlogPost } from '@/lib/public-blog';

export const revalidate = 3600;
// Generate article pages on their first request rather than querying MongoDB at build time.
export function generateStaticParams() { return []; }

export default async function BlogPostPage({ params }: { params: { slug: string } }) {
  const post = await getPublishedBlogPost(params.slug);
  if (!post) notFound();
  return <div className="min-h-screen"><SiteHeader/><main className="mx-auto max-w-4xl px-4 pb-20 pt-28 sm:px-6 lg:px-8"><Button asChild variant="ghost" className="mb-8 -ml-3"><Link href="/blog"><ArrowLeft className="mr-2 h-4 w-4"/>All articles</Link></Button><article><p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-accent"><BookOpen className="h-4 w-4"/>{post.category}</p><h1 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">{post.title}</h1><p className="mt-6 text-lg leading-relaxed text-muted-foreground">{post.intro}</p><div className="mt-10 space-y-8">{post.sections.map((section, index)=><section key={index}><h2 className="font-display text-2xl font-semibold">{section.heading}</h2><p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{section.body}</p></section>)}</div><p className="mt-12 border-t pt-6 text-sm text-muted-foreground">This article is for general educational purposes and does not constitute legal, tax or investment advice.</p></article></main><SiteFooter/></div>;
}
