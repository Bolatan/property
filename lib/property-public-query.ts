import type { Filter } from 'mongodb';
import type { PropertyDoc } from './models';
import type { Property } from './property-types';

// Exact public visibility for existing lifecycle data and variable options.
// Missing/empty listingStatus and legacy options without status remain readable.
const legacyVisibilityFilter: Filter<Omit<PropertyDoc, 'listingStatus' | 'variants'> & { listingStatus?: Property['listingStatus'] | '' | null; variants?: Property['variants'] | null }> = {
  status: { $ne: 'sold' },
  $and: [
    { listingStatus: { $in: ['available', null, ''] } },
    { $or: [{ variants: { $exists: false } }, { variants: null }, { variants: { $size: 0 } }, { variants: { $elemMatch: { availabilityStatus: { $ne: 'not available' } } } }] },
  ],
};
export const publicListingFilter = legacyVisibilityFilter as Filter<PropertyDoc>;
