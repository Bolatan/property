import { formatNaira, type Property, type PropertyVariant, type OptionAvailability } from './property-types';

// Listing identity, listing lifecycle and gallery remain shared; these attributes may vary.
export const PROPERTY_VARIANT_FIELDS = ['price', 'priceLabel', 'bedrooms', 'bqRooms', 'bathrooms', 'parkingSpaces', 'areaSqm', 'description', 'availabilityStatus'] as const;
export type PropertyVariantField = typeof PROPERTY_VARIANT_FIELDS[number];
export const MAX_PROPERTY_VARIANTS = 20;
export const isVariantField = (field: string): field is PropertyVariantField => (PROPERTY_VARIANT_FIELDS as readonly string[]).includes(field);

export function variantFields(variants?: PropertyVariant[]): PropertyVariantField[] {
  return PROPERTY_VARIANT_FIELDS.filter(key => variants?.some(variant => Object.hasOwn(variant, key)));
}

export function selectPropertyVariant<T extends Pick<Property, 'variants'>>(property: T, index: number): T {
  const variant = property.variants?.[index];
  return variant ? { ...property, ...variant } : property;
}

export function normalizeOptionAvailability(value: unknown): OptionAvailability | undefined {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, ' ') : undefined;
  return normalized === 'available' || normalized === 'not available' ? normalized : undefined;
}

type ListingAvailability = Pick<Property, 'status' | 'listingStatus' | 'variants'>;
export function propertyOptionAvailability(property: ListingAvailability, index: number): OptionAvailability {
  if (property.status === 'sold' || (property.listingStatus && property.listingStatus !== 'available')) return 'not available';
  return property.variants?.[index]?.availabilityStatus === 'not available' ? 'not available' : 'available';
}

export function availableOptionIndices(property: ListingAvailability): number[] {
  return (property.variants || []).flatMap((_, index) => propertyOptionAvailability(property, index) === 'available' ? [index] : []);
}

export function isRequestedOptionAvailable(property: ListingAvailability, optionNumber: unknown): boolean {
  // Legacy clients may still submit a general listing enquiry.
  if (optionNumber === undefined) return true;
  return typeof optionNumber === 'number' && Number.isInteger(optionNumber) && optionNumber >= 1 &&
    optionNumber <= (property.variants?.length || 0) && propertyOptionAvailability(property, optionNumber - 1) === 'available';
}

export function propertyPriceRange(property: Pick<Property, 'price' | 'variants'>) {
  const prices = property.variants?.map(variant => variant.price ?? property.price) || [];
  const min = prices.length ? Math.min(...prices) : property.price;
  const max = prices.length ? Math.max(...prices) : property.price;
  return { min, max, display: min === max ? formatNaira(min) : `${formatNaira(min)} – ${formatNaira(max)}` };
}

export function propertyVariantLabel(property: Property, index: number): string {
  const option = selectPropertyVariant(property, index);
  const fields = variantFields(property.variants);
  const parts = [`Option ${index + 1}`, formatNaira(option.price)];
  if (option.priceLabel) parts.push(option.priceLabel);
  if (fields.includes('bedrooms')) parts.push(`${option.bedrooms} beds`);
  if (fields.includes('bathrooms')) parts.push(`${option.bathrooms} baths`);
  if (fields.includes('bqRooms') && option.bqRooms != null) parts.push(`${option.bqRooms} BQ`);
  if (fields.includes('parkingSpaces') && option.parkingSpaces != null) parts.push(`${option.parkingSpaces} parking`);
  return parts.join(' · ');
}

/** Only supplied variable attributes change; shared values replace the corresponding overrides.
 * A count change cannot silently discard existing variable attributes omitted by the new CSV. */
export function mergeCsvVariants(previous: PropertyVariant[] = [], incoming: PropertyVariant[] | undefined, supplied: string[]): PropertyVariant[] {
  const retained = variantFields(previous).filter(key => !supplied.includes(key));
  if (incoming && previous.length && incoming.length !== previous.length && retained.length) {
    throw new Error('Variant count changed. Include values for all existing variable attributes before changing the number of options.');
  }
  const count = incoming?.length || previous.length;
  const merged = Array.from({ length: count }, (_, index) => ({
    ...Object.fromEntries(retained.flatMap(key => previous[index]?.[key] !== undefined ? [[key, previous[index][key]]] : [])),
    ...incoming?.[index],
  })) as PropertyVariant[];
  return merged.some(option => Object.keys(option).length) ? merged : [];
}
