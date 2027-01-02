import { normalizePropertyType, type Property } from './property-types';

export type FeaturedFilter = 'all' | 'featured' | 'not-featured';
type InventoryListing = Pick<Property, 'title' | 'location' | 'state' | 'listingId' | 'type' | 'listingStatus'> & { featured?: boolean };

export function filterAdminProperties<T extends InventoryListing>(
  properties: T[],
  filters: { query: string; status: string; category: string; featured: FeaturedFilter },
): T[] {
  const query = filters.query.trim().toLowerCase();
  return properties.filter(property => {
    const matchesQuery = !query || `${property.title} ${property.location} ${property.state} ${property.listingId || ''}`.toLowerCase().includes(query);
    const matchesStatus = filters.status === 'all' || (property.listingStatus || 'pending') === filters.status;
    const matchesCategory = filters.category === 'all' || normalizePropertyType(property.type) === filters.category;
    // Legacy listings without a featured field are treated as not featured.
    const matchesFeatured = filters.featured === 'all' || (filters.featured === 'featured' ? property.featured === true : property.featured !== true);
    return matchesQuery && matchesStatus && matchesCategory && matchesFeatured;
  });
}
