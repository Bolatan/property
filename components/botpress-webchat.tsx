'use client';

import { useEffect, useState } from 'react';
import {
  botpressBaseUrl, botpressBotId, botpressScriptUrl, CHAT_REQUEST_TIMEOUT,
  CHAT_RETRY_DELAYS, CHAT_WHATSAPP_URL, ChatAvailabilityError, chatFailureCode, fetchWebchatConfig,
} from '@/lib/botpress-edge';

declare global {
  interface Window {
    VdkEdgeWebchat?: {
      mount: (options: Record<string, unknown> & { mode: 'bubble'; baseUrl: string; botId: string }) => unknown;
    };
    vdkEdgeWebchatMounted?: boolean;
  }
}

let initialization: Promise<void> | undefined;
function loadScript(): Promise<void> {
  if (window.VdkEdgeWebchat) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = botpressScriptUrl;
    script.async = true;
    const finish = (error?: string) => {
      clearTimeout(timer);
      script.onload = null;
      script.onerror = null;
      if (error) { script.remove(); reject(new ChatAvailabilityError(error)); }
      else resolve();
    };
    const timer = setTimeout(() => finish('script_timeout'), CHAT_REQUEST_TIMEOUT);
    script.onload = () => finish(window.VdkEdgeWebchat ? undefined : 'script_missing_api');
    script.onerror = () => finish('script_load_error');
    document.head.appendChild(script);
  });
}

function ensureMounted(): Promise<void> {
  if (window.vdkEdgeWebchatMounted) return Promise.resolve();
  if (!initialization) {
    initialization = (async () => {
      // Sequential initialization avoids overlapping script loads if config fails.
      await loadScript();
      const config = await fetchWebchatConfig();
      const webchat = window.VdkEdgeWebchat;
      if (!webchat) throw new ChatAvailabilityError('script_missing_api');
      // Native Edge handles its own reconnect/retry and preserves its session.
      // Never resend user messages or clear storage as part of recovery.
      await webchat.mount({
        ...config,
        mode: 'bubble',
        baseUrl: botpressBaseUrl,
        botId: botpressBotId,
        unavailableContact: CHAT_WHATSAPP_URL,
        unavailableMessage: 'We’re having trouble responding right now. Please try again, or contact us on WhatsApp.',
        replyTimeoutSeconds: typeof config.replyTimeoutSeconds === 'number' &&
          Number.isFinite(config.replyTimeoutSeconds) && config.replyTimeoutSeconds >= 15 &&
          config.replyTimeoutSeconds <= 300 ? config.replyTimeoutSeconds : 60,
      });
      window.vdkEdgeWebchatMounted = true;
    })().finally(() => { initialization = undefined; });
  }
  return initialization;
}

export function BotpressWebchat() {
  const [status, setStatus] = useState<'connecting' | 'ready' | 'unavailable'>('connecting');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    // A stalled vendor mount must not hide the alternative contact channel.
    const watchdog = setTimeout(() => { if (active && !window.vdkEdgeWebchatMounted) setStatus('unavailable'); }, 20000);
    const attempt = async () => {
      if (!active) return;
      setStatus(attempts === 0 ? 'connecting' : 'unavailable');
      try {
        await ensureMounted();
        if (active) setStatus('ready');
      } catch (error) {
        console.warn('[botpress-webchat] initialization failed', { reason: chatFailureCode(error), attempt: attempts + 1 });
        if (!active) return;
        setStatus('unavailable');
        if (attempts < CHAT_RETRY_DELAYS.length) {
          timer = setTimeout(() => { void attempt(); }, CHAT_RETRY_DELAYS[attempts++]);
        }
      }
    };
    const online = () => { if (!window.vdkEdgeWebchatMounted) setRetry(value => value + 1); };
    window.addEventListener('online', online);
    void attempt();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      clearTimeout(watchdog);
      window.removeEventListener('online', online);
    };
  }, [retry]);

  return (
    <>
      <link rel="stylesheet" href={`${botpressBaseUrl}/edge/webchat.css`} />
      {status !== 'ready' && (
        <aside aria-live="polite" className="fixed bottom-5 right-5 z-[70] max-w-[calc(100vw-40px)] rounded-xl border border-primary/20 bg-brand-surface p-4 text-sm text-card-foreground shadow-lg">
          <p>{status === 'connecting' ? 'Connecting to OiK chat…' : 'Chat is temporarily unavailable.'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <a href={CHAT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">Chat on WhatsApp</a>
            {status === 'unavailable' && <button type="button" onClick={() => setRetry(value => value + 1)} className="underline">Try again</button>}
          </div>
        </aside>
      )}
    </>
  );
}
