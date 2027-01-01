// Keep these public settings in one place for the native embed and its monitor.
export const botpressBaseUrl = (process.env.NEXT_PUBLIC_BOTPRESS_HOST_URL ??
  'https://vdk-viber-runtime-prod.bot.botpress.host').replace(/\/+$/, '');
export const botpressBotId = process.env.NEXT_PUBLIC_BOTPRESS_BOT_ID ??
  'a5d9e550-51c7-4ae5-ab38-654086f99f35';
export const botpressScriptUrl = process.env.NEXT_PUBLIC_BOTPRESS_WEBCHAT_SCRIPT_URL ??
  `${botpressBaseUrl}/edge/webchat.js`;
export const botpressConfigUrl = `${botpressBaseUrl}/edge/bots/${encodeURIComponent(botpressBotId)}/config`;
export const CHAT_WHATSAPP_URL = 'https://wa.me/2348067802562';
export const CHAT_RETRY_DELAYS = [1000, 3000, 10000] as const;
export const CHAT_REQUEST_TIMEOUT = 8000;

export function isWebchatConfig(value: unknown): value is { webchat: Record<string, unknown> } {
  if (!value || typeof value !== 'object') return false;
  const config = (value as { webchat?: unknown }).webchat;
  return Boolean(config && typeof config === 'object' && !Array.isArray(config));
}

// Never log a customer's text, session ID, or raw vendor error payload.
export function chatFailureCode(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError') return 'timeout';
    // The same class can be loaded through separate ESM/CJS module instances.
    // Accept only known diagnostic codes, never raw vendor error messages.
    if (error.name === 'ChatAvailabilityError' && 'code' in error && typeof error.code === 'string' &&
        (/^(?:config|script)_http_[1-5]\d{2}$/.test(error.code) ||
          ['invalid_config', 'script_invalid_type', 'script_empty', 'script_timeout', 'script_missing_api', 'script_load_error'].includes(error.code))) {
      return error.code;
    }
  }
  return 'network_or_runtime_error';
}
export class ChatAvailabilityError extends Error {
  constructor(public readonly code: string) { super(code); this.name = 'ChatAvailabilityError'; Object.setPrototypeOf(this, ChatAvailabilityError.prototype); }
}

export async function fetchWebchatConfig(): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CHAT_REQUEST_TIMEOUT);
  try {
    const response = await fetch(botpressConfigUrl, { cache: 'no-store', signal: controller.signal, redirect: 'error' });
    if (!response.ok) throw new ChatAvailabilityError(`config_http_${response.status}`);
    const config: unknown = await response.json();
    if (!isWebchatConfig(config)) throw new ChatAvailabilityError('invalid_config');
    return config.webchat;
  } finally { clearTimeout(timeoutId); }
}
