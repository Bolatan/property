import Link from 'next/link';
import {
  ArrowRight,
  Award,
  HandCoins,
  GraduationCap,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  FileSignature,
} from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import ContactForm from '@/components/contact-form';
import { Properties } from '@/lib/models';
import HomeSections from '@/components/home-sections';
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
    icon: Search,
    title: 'Explore & shortlist',
    text: 'Browse listings filtered by budget, location and must-have features. Compare options with detailed insights and virtual tours.',
  },
  {
    icon: Sparkles,
    title: 'Tour with your agent',
    text: 'A dedicated agent arranges viewings and walks you through every detail — from structural condition to future resale value.',
  },
  {
    icon: FileSignature,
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
      'https://images.pexels.com/photos/16408959/pexels-photo-16408959.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    tag: 'Agro Investment',
    title: 'Palm oil: one of the most valuable agricultural commodities',
    excerpt:
      'Palm oil is not just a kitchen ingredient — it is one of the most valuable agricultural commodities in the market today…',
    image:
      'https://images.pexels.com/photos/15422584/pexels-photo-15422584.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    tag: 'Wealth Strategy',
    title: 'The most intelligent wealth strategy for today’s investor',
    excerpt:
      'In a world where currencies depreciate, salaries are unstable and retirement benefits shrink, real assets endure…',
    image:
      'https://images.pexels.com/photos/35101084/pexels-photo-35101084.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
];

export default async function Home() {
  const docs = await (await Properties())
    .find()
    .sort({ featured: -1 })
    .toArray();
  // Convert MongoDB ObjectIds to strings at the frontend boundary.
  const properties: Property[] = docs.map(({ _id, ...property }) => ({
    ...property,
    _id: _id.toHexString(),
  }));
  const featured = properties.filter((property) => property.featured).slice(0, 3);

  return (
    <div className="min-h-screen">
      <SiteHeader />

      {/* Hero */}
      <section className="relative flex min-h-[92vh] items-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.pexels.com/photos/19219055/pexels-photo-19219055.jpeg?auto=compress&cs=tinysrgb&h=650&w=940')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/25" />
        <div className="relative mx-auto w-full max-w-7xl px-4 py-32 sm:px-6 lg:px-8">
          <div className="max-w-2xl animate-fade-in text-white">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-sm backdrop-blur">
              <MapPin className="h-4 w-4 text-accent" /> Lagos · Ogun · Ibeju-Lekki
            </p>
            <h1 className="font-display text-5xl font-semibold leading-[1.1] sm:text-6xl lg:text-7xl">
              Turning Properties into{' '}
              <span className="text-accent">Possibilities</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
              More than a real estate company — your trusted partner in land
              ownership, home acquisition, wealth creation and development
              across Nigeria and beyond.
            </p>
            <div className="mt-10 flex flex-wrap gap-4">
              <Button
                asChild
                size="lg"
                className="rounded-full bg-accent px-8 py-6 text-base font-semibold hover:bg-accent/90"
              >
                <Link href="/properties">
                  Browse Properties <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full border-white/40 bg-white/10 px-8 py-6 text-base font-semibold text-white backdrop-blur hover:bg-white/20 hover:text-white"
              >
                <a href="#contact">Book a Consultation</a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
          {stats.map((s) => (
            <div key={s.label} className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <s.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-3xl font-semibold text-primary">{s.value}</p>
                <p className="text-sm text-muted-foreground">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured properties */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="animate-fade-up mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">
              Handpicked for you
            </p>
            <h2 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">
              Featured Properties
            </h2>
          </div>
          <Button
            asChild
            variant="outline"
            className="rounded-full border-primary px-6 text-primary hover:bg-primary hover:text-primary-foreground"
          >
            <Link href="/properties">
              View all listings <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((property) => (
            <div key={property._id} className="animate-fade-up">
              <PropertyCard property={property} />
            </div>
          ))}
        </div>
      </section>

      <HomeSections steps={steps} insights={insights} properties={properties} />

      {/* About + Contact */}
      <section id="about" className="bg-primary py-24 text-primary-foreground">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="animate-fade-up">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">
              About OiK Investment
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-5xl">
              A fast-rising force in Nigerian real estate
            </h2>
            <p className="mt-6 leading-relaxed text-primary-foreground/75">
              Founded with a vision to redefine real estate investment in
              Nigeria, OiK Investment Limited is a real estate development and
              investment company based in Lagos. We specialise in land
              acquisition, estate development, house sales, investment advisory
              and real estate education through our training platform —{' '}
              <span className="font-semibold text-accent">OiK Academy</span>.
            </p>
            <p className="mt-4 leading-relaxed text-primary-foreground/75">
              From residential estates to commercial hubs, our projects are
              strategically located in growth areas — giving our clients peace
              of mind and high return on investment, backed by transparency,
              integrity and innovation.
            </p>
            <div className="mt-8 flex items-center gap-3 text-sm text-primary-foreground/70">
              <GraduationCap className="h-5 w-5 text-accent" />
              Real estate education through OiK Academy
            </div>
          </div>
          <div id="contact" className="animate-fade-up reveal-delay-1 scroll-mt-24">
            <ContactForm />
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
