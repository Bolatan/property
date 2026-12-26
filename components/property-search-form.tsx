'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import StateLgaFields from '@/components/state-lga-fields';
import PropertySearchAutocomplete from '@/components/property-search-autocomplete';
import { PROPERTY_CATEGORIES, normalizePropertyType, propertyCategoryLabel } from '@/lib/property-types';
import type { PropertyFilters } from '@/lib/property-discovery';
import type { PropertySuggestionListing } from '@/lib/property-autocomplete';

export default function PropertySearchForm({ filters, listings, hasFilters }: {
  filters: PropertyFilters;
  listings: PropertySuggestionListing[];
  hasFilters: boolean;
}) {
  const [category, setCategory] = useState(filters.category ?? '');
  const [location, setLocation] = useState({ state: filters.state ?? '', lga: filters.lga ?? '' });
  // Submitting this form replaces a navigation-only area filter with the
  // chosen state/LGA, just as the original server-rendered form did.
  const scope = useMemo<PropertyFilters>(() => ({
    category: normalizePropertyType(category), state: location.state || undefined,
    lga: location.lga || undefined, location: '', query: '',
  }), [category, location]);
  return (
    <form action="/properties" method="get" className="mb-8 grid items-end gap-3 rounded-2xl border border-border bg-brand-surface p-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]">
      <PropertySearchAutocomplete listings={listings} filters={scope} initialQuery={filters.query} />
      <label className="flex min-w-0 flex-col gap-2 text-sm font-medium">
        Property type
        <select name="category" value={category} onChange={event => setCategory(normalizePropertyType(event.target.value) ?? '')} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">All types</option>
          {PROPERTY_CATEGORIES.map(type => <option key={type} value={type}>{propertyCategoryLabel(type)}</option>)}
        </select>
      </label>
      <StateLgaFields initialState={filters.state ?? ''} initialLga={filters.lga ?? ''} onSelectionChange={(state, lga) => setLocation({state, lga})} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit"><Search className="mr-2 h-4 w-4" />Search</Button>
        {hasFilters && <Button asChild variant="ghost"><Link href="/properties">Clear filters</Link></Button>}
      </div>
    </form>
  );
}
