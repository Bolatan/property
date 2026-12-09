import { randomBytes, scryptSync } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { AuditEvents, Users } from '@/lib/models';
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
    return NextResponse.json({ error: 'Use account recovery to change your own password.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Password details are invalid.' }, { status: 400 });
  }
  const record = body as Record<string, unknown>;
  if (Object.keys(record).length !== 1 || typeof record.password !== 'string' || record.password.length < 12 || record.password.length > 256) {
    return NextResponse.json({ error: 'Password must be between 12 and 256 characters.' }, { status: 400 });
  }

  try {
    const users = await Users();
    const user = await users.findOne(
      { id },
      { projection: { id: 1, email: 1, emailVerified: 1, isActive: 1 } },
    );
    if (!user) return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    if (user.isActive === false || user.emailVerified !== true) {
      return NextResponse.json({ error: 'Only active, verified accounts can have a password set.' }, { status: 409 });
    }

    const salt = randomBytes(16).toString('hex');
    const updated = await users.updateOne(
      { id, emailVerified: true, isActive: { $ne: false } },
      {
        $set: {
          passwordSalt: salt,
          passwordHash: scryptSync(record.password, salt, 64).toString('hex'),
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
        $inc: { tokenVersion: 1 },
      },
    );
    if (!updated.matchedCount) {
      return NextResponse.json({ error: 'This account changed. Refresh and try again.' }, { status: 409 });
    }

    try {
      await (await AuditEvents()).insertOne({
        actorId: auth.user.id,
        action: 'user.password_set_by_admin',
        targetType: 'user',
        targetId: id,
        details: { email: user.email },
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Admin password set audit event failed', error);
    }

    return NextResponse.json({ ok: true, message: 'Password updated. Existing sessions were revoked.' });
  } catch (error) {
    console.error('Admin password set failed', error);
    return NextResponse.json({ error: 'Unable to set this password.' }, { status: 500 });
  }
}
