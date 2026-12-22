import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Properties, type PropertyDoc } from '@/lib/models';
import { validateAdminProperty } from '@/lib/admin-properties';
import { requirePropertyAdmin } from '@/lib/admin-property-media';

export const dynamic = 'force-dynamic';

const MAX_IMPORT_ROWS = 200;
const MAX_BODY_BYTES = 2 * 1024 * 1024;

type ValidatedRow = { lineNumber: number; property: PropertyDoc | null; errors: string[] };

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
      return { lineNumber: line, property: null, errors: ['Property row is invalid.'] };
    }
    const input = { ...entry.property };
    delete input.listingId;
    delete input._id;
    const validation = validateAdminProperty(input);
    return {
      lineNumber: line,
      property: validation.property || null,
      errors: validation.error ? [validation.error] : [],
    };
  });
}

function resultRows(rows: ValidatedRow[]) {
  return rows.map((row) => ({ lineNumber: row.lineNumber, valid: Boolean(row.property), imported: false, errors: row.errors }));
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

  const rows = validateRows(body.rows);
  if (body.action === 'preview') return NextResponse.json({ results: resultRows(rows) });
  if (rows.some((row) => !row.property)) {
    return NextResponse.json({ error: 'One or more rows need correction. No properties were imported.', results: resultRows(rows) }, { status: 422 });
  }

  try {
    const properties = await Properties();
    const auditEvents = await AuditEvents();
    const inserted = await Promise.all(rows.map(async (row) => {
      try {
        await properties.insertOne(row.property!);
        return { lineNumber: row.lineNumber, valid: true, imported: true, errors: [] as string[], listingId: row.property!.listingId || '', title: row.property!.title };
      } catch (error) {
        console.error('Admin property CSV row insert failed', { lineNumber: row.lineNumber, error });
        return { lineNumber: row.lineNumber, valid: true, imported: false, errors: ['Could not save this property.'], listingId: row.property!.listingId || '', title: row.property!.title };
      }
    }));

    const successfulRows = inserted.filter((row) => row.imported);
    if (successfulRows.length) {
      const auditRows = successfulRows.map((result) => ({
        actorId: access.auth!.user.id,
        action: 'property.created',
        targetType: 'property',
        targetId: result.listingId,
        details: { title: result.title, source: 'csv_import' },
        createdAt: new Date().toISOString(),
      }));
      try {
        await auditEvents.insertMany(auditRows, { ordered: false });
      } catch (error) {
        console.error('Admin property CSV audit write failed', error);
      }
    }

    return NextResponse.json({
      results: inserted.map(({ listingId, title, ...result }) => result),
      summary: { total: inserted.length, imported: successfulRows.length, failed: inserted.length - successfulRows.length },
    });
  } catch (error) {
    console.error('Admin property CSV import failed', error);
    return NextResponse.json({ error: 'Unable to save imported properties.' }, { status: 500 });
  }
}
