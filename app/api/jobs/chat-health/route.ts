import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/next-auth';
import { runChatHealthMonitor } from '@/lib/chat-health-monitor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
async function run() {
  try {
    const result = await runChatHealthMonitor();
    return json(result, 'state' in result && (result.state === 'down' || result.alert === 'failed') ? 503 : 200);
  } catch {
    console.error('[chat-health] monitor execution failed');
    return json({ error: 'Chat monitor execution failed' }, 503);
  }
}
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return json({ error: 'Cron secret not configured' }, 503);
  const actual = Buffer.from(req.headers.get('authorization') || '');
  const expected = Buffer.from('Bearer ' + secret);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return json({ error: 'Unauthorized' }, 401);
  return run();
}
export async function POST(req: NextRequest) {
  if (req.headers.get('origin') && req.headers.get('origin') !== req.nextUrl.origin) return json({ error: 'Forbidden' }, 403);
  const auth = await getAuthenticatedUser(req);
  if (auth?.user.role !== 'admin') return json({ error: 'Forbidden' }, 403);
  return run();
}
