import { revalidatePath, revalidateTag } from 'next/cache';
import { BLOG_CACHE_TAG, PROPERTY_CACHE_TAG } from './public-cache-policy';

/** Only public reads are cached. The live database is authoritative for writes,
 * checkout, inspections, inquiries, media authorization and CRM synchronization.
 * Route handlers call this after successful writes, before returning to admins.
 */
export function invalidatePropertyCache() {
  try {
    revalidateTag(PROPERTY_CACHE_TAG);
    revalidatePath('/');
    revalidatePath('/properties');
    revalidatePath('/api/properties/locations');
  } catch (error) {
    // Standalone Express (outside Next) has no incremental cache. Do not fail
    // an already-committed database operation or interrupt CRM delivery.
    console.warn('Public property cache invalidation unavailable', error);
  }
}

export function invalidateBlogCache(slug: string) {
  try {
    revalidateTag(BLOG_CACHE_TAG);
    revalidatePath('/blog');
    revalidatePath('/blog/' + slug);
  } catch (error) {
    console.warn('Public blog cache invalidation unavailable', error);
  }
}
