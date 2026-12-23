import { normalizePropertyType, PROPERTY_CATEGORIES, type Property } from './property-types';
import type { Inquiry, Inspection } from './property-types';

type Listing = Pick<Property, 'title' | 'listingId' | 'type' | 'status' | 'listingStatus' | 'verificationStatus'> & { id: string; crmListingPending?: boolean };
type Lead = Pick<Inquiry, 'propertyId' | 'status'>;
type Visit = Pick<Inspection, 'propertyId' | 'status'>;

export function buildBusinessReport(listings: Listing[], enquiries: Lead[], inspections: Visit[]) {
  const available = (p: Listing) => p.status !== 'sold' && (!p.listingStatus || p.listingStatus === 'available');
  const converted = enquiries.filter(row => row.status === 'converted').length;
  const index = new Map<string, { enquiries: number; converted: number; inspections: number }>();
  for (const p of listings) {
    const counts = { enquiries: 0, converted: 0, inspections: 0 };
    index.set(p.id, counts);
    if (p.listingId) index.set(p.listingId, counts);
  }
  for (const row of enquiries) {
    const counts = row.propertyId && index.get(row.propertyId);
    if (counts) { counts.enquiries++; if (row.status === 'converted') counts.converted++; }
  }
  for (const row of inspections) {
    const counts = index.get(row.propertyId); if (counts) counts.inspections++;
  }
  return {
    metrics: {
      totalListings: listings.length, activeListings: listings.filter(available).length,
      pendingListings: listings.filter(p => p.listingStatus === 'pending' || p.verificationStatus === 'pending').length,
      totalEnquiries: enquiries.length, convertedEnquiries: converted,
      conversionRate: enquiries.length ? Math.round(1000 * converted / enquiries.length) / 10 : 0,
      inspectionRequests: inspections.length,
      crmPending: listings.filter(p => p.crmListingPending !== false).length,
    },
    categories: PROPERTY_CATEGORIES.map(category => {
      const properties = listings.filter(p => normalizePropertyType(p.type) === category);
      return { category, total: properties.length, available: properties.filter(available).length };
    }),
    properties: listings.map(p => ({
      id: p.listingId || p.id, title: p.title, category: normalizePropertyType(p.type) || 'unknown',
      status: p.listingStatus || p.status, ...index.get(p.id)!,
      crmStatus: p.crmListingPending === false ? 'synced' : 'pending',
    })).sort((a, b) => b.enquiries - a.enquiries || a.title.localeCompare(b.title)),
  };
}
export type BusinessReport = ReturnType<typeof buildBusinessReport>;

export function reportCsv(report: BusinessReport) {
  const escape = (value: string | number) => {
    let text = String(value);
    // Prevent spreadsheet formula execution for titles and identifiers.
    if (/^[\s]*[=+\-@\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  const rows: (string | number)[][] = [
    ['Metric', 'Value'], ...Object.entries(report.metrics), [],
    ['Category', 'Total', 'Available'], ...report.categories.map(c => [c.category, c.total, c.available]), [],
    ['Listing ID', 'Property', 'Category', 'Status', 'Enquiries', 'Converted', 'Inspections', 'CRM sync'],
    ...report.properties.map(p => [p.id, p.title, p.category, p.status, p.enquiries, p.converted, p.inspections, p.crmStatus]),
  ];
  return rows.map(row => row.map(escape).join(',')).join('\r\n');
}

// A small, dependency-free text PDF report. All text is escaped and paginated;
// report content is aggregate commercial data, not personal lead information.
export function reportPdf(report: BusinessReport): string {
  const label = (key: string) => key.replace(/[A-Z]/g, char => ' ' + char.toLowerCase());
  const lines = [
    'OiK Investment Limited - Business performance report',
    '', ...Object.entries(report.metrics).map(([key, value]) => label(key) + ': ' + value + (key === 'conversionRate' ? '%' : '')),
    '', 'Property categories', ...report.categories.map(c => c.category + ': ' + c.total + ' total, ' + c.available + ' available'),
    '', 'Property performance (enquiries / converted / inspections / CRM)',
    ...report.properties.flatMap(p => [
      p.title + ' [' + p.category + ']',
      '  ' + p.id + ' | ' + p.status + ' | ' + p.enquiries + ' / ' + p.converted + ' / ' + p.inspections + ' / ' + p.crmStatus,
    ]),
  ].flatMap(line => {
    const ascii = line.normalize('NFKD').replace(/[^\x20-\x7e]/g, '?');
    return ascii.match(/.{1,50}/g) || [''];
  });
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += 43) pages.push(lines.slice(i, i + 43));
  const escape = (line: string) => line.replace(/[\\()]/g, '\\$&');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const refs: string[] = [];
  pages.forEach((page, index) => {
    const pageId = objects.length + 1;
    refs.push(pageId + ' 0 R');
    const content = 'BT /F1 10 Tf 48 790 Td 16 TL\n' + page.map(line => '(' + escape(line) + ') Tj T*').join('\n') + '\nET\nBT /F1 9 Tf 48 34 Td (Page ' + (index + 1) + ' of ' + pages.length + ') Tj ET\n';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (pageId + 1) + ' 0 R >>');
    objects.push('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream');
  });
  objects[1] = '<< /Type /Pages /Kids [' + refs.join(' ') + '] /Count ' + refs.length + ' >>';
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(pdf.length); pdf += (index + 1) + ' 0 obj\n' + object + '\nendobj\n'; });
  const xref = pdf.length;
  pdf += 'xref\n0 ' + offsets.length + '\n0000000000 65535 f \n';
  offsets.slice(1).forEach(offset => { pdf += String(offset).padStart(10, '0') + ' 00000 n \n'; });
  return pdf + 'trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
}
