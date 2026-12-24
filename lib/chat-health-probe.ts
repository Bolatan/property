import { botpressScriptUrl, CHAT_REQUEST_TIMEOUT, ChatAvailabilityError, chatFailureCode, fetchWebchatConfig } from './botpress-edge';

export type ChatHealth = { state: 'up' | 'down'; config: string; script: string; checkedAt: string };
async function checkScript(): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHAT_REQUEST_TIMEOUT);
  try {
    const response = await fetch(botpressScriptUrl, { cache: 'no-store', redirect: 'error', signal: controller.signal });
    if (!response.ok) throw new ChatAvailabilityError(`script_http_${response.status}`);
    // A 200 HTML error page is not a usable JavaScript bundle.
    const type = response.headers.get('content-type') || '';
    if (!/javascript|ecmascript/i.test(type)) throw new ChatAvailabilityError('script_invalid_type');
    const body = await response.text();
    if (!body.trim()) throw new ChatAvailabilityError('script_empty');
  } finally { clearTimeout(timer); }
}
async function check(fn: () => Promise<unknown>): Promise<string> {
  try { await fn(); return 'ok'; } catch (error) { return chatFailureCode(error); }
}
export async function probeChat(config: () => Promise<unknown> = fetchWebchatConfig, script: () => Promise<unknown> = checkScript): Promise<ChatHealth> {
  const [configResult, scriptResult] = await Promise.all([check(config), check(script)]);
  return { state: configResult === 'ok' && scriptResult === 'ok' ? 'up' : 'down',
    config: configResult, script: scriptResult, checkedAt: new Date().toISOString() };
}
export async function confirmedProbe(probe = probeChat): Promise<ChatHealth> {
  const first = await probe();
  return first.state === 'up' ? first : probe();
}
export function alertRequired(state: ChatHealth['state'], lastNotified?: ChatHealth['state']): boolean {
  return state === 'down' ? lastNotified !== 'down' : lastNotified === 'down';
}
