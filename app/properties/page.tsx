import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import { Button } from '@/components/ui/button';
import { Properties } from '@/lib/models';
import type { Property } from '@/lib/property-types';

export const dynamic = 'force-dynamic';

// Curated Unsplash property photos. These are assigned by listing position so
// existing MongoDB records also show the new imagery without a manual migration.
const unsplashImages = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85',
  'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85',
];

export default async function PropertiesPage() {
  const docs = await (await Properties())
    .find()
    .sort({ featured: -1 })
    .toArray();
  const properties: Property[] = docs.map(({ _id, ...property }, index) => ({
    ...property,
    _id: _id.toHexString(),
    image: unsplashImages[index % unsplashImages.length],
  }));

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto min-h-[70vh] max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <Button asChild variant="ghost" className="mb-4 -ml-3 text-muted-foreground">
              <Link href="/">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to home
              </Link>
            </Button>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">
              Find your next investment
            </p>
            <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">
              Available Properties
            </h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              Explore verified homes, land and commercial properties across Nigeria.
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            {properties.length} {properties.length === 1 ? 'listing' : 'listings'}
          </p>
        </div>

        {properties.length > 0 ? (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((property) => (
              <PropertyCard key={property._id} property={property} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
            <h2 className="font-display text-2xl font-semibold">No listings yet</h2>
            <p className="mt-2 text-muted-foreground">
              Please check back soon or contact our team for available properties.
            </p>
            <Button asChild className="mt-6 rounded-full">
              <Link href="/#contact">Talk to an advisor</Link>
            </Button>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
