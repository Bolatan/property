import { NextRequest, NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { forwardLeadToCrm } from '@/lib/crm-webhook';
import { Inquiries } from '@/lib/models';
import { emailConfigured, escapeHtml, sendMail } from '@/lib/mailer';
import { syncInquiryToCrm } from '@/lib/crm-lead-sync';

export const dynamic = 'force-dynamic';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort spam brake: at most 5 messages per IP per hour per server instance.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recentHits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (recentHits.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  hits.push(now);
  recentHits.set(ip, hits);
  if (recentHits.size > 5000) {
    recentHits.forEach((times, key) => {
      if (!times.some((time) => now - time < WINDOW_MS)) recentHits.delete(key);
    });
  }
  return hits.length > MAX_PER_WINDOW;
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Website contact form (components/contact-form.tsx).
 * The message is saved first so it is never lost, then emailed to CONTACT_TO
 * (falling back to SMTP_USER) with Reply-To set to the visitor.
 * The visitor sees success if the message was saved OR emailed.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid request.', 400);
  }

  // Honeypot: real visitors never see or fill this field, bots usually do.
  if (typeof body.website === 'string' && body.website.trim()) return NextResponse.json({ ok: true }, { status: 201 });

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  const errors: string[] = [];
  if (name.length < 2) errors.push('full name (at least 2 characters)');
  if (!EMAIL_PATTERN.test(email)) errors.push('a valid email address');
  if (phone.length < 7) errors.push('a phone number (at least 7 digits)');
  if (message.length < 5) errors.push('a message (at least a few words)');

  if (errors.length > 0) {
    const list =
      errors.length === 1
        ? errors[0]
        : errors.length === 2
          ? `${errors[0]} and ${errors[1]}`
          : `${errors.slice(0, -1).join(', ')}, and ${errors[errors.length - 1]}`;
    return jsonError(`Please enter ${list}.`, 400);
  }

  const forwarded = request.headers.get('x-forwarded-for');
  const ip = (forwarded ? forwarded.split(',')[0].trim() : '') || 'unknown';
  if (rateLimited(ip)) return jsonError('Too many messages. Please try again later or call us directly.', 429);

  const record = {
    name: name.slice(0, 200),
    email: email.slice(0, 320),
    phone: phone.slice(0, 50),
    message: message.slice(0, 4000),
    propertyId: null,
    propertyTitle: 'General enquiry',
    ownerId: null,
    createdAt: new Date().toISOString(),
    status: 'new' as const,
    crmSyncPending: true,
  };

  let saved = false;
  let emailed = false;
  let crmSaved = false;
  const submissionId = new ObjectId();

  try {
    const inserted = await (await Inquiries()).insertOne({ ...record, _id: submissionId });
    saved = true;
    crmSaved = await syncInquiryToCrm(inserted.insertedId, record);
  } catch (error) {
    console.error('Contact message could not be saved', error);
  }

  // If local storage was unavailable, still attempt the same submission ID via CRM.
  if (!saved) crmSaved = await forwardLeadToCrm({
    platform_lead_id: submissionId.toString(), source: 'website', form_id: 'site-contact',
    name: record.name, email: record.email, phone: record.phone, message: record.message,
    created_time: record.createdAt,
  });

  const recipient = (process.env.CONTACT_TO || '').trim() || (process.env.SMTP_USER || '').trim();
  if (emailConfigured() && recipient) {
    try {
      await sendMail({
        to: recipient,
        replyTo: record.email,
        subject: `Website enquiry from ${record.name}`,
        text: `New message from the OiK website contact form\n\nName: ${record.name}\nEmail: ${record.email}\nPhone: ${record.phone}\n\nMessage:\n${record.message}\n`,
        html: `<p><strong>New message from the OiK website contact form</strong></p><p>Name: ${escapeHtml(record.name)}<br>Email: ${escapeHtml(record.email)}<br>Phone: ${escapeHtml(record.phone)}</p><p style="white-space:pre-wrap">${escapeHtml(record.message)}</p>`,
      });
      emailed = true;
    } catch (error) {
      console.error('Contact message email could not be sent', error);
    }
  }

  if (!saved && !emailed && !crmSaved) return jsonError('We could not send your message right now. Please try again shortly.', 503);
  return NextResponse.json({ ok: true }, { status: 201 });
}
