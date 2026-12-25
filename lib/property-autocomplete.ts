import { isPublicListing, matchesPublicPropertyScope, type LocationListing, type PropertyFilters } from './property-discovery';
import { listingLga } from './nigeria-lgas';

export type PropertySuggestionListing = LocationListing & { title: string };
export type PropertySuggestion = { value: string; kind: 'Property' | 'Location' | 'State' | 'LGA' };
export const MAX_PROPERTY_SUGGESTIONS = 8;

const clean = (value: unknown): string => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
const normalize = (value: unknown): string => clean(value).toLowerCase();

// Only send the fields needed for suggestions; descriptions, IDs, owner details
// and other listing metadata never enter the autocomplete payload.
export function buildPropertySuggestionIndex(rows: readonly PropertySuggestionListing[]): PropertySuggestionListing[] {
  return rows.filter(isPublicListing).map(row => ({
    title: row.title, location: row.location, state: row.state, lga: row.lga,
    type: row.type, status: row.status, listingStatus: row.listingStatus,
  }));
}

export function getPropertySuggestions(rows: readonly PropertySuggestionListing[], query: string, filters: PropertyFilters): PropertySuggestion[] {
  const q = normalize(query).slice(0, 160);
  if (q.length < 2) return [];
  const terms = q.split(' ');
  const candidates = new Map<string, PropertySuggestion & { score: number }>();
  function add(value: unknown, kind: PropertySuggestion['kind']) {
    const label = clean(value), key = normalize(label);
    if (!key || label.length > 160 || !terms.every(term => key.includes(term))) return;
    const score = key === q ? 0 : key.startsWith(q) ? 1 : key.includes(q) ? 2 : 3;
    const prior = candidates.get(key);
    if (!prior || score < prior.score) candidates.set(key, { value: label, kind, score });
  }
  for (const row of rows) {
    if (!matchesPublicPropertyScope(row, filters)) continue;
    add(row.title, 'Property');
    add(row.location, 'Location');
    add(row.state, 'State');
    add(listingLga(row), 'LGA');
  }
  return Array.from(candidates.values())
    .sort((a,b) => a.score - b.score || a.value.localeCompare(b.value, 'en', { sensitivity: 'base' }))
    .slice(0, MAX_PROPERTY_SUGGESTIONS)
    .map(({ value, kind }) => ({ value, kind }));
}
