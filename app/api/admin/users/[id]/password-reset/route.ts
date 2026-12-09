import { createHash, randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Users } from '@/lib/models';
import { emailConfigured, sendMail } from '@/lib/mailer';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  context: { params: { id: string } },
) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Request origin is invalid.' }, { status: 403 });
  }

  const auth = await getAuthenticatedUser(request);
  if (!auth) return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
  if (auth.user.role !== 'admin') {
    return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  }

  const { id } = context.params;
  if (!id.trim() || id.length > 128) {
    return NextResponse.json({ error: 'A valid user ID is required.' }, { status: 400 });
  }
  if (id === auth.user.id) {
    return NextResponse.json({ error: 'Use account recovery to reset your own password.' }, { status: 400 });
  }
  if (!emailConfigured() || !process.env.APP_URL?.trim()) {
    return NextResponse.json({ error: 'Password reset email is not configured. Contact your system administrator.' }, { status: 503 });
  }

  try {
    const users = await Users();
    const user = await users.findOne(
      { id },
      { projection: { id: 1, email: 1, emailVerified: 1, isActive: 1 } },
    );
    if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    if (user.isActive === false || user.emailVerified !== true) {
      return NextResponse.json({ error: 'Only active, verified accounts can receive a password reset link.' }, { status: 409 });
    }
    if (typeof user.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) {
      return NextResponse.json({ error: 'This account does not have a valid email address.' }, { status: 409 });
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const updated = await users.updateOne(
      { id, emailVerified: true, isActive: { $ne: false } },
      { $set: { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt } },
    );
    if (!updated.matchedCount) {
      return NextResponse.json({ error: 'This account changed. Refresh and try again.' }, { status: 409 });
    }

    const setupUrl = `${process.env.APP_URL.trim().replace(/\/$/, '')}/account?reset=${encodeURIComponent(token)}`;
    try {
      await sendMail({
        to: user.email,
        subject: 'Reset your OiK password',
        text: `An administrator requested a password reset for your OiK account. Use this secure link within 30 minutes to choose a new password: ${setupUrl}`,
      });
    } catch (error) {
      await users.updateOne(
        { id, passwordResetTokenHash: tokenHash },
        { $set: { passwordResetTokenHash: null, passwordResetExpiresAt: null } },
      );
      console.error('Admin password reset email delivery failed', error);
      return NextResponse.json({ error: 'The reset email could not be sent. Please try again.' }, { status: 503 });
    }

    try {
      await (await AuditEvents()).insertOne({
        actorId: auth.user.id,
        action: 'user.password_reset_requested',
        targetType: 'user',
        targetId: id,
        details: { email: user.email },
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Admin password reset audit event failed', error);
    }

    return NextResponse.json({ ok: true, message: `A password reset link was sent to ${user.email}.` });
  } catch (error) {
    console.error('Admin password reset request failed', error);
    return NextResponse.json({ error: 'Unable to send a password reset link.' }, { status: 500 });
  }
}
