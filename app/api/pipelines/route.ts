import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { Pipelines } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { DEFAULT_PIPELINE_STAGES, type SalesPipeline } from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['admin', 'business', 'agent', 'developer']);

function canAccessPipeline(role: string) {
  return STAFF_ROLES.has(role);
}

function serialize(doc: Record<string, unknown>): SalesPipeline {
  return {
    _id: String(doc._id),
    name: String(doc.name || ''),
    description: doc.description ? String(doc.description) : undefined,
    stages: (doc.stages as SalesPipeline['stages']) || DEFAULT_PIPELINE_STAGES,
    isDefault: Boolean(doc.isDefault),
    isActive: doc.isActive !== false,
    createdBy: String(doc.createdBy || ''),
    createdAt: String(doc.createdAt || ''),
    updatedAt: String(doc.updatedAt || ''),
  };
}

async function ensureDefaultPipeline(userId: string) {
  const col = await Pipelines();
  const existing = await col.findOne({ isDefault: true });
  if (existing) return serialize(existing as Record<string, unknown>);
  const now = new Date().toISOString();
  const doc = {
    name: 'Property Sales',
    description: 'Default pipeline for land and property deals',
    stages: DEFAULT_PIPELINE_STAGES,
    isDefault: true,
    isActive: true,
    createdBy: userId,
    createdAt: now,
    updatedAt: now,
  };
  const result = await col.insertOne(doc);
  return serialize({ ...doc, _id: result.insertedId });
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!canAccessPipeline(auth.user.role)) {
    return NextResponse.json({ error: 'Pipeline access is limited to staff roles.' }, { status: 403 });
  }
  try {
    const col = await Pipelines();
    let docs = await col.find({ isActive: { $ne: false } }).sort({ isDefault: -1, name: 1 }).toArray();
    if (docs.length === 0) {
      const def = await ensureDefaultPipeline(auth.user.id);
      return NextResponse.json({ pipelines: [def] });
    }
    return NextResponse.json({ pipelines: docs.map((d) => serialize(d as Record<string, unknown>)) });
  } catch (error) {
    console.error('List pipelines failed', error);
    return NextResponse.json({ error: 'Unable to load pipelines.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!['admin', 'business'].includes(auth.user.role)) {
    return NextResponse.json({ error: 'Only admins can create pipelines.' }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2) return NextResponse.json({ error: 'Pipeline name is required.' }, { status: 400 });
  const stages = Array.isArray(body.stages) && body.stages.length > 0 ? body.stages : DEFAULT_PIPELINE_STAGES;
  const now = new Date().toISOString();
  const doc = {
    name,
    description: typeof body.description === 'string' ? body.description.trim() : '',
    stages,
    isDefault: false,
    isActive: true,
    createdBy: auth.user.id,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const result = await (await Pipelines()).insertOne(doc);
    return NextResponse.json({ pipeline: serialize({ ...doc, _id: result.insertedId }) }, { status: 201 });
  } catch (error) {
    console.error('Create pipeline failed', error);
    return NextResponse.json({ error: 'Unable to create pipeline.' }, { status: 500 });
  }
}
