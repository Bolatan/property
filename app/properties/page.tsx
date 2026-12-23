import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import { Button } from '@/components/ui/button';
import { Properties, type PropertyDoc } from '@/lib/models';
import { PROPERTY_CATEGORIES, propertyCategoryLabel, type Property } from '@/lib/property-types';
import { filterPublicProperties, isPublicListing, propertyLocationOptions, readPropertyFilters, type LocationOption } from '@/lib/property-discovery';
import { Input } from '@/components/ui/input';

export const dynamic = 'force-dynamic';

const sampleProperties: PropertyDoc[] = [
  { listingId: 'demo-grand-plains-estate', title: 'The Grand Plains Estate', location: 'Ajah, Lagos', state: 'Lagos', type: 'plot', status: 'for-sale', price: 15000000, bedrooms: 0, bathrooms: 0, areaSqm: 600, image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=85', description: 'A spacious serviced plot in a growing residential estate, with access roads and nearby utilities.', featured: true, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-palmview-smart-homes', title: 'Palmview Smart Homes', location: 'Abeokuta, Ogun', state: 'Ogun', type: 'house', status: 'for-sale', price: 30000000, bedrooms: 4, bathrooms: 4, parkingSpaces: 2, areaSqm: 320, image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85', description: 'Modern four-bedroom family home with generous living spaces, fitted kitchen and secure parking.', featured: false, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-lekki-skyline-residences', title: 'Lekki Skyline Residences', location: 'Lekki Phase 1, Lagos', state: 'Lagos', type: 'flat', status: 'for-sale', price: 120000000, bedrooms: 3, bathrooms: 3, parkingSpaces: 2, areaSqm: 210, image: 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85', description: 'Contemporary apartment with open-plan interiors and convenient access to shops, dining and business districts.', featured: true, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-ibeju-growth-plots', title: 'Ibeju-Lekki Growth Plots', location: 'Ibeju-Lekki, Lagos', state: 'Lagos', type: 'plot', status: 'for-sale', price: 8500000, bedrooms: 0, bathrooms: 0, areaSqm: 648, image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=85', description: 'Residential land opportunity in an emerging corridor with access to major roads and local amenities.', featured: false, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-courtyard-villas', title: 'The Courtyard Villas', location: 'Magodo, Lagos', state: 'Lagos', type: 'house', status: 'for-sale', price: 185000000, bedrooms: 5, bathrooms: 6, parkingSpaces: 3, areaSqm: 480, image: 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85', description: 'Elegant five-bedroom villa featuring a private courtyard, spacious entertaining areas and a quiet neighbourhood setting.', featured: false, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-ilorin-commercial-hub', title: 'Ilorin Central Commercial Hub', location: 'Ilorin, Kwara', state: 'Kwara', type: 'commercial', status: 'rent', price: 4500000, priceLabel: 'per year', bedrooms: 0, bathrooms: 2, parkingSpaces: 4, areaSqm: 250, image: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85', description: 'Flexible commercial space suitable for offices or retail, positioned close to central transport links.', featured: false, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-coastal-breeze-apartments', title: 'Coastal Breeze Apartments', location: 'Victoria Island, Lagos', state: 'Lagos', type: 'flat', status: 'rent', price: 12000000, priceLabel: 'per year', bedrooms: 2, bathrooms: 2, parkingSpaces: 1, areaSqm: 145, image: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85', description: 'Bright two-bedroom apartment with secure access and quick connections to Victoria Island offices and amenities.', featured: true, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
  { listingId: 'demo-greenwood-family-estate', title: 'Greenwood Family Estate', location: 'Wuye, Abuja', state: 'FCT', type: 'house', status: 'for-sale', price: 95000000, bedrooms: 5, bathrooms: 5, parkingSpaces: 2, areaSqm: 410, image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85', description: 'A well-planned family home with five bedrooms, comfortable outdoor space and easy access to central Abuja.', featured: false, verified: true, verificationStatus: 'verified', listingStatus: 'available' },
];

async function getProperties(): Promise<Property[]> {
  const collection = await Properties();
  if (await collection.countDocuments() === 0) {
    await collection.insertMany(sampleProperties);
  }
  const docs = await collection.find().sort({ featured: -1 }).toArray();
  return docs
    .filter(isPublicListing)
    .map(({ _id, ...property }) => ({ ...property, _id: _id.toHexString() }));
}

export default async function PropertiesPage({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const filters = readPropertyFilters(searchParams);
  const { category, location, query } = filters;
  const hasFilters = Boolean(category || location || query);
  const categoryLabel = category ? propertyCategoryLabel(category) : undefined;
  const heading = category === 'house' ? 'Available Houses' : category === 'plot' ? 'Available Plots' : category === 'flat' ? 'Available Flats' : category === 'commercial' ? 'Available Commercial Properties' : 'Available Properties';
  let properties: Property[] = [];
  let locations: LocationOption[] = [];
  let loadError = false;
  try {
    const inventory = await getProperties();
    locations = propertyLocationOptions(inventory);
    properties = filterPublicProperties(inventory, filters);
  } catch (error) {
    console.error('Unable to load properties page', error);
    loadError = true;
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto min-h-[70vh] max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <Button asChild variant="ghost" className="mb-4 -ml-3 text-muted-foreground"><Link href="/"><ArrowLeft className="mr-2 h-4 w-4" />Back to home</Link></Button>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Find your next investment</p>
            <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{heading}</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">{categoryLabel ? `Explore available ${categoryLabel.toLowerCase()} listings across Nigeria.` : 'Explore houses, plots, flats and commercial properties across Nigeria.'}</p>

          </div>
          <p className="text-sm text-muted-foreground">{properties.length} {properties.length === 1 ? 'listing' : 'listings'}</p>
        </div>
        <form key={JSON.stringify(filters)} action="/properties" method="get" className="mb-8 grid items-end gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr_auto]">
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
            Search properties
            <Input type="search" name="q" defaultValue={query} maxLength={160} placeholder="Title, keyword or location" />
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
            Property type
            <select name="category" defaultValue={category ?? ''} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="">All types</option>
              {PROPERTY_CATEGORIES.map(type => <option key={type} value={type}>{propertyCategoryLabel(type)}</option>)}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
            Location
            <select name="location" defaultValue={location} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="">All locations</option>
              {location && !locations.some(option => option.value === location) && <option value={location}>Selected location (no longer listed)</option>}
              <optgroup label="States">{locations.filter(option => option.kind === 'state').map(option => <option key={option.value} value={option.value}>{option.label} — all areas</option>)}</optgroup>
              <optgroup label="Areas">{locations.filter(option => option.kind === 'area').map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</optgroup>
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit"><Search className="mr-2 h-4 w-4" />Search</Button>
            {hasFilters && <Button asChild variant="ghost"><Link href="/properties">Clear filters</Link></Button>}
          </div>
        </form>
        {loadError ? (
          <div role="alert" className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"><h2 className="font-display text-2xl font-semibold">Properties are temporarily unavailable</h2><p className="mt-2 text-muted-foreground">Please try again shortly.</p></div>
        ) : properties.length ? (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{properties.map((property) => <PropertyCard key={property.listingId || property._id} property={property} />)}</div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"><h2 className="font-display text-2xl font-semibold">{hasFilters ? 'No properties match your filters' : 'No listings yet'}</h2><p className="mt-2 text-muted-foreground">{hasFilters ? 'Try another keyword, category or location.' : 'Please check back soon or contact our team for available properties.'}</p><Button asChild className="mt-6 rounded-full"><Link href="/#contact">Talk to an advisor</Link></Button></div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
