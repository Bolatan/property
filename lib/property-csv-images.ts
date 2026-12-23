import { validateAdminProperty } from './admin-properties';
import { PROPERTY_UPLOAD_PLACEHOLDER } from './property-upload-placeholder';
import type { PropertyDoc } from './models';

export function validateCsvProperty(input: Record<string, unknown>) {
  const values = { ...input };
  delete values.listingId;
  delete values._id;
  // Only a genuinely omitted/blank cover is optional. Invalid non-empty
  // values must still be rejected, and a blank cover must not be an update.
  if (values.image === null || values.image === undefined || (typeof values.image === 'string' && !values.image.trim())) delete values.image;
  const supplied = Object.keys(values).filter(key => values[key] !== undefined && values[key] !== null && values[key] !== '');
  const validation = validateAdminProperty({ listingStatus: 'available', featured: false, ...values }, { allowMissingImage: true });
  return { supplied, ...validation };
}

export function csvNewProperty(property: PropertyDoc, supplied: string[]): PropertyDoc {
  if (supplied.includes('image')) return property;
  const cover = property.images?.find(image => image.trim() !== PROPERTY_UPLOAD_PLACEHOLDER);
  return cover
    ? { ...property, image: cover.trim() }
    : { ...property, image: PROPERTY_UPLOAD_PLACEHOLDER, listingStatus: 'draft' };
}

export function csvImageWarning(property: PropertyDoc, supplied: string[], existing?: { image?: string; listingStatus?: PropertyDoc['listingStatus'] }): string | undefined {
  if (supplied.includes('image')) return;
  if (existing) {
    return existing.listingStatus === 'draft' && (!existing.image || existing.image === PROPERTY_UPLOAD_PLACEHOLDER)
      ? 'Cover omitted; existing image retained. Add a real cover before publishing this draft.'
      : 'Cover omitted; existing cover image is retained if updated.';
  }
  return csvNewProperty(property, supplied).image === PROPERTY_UPLOAD_PLACEHOLDER
    ? 'No cover image supplied; this new listing will be saved as a draft until a cover is added.'
    : 'No cover image supplied; the first gallery image will be used as the cover for this new listing.';
}

export function canPublishCsvUpdate(previous: { image?: string; listingStatus?: PropertyDoc['listingStatus'] }, fields: Partial<PropertyDoc>): boolean {
  if (previous.listingStatus !== 'draft' || !fields.listingStatus || fields.listingStatus === 'draft') return true;
  const image = fields.image ?? previous.image;
  return Boolean(image?.trim() && image.trim() !== PROPERTY_UPLOAD_PLACEHOLDER);
}
