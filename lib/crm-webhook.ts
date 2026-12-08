type CrmLeadPayload = {
  platform_lead_id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  source: 'website';
  form_id: string;
  [key: string]: unknown;
};

export async function forwardLeadToCrm(payload: CrmLeadPayload): Promise<void> {
  const endpoint = process.env.CRM_LEAD_WEBHOOK_URL?.trim();
  if (!endpoint) return;

  const secret = process.env.CRM_LEAD_WEBHOOK_SECRET?.trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (secret) headers['X-Webhook-Secret'] = secret;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      console.error(`CRM lead webhook returned HTTP ${response.status}`);
    }
  } catch (error) {
    console.error('CRM lead webhook request failed', error);
  }
}
