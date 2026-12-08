import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { Deals, Pipelines } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import {
  DEFAULT_PIPELINE_STAGES,
  type CurrencyCode,
  type Deal,
  type PipelineStage,
  type StageHistoryEntry,
} from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['admin', 'business', 'agent', 'developer']);

function oid(id: string) {
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
}

function serialize(doc: Record<string, unknown>): Deal {
  return {
    _id: String(doc._id),
    pipelineId: String(doc.pipelineId || ''),
    stageKey: String(doc.stageKey || 'lead'),
    title: String(doc.title || ''),
    propertyId: doc.propertyId ? String(doc.propertyId) : null,
    propertyTitle: doc.propertyTitle ? String(doc.propertyTitle) : undefined,
    contactName: String(doc.contactName || ''),
    contactEmail: doc.contactEmail ? String(doc.contactEmail) : undefined,
    contactPhone: doc.contactPhone ? String(doc.contactPhone) : undefined,
    value: Number(doc.value) || 0,
    currency: (doc.currency as CurrencyCode) || 'NGN',
    expectedCloseDate: doc.expectedCloseDate ? String(doc.expectedCloseDate) : undefined,
    ownerId: String(doc.ownerId || ''),
    ownerName: doc.ownerName ? String(doc.ownerName) : undefined,
    nextStep: doc.nextStep ? String(doc.nextStep) : undefined,
    status: (doc.status as Deal['status']) || 'open',
    lossReason: doc.lossReason ? String(doc.lossReason) : undefined,
    stageHistory: (doc.stageHistory as StageHistoryEntry[]) || [],
    productIds: Array.isArray(doc.productIds) ? doc.productIds.map(String) : [],
    notes: doc.notes ? String(doc.notes) : undefined,
    createdBy: String(doc.createdBy || ''),
    createdAt: String(doc.createdAt || ''),
    updatedAt: String(doc.updatedAt || ''),
  };
}

async function getStages(pipelineId: string): Promise<PipelineStage[]> {
  const docs = await (await Pipelines()).find({}).toArray();
  const matched = docs.find((p) => String(p._id) === pipelineId) || docs.find((p) => p.isDefault);
  return (matched?.stages as PipelineStage[]) || DEFAULT_PIPELINE_STAGES;
}

function missingRequired(deal: Record<string, unknown>, stage: PipelineStage): string[] {
  const missing: string[] = [];
  for (const field of stage.requiredFields || []) {
    if (field === 'value' && !(Number(deal.value) > 0)) missing.push('deal value');
    if (field === 'currency' && !deal.currency) missing.push('currency');
    if (field === 'expectedCloseDate' && !deal.expectedCloseDate) missing.push('expected close date');
    if (field === 'ownerId' && !deal.ownerId) missing.push('owner');
    if (field === 'nextStep' && !(typeof deal.nextStep === 'string' && deal.nextStep.trim())) missing.push('next step');
    if (field === 'contactName' && !(typeof deal.contactName === 'string' && deal.contactName.trim().length >= 2)) missing.push('contact name');
    if (field === 'contactEmail' && !(typeof deal.contactEmail === 'string' && deal.contactEmail.includes('@'))) missing.push('contact email');
    if (field === 'contactPhone' && !(typeof deal.contactPhone === 'string' && deal.contactPhone.trim().length >= 7)) missing.push('contact phone');
    if (field === 'lossReason' && !(typeof deal.lossReason === 'string' && deal.lossReason.trim())) missing.push('loss reason');
  }
  return missing;
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: 'Invalid deal id.' }, { status: 400 });
  const doc = await (await Deals()).findOne({ _id: id });
  if (!doc) return NextResponse.json({ error: 'Deal not found.' }, { status: 404 });
  if (!['admin', 'business'].includes(auth.user.role) && doc.ownerId !== auth.user.id) {
    return NextResponse.json({ error: 'You can only view your own deals.' }, { status: 403 });
  }
  return NextResponse.json({ deal: serialize(doc as Record<string, unknown>) });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: 'Invalid deal id.' }, { status: 400 });
  const existing = await (await Deals()).findOne({ _id: id });
  if (!existing) return NextResponse.json({ error: 'Deal not found.' }, { status: 404 });
  if (!['admin', 'business'].includes(auth.user.role) && existing.ownerId !== auth.user.id) {
    return NextResponse.json({ error: 'You can only update your own deals.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const update: Record<string, unknown> = { updatedAt: now };
  const stringFields = ['title', 'contactName', 'contactEmail', 'contactPhone', 'nextStep', 'notes', 'lossReason', 'propertyTitle', 'ownerName', 'expectedCloseDate'] as const;
  for (const f of stringFields) {
    if (typeof body[f] === 'string') update[f] = String(body[f]).trim();
  }
  if (body.propertyId !== undefined) update.propertyId = body.propertyId ? String(body.propertyId) : null;
  if (body.value !== undefined) update.value = Number(body.value) || 0;
  if (typeof body.currency === 'string' && ['NGN', 'USD', 'EUR', 'GBP'].includes(body.currency)) update.currency = body.currency;
  if (typeof body.ownerId === 'string' && body.ownerId) update.ownerId = body.ownerId;
  if (Array.isArray(body.productIds)) update.productIds = body.productIds.map(String);

  // Stage change with required-field enforcement and history
  if (typeof body.stageKey === 'string' && body.stageKey !== existing.stageKey) {
    const stages = await getStages(String(existing.pipelineId));
    const target = stages.find((s) => s.key === body.stageKey);
    if (!target) return NextResponse.json({ error: 'Unknown stage.' }, { status: 400 });

    const merged = { ...existing, ...update };
    if (typeof body.lossReason === 'string') merged.lossReason = body.lossReason.trim();
    const missing = missingRequired(merged as Record<string, unknown>, target);
    if (missing.length > 0) {
      return NextResponse.json({
        error: `Cannot move to "${target.name}". Missing: ${missing.join(', ')}.`,
        missing,
      }, { status: 400 });
    }

    update.stageKey = target.key;
    if (target.isWon) update.status = 'won';
    else if (target.isLost) update.status = 'lost';
    else update.status = 'open';

    const entry: StageHistoryEntry = {
      fromStageKey: String(existing.stageKey),
      toStageKey: target.key,
      changedBy: auth.user.id,
      changedAt: now,
      note: typeof body.stageNote === 'string' ? body.stageNote : undefined,
    };
    update.stageHistory = [...((existing.stageHistory as StageHistoryEntry[]) || []), entry];
  }

  const result = await (await Deals()).findOneAndUpdate({ _id: id }, { $set: update }, { returnDocument: 'after', includeResultMetadata: false });
  if (!result) return NextResponse.json({ error: 'Deal not found.' }, { status: 404 });
  return NextResponse.json({ deal: serialize(result as Record<string, unknown>) });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!['admin', 'business'].includes(auth.user.role)) {
    return NextResponse.json({ error: 'Only admins can delete deals.' }, { status: 403 });
  }
  const id = oid(params.id);
  if (!id) return NextResponse.json({ error: 'Invalid deal id.' }, { status: 400 });
  const res = await (await Deals()).deleteOne({ _id: id });
  if (res.deletedCount === 0) return NextResponse.json({ error: 'Deal not found.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
