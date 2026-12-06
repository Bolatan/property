import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Email delivery over SMTP (Nodemailer).
 *
 * Environment variables:
 *   SMTP_HOST    e.g. smtp.gmail.com, smtp.zoho.com, smtp-relay.brevo.com
 *   SMTP_PORT    587 (STARTTLS, default) or 465 (implicit TLS)
 *   SMTP_SECURE  "true" for implicit TLS; defaults to true only when SMTP_PORT is 465
 *   SMTP_USER    SMTP login (often the sending mailbox)
 *   SMTP_PASS    SMTP password or app password
 *   EMAIL_FROM   sender, e.g. OiK Investment <hello@yourdomain.com> (defaults to SMTP_USER)
 *   CONTACT_TO   inbox that receives website contact-form messages (defaults to SMTP_USER)
 */

export type MailInput = {
  to: string | string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
};

function env(name: string): string | undefined {
  const value = process.env[name];
  const trimmed = value ? value.trim() : '';
  return trimmed ? trimmed : undefined;
}

function fromAddress(): string | undefined {
  return env('EMAIL_FROM') || env('SMTP_USER');
}

/** True when enough SMTP settings exist to attempt delivery. */
export function emailConfigured(): boolean {
  return Boolean(env('SMTP_HOST') && env('SMTP_USER') && env('SMTP_PASS') && fromAddress());
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let cached: { signature: string; transporter: Transporter } | undefined;

function getTransporter(): Transporter {
  const host = env('SMTP_HOST');
  const user = env('SMTP_USER');
  const pass = env('SMTP_PASS');
  if (!host || !user || !pass) throw new Error('Email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM.');
  const parsedPort = Number(env('SMTP_PORT') || 587);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 587;
  const secureSetting = env('SMTP_SECURE');
  const secure = secureSetting ? secureSetting.toLowerCase() === 'true' : port === 465;

  const signature = [host, port, secure, user, pass].join('|');
  if (!cached || cached.signature !== signature) {
    cached = {
      signature,
      transporter: nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        // Fail fast. Without these a stalled SMTP server can hold a serverless
        // request open until the platform's 300 s limit kills it.
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 20_000,
      }),
    };
  }
  return cached.transporter;
}

/**
 * Sends one email and resolves once the SMTP server has accepted it.
 * Throws if email is not configured or delivery fails; callers decide how to react.
 * Always await this in serverless handlers; work started after the response is sent may be frozen.
 */
export async function sendMail(input: MailInput): Promise<void> {
  const from = fromAddress();
  if (!emailConfigured() || !from) throw new Error('Email is not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM.');
  await getTransporter().sendMail({
    from,
    to: input.to,
    subject: input.subject.replace(/[\r\n]+/g, ' ').slice(0, 200),
    text: input.text,
    html: input.html,
    replyTo: input.replyTo,
  });
}
