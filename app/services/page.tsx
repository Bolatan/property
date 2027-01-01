import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Building2, ChartNoAxesCombined, GraduationCap, House, MapPinned, Sprout } from 'lucide-react';
import CompanyInfoHero from '@/components/company-info-hero';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import { Button } from '@/components/ui/button';
import { COMPANY_SERVICES } from '@/lib/company-info';

export const metadata: Metadata = {
  title: 'Services | OiK Investment',
  description: 'Explore OiK Investment’s land acquisition, property development, advisory, home ownership, agricultural investment and professional training services.',
};

const serviceIcons = {
  'land-acquisition': MapPinned,
  'property-development': Building2,
  'investment-advisory': ChartNoAxesCombined,
  'home-ownership': House,
  'agricultural-investment': Sprout,
  'academy-network': GraduationCap,
} as const;

export default function ServicesPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main>
        <CompanyInfoHero
          title="Services"
          description="Tailored real estate and investment solutions for landowners, homebuyers, businesses and investors."
          image="/hero/lagos-residential.jpg"
        />
        <section className="oik-post-hero px-4 py-16 sm:px-6 lg:px-8 lg:py-24" aria-labelledby="our-services">
          <div className="mx-auto max-w-7xl">
            <h2 id="our-services" className="font-display text-3xl font-semibold sm:text-4xl">How we can help</h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {COMPANY_SERVICES.map((service) => {
                const Icon = serviceIcons[service.id];
                return (
                  <article key={service.id} className="flex flex-col rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-sm sm:p-8">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
                      <Icon aria-hidden="true" className="h-6 w-6" />
                    </span>
                    <h3 className="mt-5 font-display text-xl font-semibold">{service.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{service.description}</p>
                    <div className="mt-auto pt-6">
                      <Link href={service.href} className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {service.action}<ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        <section className="bg-brand-surface px-4 py-16 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-semibold">Have a question about our services?</h2>
          <p className="mx-auto mt-3 max-w-2xl leading-relaxed text-muted-foreground">Talk to our team about your goals or find answers to common property and investment questions.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="rounded-full"><Link href="/#contact">Contact us <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="rounded-full"><Link href="/frequently-asked-questions">Read the FAQs</Link></Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
