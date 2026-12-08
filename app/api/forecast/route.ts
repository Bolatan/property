import { NextRequest, NextResponse } from 'next/server';
import { Deals, Pipelines } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { DEFAULT_PIPELINE_STAGES, type CurrencyCode, type ForecastRow, type PipelineStage } from '@/lib/pipeline-types';

export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['admin', 'business', 'agent', 'developer']);

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (!STAFF_ROLES.has(auth.user.role)) return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || 'quarter'; // month | quarter | year
  const currency = (searchParams.get('currency') || 'NGN') as CurrencyCode;
  const pipelineId = searchParams.get('pipelineId');

  const now = new Date();
  let from = new Date(now.getFullYear(), now.getMonth(), 1);
  if (period === 'quarter') from = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  if (period === 'year') from = new Date(now.getFullYear(), 0, 1);
  const fromIso = from.toISOString().slice(0, 10);

  const filter: Record<string, unknown> = { status: { $in: ['open', 'won'] } };
  if (pipelineId) filter.pipelineId = pipelineId;
  if (!['admin', 'business'].includes(auth.user.role)) filter.ownerId = auth.user.id;

  try {
    const [dealDocs, pipeDocs] = await Promise.all([
      (await Deals()).find(filter).toArray(),
      (await Pipelines()).find({}).toArray(),
    ]);
    const stageMap = new Map<string, PipelineStage>();
    for (const p of pipeDocs) {
      for (const s of (p.stages as PipelineStage[]) || DEFAULT_PIPELINE_STAGES) {
        stageMap.set(`${String(p._id)}:${s.key}`, s);
      }
    }
    for (const s of DEFAULT_PIPELINE_STAGES) stageMap.set(`default:${s.key}`, s);

    const byOwner = new Map<string, ForecastRow>();
    let totalWeighted = 0;
    let totalCommitted = 0;
    let openCount = 0;

    for (const d of dealDocs) {
      const dealCurrency = (d.currency as CurrencyCode) || 'NGN';
      if (dealCurrency !== currency) continue;
      const close = d.expectedCloseDate ? String(d.expectedCloseDate).slice(0, 10) : '';
      if (close && close < fromIso && d.status === 'open') continue;

      const stage =
        stageMap.get(`${String(d.pipelineId)}:${d.stageKey}`) ||
        stageMap.get(`default:${d.stageKey}`) ||
        DEFAULT_PIPELINE_STAGES.find((s) => s.key === d.stageKey);
      const prob = stage?.winProbability ?? 0;
      const value = Number(d.value) || 0;
      const weighted = d.status === 'won' ? value : (value * prob) / 100;
      const committed = d.status === 'won' || (stage && stage.winProbability >= 80) ? value : 0;

      const ownerId = String(d.ownerId || 'unassigned');
      const row = byOwner.get(ownerId) || {
        ownerId,
        ownerName: String(d.ownerName || ownerId),
        openDeals: 0,
        weightedValue: 0,
        committedValue: 0,
        currency,
      };
      if (d.status === 'open') {
        row.openDeals += 1;
        openCount += 1;
      }
      row.weightedValue += weighted;
      row.committedValue += committed;
      byOwner.set(ownerId, row);
      totalWeighted += weighted;
      totalCommitted += committed;
    }

    return NextResponse.json({
      period,
      currency,
      from: fromIso,
      totals: {
        openDeals: openCount,
        weightedValue: Math.round(totalWeighted),
        committedValue: Math.round(totalCommitted),
      },
      byOwner: Array.from(byOwner.values()).map((r) => ({
        ...r,
        weightedValue: Math.round(r.weightedValue),
        committedValue: Math.round(r.committedValue),
      })),
    });
  } catch (error) {
    console.error('Forecast failed', error);
    return NextResponse.json({ error: 'Unable to compute forecast.' }, { status: 500 });
  }
}
