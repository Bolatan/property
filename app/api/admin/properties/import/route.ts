import { invalidatePropertyCache } from '@/lib/public-cache';
import { newListingVerification, canChangeAvailability } from '@/lib/business-permissions';
import { ObjectId } from 'mongodb';
import { randomUUID } from 'node:crypto';
import { getMongoDb } from '@/lib/mongo';
import { listingCreated, listingChanged, syncPropertyListing } from '@/lib/crm-property-sync';
import { actionForRow, csvUpdateFields, planCsvRows, DEFAULT_CSV_IMPORT_MODE, type CsvRow, type ImportMode } from '@/lib/property-csv-duplicates';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Properties } from '@/lib/models';
import { validateCsvProperty, csvNewProperty, csvImageWarning, canPublishCsvUpdate } from '@/lib/property-csv-images';
import { requirePropertyAdmin } from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

const MAX_IMPORT_ROWS = 200;
const MAX_BODY_BYTES = 2 * 1024 * 1024;

type ValidatedRow = CsvRow;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJsonBody(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Request body is required.');
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > MAX_BODY_BYTES) {
      await reader.cancel();
      throw new Error('REQUEST_BODY_TOO_LARGE');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function rowNumber(value: unknown, index: number) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 2 && value <= 1_000_000 ? value : index + 2;
}

function validateRows(value: unknown[]): ValidatedRow[] {
  return value.map((entry, index) => {
    const line = isPlainObject(entry) ? rowNumber(entry.lineNumber, index) : index + 2;
    if (!isPlainObject(entry) || !isPlainObject(entry.property)) {
      return { lineNumber: line, property: null, supplied: [], errors: ['Property row is invalid.'] };
    }
    const validation = validateCsvProperty(entry.property);
    return {
      lineNumber: line,
      property: validation.property || null,
      supplied: validation.supplied,
      expectedMatchId: typeof entry.expectedMatchId === 'string' ? entry.expectedMatchId : undefined,
      errors: validation.error ? [validation.error] : [],
    };
  });
}

export async function POST(request: NextRequest) {
  const access = await requirePropertyAdmin(request);
  if (access.response) return access.response;

  let body: unknown;
  try {
    const contentLength = Number(request.headers.get('content-length') || 0);
    if (contentLength > MAX_BODY_BYTES) return NextResponse.json({ error: 'CSV data is too large. Split it into smaller files.' }, { status: 413 });
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof Error && error.message === 'REQUEST_BODY_TOO_LARGE') {
      return NextResponse.json({ error: 'CSV data is too large. Split it into smaller files.' }, { status: 413 });
    }
    return NextResponse.json({ error: 'Request must contain valid JSON.' }, { status: 400 });
  }

  if (!isPlainObject(body) || !['preview', 'import'].includes(String(body.action))) {
    return NextResponse.json({ error: 'Choose preview or import.' }, { status: 400 });
  }
  if (!Array.isArray(body.rows) || body.rows.length < 1 || body.rows.length > MAX_IMPORT_ROWS) {
    return NextResponse.json({ error: `Choose between 1 and ${MAX_IMPORT_ROWS} property rows.` }, { status: 400 });
  }

  if (body.mode !== undefined && body.mode !== 'skip' && body.mode !== 'update') {
    return NextResponse.json({ error: 'Choose a valid import mode.' }, { status: 400 });
  }
  const mode: ImportMode = body.mode === 'skip' ? 'skip' : DEFAULT_CSV_IMPORT_MODE;
  const rows = validateRows(body.rows);
  if (new Set(rows.map(row => row.lineNumber)).size !== rows.length) {
    return NextResponse.json({ error: 'CSV row numbers must be unique.' }, { status: 400 });
  }
  // Serialize CSV imports across server instances so two uploads cannot both
  // decide that the same identity is new. Preview is read-only.
  const lockToken = randomUUID();
  let releaseLock: (() => Promise<unknown>) | undefined;
  try {
    if (body.action === 'import') {
      const locks = (await getMongoDb()).collection<{ _id: string; token: string; expiresAt: Date }>('property_csv_import_locks');
      const now = new Date();
      try {
        await locks.updateOne({ _id: 'inventory', expiresAt: { $lte: now } }, {
          $set: { token: lockToken, expiresAt: new Date(now.getTime() + 10 * 60_000) },
        }, { upsert: true });
        releaseLock = () => locks.deleteOne({ _id: 'inventory', token: lockToken });
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
          return NextResponse.json({ error: 'Another CSV import is in progress. Please retry shortly.' }, { status: 409 });
        }
        throw error;
      }
    }
    const properties = await Properties();
    // Read identity, availability and the current cover URL; do not fetch media or private metadata.
    const existing = await properties.find({}, { projection: { title: 1, location: 1, state: 1, type: 1, status: 1, listingId: 1, listingStatus: 1, verificationStatus: 1, image: 1, variants: 1 } }).toArray();
    const plans = planCsvRows(rows, existing.map(item => ({ ...item, id: String(item._id) }))).map(plan => {
      if (!plan.row.property || (plan.duplicate !== 'none' && plan.duplicate !== 'existing')) return plan;
      const previous = existing.find(item => String(item._id) === plan.matchId);
      if (previous && mode === 'update') {
        try { csvUpdateFields(plan.row.property, plan.row.supplied, previous.variants, previous.listingStatus); }
        catch (error) {
          return { ...plan, row: { ...plan.row, property: null, errors: [error instanceof Error ? error.message : 'Invalid variable property update.'] } };
        }
      }
      const imageWarning = csvImageWarning(plan.row.property, plan.row.supplied, previous);
      return { ...plan, warning: [plan.warning, imageWarning].filter(Boolean).join(' ') || undefined };
    });
    const preview = plans.map(plan => ({
      lineNumber: plan.row.lineNumber, valid: Boolean(plan.row.property), imported: false,
      errors: plan.row.errors, duplicate: plan.duplicate, matchId: plan.matchId, warning: plan.warning,
      action: actionForRow(plan, mode),
    }));
    if (body.action === 'preview') return NextResponse.json({ results: preview });
    if (plans.some(plan => !plan.row.property)) {
      return NextResponse.json({ error: 'One or more rows need correction. No properties were imported.', results: preview }, { status: 422 });
    }

    const auditEvents = await AuditEvents();
    const summary = { total: rows.length, added: 0, skipped: 0, updated: 0, failed: 0, imported: 0 };
    const results = [];
    const changedIds: ObjectId[] = [];
    for (const plan of plans) {
      const row = plan.row;
      const property = row.property!;
      const base = { lineNumber: row.lineNumber, valid: true, duplicate: plan.duplicate, matchId: plan.matchId, warning: plan.warning, errors: [] as string[] };
      const action = actionForRow(plan, mode, true);
      if (action === 'skip') {
        summary.skipped++;
        results.push({ ...base, imported: false, outcome: 'skipped', warning: mode === 'update' && plan.duplicate === 'existing' && row.expectedMatchId !== plan.matchId ? 'The match changed after preview. Preview again before updating.' : plan.warning || 'The preview match changed. Preview again before updating.' });
        continue;
      }
      try {
        let targetId: string;
        if (action === 'update') {
          const id = new ObjectId(plan.matchId!);
          const previous = existing.find(item => String(item._id) === plan.matchId)!;
          // Guard against a listing changing identity or being removed after we matched it.
          const fields = csvUpdateFields(property, row.supplied, previous.variants, previous.listingStatus);
          if (!canPublishCsvUpdate(previous, fields)) {
            summary.failed++;
            results.push({ ...base, imported: false, outcome: 'failed', errors: ['Add a real cover image before publishing this draft.'] });
            continue;
          }
          if (!canChangeAvailability(access.auth!.user.role, previous, fields.listingStatus)) throw new Error('Administrator approval is required to reactivate this listing.');
          const filter = { _id: id, listingStatus: previous.listingStatus, verificationStatus: previous.verificationStatus, ...(previous.listingStatus === 'draft' && fields.listingStatus && fields.listingStatus !== 'draft' ? { image: previous.image } : {}), title: previous.title, location: previous.location, state: previous.state, type: previous.type, status: previous.status };
          const update = await properties.updateOne(filter, { $set: { ...fields, crmListingPending: true }, $inc: listingChanged });
          if (!update.matchedCount) throw new Error('Listing changed or no longer exists.');
          changedIds.push(id);
          targetId = previous.listingId || String(id);
          summary.updated++;
        } else {
          const inserted = await properties.insertOne({ ...csvNewProperty(property, row.supplied), ...newListingVerification(access.auth!.user.role), ...listingCreated });
          changedIds.push(inserted.insertedId);
          targetId = property.listingId!;
          summary.added++;
        }
        summary.imported++;
        results.push({ ...base, imported: true, outcome: action === 'update' ? 'updated' : 'added' });
        try {
          await auditEvents.insertOne({
            actorId: access.auth!.user.id, action: action === 'update' ? 'property.updated' : 'property.created',
            targetType: 'property', targetId, details: { title: property.title, source: 'csv_import', lineNumber: row.lineNumber },
            createdAt: new Date().toISOString(),
          });
        } catch (error) { console.error('Admin property CSV audit write failed', error); }
      } catch (error) {
        console.error('Admin property CSV row save failed', { lineNumber: row.lineNumber, error });
        summary.failed++;
        results.push({ ...base, imported: false, outcome: 'failed', errors: ['Could not save this property. Preview again if the listing changed.'] });
      }
    }
    if (summary.imported) {
      invalidatePropertyCache();
      // Send new revisions immediately when the CRM is configured. Bound
      // concurrency and time; unattempted or failed rows retain their durable
      // pending flag for the existing manual/daily retry, never lose data.
      const deadline = Date.now() + 10_000;
      if ((process.env.CRM_PROPERTY_WEBHOOK_SECRET?.trim().length || 0) >= 32) {
        for (let offset = 0; offset < changedIds.length && Date.now() < deadline; offset += 8) {
          await Promise.all(changedIds.slice(offset, offset + 8).map(syncPropertyListing));
        }
      }
    }
    return NextResponse.json({ results, summary });
  } catch (error) {
    console.error('Admin property CSV import failed', error);
    return NextResponse.json({ error: 'Unable to validate or save imported properties.' }, { status: 500 });
  } finally {
    if (releaseLock) {
      try { await releaseLock(); } catch (error) { console.error('CSV import lock release failed', error); }
    }
  }
}

