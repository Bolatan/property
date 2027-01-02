// Chat API bridge only; native Botpress keeps its own transport.
export const CHAT_ACTIVE_POLL_MS = 15_000;
export const CHAT_IDLE_POLL_MS = 60_000;
const ACTIVE_WINDOW_MS = 60_000;

export function chatPollDelay(lastActivityAt: number, now = Date.now(), failed = false) {
  return failed || now - lastActivityAt >= ACTIVE_WINDOW_MS ? CHAT_IDLE_POLL_MS : CHAT_ACTIVE_POLL_MS;
}
