import { PROPERTY_CATEGORIES, normalizePropertyType, propertyCategoryLabel, type Property, type PropertyCategory } from './property-types';

import { availableOptionIndices } from './property-variants';
import { canonicalState, canonicalLga, listingLga } from './nigeria-lgas';

type LocationFields = Pick<Property, 'location' | 'state' | 'lga'>;
type AvailabilityFields = Pick<Property, 'status' | 'listingStatus' | 'variants'>;
export type LocationListing = LocationFields & AvailabilityFields & Pick<Property, 'type'>;
type SearchListing = LocationListing & Pick<Property, 'title' | 'description'>;
export type LocationOption = { value: string; label: string; kind: 'state' | 'area' };
export type CategoryLocations = Record<PropertyCategory, LocationOption[]>;
export type PropertyFilters = { category?: PropertyCategory; location: string; query: string; state?: string; lga?: string };

const clean = (value: unknown) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
const normalize = (value: unknown) => clean(value).toLowerCase();
const stateKey = (state: string) => 'state:' + normalize(state);
const areaKey = (location: string, state: string) => 'area:' + JSON.stringify([normalize(location), normalize(state)]);

// Preserve the existing public catalogue visibility rule in both consumers.
export function isPublicListing(row: AvailabilityFields): boolean {
  return row.status !== 'sold' && (!row.listingStatus || row.listingStatus === 'available') && (!row.variants?.length || availableOptionIndices(row).length > 0);
}

function optionsFor(row: LocationFields): LocationOption[] {
  const location = clean(row.location), state = clean(row.state);
  const options: LocationOption[] = [];
  if (state) options.push({ value: stateKey(state), label: state, kind: 'state' });
  if (location && normalize(location) !== normalize(state)) {
    const suffix = normalize(location).endsWith(', ' + normalize(state)) || normalize(location).endsWith(' ' + normalize(state));
    options.push({ value: areaKey(location, state), label: state && !suffix ? location + ', ' + state : location, kind: 'area' });
  }
  return options;
}

export function propertyLocationOptions(rows: LocationListing[], category?: PropertyCategory): LocationOption[] {
  const options = new Map<string, LocationOption>();
  for (const row of rows) {
    if (!isPublicListing(row) || (category && normalizePropertyType(row.type) !== category)) continue;
    for (const option of optionsFor(row)) if (!options.has(option.value)) options.set(option.value, option);
  }
  return Array.from(options.values()).sort((a,b) => a.kind === b.kind ? a.label.localeCompare(b.label) : a.kind === 'state' ? -1 : 1);
}

export function categoryLocationOptions(rows: LocationListing[]): CategoryLocations {
  return Object.fromEntries(PROPERTY_CATEGORIES.map(category => [category, propertyLocationOptions(rows, category)])) as CategoryLocations;
}

export function readPropertyFilters(params: Record<string, string | string[] | undefined> = {}): PropertyFilters {
  const location = clean(params.location).slice(0, 600);
  let state = canonicalState(params.state);
  if (!state && location.startsWith('state:')) state = canonicalState(location.slice(6));
  if (!state && location.startsWith('area:')) {
    try { const parts = JSON.parse(location.slice(5)); if (Array.isArray(parts)) state = canonicalState(parts[1]); } catch {}
  }
  const lga = state ? canonicalLga(state, params.lga) : undefined;
  return { category: normalizePropertyType(params.category), location, query: clean(params.q).slice(0, 160), state, lga };

}

export function filteredPropertyHref(category: PropertyCategory, location: string): string {
  return '/properties?' + new URLSearchParams({ category, location }).toString();
}

export function matchesPublicPropertyScope(row: LocationListing, filters: PropertyFilters): boolean {
  if (!isPublicListing(row)) return false;
  if (filters.category && normalizePropertyType(row.type) !== filters.category) return false;
  if (filters.state && canonicalState(row.state) !== filters.state) return false;
  if (filters.lga && listingLga(row) !== filters.lga) return false;
  if (filters.location && !optionsFor(row).some(option => option.value === filters.location)) return false;
  return true;
}

export function filterPublicProperties<T extends SearchListing>(rows: T[], filters: PropertyFilters): T[] {
  const terms = normalize(filters.query).split(' ').filter(Boolean);
  return rows.filter(row => {
    if (!matchesPublicPropertyScope(row, filters)) return false;
    const text = normalize([row.title, row.description, row.location, row.state, listingLga(row), row.type, propertyCategoryLabel(row.type)].join(' '));
    return terms.every(term => text.includes(term));
  });
}
