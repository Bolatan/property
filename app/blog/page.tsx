import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarDays } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { imgSrc } from '@/lib/img-src';

export const metadata = { title: 'Blog & Insights | OiK Investment', description: 'Practical articles about property ownership, due diligence and agricultural investment in Nigeria.' };

const articles = [
  { slug: 'property-due-diligence', category: 'Property guides', date: 'A practical guide', title: 'Property due diligence: questions to ask before you commit', excerpt: 'A checklist for reviewing title documents, boundaries, access, planning permissions, fees and the people involved in a property transaction.', image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=85' },
  { slug: 'understanding-agricultural-projects', category: 'Agricultural investment', date: 'Investor education', title: 'How to assess an agricultural investment opportunity', excerpt: 'Learn to examine project operations, land rights, cost assumptions, market exposure, liquidity and downside risks before making a decision.', image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85' },
  { slug: 'choosing-a-rental-property', category: 'Renting', date: 'Property guides', title: 'Choosing a rental home: location, costs and inspections', excerpt: 'Compare the full cost of renting, check the condition of a property and prepare useful questions for an inspection.', image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85' },
];

export default function BlogPage() {
  return <div className="min-h-screen"><SiteHeader/><main><section className="bg-primary px-4 pb-16 pt-32 text-primary-foreground sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl"><p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-accent"><BookOpen className="h-4 w-4"/>OiK journal</p><h1 className="mt-3 font-display text-4xl font-semibold sm:text-6xl">Ideas for property and investment decisions</h1><p className="mt-5 max-w-2xl text-lg text-primary-foreground/75">Guides and perspectives to help you ask better questions and make informed choices.</p></div></section>
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"><div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">{articles.map((article)=><article key={article.slug} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"><div className="aspect-[16/10] overflow-hidden">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={imgSrc(article.image)} alt="" className="h-full w-full object-cover" loading="lazy"/></div><div className="p-6"><p className="text-xs font-semibold uppercase tracking-widest text-accent">{article.category}</p><h2 className="mt-3 font-display text-xl font-semibold">{article.title}</h2><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{article.excerpt}</p><p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="h-4 w-4"/>{article.date}</p><Button asChild variant="link" className="mt-3 h-auto p-0"><Link href={`/blog/${article.slug}`}>Read article <ArrowRight className="ml-2 h-4 w-4"/></Link></Button></div></article>)}</div></section>
    <section className="bg-muted/40 px-4 py-14 text-center sm:px-6"><h2 className="font-display text-2xl font-semibold">Explore current opportunities</h2><Button asChild className="mt-5 rounded-full"><Link href="/properties">Browse properties</Link></Button></section></main><SiteFooter/></div>;
}
