import Link from 'next/link';
import {
  ArrowRight,
  Award,
  HandCoins,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import ContactForm from '@/components/contact-form';
import { getHomeListings } from '@/lib/public-properties';
import HomeSections from '@/components/home-sections';
import HeroVideoSlider from '@/components/hero-video-slider';
import { Button } from '@/components/ui/button';

// ISR on the public homepage; property mutations invalidate this route.
export const revalidate = 900;

const stats = [
  { icon: ShieldCheck, value: '100%', label: 'Verified titles & documentation' },
  { icon: TrendingUp, value: '30%+', label: 'Average yearly appreciation' },
  { icon: Award, value: '500+', label: 'Families placed on their land' },
  { icon: HandCoins, value: '0%', label: 'Agent commissions for you' },
];

const steps = [
  {
    icon: 'search' as const,
    title: 'Explore & shortlist',
    text: 'Browse listings filtered by budget, location and must-have features. Compare options with detailed insights and virtual tours.',
  },
  {
    icon: 'sparkles' as const,
    title: 'Tour with your agent',
    text: 'A dedicated agent arranges viewings and walks you through every detail — from structural condition to future resale value.',
  },
  {
    icon: 'file-signature' as const,
    title: 'Close with confidence',
    text: 'Our legal and financial teams handle contracts, financing and ownership transfer, coordinating inspections and appraisals.',
  },
];

export default async function Home() {
  // The CI build has no MongoDB credentials; production uses the configured DB.
  const { featured, locations } = process.env.MONGODB_URI
    ? await getHomeListings()
    : { featured: [], locations: [] };

  return (
    <div className="oik-home min-h-screen">
      <SiteHeader />
      <HeroVideoSlider />

      {/* Stats */}
      <section className="oik-post-hero border-b border-border">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
          {stats.map((s, i) => (
            <div key={s.label} className={`animate-fade-up reveal-delay-${i % 3 + 1} oik-stat flex flex-col items-start gap-3 px-4 sm:px-6 lg:px-8`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-primary/30 bg-card text-accent">
                <s.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-3xl font-medium text-white">{s.value}</p>
                <p className="text-sm text-brand-surface">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured properties */}
      <section id="featured-properties" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="animate-fade-up mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Handpicked for you</p>
            <h2 className="mt-2 font-display text-4xl font-medium sm:text-5xl">Featured Properties</h2>
          </div>
          <Button asChild variant="outline" className="rounded-sm border-primary px-6 text-primary hover:bg-brand hover:text-brand-foreground">
            <Link href="/properties">View all listings <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((property, i) => (
            <div key={property._id} className={`animate-fade-up reveal-delay-${i % 3 + 1}`}><PropertyCard property={property} /></div>
          ))}
        </div>
      </section>

      <HomeSections steps={steps} locations={locations} />

      {/* About + Contact */}
      <section id="about" className="border-t border-border bg-brand-surface py-24 text-brand-foreground">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="animate-fade-up">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Who We Are</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight sm:text-5xl">Building Wealth Through Smart Real Estate Investments</h2>
            <p className="mt-6 leading-relaxed text-muted-foreground">
              At OiK Investment Limited, we support individuals and businesses in their journey to land ownership, home ownership and wealth creation. Guided by integrity, transparency and innovation, we work to make property investment accessible and secure across Nigeria and beyond.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Based in Lagos, we provide land acquisition, estate development, house sales, investment advisory and real estate education through <span className="font-semibold text-accent">OiK Academy</span>. Our residential estates and commercial developments are focused on areas with long-term growth potential, helping clients make informed investment decisions with confidence.
            </p>
            <div className="mt-8 flex items-center gap-3 text-sm text-muted-foreground">
              <GraduationCap className="h-5 w-5 text-accent" /> Real estate education through OiK Academy
            </div>
          </div>
          <div id="contact" className="animate-fade-up reveal-delay-1 scroll-mt-24"><ContactForm /></div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}
