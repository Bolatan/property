import { unstable_cache } from 'next/cache';
import { ObjectId, type WithId } from 'mongodb';
import { Properties, type PropertyDoc } from './models';
import { categoryLocationOptions, isPublicListing } from './property-discovery';
import type { Property } from './property-types';
import { PROPERTY_CACHE_TAG, PROPERTY_PAGE_SIZE, PUBLIC_CACHE } from './public-cache-policy';

import { publicListingFilter } from './property-public-query';
const ordered = { featured: -1, _id: 1 } as const;
const scopeProjection = { title: 1, location: 1, state: 1, lga: 1, type: 1, status: 1, listingStatus: 1, 'variants.availabilityStatus': 1 } as const;
// Public card display only; never cache CRM metadata, owner/agent IDs, media list or entire gallery.
const cardProjection = { title: 1, listingId: 1, location: 1, state: 1, lga: 1, type: 1, status: 1, listingStatus: 1, price: 1, priceLabel: 1, bedrooms: 1, bathrooms: 1, image: 1, images: { $slice: 1 }, description: 1, featured: 1, variants: 1 } as const;

function toPublic(row: WithId<PropertyDoc>): Property {
  const { _id, ...rest } = row;
  return { ...rest, _id: _id.toHexString() };
}

export type HomeLocation = Pick<Property, '_id' | 'state' | 'location' | 'image' | 'price'>;

export const getHomeListings = unstable_cache(async () => {
  const collection = await Properties();
  const [featured, locations] = await Promise.all([
    collection.find({ ...publicListingFilter, featured: true }, { projection: cardProjection }).sort(ordered).limit(6).toArray(),
    collection.aggregate<Omit<HomeLocation, '_id'> & { _id: ObjectId }>([
      { $match: publicListingFilter },
      { $sort: ordered },
      { $group: { _id: '$state', property: { $first: { _id: '$_id', state: '$state', location: '$location', image: '$image', price: '$price', featured: '$featured' } } } },
      { $replaceRoot: { newRoot: '$property' } },
      { $sort: ordered },
      { $limit: 3 },
      { $project: { featured: 0 } },
    ]).toArray(),
  ]);
  return { featured: featured.filter(isPublicListing).map(toPublic), locations: locations.map(({ _id, ...row }) => ({ ...row, _id: _id.toHexString() })) };
}, ['home-listings-v1'], { revalidate: PUBLIC_CACHE.home, tags: [PROPERTY_CACHE_TAG] });

// One shared, projected search index, independent of arbitrary search strings.
// This preserves exact legacy state/LGA/area matching and autocomplete semantics.
export const getCatalogueIndex = unstable_cache(async () => {
  const rows = await (await Properties()).find(publicListingFilter, { projection: { ...scopeProjection, description: 1 } }).sort(ordered).toArray();
  return rows.filter(isPublicListing).map(toPublic);
}, ['public-catalogue-index-v1'], { revalidate: PUBLIC_CACHE.catalogue, tags: [PROPERTY_CACHE_TAG] });

const getCards = unstable_cache(async (ids: string[]) => {
  if (!ids.length) return [];
  const rows = await (await Properties()).find({ ...publicListingFilter, _id: { $in: ids.map(id => new ObjectId(id)) } }, { projection: cardProjection }).toArray();
  const byId = new Map(rows.filter(isPublicListing).map(row => [row._id.toHexString(), toPublic(row)]));
  return ids.flatMap(id => byId.has(id) ? [byId.get(id)!] : []);
}, ['public-catalogue-cards-v1'], { revalidate: PUBLIC_CACHE.catalogue, tags: [PROPERTY_CACHE_TAG] });

export async function getCatalogueCards(ids: string[]) {
  return ids.length ? getCards(ids.slice(0, PROPERTY_PAGE_SIZE)) : [];
}

export const getPublicLocations = unstable_cache(async () => {
  const { title: _title, ...locationProjection } = scopeProjection;
  const rows = await (await Properties()).find(publicListingFilter, { projection: { ...locationProjection, _id: 0 } }).toArray();
  return categoryLocationOptions(rows);
}, ['public-locations-v1'], { revalidate: PUBLIC_CACHE.locations, tags: [PROPERTY_CACHE_TAG] });
