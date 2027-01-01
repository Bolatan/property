'use client';

import { useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileDown, LoaderCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { normalizePropertyType } from '@/lib/property-types';
import { DEFAULT_CSV_IMPORT_MODE } from '@/lib/property-csv-duplicates';
import { PROPERTY_VARIANT_FIELDS, MAX_PROPERTY_VARIANTS } from '@/lib/property-variants';

type CsvRecord = { lineNumber: number; property: Record<string, unknown> };
type ImportMode = 'skip' | 'update';
type ImportResult = { lineNumber: number; valid: boolean; imported: boolean; errors: string[]; duplicate?: 'none' | 'existing' | 'ambiguous' | 'file'; matchId?: string; warning?: string; outcome?: 'added' | 'skipped' | 'updated' | 'failed' };
type CsvLine = { cells: string[]; lineNumber: number };

const CSV_COLUMNS = [
  'title', 'location', 'state', 'lga', 'type', 'status', 'availabilityStatus', 'listingStatus', 'price', 'priceLabel',
  'bedrooms', 'bqRooms', 'bathrooms', 'parkingSpaces', 'areaSqm', 'image', 'images', 'virtualTourUrl',
  'description', 'featured',
] as const;
const REQUIRED_COLUMNS = ['title', 'location', 'state', 'type', 'status', 'price', 'description'];
const MAX_FILE_BYTES = 1_000_000;
const MAX_ROWS = 200;

function splitCsv(text: string): CsvLine[] {
  const source = text.replace(/^\uFEFF/, '');
  const lines: CsvLine[] = [];
  let cells: string[] = [];
  let cell = '';
  let insideQuotes = false;
  let quoteClosed = false;
  let lineNumber = 1;
  let rowLineNumber = 1;

  const finishRow = () => {
    cells.push(cell);
    if (cells.some((value) => value.trim())) lines.push({ cells, lineNumber: rowLineNumber });
    cells = [];
    cell = '';
    quoteClosed = false;
  };

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (insideQuotes) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        insideQuotes = false;
        quoteClosed = true;
      } else {
        cell += character;
        if (character === '\n') lineNumber += 1;
      }
      continue;
    }

    if (quoteClosed) {
      if (character === ',') {
        cells.push(cell);
        cell = '';
        quoteClosed = false;
      } else if (character === '\n' || character === '\r') {
        finishRow();
        if (character === '\r' && source[index + 1] === '\n') index += 1;
        lineNumber += 1;
        rowLineNumber = lineNumber;
      } else if (character !== ' ' && character !== '\t') {
        throw new Error(`Unexpected character after a quoted value on line ${lineNumber}.`);
      }
      continue;
    }

    if (character === '"') {
      if (cell.trim()) throw new Error(`Unexpected quote inside an unquoted value on line ${lineNumber}.`);
      cell = '';
      insideQuotes = true;
    } else if (character === ',') {
      cells.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      finishRow();
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      lineNumber += 1;
      rowLineNumber = lineNumber;
    } else {
      cell += character;
    }
  }

  if (insideQuotes) throw new Error(`A quoted value is not closed (started on or before line ${rowLineNumber}).`);
  if (cells.length || cell || quoteClosed) finishRow();
  return lines;
}

export function parseCsv(text: string): CsvRecord[] {
  const lines = splitCsv(text);
  if (lines.length < 2) throw new Error('The CSV needs a header row and at least one property row.');

  const knownColumns = new Map(CSV_COLUMNS.map((column) => [column.toLowerCase(), column]));
  const headerCells = lines[0].cells.map((cell) => cell.trim().toLowerCase().replace(/^availability[\s_]+status$/, 'availabilitystatus'));
  if (headerCells.some((cell) => !cell)) throw new Error('Every column in the header row needs a name.');
  if (new Set(headerCells).size !== headerCells.length) throw new Error('The header row contains a duplicate column.');

  const unknownColumns = headerCells.filter((header) => !knownColumns.has(header));
  if (unknownColumns.length) throw new Error(`Unknown column${unknownColumns.length > 1 ? 's' : ''}: ${unknownColumns.join(', ')}. Use the downloadable template headers.`);
  const missingColumns = REQUIRED_COLUMNS.filter((column) => !headerCells.includes(column.toLowerCase()));
  if (missingColumns.length) throw new Error(`Required column${missingColumns.length > 1 ? 's are' : ' is'} missing: ${missingColumns.join(', ')}.`);

  const columns = headerCells.map((header) => knownColumns.get(header)!);
  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_ROWS) throw new Error(`Import up to ${MAX_ROWS} properties at a time.`);

  return dataLines.map(({ cells, lineNumber }) => {
    if (cells.length > columns.length) throw new Error(`Row on line ${lineNumber} has more values than the header row.`);
    const raw: Record<string, string> = {};
    columns.forEach((column, index) => { raw[column] = (cells[index] || '').trim(); });
    // Plus-separated attribute values are positional variants of one listing.
    const variableValues = PROPERTY_VARIANT_FIELDS.flatMap(key => {
      const value = raw[key];
      return value?.includes('+') ? [{ key, parts: value.split('+').map(part => part.trim()) }] : [];
    });
    const count = variableValues[0]?.parts.length || 0;
    if (count > MAX_PROPERTY_VARIANTS || variableValues.some(({parts}) => parts.length !== count || parts.some(part => !part))) {
      throw new Error(`Line ${lineNumber}: use 2–${MAX_PROPERTY_VARIANTS} non-blank options with the same number of + separated values in each variable field.`);
    }
    for (const key of ['title', 'location', 'state', 'lga', 'type', 'status', 'listingStatus', 'featured']) {
      if (raw[key]?.includes('+')) throw new Error(`Line ${lineNumber}: ${key} must be shared by all options of a variable property.`);
    }
    const parseVariant = (key: string, value: string): unknown => {
      if (key === 'availabilityStatus') return value.toLowerCase().replace(/\s+/g, ' ');
      if (key === 'bqRooms') return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : value;
      if (['price', 'bedrooms', 'bathrooms', 'parkingSpaces', 'areaSqm'].includes(key)) {
        const numeric = Number(value.replaceAll(',', ''));
        return Number.isFinite(numeric) ? numeric : value;
      }
      return value;
    };
    for (const { key, parts } of variableValues) raw[key] = key === 'availabilityStatus' ? '' : parts[0];
    const number = (column: string, fallback?: number) => {
      const value = raw[column]?.trim() || '';
      if (!value && fallback !== undefined) return fallback;
      return value ? Number(value.replaceAll(',', '')) : 0;
    };
    const featuredValue = (raw.featured || '').trim().toLowerCase();
    const featured: unknown = !featuredValue || ['false', 'no', '0'].includes(featuredValue)
      ? false
      : ['true', 'yes', '1'].includes(featuredValue) ? true : raw.featured;
    const images = (raw.images || '').split('|').map((image) => image.trim()).filter(Boolean);
    const property: Record<string, unknown> = {
      title: raw.title || '',
      location: raw.location || '',
      state: raw.state || '',
      ...(raw.lga ? { lga: raw.lga } : {}),
      type: normalizePropertyType(raw.type) ?? (raw.type || '').toLowerCase(),
      status: (raw.status || '').toLowerCase(),
      price: number('price'),
      ...(raw.image ? { image: raw.image } : {}),
      description: raw.description || '',
    };
    // Blank optional values are omitted so updates preserve existing values.
    // Keep invalid non-empty area text intact so JSON serialization cannot turn NaN into a blank area.
    if (raw.areaSqm) {
      const area = number('areaSqm');
      property.areaSqm = Number.isFinite(area) ? area : raw.areaSqm;
    }
    if (raw.availabilityStatus) property.availabilityStatus = raw.availabilityStatus.toLowerCase().replace(/\s+/g, ' ');
    if (raw.listingStatus) property.listingStatus = raw.listingStatus.toLowerCase();
    for (const key of ['bedrooms', 'bathrooms', 'parkingSpaces']) {
      if (raw[key]) property[key] = number(key);
    }
    // Preserve invalid BQ text for server validation instead of serializing NaN as null.
    if (raw.bqRooms) {
      const count = Number(raw.bqRooms);
      property.bqRooms = /^\d+$/.test(raw.bqRooms) && Number.isSafeInteger(count) ? count : raw.bqRooms;
    }
    if (raw.images) property.images = images;
    if (raw.featured) property.featured = featured;
    if (raw.priceLabel) property.priceLabel = raw.priceLabel;
    if (raw.virtualTourUrl) property.virtualTourUrl = raw.virtualTourUrl;
    if (count) property.variants = Array.from({ length: count }, (_, index) =>
      Object.fromEntries(variableValues.map(({ key, parts }) => [key, parseVariant(key, parts[index])]))
    );
    return { lineNumber, property };
  });
}

function displayValue(value: unknown) {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'number' && !Number.isFinite(value)) return 'Invalid number';
  return String(value);
}

function displayPrice(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? `₦${value.toLocaleString('en-NG')}` : displayValue(value);
}

export default function AdminPropertyCsvImport({ onClose, onImported }: { onClose: () => void; onImported: (count: number) => void | Promise<void> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<CsvRecord[]>([]);
  const [results, setResults] = useState<ImportResult[] | null>(null);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [mode, setMode] = useState<ImportMode>(DEFAULT_CSV_IMPORT_MODE);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const terminal = (result: ImportResult) => result.outcome === 'added' || result.outcome === 'updated' || result.outcome === 'skipped';

  async function previewRows(parsedRows: CsvRecord[], selectedMode: ImportMode) {
    const response = await fetch('/api/admin/properties/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'preview', mode: selectedMode, rows: parsedRows }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to validate this CSV.');
    setResults(data.results as ImportResult[]);
  }

  async function changeMode(nextMode: ImportMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (!rows.length) return;
    setResults(null);
    setError('');
    setMessage('');
    setIsWorking(true);
    try { await previewRows(rows, nextMode); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to validate this CSV.'); }
    finally { setIsWorking(false); }
  }

  async function selectFile(file?: File) {
    if (inputRef.current) inputRef.current.value = '';
    setError('');
    setMessage('');
    setRows([]);
    setHasSubmitted(false);
    setResults(null);
    setFileName(file?.name || '');
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError('Choose a CSV file smaller than 1 MB.');
      return;
    }
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setError('Choose a .csv file.');
      return;
    }

    setIsWorking(true);
    try {
      const parsedRows = parseCsv(await file.text());
      if (!parsedRows.length) throw new Error('The CSV does not contain any property rows.');
      setRows(parsedRows);
      await previewRows(parsedRows, mode);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to read this CSV file.');
    } finally {
      setIsWorking(false);
    }
  }

  async function importProperties() {
    if (!results || results.some((result) => !result.valid)) return;
    const pendingRows = rows.filter((row) => {
      const result = results.find((item) => item.lineNumber === row.lineNumber);
      return result?.valid && !terminal(result);
    });
    if (!pendingRows.length) return;

    setIsWorking(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/admin/properties/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import', mode, rows: pendingRows.map(row => ({ ...row, expectedMatchId: results.find(result => result.lineNumber === row.lineNumber)?.matchId })) }),
      });
      const data = await response.json();
      const returnedResults = data.results as ImportResult[] | undefined;
      if (returnedResults) {
        if (response.ok) setHasSubmitted(true);
        const returnedByLine = new Map(returnedResults.map((result) => [result.lineNumber, result]));
        setResults((current) => current?.map((result) => returnedByLine.get(result.lineNumber) || result) || returnedResults);
      }
      if (!response.ok && response.status !== 422) throw new Error(data.error || 'Unable to import these properties.');
      const importedCount = (data.summary?.added || 0) + (data.summary?.updated || 0);
      if (importedCount) await onImported(importedCount);
      if (response.status === 422) {
        setMessage('No changes were saved. Correct invalid rows, then reselect the CSV.');
      } else {
        setMessage(data.summary?.failed ? 'Some records could not be saved. Retry the failed rows or select the corrected CSV.' : 'Import complete.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to import these properties.');
    } finally {
      setIsWorking(false);
    }
  }

  const readyCount = results?.filter((result) => result.valid).length || 0;
  const pendingCount = results?.filter((result) => result.valid && !terminal(result)).length || 0;
  const duplicateCount = results?.filter(result => result.duplicate && result.duplicate !== 'none').length || 0;
  const counts = { added: 0, skipped: 0, updated: 0, failed: 0 };
  for (const result of results || []) if (result.outcome) counts[result.outcome]++;
  const hasInvalidRows = Boolean(results?.some((result) => !result.valid));

  return <section className="mt-8 rounded-2xl border bg-card p-5 sm:p-7" aria-labelledby="csv-import-heading">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="text-sm font-semibold uppercase tracking-widest text-accent">Inventory tools</p><h2 id="csv-import-heading" className="mt-1 font-display text-2xl font-semibold">Import properties from CSV</h2><p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">Upload a CSV to validate each listing before saving. Imports are limited to 200 properties at a time; invalid files are not partially imported. Existing records are never removed.</p></div>
      <Button type="button" variant="outline" size="sm" onClick={onClose} aria-label="Close CSV import"><X data-icon="inline-start" /> Close</Button>
    </div>

    <div className="mt-5 flex flex-col gap-4 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 flex-1"><label htmlFor="property-csv-file" className="text-sm font-medium">Choose a property CSV</label><Input ref={inputRef} id="property-csv-file" className="mt-2" type="file" accept=".csv,text/csv" disabled={isWorking} onChange={(event) => void selectFile(event.currentTarget.files?.[0])} /><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Required: title, location, state, type, status, price, description. areaSqm is optional: omit the column or leave a cell blank. If supplied, use a positive number in square metres. A blank area preserves the existing value on update; area is not displayed on the website. Optional lga must belong to the supplied state. Categories: house/plot/flat/commercial (legacy land/apartment accepted); status: for-sale/rent/lease. Use plain numbers for price and area. The image column can be omitted or left blank; supplied URLs must be HTTPS or site-relative paths. A new listing without a cover uses the first gallery image, if available, or a published placeholder; you can upload photos later. For new listings, optional counts default to 0 except bqRooms, which is unspecified when blank. Use 0 for no BQ, or a whole number up to 1000. availabilityStatus accepts available or not available, including positional values such as available+not available for individual options. A single value applies to every option; blank preserves existing availability or defaults new listings to available. Unavailable options cannot be selected; a listing with no available options is hidden from public search. The optional listingStatus must agree with overall availability. Blank optional cells preserve existing values on update. featured accepts true/false or yes/no. Use + to create options for price, priceLabel, beds, BQ, baths, parking, optional area, description or availabilityStatus. Match multi-value fields by position; single values apply to all options. Title, location, category, listing lifecycle and cover are shared. Separate gallery image URLs with |.</p></div>
      <a href="/property-import-template.csv" download className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"><FileDown aria-hidden="true" size={16} /> Download CSV template</a>
    </div>

    <fieldset disabled={isWorking || hasSubmitted} className="mt-5 space-y-3 rounded-xl border p-4">
      <legend className="px-1 text-sm font-semibold">Import mode</legend>
      <label className="flex items-start gap-2 text-sm"><input type="radio" name="csv-mode" value="skip" checked={mode === 'skip'} onChange={() => void changeMode('skip')} className="mt-1" /><span><strong>Import new properties only — skip duplicates</strong><br />Existing listings remain unchanged.</span></label>
      <label className="flex items-start gap-2 text-sm"><input type="radio" name="csv-mode" value="update" checked={mode === 'update'} onChange={() => void changeMode('update')} className="mt-1" /><span><strong>Import new and update existing (default)</strong><br />Update supplied CSV fields only on uniquely matched listings. Blank optional cells, listing IDs, ownership, verification and uploaded media are preserved.</span></label>
      <p className="text-xs text-muted-foreground">Matches use title, location, state, property type and transaction type (ignoring case and extra spaces). Price may change. Repeated rows and ambiguous matches are always skipped.</p>
    </fieldset>
    {fileName && <p className="mt-4 truncate text-sm text-muted-foreground">Selected file: <span className="font-medium text-foreground">{fileName}</span></p>}
    {error && <p className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">{error}</p>}
    {message && <p className={`mt-4 rounded-lg border px-4 py-3 text-sm ${hasInvalidRows || results?.some((result) => result.valid && !result.imported && result.errors.length) ? 'border-destructive/30 bg-destructive/5 text-destructive' : 'border-primary/20 bg-primary/5 text-primary'}`} role="status">{message}</p>}

    {isWorking && !results && <p className="mt-5 flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle aria-hidden="true" size={16} className="animate-spin" /> Reading and validating CSV…</p>}

    {hasSubmitted && <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4" role="status" aria-label="Import summary">
      {Object.entries(counts).map(([label, count]) => <div key={label} className="rounded-lg border p-3"><p className="text-sm capitalize text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{count}</p></div>)}
    </div>}
    {rows.length > 0 && <>
      <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-semibold">Preview</h3><p className="mt-1 text-sm text-muted-foreground">{results ? `${readyCount} of ${rows.length} rows valid · ${duplicateCount} duplicate warnings` : isWorking ? 'Validating rows…' : 'Preview could not be validated.'}{hasInvalidRows ? ' · Correct errors in the CSV and choose it again.' : ''}</p></div><Button type="button" disabled={isWorking || !results || hasInvalidRows || pendingCount === 0} onClick={() => void importProperties()}>{isWorking ? <><LoaderCircle data-icon="inline-start" className="animate-spin" /> Importing…</> : !results ? 'Preview unavailable' : pendingCount > 0 ? `Import ${pendingCount} ${pendingCount === 1 ? 'property' : 'properties'}` : 'Import complete'}</Button></div>
      <div className="mt-4 overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[74rem] text-left text-sm">
          <caption className="sr-only">CSV property import preview and validation results</caption>
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground"><tr><th scope="col" className="px-3 py-3">CSV row</th><th scope="col" className="px-3 py-3">Title</th><th scope="col" className="px-3 py-3">Location</th><th scope="col" className="px-3 py-3">Type / status</th><th scope="col" className="px-3 py-3">Availability status</th><th scope="col" className="px-3 py-3">Price</th><th scope="col" className="px-3 py-3">BQ rooms</th><th scope="col" className="px-3 py-3">Options</th><th scope="col" className="px-3 py-3">Result</th></tr></thead>
          <tbody className="divide-y">
            {rows.map((row, index) => {
              const result = results?.find((item) => item.lineNumber === row.lineNumber);
              const property = row.property;
              const isImported = result?.imported;
              const duplicate = result?.duplicate && result.duplicate !== 'none';
              const disposition = result?.outcome === 'added' ? 'Added' : result?.outcome === 'updated' ? 'Updated' : result?.outcome === 'skipped' ? 'Skipped' : result?.outcome === 'failed' ? 'Save failed' : duplicate ? (result?.duplicate === 'existing' && mode === 'update' ? 'Duplicate — will update' : 'Duplicate — will skip') : 'Ready';
              const hasRowError = result && (!result.valid || result.errors.length > 0);
              return <tr key={`${row.lineNumber}-${index}`} className={hasRowError ? 'bg-destructive/5 align-top' : 'align-top'}>
                <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{row.lineNumber}</td>
                <td className="max-w-64 px-3 py-3 font-medium">{displayValue(property.title)}</td>
                <td className="max-w-56 px-3 py-3">{displayValue(property.location)}{property.lga ? `, ${displayValue(property.lga)}` : ''}{property.state ? `, ${displayValue(property.state)}` : ''}</td>
                <td className="whitespace-nowrap px-3 py-3 capitalize">{displayValue(property.type)} · {displayValue(property.status)}</td>
                <td className="whitespace-nowrap px-3 py-3 capitalize">{Array.isArray(property.variants) && property.variants.some(option => option.availabilityStatus) ? property.variants.map(option => displayValue(option.availabilityStatus)).join(' + ') : property.availabilityStatus ? displayValue(property.availabilityStatus) : property.listingStatus ? property.listingStatus === 'available' ? 'available' : 'not available' : 'Default / unchanged'}</td>
                <td className="whitespace-nowrap px-3 py-3">{displayPrice(property.price)}{property.priceLabel ? ` ${displayValue(property.priceLabel)}` : ''}</td>
                <td className="whitespace-nowrap px-3 py-3">{displayValue(property.bqRooms)}</td>
                <td className="whitespace-nowrap px-3 py-3">{Array.isArray(property.variants) ? <details><summary className="cursor-pointer font-medium">{property.variants.length} options</summary><ul className="mt-2 space-y-1 text-xs">{property.variants.map((option, index) => <li key={index}>Option {index + 1}: {displayPrice(option.price ?? property.price)}{option.priceLabel ? ` ${displayValue(option.priceLabel)}` : ''}{option.bedrooms != null ? ` · ${displayValue(option.bedrooms)} beds` : ''}{option.bqRooms != null ? ` · ${displayValue(option.bqRooms)} BQ` : ''}{option.bathrooms != null ? ` · ${displayValue(option.bathrooms)} baths` : ''}{option.parkingSpaces != null ? ` · ${displayValue(option.parkingSpaces)} parking` : ''}{option.availabilityStatus ? ` · ${displayValue(option.availabilityStatus)}` : ''}</li>)}</ul></details> : 'Single'}</td>
                <td className="min-w-56 px-3 py-3">
                  <span className={`inline-flex items-center gap-1.5 font-medium ${isImported ? 'text-primary' : hasRowError ? 'text-destructive' : duplicate ? 'text-amber-700' : 'text-muted-foreground'}`}>
                    {isImported ? <CheckCircle2 aria-hidden="true" size={16} /> : hasRowError || duplicate ? <AlertTriangle aria-hidden="true" size={16} /> : results ? <CheckCircle2 aria-hidden="true" size={16} /> : isWorking ? <LoaderCircle aria-hidden="true" size={16} className="animate-spin" /> : <AlertTriangle aria-hidden="true" size={16} />}
                    {hasRowError ? result?.valid ? 'Save failed' : 'Needs correction' : results ? disposition : isWorking ? 'Checking' : 'Preview unavailable'}
                  </span>
                  {result?.warning && <p className="mt-1 max-w-72 text-xs leading-relaxed text-amber-700">{result.warning}</p>}
                  {result?.errors.map((rowError) => <p key={rowError} className="mt-1 max-w-72 text-xs leading-relaxed text-destructive">{rowError}</p>)}
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
    </>}
  </section>;
}
