import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { retryPendingCrmListings } from '@/lib/crm-property-sync';
import { canManageBusiness, canAdminister } from '@/lib/business-permissions';
import { AuditEvents } from '@/lib/models';
export const dynamic = 'force-dynamic';
export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!canManageBusiness(auth.user.role)) return NextResponse.json({ error: 'Business Manager or Administrator access required.' }, { status: 403 });
  if ((process.env.CRM_PROPERTY_WEBHOOK_SECRET?.trim() || '').length < 32) return NextResponse.json({ error: 'CRM synchronization is not configured. Contact your administrator.' }, { status: 503 });
  try {
    // Only administrators can retry deletion tombstones.
    const result = await retryPendingCrmListings(canAdminister(auth.user.role));
    await (await AuditEvents()).insertOne({ actorId: auth.user.id, action: 'property.crm.sync', targetType: 'property', targetId: 'inventory', details: result, createdAt: new Date().toISOString() });
    return NextResponse.json(result);
  } catch { return NextResponse.json({ error: 'Unable to sync listings.' }, { status: 500 }); }
}
