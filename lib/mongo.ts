import { PGlite } from '@electric-sql/pglite';

/**
 * A minimal MongoDB-style document store backed by an embedded Postgres
 * (PGlite). Collections hold JSON documents with auto-generated `_id`
 * strings, mirroring the shape of a real MongoDB deployment.
 *
 * Swapping this for the official `mongodb` driver later means replacing
 * this file only — routes and models stay unchanged.
 */

interface DocRow {
  _id: string;
  doc: string;
}

export class MongoLikeCollection<T extends Record<string, unknown>> {
  constructor(
    private db: PGlite,
    private name: string
  ) {}

  async createCollection(): Promise<void> {
    await this.db.exec(`
      CREATE TABLE IF NOT EXISTS "${this.name}" (
        _id TEXT PRIMARY KEY,
        doc JSONB NOT NULL
      );
    `);
  }

  private static newId(): string {
    const hex = '0123456789abcdef';
    let id = '';
    for (let i = 0; i < 24; i++) {
      id += hex[Math.floor(Math.random() * 16)];
    }
    return id;
  }

  async insertOne(doc: Omit<T, '_id'> & { _id?: string }): Promise<{ insertedId: string }> {
    const _id = doc._id ?? MongoLikeCollection.newId();
    const { _id: _omit, ...rest } = doc as Record<string, unknown>;
    await this.db.query(
      `INSERT INTO "${this.name}" (_id, doc) VALUES ($1, $2)`,
      [_id, JSON.stringify(rest)]
    );
    return { insertedId: _id };
  }

  async find(filter: Partial<T & { _id: string }> = {}): Promise<(T & { _id: string })[]> {
    const rows = await this.db.query<DocRow>(`SELECT _id, doc FROM "${this.name}"`);
    return rows.rows
      .map((r) => ({ ...(JSON.parse(r.doc) as T), _id: r._id }))
      .filter((doc) =>
        Object.entries(filter).every(([k, v]) =>
          k === '_id' ? doc._id === v : (doc as Record<string, unknown>)[k] === v
        )
      );
  }

  async findOne(filter: Partial<T & { _id: string }> = {}): Promise<(T & { _id: string }) | null> {
    const results = await this.find(filter);
    return results[0] ?? null;
  }

  async countDocuments(): Promise<number> {
    const rows = await this.db.query<{ c: string }>(
      `SELECT COUNT(*)::text AS c FROM "${this.name}"`
    );
    return Number(rows.rows[0]?.c ?? '0');
  }

  async deleteMany(filter: Partial<T & { _id: string }> = {}): Promise<void> {
    const docs = await this.find(filter);
    for (const doc of docs) {
      await this.db.query(`DELETE FROM "${this.name}" WHERE _id = $1`, [doc._id]);
    }
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __oikMongo: PGlite | undefined;
}

export async function getMongoDb(): Promise<PGlite> {
  if (!global.__oikMongo) {
    global.__oikMongo = new PGlite('./pgdata');
  }
  return global.__oikMongo;
}

export async function collection<T extends Record<string, unknown>>(
  name: string
): Promise<MongoLikeCollection<T>> {
  const db = await getMongoDb();
  const col = new MongoLikeCollection<T>(db, name);
  await col.createCollection();
  return col;
}
