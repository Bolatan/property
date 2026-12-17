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

export async function forwardLeadToCrm(payload: CrmLeadPayload): Promise<boolean> {
  const endpoint = process.env.CRM_LEAD_WEBHOOK_URL?.trim();
  if (!endpoint) return false;

  const secret = process.env.CRM_LEAD_WEBHOOK_SECRET?.trim();
  const protectionBypass = process.env.CRM_VERCEL_PROTECTION_BYPASS?.trim();
  if (!secret) {
    console.error('CRM lead webhook signing secret is not configured');
    return false;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Webhook-Secret': secret,
  };
  if (protectionBypass) headers['x-vercel-protection-bypass'] = protectionBypass;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    if (response.status >= 300 && response.status < 400) {
      console.error(`CRM lead webhook was redirected with HTTP ${response.status}; check deployment protection`);
      return false;
    }
    if (!response.ok) {
      console.error(`CRM lead webhook returned HTTP ${response.status}`);
      return false;
    }
    const result = await response.json().catch(() => null);
    return result?.ok === true;
  } catch (error) {
    console.error('CRM lead webhook request failed', error);
    return false;
  }
}
