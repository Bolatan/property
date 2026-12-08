import { NextRequest, NextResponse } from 'next/server';
import { Quotes } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import type { CurrencyCode, Quote, QuoteLineItem } from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['admin', 'business', 'agent', 'developer']);

function serialize(doc: Record<string, unknown>): Quote {
  return {
    _id: String(doc._id),
    dealId: String(doc.dealId || ''),
    quoteNumber: String(doc.quoteNumber || ''),
    status: (doc.status as Quote['status']) || 'draft',
    lineItems: (doc.lineItems as QuoteLineItem[]) || [],
    subtotal: Number(doc.subtotal) || 0,
    taxRate: Number(doc.taxRate) || 0,
    taxAmount: Number(doc.taxAmount) || 0,
    total: Number(doc.total) || 0,
    currency: (doc.currency as CurrencyCode) || 'NGN',
    validUntil: doc.validUntil ? String(doc.validUntil) : undefined,
    notes: doc.notes ? String(doc.notes) : undefined,
    createdBy: String(doc.createdBy || ''),
    createdAt: String(doc.createdAt || ''),
    updatedAt: String(doc.updatedAt || ''),
  };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const dealId = new URL(request.url).searchParams.get('dealId');
  const filter: Record<string, unknown> = {};
  if (dealId) filter.dealId = dealId;
  const docs = await (await Quotes()).find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  return NextResponse.json({ quotes: docs.map((d) => serialize(d as Record<string, unknown>)) });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const dealId = typeof body.dealId === 'string' ? body.dealId : '';
  if (!dealId) return NextResponse.json({ error: 'dealId is required.' }, { status: 400 });
  const lineItems = (Array.isArray(body.lineItems) ? body.lineItems : []) as QuoteLineItem[];
  if (lineItems.length === 0) return NextResponse.json({ error: 'Add at least one line item.' }, { status: 400 });

  const currency = (['NGN', 'USD', 'EUR', 'GBP'].includes(String(body.currency)) ? body.currency : 'NGN') as CurrencyCode;
  const subtotal = lineItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  const taxRate = Number(body.taxRate) || 0;
  const taxAmount = Math.round(subtotal * (taxRate / 100));
  const total = subtotal + taxAmount;
  const now = new Date().toISOString();
  const quoteNumber = `Q-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;

  const doc = {
    dealId,
    quoteNumber,
    status: 'draft' as const,
    lineItems,
    subtotal,
    taxRate,
    taxAmount,
    total,
    currency,
    validUntil: typeof body.validUntil === 'string' ? body.validUntil : undefined,
    notes: typeof body.notes === 'string' ? body.notes.trim() : undefined,
    createdBy: auth.user.id,
    createdAt: now,
    updatedAt: now,
  };
  const result = await (await Quotes()).insertOne(doc);
  return NextResponse.json({ quote: serialize({ ...doc, _id: result.insertedId }) }, { status: 201 });
}
