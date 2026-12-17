import {test} from 'node:test';
import assert from 'node:assert/strict';
import {forwardLeadToCrm} from '../lib/crm-webhook';
test('only an explicit CRM acknowledgement clears a pending submission', async () => {
  const oldFetch = globalThis.fetch;
  const oldEndpoint = process.env.CRM_LEAD_WEBHOOK_URL;
  const oldSecret = process.env.CRM_LEAD_WEBHOOK_SECRET;
  process.env.CRM_LEAD_WEBHOOK_URL = 'https://example.invalid/backend/v1/oik/public/website-leads';
  process.env.CRM_LEAD_WEBHOOK_SECRET = 'test-secret';
  const payload = {source:'website' as const, form_id:'inspection-request',platform_lead_id:'inspection-123',name:'Test',email:'test@example.com',phone:'08000000000',message:'',property_id:'P1',property_title:'Test estate',preferred_at:'2026-12-18T10:00:00.000Z'};
  try {
    for (const [status, ok, result] of [[201,true,true],[200,true,true],[202,false,false],[401,false,false]] as const) {
      globalThis.fetch = async (_url, options) => {
        assert.equal(new Headers(options?.headers).get('X-Webhook-Secret'),'test-secret');
        assert.deepEqual(JSON.parse(String(options?.body)),payload);
        assert.equal(options?.redirect,'manual');
        return new Response(JSON.stringify({ok}),{status});
      };
      assert.equal(await forwardLeadToCrm(payload),result);
    }
    globalThis.fetch = async () => {throw new Error('Network outage')};
    assert.equal(await forwardLeadToCrm(payload),false);
  } finally {
    globalThis.fetch=oldFetch;
    if(oldEndpoint===undefined)delete process.env.CRM_LEAD_WEBHOOK_URL;else process.env.CRM_LEAD_WEBHOOK_URL=oldEndpoint;
    if(oldSecret===undefined)delete process.env.CRM_LEAD_WEBHOOK_SECRET;else process.env.CRM_LEAD_WEBHOOK_SECRET=oldSecret;
  }
});
