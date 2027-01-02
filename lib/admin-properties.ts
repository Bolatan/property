import { randomUUID } from 'crypto';
import { PROPERTY_CSV_PLACEHOLDER, PROPERTY_UPLOAD_PLACEHOLDER } from './property-upload-placeholder';
import type { PropertyDoc } from './models';

import { normalizePropertyType } from './property-types';
import { canonicalLga } from './nigeria-lgas';
const transactionTypes = ['for-sale', 'rent', 'lease'] as const;
const listingStatuses = ['draft', 'pending', 'available', 'sold', 'rented', 'withdrawn', 'suspended'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeMediaPath(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 1000) return false;
  const input = value.trim();
  if (input.startsWith('/') && !input.startsWith('//')) return true;
  try {
    return new URL(input).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Narrow, idempotent featured update: reject all other listing attributes. */
export function parseFeaturedUpdate(value: unknown): { featured: boolean } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const fields = value as Record<string, unknown>;
  return Object.keys(fields).length === 1 && Object.hasOwn(fields, 'featured') && typeof fields.featured === 'boolean'
    ? { featured: fields.featured }
    : null;
}

export function validateAdminProperty(value: unknown, options: { allowMissingImage?: boolean } = {}): { property?: PropertyDoc; error?: string } {
  if (!isPlainObject(value)) return { error: 'Property details are required.' };
  const requiredText = ['title', 'location', 'state', 'description'];
  if (requiredText.some((key) => typeof value[key] !== 'string' || !String(value[key]).trim())) {
    return { error: 'Title, location, state, and description are required.' };
  }
  if (String(value.title).length > 160 || String(value.location).length > 160 || String(value.state).length > 80 || String(value.description).length > 4000) {
    return { error: 'One or more text fields exceed the allowed length.' };
  }
  const rawLga = value.lga;
  const lga = rawLga === undefined ? undefined : rawLga === null || rawLga === '' ? null : canonicalLga(value.state, rawLga);
  if (rawLga !== undefined && lga === undefined) return { error: 'Choose an LGA belonging to the selected state.' };
  const type = normalizePropertyType(value.type);
  if (!type) return { error: 'Choose a valid property category: House, Plot, Flat or Commercial.' };
  if (!transactionTypes.includes(value.status as (typeof transactionTypes)[number])) return { error: 'Choose a valid transaction type.' };
  if (!listingStatuses.includes(value.listingStatus as (typeof listingStatuses)[number])) return { error: 'Choose a valid listing status.' };
  if (typeof value.price !== 'number' || !Number.isFinite(value.price) || value.price <= 0 || value.price > 1_000_000_000_000) return { error: 'Enter a valid price.' };
  const areaSqm = value.areaSqm;
  const missingArea = areaSqm === undefined || areaSqm === null || (typeof areaSqm === 'string' && !areaSqm.trim());
  if (!missingArea &&
      (typeof areaSqm !== 'number' || !Number.isFinite(areaSqm) || areaSqm <= 0 || areaSqm > 10_000_000)) return { error: 'Enter a valid property area.' };
  for (const key of ['bedrooms', 'bathrooms', 'parkingSpaces']) {
    const number = value[key] === undefined ? 0 : value[key];
    if (typeof number !== 'number' || !Number.isInteger(number) || number < 0 || number > 1000) return { error: `Enter a valid ${key}.` };
  }
  const bqRooms = value.bqRooms;
  if (bqRooms !== undefined && bqRooms !== null && (typeof bqRooms !== 'number' || !Number.isInteger(bqRooms) || bqRooms < 0 || bqRooms > 1000)) {
    return { error: 'Boys’ Quarters (BQ) must be a whole number from 0 to 1000, or left blank.' };
  }
  const missingImage = value.image === undefined || value.image === null || (typeof value.image === 'string' && !value.image.trim());
  const image = options.allowMissingImage && missingImage ? PROPERTY_CSV_PLACEHOLDER : value.image;
  if (!safeMediaPath(image)) return { error: 'Use an HTTPS image URL or a site-relative image path.' };
  // The temporary device-upload sentinel remains restricted to unpublished drafts.
  // The CSV placeholder is an ordinary public image, not a temporary upload record.
  if (image.trim() === PROPERTY_UPLOAD_PLACEHOLDER && value.listingStatus !== 'draft') return { error: 'Choose a real cover image before publishing this draft.' };
  const images = value.images === undefined ? [] : value.images;
  if (!Array.isArray(images) || images.length > 12 || images.some((image) => !safeMediaPath(image))) return { error: 'Gallery images must be HTTPS URLs or site-relative image paths (up to 12).' };
  if (typeof value.featured !== 'boolean') return { error: 'Choose whether this listing is featured.' };
  if (value.priceLabel !== undefined && (typeof value.priceLabel !== 'string' || value.priceLabel.length > 40)) return { error: 'Price label must be 40 characters or fewer.' };
  // Legacy MongoDB records may store an absent optional tour as null.
  // Omitted means "leave unchanged"; explicit null/blank means "remove".
  const rawTour = value.virtualTourUrl;
  if (rawTour !== undefined && rawTour !== null && typeof rawTour !== 'string') return { error: 'Use an HTTPS URL or site-relative path for the virtual tour.' };
  const virtualTourUrl = rawTour === undefined ? undefined : typeof rawTour === 'string' ? rawTour.trim() : '';
  if (virtualTourUrl && !safeMediaPath(virtualTourUrl)) return { error: 'Use an HTTPS URL or site-relative path for the virtual tour.' };

  return {
    property: {
      listingId: typeof value.listingId === 'string' && value.listingId.length <= 100 ? value.listingId : randomUUID(),
      title: String(value.title).trim(),
      location: String(value.location).trim(),
      state: String(value.state).trim(),
      ...(lga !== undefined ? { lga } : {}),
      type,
      status: value.status as PropertyDoc['status'],
      listingStatus: value.listingStatus as PropertyDoc['listingStatus'],
      price: value.price,
      priceLabel: typeof value.priceLabel === 'string' ? value.priceLabel.trim() : undefined,
      bedrooms: value.bedrooms === undefined ? 0 : value.bedrooms as number,
      ...(bqRooms !== undefined ? { bqRooms: bqRooms as number | null } : {}),
      bathrooms: value.bathrooms === undefined ? 0 : value.bathrooms as number,
      parkingSpaces: value.parkingSpaces === undefined ? 0 : value.parkingSpaces as number,
      ...(typeof areaSqm === 'number' ? { areaSqm } : {}),
      image: image.trim(),
      images: images as string[],
      ...(virtualTourUrl !== undefined ? { virtualTourUrl } : {}),
      description: String(value.description).trim(),
      featured: value.featured,
      verified: true,
      verificationStatus: 'verified',
    },
  };
}
