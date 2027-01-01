import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import CompanyInfoHero from '@/components/company-info-hero';
import FaqTopicsEntrance from '@/components/faq-topics-entrance';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { COMPANY_FAQ_GROUPS } from '@/lib/company-info';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions | OiK Investment',
  description: 'Answers to common questions about buying property safely, flexible payments, documentation, inspections and real estate investment.',
};

export default function FrequentlyAskedQuestionsPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <CompanyInfoHero
          title="Frequently Asked Questions"
          description="Everything you need to know about buying safely, payment options and the value of your property investment."
          prominentDescription
          image="/hero/lagos-skyline.jpg"
        />
        <section className="oik-post-hero px-4 py-16 sm:px-6 lg:px-8 lg:py-24" aria-label="Frequently asked questions">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
            <aside>
              <FaqTopicsEntrance>
                <nav aria-label="FAQ categories" className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-xl shadow-black/30">
                    <h2 className="font-display text-lg font-semibold">Topics</h2>
                    <ul className="mt-3 space-y-1">
                      {COMPANY_FAQ_GROUPS.map(group => (
                        <li key={group.id}>
                          <a href={`#${group.id}`} className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 text-sm font-medium transition hover:bg-brand-surface hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {group.title}<ArrowRight aria-hidden="true" strokeWidth={3} className="h-4 w-4 shrink-0 text-primary" />
                          </a>
                        </li>
                      ))}
                    </ul>
                </nav>
              </FaqTopicsEntrance>
            </aside>
            <div className="min-w-0 space-y-10">
              {COMPANY_FAQ_GROUPS.map(group => (
                <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} className="scroll-mt-24">
                  <h2 id={`${group.id}-heading`} className="mb-4 font-display text-2xl font-semibold sm:text-3xl">{group.title}</h2>
                  <div className="divide-y divide-border rounded-2xl border border-border bg-card text-card-foreground shadow-sm">
                    {group.questions.map(item => (
                      <details key={item.id} className="group">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md px-5 py-5 text-left text-base font-medium transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6 [&::-webkit-details-marker]:hidden">
                          <span>{item.question}</span>
                          <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                        </summary>
                        <p className="px-5 pb-5 text-sm leading-relaxed text-muted-foreground sm:px-6">{item.answer}</p>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </section>
        <section className="bg-brand-surface px-4 py-16 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-semibold">Still have questions?</h2>
          <p className="mx-auto mt-3 max-w-2xl leading-relaxed text-muted-foreground">Our team can help with property enquiries, inspections and the terms of your chosen investment.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="rounded-full"><Link href="/#contact">Contact us <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="rounded-full"><Link href="/services">Explore our services</Link></Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
