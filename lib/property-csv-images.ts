import { validateAdminProperty } from './admin-properties';
import { PROPERTY_CSV_PLACEHOLDER, PROPERTY_UPLOAD_PLACEHOLDER, isPropertyPlaceholder } from './property-upload-placeholder';
import type { PropertyDoc } from './models';
import type { PropertyVariant } from './property-types';
import { isVariantField, MAX_PROPERTY_VARIANTS, normalizeOptionAvailability } from './property-variants';

export function validateCsvProperty(input: Record<string, unknown>) {
  const values = { ...input };
  delete values.listingId;
  delete values._id;
  const variants = values.variants;
  delete values.variants;
  // Only a genuinely omitted/blank cover is optional. Invalid non-empty
  // values must still be rejected, and a blank cover must not be an update.
  if (values.image === null || values.image === undefined || (typeof values.image === 'string' && !values.image.trim())) delete values.image;
  // A blank or omitted area is not an update and is not stored as zero.
  if (values.areaSqm === null || values.areaSqm === undefined || (typeof values.areaSqm === 'string' && !values.areaSqm.trim())) delete values.areaSqm;
  // The binary CSV column is a shorthand for the existing listing lifecycle.
  // Never store it as a second, potentially conflicting availability field.
  const rawAvailability = values.availabilityStatus;
  delete values.availabilityStatus;
  if (values.listingStatus == null || (typeof values.listingStatus === 'string' && !values.listingStatus.trim())) delete values.listingStatus;
  const scalarSupplied = rawAvailability != null && !(typeof rawAvailability === 'string' && !rawAvailability.trim());
  const optionSupplied = Array.isArray(variants) && variants.some(option => option && typeof option === 'object' && Object.hasOwn(option, 'availabilityStatus'));
  const explicitListingStatus = Object.hasOwn(values, 'listingStatus');
  let availability = scalarSupplied ? normalizeOptionAvailability(rawAvailability) : undefined;
  if (scalarSupplied && !availability) return { supplied: [], error: 'Availability status must be available or not available.' };
  if (optionSupplied) {
    if (scalarSupplied) return { supplied: [], error: 'Supply either shared availability or individual option availability, not both.' };
    const statuses = (variants as Record<string, unknown>[]).map(option => normalizeOptionAvailability(option?.availabilityStatus));
    if (statuses.some(status => !status)) return { supplied: [], error: 'Every option availability status must be available or not available.' };
    availability = statuses.includes('available') ? 'available' : 'not available';
  }
  if (availability) {
    if (explicitListingStatus && (values.listingStatus === 'available') !== (availability === 'available')) {
      return { supplied: [], error: 'Availability status and listingStatus conflict. Use matching values or leave listingStatus blank.' };
    }
    if (!explicitListingStatus) values.listingStatus = availability === 'available' ? 'available' : 'withdrawn';
  }
  const supplied = Object.keys(values).filter(key => values[key] !== undefined && values[key] !== null && values[key] !== '');
  // This field marker replaces old individual availability on scalar updates.
  if (availability) supplied.push('availabilityStatus');
  // Preserve a specific nonpublic lifecycle on binary not-available updates.
  if (availability && !explicitListingStatus) supplied.push('binaryAvailability');
  const validation = validateAdminProperty({ listingStatus: 'available', featured: false, ...values }, { allowMissingImage: true });
  if (!validation.property || variants === undefined) return { supplied, ...validation };
  if (!Array.isArray(variants) || variants.length < 2 || variants.length > MAX_PROPERTY_VARIANTS) {
    return { supplied, error: `A variable property needs 2–${MAX_PROPERTY_VARIANTS} options.` };
  }
  const normalized: PropertyVariant[] = [];
  let keys: string[] | undefined;
  for (let index = 0; index < variants.length; index++) {
    const option = variants[index];
    if (!option || typeof option !== 'object' || Array.isArray(option)) return { supplied, error: `Option ${index + 1} is invalid.` };
    const optionKeys = Object.keys(option).sort();
    if (!optionKeys.length || optionKeys.some(key => !isVariantField(key) || option[key] == null || (typeof option[key] === 'string' && !option[key].trim())) ||
        (keys && keys.join(',') !== optionKeys.join(','))) {
      return { supplied, error: 'Each option must specify the same supported variable attributes with non-blank values.' };
    }
    keys = optionKeys;
    const result = validateAdminProperty({ listingStatus: 'available', featured: false, ...values, ...option }, { allowMissingImage: true });
    if (!result.property) return { supplied, error: `Option ${index + 1}: ${result.error}` };
    normalized.push(Object.fromEntries(optionKeys.map(key => [key, key === 'availabilityStatus' ? normalizeOptionAvailability(option[key]) : result.property![key as keyof PropertyDoc]])) as PropertyVariant);
  }
  const { availabilityStatus: _optionAvailability, ...firstAttributes } = normalized[0];
  return { supplied: Array.from(new Set([...supplied, ...keys!, 'variants'])), property: { ...validation.property, ...firstAttributes, variants: normalized } };
}

export function csvNewProperty(property: PropertyDoc, supplied: string[]): PropertyDoc {
  if (supplied.includes('image')) return property;
  const cover = property.images?.find(image => !isPropertyPlaceholder(image));
  return cover
    ? { ...property, image: cover.trim() }
    : { ...property, image: PROPERTY_CSV_PLACEHOLDER };
}

export function csvImageWarning(property: PropertyDoc, supplied: string[], existing?: { image?: string; listingStatus?: PropertyDoc['listingStatus'] }): string | undefined {
  if (supplied.includes('image')) return;
  if (existing) {
    return existing.listingStatus === 'draft' && (!existing.image || existing.image === PROPERTY_UPLOAD_PLACEHOLDER)
      ? 'Cover omitted; existing image retained. Add a real cover before publishing this draft.'
      : 'Cover omitted; existing cover image is retained if updated.';
  }
  return csvNewProperty(property, supplied).image === PROPERTY_CSV_PLACEHOLDER
    ? 'No cover image supplied; this listing will use a placeholder until a photo is added. The requested listing status is preserved.'
    : 'No cover image supplied; the first gallery image will be used as the cover for this new listing.';
}

export function canPublishCsvUpdate(previous: { image?: string; listingStatus?: PropertyDoc['listingStatus'] }, fields: Partial<PropertyDoc>): boolean {
  if (previous.listingStatus !== 'draft' || !fields.listingStatus || fields.listingStatus === 'draft') return true;
  const image = fields.image ?? previous.image;
  return Boolean(image?.trim() && image.trim() !== PROPERTY_UPLOAD_PLACEHOLDER);
}
