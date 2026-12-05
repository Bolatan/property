import { MongoClient, type Db, type Collection } from 'mongodb';

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

export interface DataCollection<T extends object> {
  find(): {
    sort(selector: { featured?: 1 | -1 }): {
      toArray(): Promise<Array<T & { _id: { toHexString(): string } }>>;
    };
  };
  findOne(filter: Record<string, unknown>): Promise<(T & { _id?: unknown }) | null>;
  insertOne(doc: T): Promise<unknown>;
  insertMany(docs: T[]): Promise<unknown>;
  countDocuments(filter?: Record<string, unknown>): Promise<number>;
  updateOne(filter: Record<string, unknown>, update: { $set: Record<string, unknown> }): Promise<{ matchedCount: number }>;
}

const memoryStore: Record<string, Array<Record<string, unknown>>> = {};
let memId = 1000;
function memIdGen() {
  return (memId++).toString(16).padStart(24, '0');
}

class MiniMongoCollection<T extends object> implements DataCollection<T> {
  constructor(private name: string) {}

  find() {
    return {
      sort: (selector: { featured?: 1 | -1 }) => ({
        toArray: async () => {
          const rows = memoryStore[this.name] ?? [];
          const docs = rows.map((row) => ({ ...row })) as Array<T & { _id: { toHexString(): string } }>;
          if (selector.featured) {
            docs.sort((a, b) => {
              const aFeatured = Number((a as unknown as Record<string, unknown>).featured);
              const bFeatured = Number((b as unknown as Record<string, unknown>).featured);
              return selector.featured! * (bFeatured - aFeatured);
            });
          }
          return docs;
        },
      }),
    };
  }

  async findOne(filter: Record<string, unknown>) {
    const row = (memoryStore[this.name] ?? []).find((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value),
    );
    return row ? ({ ...row } as T & { _id?: unknown }) : null;
  }

  async insertOne(doc: T) {
    memoryStore[this.name] = memoryStore[this.name] ?? [];
    memoryStore[this.name].push({ _id: { toHexString: memIdGen }, ...doc });
    return { acknowledged: true };
  }

  async insertMany(docs: T[]) {
    for (const doc of docs) await this.insertOne(doc);
    return { acknowledged: true, insertedCount: docs.length };
  }

  async countDocuments(filter: Record<string, unknown> = {}) {
    return (memoryStore[this.name] ?? []).filter((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value),
    ).length;
  }

  async updateOne(filter: Record<string, unknown>, update: { $set: Record<string, unknown> }) {
    const row = (memoryStore[this.name] ?? []).find((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value),
    );
    if (!row) return { matchedCount: 0 };
    Object.assign(row, update.$set);
    return { matchedCount: 1 };
  }
}

/** Uses MongoDB in deployed environments; memory fallback is for local UI development only. */
export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  if (!globalForMongo.mongoClientPromise) globalForMongo.mongoClientPromise = new MongoClient(uri).connect();
  const client = await globalForMongo.mongoClientPromise;
  return client.db(process.env.MONGODB_DB || undefined);
}

export async function getCollection<T extends object>(name: string): Promise<DataCollection<T>> {
  const db = await getMongoDb();
  if (!db) return new MiniMongoCollection<T>(name);
  return db.collection<T>(name) as unknown as DataCollection<T>;
}
