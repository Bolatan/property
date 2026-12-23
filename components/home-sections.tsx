'use client';

import { useReveal } from '@/hooks/use-reveal';
import { ArrowRight, FileSignature, Quote, Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { formatNaira, type Property } from '@/lib/property-types';
import { imgSrc } from '@/lib/img-src';

interface Step {
  icon: 'search' | 'sparkles' | 'file-signature';
  title: string;
  text: string;
}

interface Insight {
  tag: string;
  title: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  imageCredit?: { author: string; source: string; license: string; licenseUrl: string };
}

const stepIcons = {
  search: Search,
  sparkles: Sparkles,
  'file-signature': FileSignature,
};

export default function HomeSections({
  steps,
  insights,
  properties,
}: {
  steps: Step[];
  insights: Insight[];
  properties: Property[];
}) {
  useReveal();

  const locations = Array.from(
    new Map(properties.map((p) => [p.state, p])).values(),
  ).slice(0, 3);

  return (
    <>
      {/* How it works */}
      <section id="how-it-works" className="border-t border-border bg-muted/50 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="animate-fade-up mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">
              Buy, sell and rent — without agents or commissions
            </p>
            <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
              How it works
            </h2>
          </div>
          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {steps.map((step, i) => {
              const Icon = stepIcons[step.icon];
              return (
                <div
                  key={step.title}
                  className={`animate-fade-up reveal-delay-${i + 1} relative rounded-2xl border border-border bg-card p-8 shadow-sm`}
                >
                  <span className="absolute -top-5 left-8 flex h-11 w-11 items-center justify-center rounded-xl bg-primary font-display text-lg font-semibold text-primary-foreground">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <Icon className="mt-4 h-9 w-9 text-accent" />
                  <h3 className="mt-5 font-display text-2xl font-semibold">
                    {step.title}
                  </h3>
                  <p className="mt-3 leading-relaxed text-muted-foreground">{step.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Locations */}
      <section id="locations" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="animate-fade-up mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">
            Properties by location, city &amp; state
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Where we build
          </h2>
          <p className="mt-4 text-muted-foreground">
            We make the best choices with the hottest and most prestigious
            projects across Nigeria.
          </p>
        </div>
        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {locations.map((p, i) => (
            <Link
              key={p._id}
              href="/properties"
              className={`animate-fade-up reveal-delay-${i + 1} group relative overflow-hidden rounded-2xl ${
                i === 0 ? 'md:row-span-2' : ''
              }`}
            >
              <div className={`${i === 0 ? 'aspect-[3/4]' : 'aspect-[4/3]'} w-full overflow-hidden`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgSrc(p.image)}
                  alt={p.state}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                <h3 className="font-display text-2xl font-semibold">{p.state}</h3>
                <p className="mt-1 text-sm text-white/80">{p.location}</p>
                <p className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-accent">
                  From {formatNaira(p.price)} <ArrowRight className="h-4 w-4" />
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Testimonial */}
      <section className="bg-secondary/60 py-24">
        <div className="mx-auto max-w-3xl animate-fade-up px-4 text-center sm:px-6">
          <Quote className="mx-auto h-10 w-10 text-accent" />
          <blockquote className="mt-6 font-display text-2xl font-medium leading-snug sm:text-3xl">
            “OiK made owning land in Lagos effortless. Every document was
            verified, every step was transparent — exactly what real estate in
            Nigeria should feel like.”
          </blockquote>
          <p className="mt-6 text-sm font-semibold uppercase tracking-widest text-muted-foreground">
            Chiamaka N. · Homeowner, Ajah
          </p>
        </div>
      </section>

      {/* Insights */}
      <section id="insights" className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div className="animate-fade-up mb-12 text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">
            Latest from the market
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            News &amp; Insights
          </h2>
        </div>
        <div className="grid gap-8 md:grid-cols-3">
          {insights.map((a, i) => (
            <article
              key={a.title}
              className={`animate-fade-up reveal-delay-${i + 1} group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:shadow-lg`}
            >
              <div className="aspect-[16/10] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgSrc(a.image)}
                  alt={a.imageAlt}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
              </div>
              <div className="p-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                  {a.tag}
                </p>
                <h3 className="mt-3 font-display text-xl font-semibold leading-snug">
                  {a.title}
                </h3>
                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                  {a.excerpt}
                </p>
                {a.imageCredit && (
                  <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
                    Illustrative Lagos photo: <a href={a.imageCredit.source} className="underline" target="_blank" rel="noreferrer">{a.imageCredit.author}</a>
                    {' · '}<a href={a.imageCredit.licenseUrl} className="underline" target="_blank" rel="noreferrer">{a.imageCredit.license}</a>
                    {' · cropped for display'}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
