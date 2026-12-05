import { randomBytes, createHmac, timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Payments, Properties, Users } from '@/lib/models';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';
const currency = 'NGN';
function error(message: string, status: number) { return NextResponse.json({ error: message }, { status }); }
function paystackKey() { return process.env.PAYSTACK_SECRET_KEY; }

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return error('Please sign in before making a payment.', 401);
  const key = paystackKey();
  if (!key) return error('Payments are not configured. Contact the platform team.', 503);
  try {
    const body = await request.json();
    const kind = body.kind;
    if (!['featured_listing', 'subscription'].includes(kind)) return error('Unsupported payment service.', 400);
    let amount: number;
    let targetId: string | undefined;
    let plan: string | undefined;
    if (kind === 'featured_listing') {
      targetId = typeof body.listingId === 'string' ? body.listingId : '';
      if (!targetId) return error('A listing ID is required.', 400);
      const listing = await (await Properties()).findOne({ listingId: targetId });
      if (!listing) return error('Listing not found.', 404);
      if (listing.ownerId !== auth.user.id && listing.agentId !== auth.user.id && auth.user.role !== 'admin') return error('You cannot promote this listing.', 403);
      amount = Number(process.env.FEATURED_LISTING_PRICE_KOBO);
      if (!Number.isSafeInteger(amount) || amount <= 0) return error('Featured listing pricing is not configured.', 503);
    } else {
      const requestedPlan = typeof body.plan === 'string' ? body.plan : '';
      if (requestedPlan !== 'monthly' && requestedPlan !== 'annual') return error('Choose a valid monthly or annual plan.', 400);
      plan = requestedPlan;
      const prices: Record<'monthly' | 'annual', number> = {
        monthly: Number(process.env.AGENCY_MONTHLY_PRICE_KOBO),
        annual: Number(process.env.AGENCY_ANNUAL_PRICE_KOBO),
      };
      amount = prices[requestedPlan];
      if (!['agent', 'owner', 'developer'].includes(auth.user.role)) return error('This account type cannot subscribe.', 403);
      if (!Number.isSafeInteger(amount) || amount <= 0) return error('Subscription pricing is not configured.', 503);
    }

    const reference = `oik_${randomBytes(18).toString('hex')}`;
    const siteUrl = process.env.APP_URL || request.nextUrl.origin;
    const payment = { reference, userId: auth.user.id, email: auth.user.email, kind: kind as 'featured_listing' | 'subscription', targetId, plan, amount, currency, status: 'pending' as const, createdAt: new Date().toISOString() };
    await (await Payments()).insertOne(payment);
    const gatewayResponse = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: auth.user.email, amount, currency, reference, callback_url: `${siteUrl.replace(/\/$/, '')}/account/payments?reference=${encodeURIComponent(reference)}`, metadata: { userId: auth.user.id, kind, targetId, plan } }),
    });
    const gateway = await gatewayResponse.json();
    if (!gatewayResponse.ok || !gateway.status || !gateway.data?.authorization_url) {
      await (await Payments()).updateOne({ reference }, { $set: { status: 'failed', gatewayResponse: gateway } });
      return error('Payment gateway could not initialize this transaction.', 502);
    }
    await (await Payments()).updateOne({ reference }, { $set: { authorizationUrl: gateway.data.authorization_url } });
    return NextResponse.json({ authorizationUrl: gateway.data.authorization_url, reference, amount, currency });
  } catch (cause) {
    console.error('Payment initialization failed', cause);
    return error('Unable to start payment right now.', 500);
  }
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return error('Please sign in to check payments.', 401);
  const reference = request.nextUrl.searchParams.get('reference');
  if (!reference) return error('Payment reference is required.', 400);
  try {
    const payments = await Payments();
    const payment = await payments.findOne({ reference, userId: auth.user.id });
    if (!payment) return error('Payment not found.', 404);
    if (payment.status !== 'success') {
      const key = paystackKey();
      if (!key) return error('Payments are not configured.', 503);
      const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' });
      const result = await response.json();
      const gatewayPayment = result?.data;
      if (!response.ok || !result?.status || gatewayPayment?.status !== 'success' || gatewayPayment?.reference !== reference || Number(gatewayPayment?.amount) !== payment.amount || gatewayPayment?.currency !== payment.currency) {
        return NextResponse.json({ status: payment.status, message: 'Payment has not been confirmed.' });
      }
      const paidAt = typeof gatewayPayment.paid_at === 'string' ? gatewayPayment.paid_at : new Date().toISOString();
      await payments.updateOne({ reference, status: 'pending' }, { $set: { status: 'success', paidAt, gatewayResponse: { channel: gatewayPayment.channel, transaction_date: gatewayPayment.transaction_date, receipt: gatewayPayment.receipt_number } } });
      if (payment.kind === 'featured_listing' && payment.targetId) {
        await (await Properties()).updateOne({ listingId: payment.targetId, $or: [{ ownerId: auth.user.id }, { agentId: auth.user.id }] }, { $set: { featured: true, sponsoredUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() } });
      } else if (payment.kind === 'subscription' && payment.plan) {
        const duration = payment.plan === 'annual' ? 365 : 30;
        await (await Users()).updateOne({ id: auth.user.id }, { $set: { subscription: { plan: payment.plan, status: 'active', startedAt: paidAt, expiresAt: new Date(Date.now() + duration * 24 * 60 * 60 * 1000).toISOString(), paymentReference: reference } } });
      }
      await (await AuditEvents()).insertOne({ actorId: auth.user.id, action: 'payment.confirmed', targetType: 'payment', targetId: reference, details: { kind: payment.kind, amount: payment.amount, currency: payment.currency }, createdAt: new Date().toISOString() });
      return NextResponse.json({ status: 'success', receipt: { reference, amount: payment.amount, currency: payment.currency, paidAt, service: payment.kind } });
    }
    return NextResponse.json({ status: payment.status, receipt: { reference, amount: payment.amount, currency: payment.currency, paidAt: payment.paidAt, service: payment.kind } });
  } catch (cause) {
    console.error('Payment verification failed', cause);
    return error('Unable to verify payment right now.', 500);
  }
}

/** Paystack webhook. Configure this URL in Paystack; signature is verified with the secret key. */
export async function PUT(request: NextRequest) {
  const key = paystackKey();
  if (!key) return error('Payments are not configured.', 503);
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature') || '';
  const expected = createHmac('sha512', key).update(rawBody).digest();
  const actual = Buffer.from(signature, 'hex');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return error('Invalid webhook signature.', 401);
  try {
    const event = JSON.parse(rawBody);
    if (event.event !== 'charge.success' || typeof event.data?.reference !== 'string') return NextResponse.json({ received: true });
    const payment = await (await Payments()).findOne({ reference: event.data.reference });
    if (!payment || Number(event.data.amount) !== payment.amount || event.data.currency !== payment.currency || payment.status === 'success') return NextResponse.json({ received: true });
    // Webhook confirms the payment record. Service activation is performed by the authenticated verify endpoint.
    await (await Payments()).updateOne({ reference: payment.reference, status: 'pending' }, { $set: { status: 'success', paidAt: event.data.paid_at || new Date().toISOString(), gatewayResponse: { channel: event.data.channel, transaction_date: event.data.transaction_date, source: 'webhook' } } });
    return NextResponse.json({ received: true });
  } catch (cause) {
    console.error('Payment webhook processing failed', cause);
    return error('Unable to process payment webhook.', 500);
  }
}
