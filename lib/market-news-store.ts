import { getMongoDb } from './mongo';
import { NEWS_CACHE_ID, NEWS_LEASE_MS, readSharedMarketNews, type NewsCacheState, type NewsCacheStore } from './shared-market-news';
import { getMarketNews } from './market-news';

export async function getSharedMarketNews() {
  const db = await getMongoDb();
  const collection = db.collection<NewsCacheState>('public_news_cache');
  const store: NewsCacheStore = {
    read: () => collection.findOne({ _id: NEWS_CACHE_ID }),
    async init() {
      try {
        await collection.updateOne({ _id: NEWS_CACHE_ID }, {
          $setOnInsert: { nextAttemptAt: 0, leaseUntil: 0 },
        }, { upsert: true });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
      }
    },
    async claim(now, token) {
      const result = await collection.updateOne({
        _id: NEWS_CACHE_ID, nextAttemptAt: { $lte: now }, leaseUntil: { $lte: now },
      }, { $set: { leaseUntil: now + NEWS_LEASE_MS, leaseToken: token } });
      return result.modifiedCount === 1;
    },
    async finish(token, nextAttemptAt, snapshot) {
      await collection.updateOne({ _id: NEWS_CACHE_ID, leaseToken: token }, {
        $set: { nextAttemptAt, leaseUntil: 0, ...(snapshot ? { lastGood: snapshot } : {}) },
        $unset: { leaseToken: '' },
      });
    },
  };
  return readSharedMarketNews(store, getMarketNews);
}
