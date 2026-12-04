import { MongoClient, type Db, type Collection } from 'mongodb';

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

/**
 * Returns the active data source. When MONGODB_URI is set this connects to a
 * real MongoDB deployment; otherwise an in-memory document store with the same
 * Mongo collection API is used so the app still runs without a database.
 */

export interface MiniMongoCollection<T> {
  find(): {
    sort(selector: { featured?: 1 | -1 }): { toArray(): Promise<(T & { _id: { toHexString(): string } })[]> };
  };
  insertMany(docs: T[]): Promise<void>;
  countDocuments(): Promise<number>;
}

export interface DataCollection<T> {
  find(): {
    sort(selector: { featured?: 1 | -1 }): {
      toArray(): Promise<(T & { _id: { toHexString(): string } })[]>;
    };
  };
  insertOne(doc: T): Promise<void>;
  insertMany(docs: T[]): Promise<void>;
  countDocuments(): Promise<number>;
}

const memoryStore: Record<string, Array<Record<string, unknown>>> = {};
let memId = 1000;
function memIdGen() {
  return (memId++).toString(16).padStart(24, '0');
}

class MiniMongoCollectionImpl<T extends object>
  implements DataCollection<T>
{
  constructor(private name: string) {}

  find() {
    return {
      sort: (selector: { featured?: 1 | -1 }) => ({
        toArray: async () => {
          const rows = memoryStore[this.name] ?? [];
          const copy = rows.map((doc) => ({
            ...doc,
          })) as (T & { _id: { toHexString(): string } })[];
          if (selector.featured === -1) {
            copy.sort((a, b) => Number(b.featured) - Number(a.featured));
          }
          return copy;
        },
      }),
    };
  }

  async insertMany(docs: T[]): Promise<void> {
    for (const doc of docs) {
      memoryStore[this.name] = memoryStore[this.name] ?? [];
      memoryStore[this.name].push({ _id: { toHexString: () => memIdGen() }, ...doc });
    }
  }

  async insertOne(doc: T): Promise<void> {
    await this.insertMany([doc]);
  }

  async countDocuments(): Promise<number> {
    return (memoryStore[this.name] ?? []).length;
  }
}

function memoryCollection<T extends object>(name: string): DataCollection<T> {
  return new MiniMongoCollectionImpl<T>(name);
}

export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  if (!globalForMongo.mongoClientPromise) {
    globalForMongo.mongoClientPromise = new MongoClient(uri).connect();
  }
  const client = await globalForMongo.mongoClientPromise;
  return client.db(process.env.MONGODB_DB || undefined);
}

export async function getCollection<T extends object>(
  name: string
): Promise<DataCollection<T>> {
  const db = await getMongoDb();
  if (!db) return memoryCollection<T>(name);
  return db.collection<T>(name) as unknown as DataCollection<T>;
}
