import type { PropertyDoc } from './models';
import { normalizePropertyType, type PropertyVariant } from './property-types';
import { mergeCsvVariants } from './property-variants';

type Identity = Pick<PropertyDoc, 'title' | 'location' | 'state' | 'type' | 'status'>;
export type ExistingIdentity = Identity & { id: string };
export type CsvRow = { lineNumber: number; property: PropertyDoc | null; errors: string[]; supplied: string[]; expectedMatchId?: string };
export type DuplicateKind = 'none' | 'existing' | 'ambiguous' | 'file';
export type ImportMode = 'skip' | 'update';
export const DEFAULT_CSV_IMPORT_MODE: ImportMode = 'update';

export function propertyIdentity(property: Identity): string {
  return JSON.stringify([property.title, property.location, property.state, normalizePropertyType(property.type) ?? property.type, property.status]
    .map(value => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()));
}

export function planCsvRows(rows: CsvRow[], existing: ExistingIdentity[]) {
  const matches = new Map<string, string[]>();
  for (const item of existing) {
    const key = propertyIdentity(item);
    const ids = matches.get(key) || [];
    ids.push(item.id);
    matches.set(key, ids);
  }
  const seen = new Map<string, number>();
  return rows.map(row => {
    let duplicate: DuplicateKind = 'none';
    let matchId: string | undefined;
    let warning: string | undefined;
    if (row.property) {
      const key = propertyIdentity(row.property);
      const previous = seen.get(key);
      const ids = matches.get(key) || [];
      if (previous !== undefined) {
        duplicate = 'file';
        warning = 'Duplicate of CSV line ' + previous + '; later rows are skipped.';
      } else if (ids.length > 1) {
        duplicate = 'ambiguous';
        warning = 'Multiple existing listings match; skipped to avoid updating the wrong property.';
      } else if (ids.length === 1) {
        duplicate = 'existing';
        matchId = ids[0];
        warning = 'Matches an existing property.';
      }
      if (previous === undefined) seen.set(key, row.lineNumber);
    }
    return { row, duplicate, matchId, warning };
  });
}

// Only CSV-editable, explicitly supplied fields may be overwritten.
// IDs, verification, ownership, uploaded media and other metadata are never copied.
const editable = ['title', 'location', 'state', 'lga', 'type', 'status', 'price', 'priceLabel', 'bedrooms', 'bqRooms', 'bathrooms', 'parkingSpaces', 'areaSqm', 'image', 'images', 'virtualTourUrl', 'description', 'featured', 'listingStatus'] as const;
export function csvUpdateFields(property: PropertyDoc, supplied: string[], previousVariants?: PropertyVariant[], previousListingStatus?: PropertyDoc['listingStatus']): Partial<PropertyDoc> {
  const fields = Object.fromEntries(editable.filter(key => supplied.includes(key) && property[key] !== undefined).map(key => [key, property[key]])) as Partial<PropertyDoc>;
  if (supplied.includes('binaryAvailability') && fields.listingStatus === 'withdrawn' && previousListingStatus && previousListingStatus !== 'available') {
    // Preserve existing draft, pending, sold, rented, suspended or withdrawn
    // statuses when the CSV merely confirms the listing is not available.
    delete fields.listingStatus;
  }
  if (previousVariants?.length || supplied.includes('variants')) fields.variants = mergeCsvVariants(previousVariants, property.variants, supplied);
  return fields;
}

export function actionForRow(plan: ReturnType<typeof planCsvRows>[number], mode: ImportMode, confirmed = false): 'add' | 'update' | 'skip' | 'fail' {
  if (!plan.row.property) return 'fail';
  if (plan.duplicate === 'file' || plan.duplicate === 'ambiguous') return 'skip';
  if (plan.duplicate === 'existing') {
    return mode === 'update' && (!confirmed || plan.row.expectedMatchId === plan.matchId) ? 'update' : 'skip';
  }
  // A previously matched listing disappeared between preview and import; never recreate it silently.
  return confirmed && plan.row.expectedMatchId ? 'skip' : 'add';
}
