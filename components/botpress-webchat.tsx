'use client';

import { useRef } from 'react';
import Script from 'next/script';

const defaultBaseUrl = 'https://vdk-viber-runtime-prod.bot.botpress.host';
const botId =
  process.env.NEXT_PUBLIC_BOTPRESS_BOT_ID ??
  'a5d9e550-51c7-4ae5-ab38-654086f99f35';
const baseUrl =
  process.env.NEXT_PUBLIC_BOTPRESS_HOST_URL ?? defaultBaseUrl;
const scriptUrl =
  process.env.NEXT_PUBLIC_BOTPRESS_WEBCHAT_SCRIPT_URL ??
  `${baseUrl}/edge/webchat.js`;

interface VdkWebchatConfig {
  [key: string]: unknown;
}

declare global {
  interface Window {
    VdkEdgeWebchat?: {
      mount: (options: VdkWebchatConfig & {
        mode: 'bubble';
        baseUrl: string;
        botId: string;
      }) => void;
    };
    vdkEdgeWebchatMounted?: boolean;
  }
}

export function BotpressWebchat() {
  const mounted = useRef(false);

  return (
    <>
      <link rel="stylesheet" href={`${baseUrl}/edge/webchat.css`} />
      <Script
        id="botpress-edge-webchat"
        src={scriptUrl}
        strategy="afterInteractive"
        onReady={() => {
          if (mounted.current || window.vdkEdgeWebchatMounted) return;
          const webchat = window.VdkEdgeWebchat;
          if (!webchat) return;

          mounted.current = true;
          window.vdkEdgeWebchatMounted = true;

          void fetch(`${baseUrl}/edge/bots/${botId}/config`)
            .then((response) => {
              if (!response.ok) {
                throw new Error(`Botpress config request failed (${response.status})`);
              }
              return response.json() as Promise<{ webchat: VdkWebchatConfig }>;
            })
            .then(({ webchat: config }) => {
              webchat.mount({
                ...config,
                mode: 'bubble',
                baseUrl,
                botId,
              });
            })
            .catch((error: unknown) => {
              mounted.current = false;
              window.vdkEdgeWebchatMounted = false;
              console.error('Botpress Webchat failed to initialize', error);
            });
        }}
      />
    </>
  );
}
