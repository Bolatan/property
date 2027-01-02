import { ensurePerformanceIndexes } from '@/lib/performance-indexes';
import { retryPendingCrmListings } from '@/lib/crm-property-sync';
import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { retryPendingCrmLeads } from '@/lib/crm-lead-sync';

export const dynamic = 'force-dynamic';
async function retry() {
  try { const [leads,propertyListings] = await Promise.all([retryPendingCrmLeads(),retryPendingCrmListings()]); return NextResponse.json({...leads,propertyListings}); }
  catch { return NextResponse.json({ error: 'Unable to retry CRM leads' }, { status: 500 }); }
}
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) return NextResponse.json({error:'Cron secret not configured'}, {status:503});
  const actual = Buffer.from(req.headers.get('authorization') || '');
  const target = Buffer.from('Bearer ' + expected);
  if(actual.length !== target.length || !timingSafeEqual(actual,target)) return NextResponse.json({error:'Unauthorized'}, {status:401});
  const response = await retry();
  // No new cron or interval; build any missing non-unique indexes only after
  // the existing scheduled synchronization attempt has finished.
  if (response.ok) await ensurePerformanceIndexes().catch(() => console.warn('Performance index setup deferred'));
  return response;
}
export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(req);
  if(auth?.user.role !== 'admin') return NextResponse.json({error:'Forbidden'}, {status:403});
  return retry();
}
