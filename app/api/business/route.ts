import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Inquiries, Inspections, Properties } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { BUSINESS_AUDIT_ACTIONS, canManageBusiness } from '@/lib/business-permissions';
import { buildBusinessReport, reportCsv, reportPdf } from '@/lib/business-report';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!canManageBusiness(auth.user.role)) return NextResponse.json({ error: 'Business Manager or Administrator access required.' }, { status: 403 });
  const format = request.nextUrl.searchParams.get('format');
  if (format && !['csv', 'pdf'].includes(format)) return NextResponse.json({ error: 'Unsupported report format.' }, { status: 400 });
  try {
    const [properties, enquiries, inspections] = await Promise.all([
      (await Properties()).find({}, { projection: { title: 1, listingId: 1, type: 1, status: 1, listingStatus: 1, 'variants.availabilityStatus': 1, verificationStatus: 1, crmListingPending: 1 } }).toArray(),
      (await Inquiries()).find({}, { projection: { propertyId: 1, status: 1 } }).toArray(),
      (await Inspections()).find({}, { projection: { propertyId: 1, status: 1 } }).toArray(),
    ]);
    const report = buildBusinessReport(properties.map(p => ({ ...p, id: String(p._id) })), enquiries, inspections);
    if (format) {
      return new NextResponse(format === 'pdf' ? reportPdf(report) : '\uFEFF' + reportCsv(report), {
        headers: { 'Content-Type': format === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="oik-business-report.' + format + '"', 'Cache-Control': 'private, no-store' },
      });
    }
    // Explicit action allowlist; omit details and user/security administration events.
    const audit = await (await AuditEvents()).find({ action: { $in: BUSINESS_AUDIT_ACTIONS } },
      { projection: { _id: 0, action: 1, actorId: 1, targetType: 1, targetId: 1, createdAt: 1 } })
      .sort({ createdAt: -1 }).limit(50).toArray();
    return NextResponse.json({ report, audit }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Business report load failed', error);
    return NextResponse.json({ error: 'Unable to load business report.' }, { status: 500 });
  }
}
