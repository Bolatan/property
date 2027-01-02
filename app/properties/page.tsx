import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import { Button } from '@/components/ui/button';
import { getCatalogueIndex, getCatalogueCards } from '@/lib/public-properties';
import { cataloguePage, readCataloguePage } from '@/lib/public-cache-policy';
import { propertyCategoryLabel, type Property } from '@/lib/property-types';
import { filterPublicProperties, propertyLocationOptions, readPropertyFilters, type LocationOption } from '@/lib/property-discovery';
import PropertySearchForm from '@/components/property-search-form';
import { buildPropertySuggestionIndex, type PropertySuggestionListing } from '@/lib/property-autocomplete';

// Query strings are rendered dynamically; the underlying public data is cached.
export const dynamic = 'force-dynamic';

export default async function PropertiesPage({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const filters = readPropertyFilters(searchParams);
  const { category, location, query, state, lga } = filters;
  const hasFilters = Boolean(category || location || query || state || lga);
  const categoryLabel = category ? propertyCategoryLabel(category) : undefined;
  const heading = category === 'house' ? 'Available Houses' : category === 'plot' ? 'Available Plots' : category === 'flat' ? 'Available Flats' : category === 'commercial' ? 'Available Commercial Properties' : 'Available Properties';
  let properties: Property[] = [];
  let locations: LocationOption[] = [];
  let suggestions: PropertySuggestionListing[] = [];
  let loadError = false;
  let page = 1, pages = 1, total = 0;
  const requestedPage = readCataloguePage(searchParams?.page);
  try {
    const inventory = await getCatalogueIndex();
    locations = propertyLocationOptions(inventory);
    suggestions = buildPropertySuggestionIndex(inventory);
    const result = cataloguePage(filterPublicProperties(inventory, filters), requestedPage);
    ({ page, pages, total } = result);
    properties = await getCatalogueCards(result.rows.map(row => row._id));
  } catch (error) {
    console.error('Unable to load properties page', error);
    loadError = true;
  }

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (location) params.set('location', location);
    if (query) params.set('q', query);
    if (state) params.set('state', state);
    if (lga) params.set('lga', lga);
    if (target > 1) params.set('page', String(target));
    const qs = params.toString();
    return '/properties' + (qs ? '?' + qs : '');
  };

  return (
    <div className="min-h-screen bg-brand-surface/50">
      <SiteHeader />
      <main className="mx-auto min-h-[70vh] max-w-7xl px-4 pb-20 pt-28 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <Button asChild variant="ghost" className="mb-4 -ml-3 text-muted-foreground"><Link href="/"><ArrowLeft className="mr-2 h-4 w-4" />Back to home</Link></Button>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Find your next investment</p>
            <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">{heading}</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">{categoryLabel ? `Explore available ${categoryLabel.toLowerCase()} listings across Nigeria.` : 'Explore houses, plots, flats and commercial properties across Nigeria.'}</p>

          </div>
          <p className="text-sm text-muted-foreground">{total} {total === 1 ? 'listing' : 'listings'}</p>
        </div>
        <PropertySearchForm key={JSON.stringify(filters)} filters={filters} listings={suggestions} hasFilters={hasFilters} />
        {location.startsWith('area:') && <p className="mb-4 text-sm text-muted-foreground">Showing the selected navigation area: {locations.find(option => option.value === location)?.label ?? 'No longer listed'}. Search again to replace the area with State/LGA filters.</p>}
        {loadError ? (
          <div role="alert" className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"><h2 className="font-display text-2xl font-semibold">Properties are temporarily unavailable</h2><p className="mt-2 text-muted-foreground">Please try again shortly.</p></div>
        ) : properties.length ? (
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{properties.map((property) => <PropertyCard key={property.listingId || property._id} property={property} />)}</div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center"><h2 className="font-display text-2xl font-semibold">{hasFilters ? 'No properties match your filters' : 'No listings yet'}</h2><p className="mt-2 text-muted-foreground">{hasFilters ? 'Try another keyword, category or location.' : 'Please check back soon or contact our team for available properties.'}</p><Button asChild className="mt-6 rounded-full"><Link href="/#contact">Talk to an advisor</Link></Button></div>
        )}
        {!loadError && pages > 1 && <nav aria-label="Property catalogue pagination" className="mt-10 flex flex-wrap items-center justify-center gap-4">
          {page > 1 && <Button asChild variant="outline"><Link href={pageHref(page - 1)} prefetch={false}>Previous</Link></Button>}
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          {page < pages && <Button asChild variant="outline"><Link href={pageHref(page + 1)} prefetch={false}>Next</Link></Button>}
        </nav>}
      </main>
      <SiteFooter />
    </div>
  );
}
