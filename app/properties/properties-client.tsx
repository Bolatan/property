'use client';

import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import SiteHeader from '@/components/site-header';
import SiteFooter from '@/components/site-footer';
import PropertyCard from '@/components/property-card';
import { useReveal } from '@/hooks/use-reveal';
import { PROPERTY_CATEGORIES, normalizePropertyType, propertyCategoryLabel, type Property } from '@/lib/property-types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function PropertiesClient({ properties }: { properties: Property[] }) {
  useReveal();
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState('all');
  const [visible, setVisible] = useState(6);

  const states = useMemo(
    () => Array.from(new Set(properties.map((p) => p.state))).sort(),
    [properties]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return properties.filter((p) => {
      if (
        q &&
        !`${p.title} ${p.location} ${p.description}`.toLowerCase().includes(q)
      )
        return false;
      if (stateFilter !== 'all' && p.state !== stateFilter) return false;
      if (typeFilter !== 'all' && normalizePropertyType(p.type) !== typeFilter) return false;
      if (maxPrice !== 'all' && p.price > Number(maxPrice)) return false;
      return true;
    });
  }, [properties, query, stateFilter, typeFilter, maxPrice]);

  const reset = () => {
    setQuery('');
    setStateFilter('all');
    setTypeFilter('all');
    setMaxPrice('all');
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <section className="oik-dark-surface bg-primary pb-16 pt-32 text-primary-foreground">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">
            Find your favourite home
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">
            Explore our listings
          </h1>
          <p className="mt-4 max-w-2xl text-primary-foreground/70">
            A great platform to buy, sell and rent properties — filter by
            budget, location and must-have features.
          </p>
        </div>
      </section>

      <section className="sticky top-16 z-30 border-b border-border bg-background/95 py-4 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 sm:px-6 lg:px-8">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, area or keyword…"
              className="rounded-full pl-9"
            />
          </div>
          <Select value={stateFilter} onValueChange={setStateFilter}>
            <SelectTrigger className="w-[150px] rounded-full">
              <SelectValue placeholder="State" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All states</SelectItem>
              {states.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[150px] rounded-full">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {PROPERTY_CATEGORIES.map(category => <SelectItem key={category} value={category}>{propertyCategoryLabel(category)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={maxPrice} onValueChange={setMaxPrice}>
            <SelectTrigger className="w-[170px] rounded-full">
              <SelectValue placeholder="Budget" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any budget</SelectItem>
              <SelectItem value="10000000">Under ₦10m</SelectItem>
              <SelectItem value="50000000">Under ₦50m</SelectItem>
              <SelectItem value="100000000">Under ₦100m</SelectItem>
              <SelectItem value="200000000">Under ₦200m</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            onClick={reset}
            className="rounded-full text-muted-foreground"
          >
            <SlidersHorizontal className="mr-2 h-4 w-4" /> Reset
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="mb-8 text-sm text-muted-foreground">
          Showing {Math.min(visible, filtered.length)} of {filtered.length} properties
        </p>
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-16 text-center">
            <p className="font-display text-2xl font-semibold">No properties match your filters</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Try widening your budget or clearing the search.
            </p>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, visible).map((p) => (
              <div key={p._id} className="animate-fade-up">
                <PropertyCard property={p} />
              </div>
            ))}
          </div>
        )}
        {visible < filtered.length && (
          <div className="mt-12 text-center">
            <Button
              size="lg"
              variant="outline"
              onClick={() => setVisible((v) => v + 6)}
              className="rounded-full border-primary px-10 text-primary hover:bg-primary hover:text-primary-foreground"
            >
              Load more
            </Button>
          </div>
        )}
      </section>

      <SiteFooter />
    </div>
  );
}
