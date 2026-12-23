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
import { Properties } from '@/lib/models';
import HomeSections from '@/components/home-sections';
import HeroVideoSlider from '@/components/hero-video-slider';
import { Button } from '@/components/ui/button';
import type { Property } from '@/lib/property-types';

export const dynamic = 'force-dynamic';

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

const insights = [
  {
    tag: 'Client Story',
    title: 'Celebrating a client who acquired 10 units in one estate',
    excerpt:
      'At OiK Investment Limited, we are proud to celebrate one of our esteemed clients who has successfully acquired 10 units…',
    image:
      '/insights/lagos-estate.jpg',
    imageAlt: 'Illustrative photo of 1004 Housing Estate in Victoria Island, Lagos',
    imageCredit: { author: "Ei'eke", source: 'https://commons.wikimedia.org/wiki/File:1004_ESTATE.jpg', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  },
  {
    tag: 'Agro Investment',
    title: 'Palm oil: one of the most valuable agricultural commodities',
    excerpt:
      'Palm oil is not just a kitchen ingredient — it is one of the most valuable agricultural commodities in the market today…',
    image:
      '/insights/southwest-oil-palm-plantation.jpg',
    imageAlt: 'Oil palm plantation at Obafemi Awolowo University, Ile-Ife, Osun State, southwestern Nigeria',
    imageCredit: { author: 'oneVillage Initiative', source: 'https://commons.wikimedia.org/wiki/File:OAU_Palm_farm.jpg', license: 'CC BY-SA 2.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/' },
  },
  {
    tag: 'Wealth Strategy',
    title: 'The most intelligent wealth strategy for today’s investor',
    excerpt:
      'In a world where currencies depreciate, salaries are unstable and retirement benefits shrink, real assets endure…',
    image:
      '/insights/lagos-investment.jpg',
    imageAlt: 'Lagos residential and commercial buildings overlooking the ocean',
    imageCredit: { author: 'onaopemipo Rufus', source: 'https://www.pexels.com/photo/aerial-view-of-lagos-cityscape-with-ocean-horizon-32656347/', license: 'Pexels', licenseUrl: 'https://www.pexels.com/license/' },
  },
];

export default async function Home() {
  const docs = await (await Properties())
    .find()
    .sort({ featured: -1 })
    .toArray();
  const properties: Property[] = docs.map((doc) => ({
    ...(doc as unknown as Omit<Property, '_id'>),
    _id: doc._id.toHexString(),
  }));
  const featured = properties.filter((property) => property.featured).slice(0, 6);

  return (
    <div className="oik-home min-h-screen">
      <SiteHeader />
      <HeroVideoSlider />

      {/* Stats */}
      <section className="oik-dark-surface border-b border-white/10 bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
          {stats.map((s, i) => (
            <div key={s.label} className={`animate-fade-up reveal-delay-${i % 3 + 1} oik-stat flex flex-col items-start gap-3 px-4 sm:px-6 lg:px-8`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-white/20 text-accent">
                <s.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-3xl font-medium text-primary-foreground">{s.value}</p>
                <p className="text-sm text-primary-foreground/75">{s.label}</p>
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
          <Button asChild variant="outline" className="rounded-sm border-primary px-6 text-primary hover:bg-primary hover:text-primary-foreground">
            <Link href="/properties">View all listings <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>
        </div>
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((property, i) => (
            <div key={property._id} className={`animate-fade-up reveal-delay-${i % 3 + 1}`}><PropertyCard property={property} /></div>
          ))}
        </div>
      </section>

      <HomeSections steps={steps} insights={insights} properties={properties} />

      {/* About + Contact */}
      <section id="about" className="oik-dark-surface border-t border-white/10 bg-primary py-24 text-primary-foreground">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="animate-fade-up">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">About OiK Investment</p>
            <h2 className="mt-3 font-display text-4xl font-medium leading-tight sm:text-5xl">A fast-rising force in Nigerian real estate</h2>
            <p className="mt-6 leading-relaxed text-primary-foreground/75">
              Founded with a vision to redefine real estate investment in Nigeria, OiK Investment Limited is a real estate development and investment company based in Lagos. We specialise in land acquisition, estate development, house sales, investment advisory and real estate education through our training platform — <span className="font-semibold text-accent">OiK Academy</span>.
            </p>
            <p className="mt-4 leading-relaxed text-primary-foreground/75">
              From residential estates to commercial hubs, our projects are strategically located in growth areas — giving our clients peace of mind and high return on investment, backed by transparency, integrity and innovation.
            </p>
            <div className="mt-8 flex items-center gap-3 text-sm text-primary-foreground/70">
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
