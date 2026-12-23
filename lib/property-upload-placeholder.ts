// Temporary cover for unpublished records created during a device-upload flow.
export const PROPERTY_UPLOAD_PLACEHOLDER = '/property-upload-placeholder.svg';
// Public, clearly labelled illustration for CSV listings awaiting actual photos.
export const PROPERTY_CSV_PLACEHOLDER = '/property-image-pending.svg';

export function isPropertyPlaceholder(value?: string | null): boolean {
  const url = value?.trim();
  return url === PROPERTY_UPLOAD_PLACEHOLDER || url === PROPERTY_CSV_PLACEHOLDER;
}
