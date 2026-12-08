import { NextRequest, NextResponse } from 'next/server';
import { Deals, Pipelines } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { DEFAULT_PIPELINE_STAGES, type CurrencyCode, type Deal, type StageHistoryEntry } from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['admin', 'business', 'agent', 'developer']);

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

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) {
    return NextResponse.json({ error: 'Pipeline access is limited to staff roles.' }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const pipelineId = searchParams.get('pipelineId');
  const ownerId = searchParams.get('ownerId');
  const status = searchParams.get('status');
  const filter: Record<string, unknown> = {};
  if (pipelineId) filter.pipelineId = pipelineId;
  if (ownerId) filter.ownerId = ownerId;
  if (status) filter.status = status;
  // Agents only see their own deals unless admin/business
  if (!['admin', 'business'].includes(auth.user.role)) {
    filter.ownerId = auth.user.id;
  }
  try {
    const docs = await (await Deals()).find(filter).sort({ updatedAt: -1 }).limit(500).toArray();
    return NextResponse.json({ deals: docs.map((d) => serialize(d as Record<string, unknown>)) });
  } catch (error) {
    console.error('List deals failed', error);
    return NextResponse.json({ error: 'Unable to load deals.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) {
    return NextResponse.json({ error: 'Pipeline access is limited to staff roles.' }, { status: 403 });
  }
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const contactName = typeof body.contactName === 'string' ? body.contactName.trim() : '';
  if (title.length < 2) return NextResponse.json({ error: 'Deal title is required.' }, { status: 400 });
  if (contactName.length < 2) return NextResponse.json({ error: 'Contact name is required.' }, { status: 400 });

  let pipelineId = typeof body.pipelineId === 'string' ? body.pipelineId : '';
  if (!pipelineId) {
    const def = await (await Pipelines()).findOne({ isDefault: true });
    if (!def) return NextResponse.json({ error: 'No default pipeline. Open Pipeline once to seed it.' }, { status: 400 });
    pipelineId = String(def._id);
  }
  const pipeline = await (await Pipelines()).findOne({ _id: pipelineId as never }) ||
    await (await Pipelines()).findOne({ isDefault: true });
  // pipeline id may be string stored — try both
  let stages = DEFAULT_PIPELINE_STAGES;
  const pipeDocs = await (await Pipelines()).find({}).toArray();
  const matched = pipeDocs.find((p) => String(p._id) === pipelineId) || pipeDocs.find((p) => p.isDefault);
  if (matched?.stages?.length) stages = matched.stages as typeof DEFAULT_PIPELINE_STAGES;
  const stageKey = typeof body.stageKey === 'string' && stages.some((s) => s.key === body.stageKey)
    ? String(body.stageKey)
    : stages[0]?.key || 'lead';

  const now = new Date().toISOString();
  const ownerId = typeof body.ownerId === 'string' && body.ownerId ? body.ownerId : auth.user.id;
  const history: StageHistoryEntry[] = [{
    fromStageKey: null,
    toStageKey: stageKey,
    changedBy: auth.user.id,
    changedAt: now,
    note: 'Deal created',
  }];
  const doc = {
    pipelineId,
    stageKey,
    title,
    propertyId: body.propertyId ? String(body.propertyId) : null,
    propertyTitle: typeof body.propertyTitle === 'string' ? body.propertyTitle : undefined,
    contactName,
    contactEmail: typeof body.contactEmail === 'string' ? body.contactEmail.trim().toLowerCase() : undefined,
    contactPhone: typeof body.contactPhone === 'string' ? body.contactPhone.trim() : undefined,
    value: Number(body.value) || 0,
    currency: (['NGN', 'USD', 'EUR', 'GBP'].includes(String(body.currency)) ? body.currency : 'NGN') as CurrencyCode,
    expectedCloseDate: typeof body.expectedCloseDate === 'string' ? body.expectedCloseDate : undefined,
    ownerId,
    ownerName: ownerId === auth.user.id ? auth.user.name : (typeof body.ownerName === 'string' ? body.ownerName : undefined),
    nextStep: typeof body.nextStep === 'string' ? body.nextStep.trim() : undefined,
    status: 'open' as const,
    stageHistory: history,
    productIds: Array.isArray(body.productIds) ? body.productIds.map(String) : [],
    notes: typeof body.notes === 'string' ? body.notes.trim() : undefined,
    createdBy: auth.user.id,
    createdAt: now,
    updatedAt: now,
  };
  try {
    const result = await (await Deals()).insertOne(doc);
    return NextResponse.json({ deal: serialize({ ...doc, _id: result.insertedId }) }, { status: 201 });
  } catch (error) {
    console.error('Create deal failed', error);
    return NextResponse.json({ error: 'Unable to create deal.' }, { status: 500 });
  }
}
