import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alertRequired, confirmedProbe, probeChat } from '../lib/chat-health-probe.ts';
import { ChatAvailabilityError, chatFailureCode, isWebchatConfig, CHAT_WHATSAPP_URL, CHAT_RETRY_DELAYS } from '../lib/botpress-edge.ts';
import { chatApiBridgeEnabled } from '../lib/customer-chat-mode.ts';

test('confirm native configuration only accepts a webchat object', () => {
  assert.equal(isWebchatConfig({ webchat: { botName: 'OiK' } }), true);
  for (const value of [null, {}, {webchat: []}, {webchat: null}, {webchat: 'bad'}]) assert.equal(isWebchatConfig(value), false);
});
test('endpoint checks distinguish failed config from healthy script', async () => {
  const health = await probeChat(async () => { throw new ChatAvailabilityError('config_http_503'); }, async () => {});
  assert.equal(health.state, 'down');
  assert.equal(health.config, 'config_http_503');
  assert.equal(health.script, 'ok');
});
test('unknown errors are sanitized and deadlines classified', () => {
  assert.equal(chatFailureCode(new Error('secret payload')), 'network_or_runtime_error');
  const error = new Error(); error.name = 'AbortError';
  assert.equal(chatFailureCode(error), 'timeout');
});
test('availability diagnostics survive separate module instances without exposing arbitrary codes', () => {
  class OtherAvailabilityError extends Error {
    constructor(code) { super(code); this.name = 'ChatAvailabilityError'; this.code = code; }
  }
  assert.equal(chatFailureCode(new OtherAvailabilityError('config_http_503')), 'config_http_503');
  assert.equal(chatFailureCode(new OtherAvailabilityError('script_missing_api')), 'script_missing_api');
  assert.equal(chatFailureCode(new OtherAvailabilityError('secret payload')), 'network_or_runtime_error');
  assert.equal(chatFailureCode(Object.assign(new Error('secret payload'), { code: 'config_http_503' })), 'network_or_runtime_error');
});
test('transient failure is checked again; healthy check is not repeated', async () => {
  const failed = { state: 'down', config: 'timeout', script: 'ok', checkedAt: 'now' };
  const healthy = { ...failed, state: 'up', config: 'ok' };
  let calls = 0;
  assert.deepEqual(await confirmedProbe(async () => ++calls === 1 ? failed : healthy), healthy);
  assert.equal(calls, 2);
  calls = 0;
  assert.deepEqual(await confirmedProbe(async () => { calls++; return healthy; }), healthy);
  assert.equal(calls, 1);
});
test('outage alerts deduplicate and recovery is sent only after a down alert', () => {
  assert.equal(alertRequired('down'), true);
  assert.equal(alertRequired('down', 'down'), false);
  assert.equal(alertRequired('up', 'down'), true);
  assert.equal(alertRequired('up', 'up'), false);
  assert.equal(alertRequired('up'), false);
});
test('native remains the default and legacy flag alone cannot change it', () => {
  assert.equal(chatApiBridgeEnabled({CRM_CHAT_ENABLED:'true'}), false);
  assert.equal(chatApiBridgeEnabled({CRM_CHAT_PROVIDER:'chat-api',CRM_CHAT_ENABLED:'true',BOTPRESS_BRIDGE_SECRET:'x'.repeat(32)}), true);
  assert.equal(CHAT_WHATSAPP_URL, 'https://wa.me/2348067802562');
  assert.deepEqual(CHAT_RETRY_DELAYS, [1000,3000,10000]);
});
