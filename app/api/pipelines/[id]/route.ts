import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { Pipelines } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { DEFAULT_PIPELINE_STAGES, type SalesPipeline } from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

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

function oid(id: string) {
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: 'Invalid pipeline id.' }, { status: 400 });
  const doc = await (await Pipelines()).findOne({ _id: id });
  if (!doc) return NextResponse.json({ error: 'Pipeline not found.' }, { status: 404 });
  return NextResponse.json({ pipeline: serialize(doc as Record<string, unknown>) });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!['admin', 'business'].includes(auth.user.role)) {
    return NextResponse.json({ error: 'Only admins can update pipelines.' }, { status: 403 });
  }
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: 'Invalid pipeline id.' }, { status: 400 });
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const update: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim().length >= 2) update.name = body.name.trim();
  if (typeof body.description === 'string') update.description = body.description.trim();
  if (Array.isArray(body.stages) && body.stages.length > 0) update.stages = body.stages;
  if (typeof body.isActive === 'boolean') update.isActive = body.isActive;
  if (typeof body.isDefault === 'boolean' && body.isDefault) {
    await (await Pipelines()).updateMany({}, { $set: { isDefault: false } });
    update.isDefault = true;
  }
  const result = await (await Pipelines()).findOneAndUpdate({ _id: id }, { $set: update }, { returnDocument: 'after', includeResultMetadata: false });
  if (!result) return NextResponse.json({ error: 'Pipeline not found.' }, { status: 404 });
  return NextResponse.json({ pipeline: serialize(result as Record<string, unknown>) });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!['admin', 'business'].includes(auth.user.role)) {
    return NextResponse.json({ error: 'Only admins can delete pipelines.' }, { status: 403 });
  }
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: 'Invalid pipeline id.' }, { status: 400 });
  const doc = await (await Pipelines()).findOne({ _id: id });
  if (!doc) return NextResponse.json({ error: 'Pipeline not found.' }, { status: 404 });
  if (doc.isDefault) return NextResponse.json({ error: 'Cannot delete the default pipeline.' }, { status: 400 });
  await (await Pipelines()).updateOne({ _id: id }, { $set: { isActive: false, updatedAt: new Date().toISOString() } });
  return NextResponse.json({ ok: true });
}
