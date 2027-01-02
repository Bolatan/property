import { getMongoDb } from './mongo';
import type { IndexSpecification } from 'mongodb';

// Non-unique additive indexes. Never build them in a visitor request or
// remove/replace existing indexes; reuse the current authorized daily job.
export const PERFORMANCE_INDEXES: Readonly<Record<string, readonly IndexSpecification[]>> = {
  properties: [
    { listingId: 1 },
    { featured: -1, _id: 1 },
    { crmListingAttemptedAt: 1, _id: 1 },
  ],
  blog_posts: [{ status: 1, publishedAt: -1, createdAt: -1 }],
  inquiries: [{ crmSyncPending: 1, crmSyncAttemptedAt: 1 }],
  inspections: [{ crmSyncPending: 1, crmSyncAttemptedAt: 1 }],
  property_crm_tombstones: [{ crmListingPending: 1, crmListingAttemptedAt: 1, _id: 1 }],
};

export async function ensurePerformanceIndexes() {
  const db = await getMongoDb();
  for (const [name, indexes] of Object.entries(PERFORMANCE_INDEXES)) {
    try {
      const collection = db.collection(name);
      const existing = await collection.indexes().catch(() => []);
      for (const key of indexes) {
        if (existing.some(index => !index.partialFilterExpression && !index.sparse && JSON.stringify(index.key) === JSON.stringify(key))) continue;
        await collection.createIndex(key);
      }
    } catch (error) {
      // Index privilege or transient failures must not prevent CRM sync.
      console.warn('Performance index setup deferred', name, error instanceof Error ? error.name : 'unknown');
    }
  }
}
