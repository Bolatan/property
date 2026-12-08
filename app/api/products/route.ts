import { NextRequest, NextResponse } from 'next/server';
import { Products } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import type { CurrencyCode, Product } from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['admin', 'business', 'agent', 'developer']);

function serialize(doc: Record<string, unknown>): Product {
  return {
    _id: String(doc._id),
    sku: String(doc.sku || ''),
    name: String(doc.name || ''),
    description: doc.description ? String(doc.description) : undefined,
    unitPrice: Number(doc.unitPrice) || 0,
    currency: (doc.currency as CurrencyCode) || 'NGN',
    category: doc.category ? String(doc.category) : undefined,
    isActive: doc.isActive !== false,
    createdAt: String(doc.createdAt || ''),
    updatedAt: String(doc.updatedAt || ''),
  };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const docs = await (await Products()).find({ isActive: { $ne: false } }).sort({ name: 1 }).toArray();
  return NextResponse.json({ products: docs.map((d) => serialize(d as Record<string, unknown>)) });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!['admin', 'business'].includes(auth.user.role)) {
    return NextResponse.json({ error: 'Only admins can add products.' }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const sku = typeof body.sku === 'string' ? body.sku.trim() : `SKU-${Date.now()}`;
  if (name.length < 2) return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
  const now = new Date().toISOString();
  const doc = {
    sku,
    name,
    description: typeof body.description === 'string' ? body.description.trim() : '',
    unitPrice: Number(body.unitPrice) || 0,
    currency: (['NGN', 'USD', 'EUR', 'GBP'].includes(String(body.currency)) ? body.currency : 'NGN') as CurrencyCode,
    category: typeof body.category === 'string' ? body.category.trim() : 'General',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  const result = await (await Products()).insertOne(doc);
  return NextResponse.json({ product: serialize({ ...doc, _id: result.insertedId }) }, { status: 201 });
}
