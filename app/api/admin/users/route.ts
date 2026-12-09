import { createHash, randomBytes, randomUUID, scryptSync } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_USER_ROLES, isAdminUserRole, updateManagedUser } from '@/lib/admin-users';
import { AuditEvents, Users } from '@/lib/models';
import type { UserDoc } from '@/lib/models';
import { emailConfigured, sendMail } from '@/lib/mailer';
import { getAuthenticatedUser } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;
const MAX_OFFSET = 100_000;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function requireAdmin(request: NextRequest) {
  const auth = await getAuthenticatedUser(request);
  if (!auth) return { response: NextResponse.json({ error: 'Please sign in.' }, { status: 401 }) };
  if (auth.user.role !== 'admin') return { response: NextResponse.json({ error: 'Administrator access required.' }, { status: 403 }) };
  return { auth };
}

function safeUser(user: UserDoc) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || null,
    organization: user.organization || null,
    createdAt: user.createdAt,
    isActive: user.isActive !== false,
    emailVerified: typeof user.emailVerified === 'boolean' ? user.emailVerified : null,
    agentVerified: user.role === 'agent' ? user.verified === true : null,
  };
}

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request);
  if (result.response) return result.response;

  try {
    const params = new URL(request.url).searchParams;
    const search = (params.get('search') || '').trim().slice(0, 120);
    const role = params.get('role') || 'all';
    const status = params.get('status') || 'all';
    const rawOffset = Number(params.get('offset') || 0);

    if (role !== 'all' && !isAdminUserRole(role)) {
      return NextResponse.json({ error: 'Role filter is invalid.' }, { status: 400 });
    }
    if (!['all', 'active', 'disabled'].includes(status)) {
      return NextResponse.json({ error: 'Status filter is invalid.' }, { status: 400 });
    }
    if (!Number.isSafeInteger(rawOffset) || rawOffset < 0 || rawOffset > MAX_OFFSET) {
      return NextResponse.json({ error: 'Page offset is invalid.' }, { status: 400 });
    }

    const query: Record<string, unknown> = {};
    if (role !== 'all') query.role = role;
    if (status === 'active') query.isActive = { $ne: false };
    if (status === 'disabled') query.isActive = false;
    if (search) {
      const expression = new RegExp(escapeRegex(search), 'i');
      query.$or = [{ name: expression }, { email: expression }, { organization: expression }];
    }

    const usersCollection = await Users();
    const projection = {
      id: 1,
      name: 1,
      email: 1,
      role: 1,
      phone: 1,
      organization: 1,
      createdAt: 1,
      isActive: 1,
      emailVerified: 1,
      verified: 1,
    };
    const [documents, total, active, disabled, admins] = await Promise.all([
      usersCollection.find(query, { projection }).sort({ createdAt: -1, id: 1 }).skip(rawOffset).limit(PAGE_SIZE).toArray(),
      usersCollection.countDocuments(query),
      usersCollection.countDocuments({ isActive: { $ne: false } }),
      usersCollection.countDocuments({ isActive: false }),
      usersCollection.countDocuments({ role: 'admin', isActive: { $ne: false } }),
    ]);

    return NextResponse.json({
      users: documents.map(safeUser),
      total,
      offset: rawOffset,
      pageSize: PAGE_SIZE,
      viewerId: result.auth!.user.id,
      summary: { total: active + disabled, active, disabled, admins },
      roles: ADMIN_USER_ROLES,
    });
  } catch (error) {
    console.error('Admin user directory load failed', error);
    return NextResponse.json({ error: 'Unable to load users.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Request origin is invalid.' }, { status: 403 });
  }

  const result = await requireAdmin(request);
  if (result.response) return result.response;

  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'User details are invalid.' }, { status: 400 });
    }

    const record = body as Record<string, unknown>;
    const allowedKeys = new Set(['name', 'email', 'role', 'phone', 'organization']);
    if (Object.keys(record).some((key) => !allowedKeys.has(key))) {
      return NextResponse.json({ error: 'User details are invalid.' }, { status: 400 });
    }

    const name = typeof record.name === 'string' ? record.name.trim() : '';
    const email = typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
    const phone = typeof record.phone === 'string' ? record.phone.trim() : '';
    const organization = typeof record.organization === 'string' ? record.organization.trim() : '';
    if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Enter a name and a valid email address.' }, { status: 400 });
    }
    if (phone.length > 40 || organization.length > 160 || (phone && phone.length < 7)) {
      return NextResponse.json({ error: 'Phone or organization details are invalid.' }, { status: 400 });
    }
    if (!isAdminUserRole(record.role)) {
      return NextResponse.json({ error: 'Role is invalid.' }, { status: 400 });
    }
    if (!emailConfigured() || !process.env.APP_URL) {
      return NextResponse.json({ error: 'Account setup email is not configured. Contact your system administrator.' }, { status: 503 });
    }

    const users = await Users();
    if (await users.findOne({ email }, { projection: { id: 1 } })) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }

    const id = randomUUID();
    const resetToken = randomBytes(32).toString('base64url');
    const salt = randomBytes(16).toString('hex');
    const temporaryPassword = randomBytes(48).toString('base64url');
    const user: UserDoc = {
      id,
      name,
      email,
      role: record.role,
      createdAt: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: scryptSync(temporaryPassword, salt, 64).toString('hex'),
      phone: phone || undefined,
      organization: organization || undefined,
      verified: false,
      emailVerified: true,
      isActive: true,
      tokenVersion: 0,
      passwordResetTokenHash: createHash('sha256').update(resetToken).digest('hex'),
      passwordResetExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };

    await users.insertOne(user);
    const setupUrl = `${process.env.APP_URL.replace(/\/$/, '')}/account?reset=${encodeURIComponent(resetToken)}`;
    try {
      await sendMail({
        to: email,
        subject: 'Set up your OiK account',
        text: `An administrator created an OiK account for you. Use this secure link within 30 minutes to choose your password: ${setupUrl}`,
      });
    } catch (error) {
      await users.deleteOne({ id });
      console.error('Admin-created account email delivery failed', error);
      return NextResponse.json({ error: 'The setup email could not be sent. No account was created.' }, { status: 503 });
    }

    await (await AuditEvents()).insertOne({
      actorId: result.auth!.user.id,
      action: 'user.created',
      targetType: 'user',
      targetId: id,
      details: { email, role: user.role },
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, message: `An account setup link was sent to ${email}.` }, { status: 201 });
  } catch (error) {
    console.error('Admin user creation failed', error);
    return NextResponse.json({ error: 'Unable to create this account.' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (request.headers.get('origin') !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Request origin is invalid.' }, { status: 403 });
  }

  const result = await requireAdmin(request);
  if (result.response) return result.response;

  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'User changes are invalid.' }, { status: 400 });
    }

    const record = body as Record<string, unknown>;
    const allowedKeys = new Set(['id', 'role', 'isActive', 'name', 'phone', 'organization']);
    if (Object.keys(record).some((key) => !allowedKeys.has(key))) {
      return NextResponse.json({ error: 'User changes are invalid.' }, { status: 400 });
    }
    if (typeof record.id !== 'string' || !record.id.trim() || record.id.length > 128) {
      return NextResponse.json({ error: 'A valid user ID is required.' }, { status: 400 });
    }

    const hasRole = Object.hasOwn(record, 'role');
    const hasStatus = Object.hasOwn(record, 'isActive');
    const profileFields = ['name', 'phone', 'organization'] as const;
    const hasProfile = profileFields.some((field) => Object.hasOwn(record, field));
    if (Number(hasRole) + Number(hasStatus) + Number(hasProfile) !== 1) {
      return NextResponse.json({ error: 'Change one account area at a time.' }, { status: 400 });
    }

    if (hasProfile) {
      if (!profileFields.every((field) => Object.hasOwn(record, field))) {
        return NextResponse.json({ error: 'Name, phone, and organization are required.' }, { status: 400 });
      }
      const name = typeof record.name === 'string' ? record.name.trim() : '';
      const phone = typeof record.phone === 'string' ? record.phone.trim() : null;
      const organization = typeof record.organization === 'string' ? record.organization.trim() : null;
      if (name.length < 2 || name.length > 120 || phone === null || phone.length > 40 || (phone && phone.length < 7) || organization === null || organization.length > 160) {
        return NextResponse.json({ error: 'Profile details are invalid.' }, { status: 400 });
      }
      const changed = await updateManagedUser(result.auth!.user.id, record.id, {
        profile: { name, phone, organization },
      });
      if (!changed.ok) return NextResponse.json({ error: changed.error }, { status: changed.status });
      return NextResponse.json({ ok: true });
    }

    if (hasRole && !isAdminUserRole(record.role)) {
      return NextResponse.json({ error: 'Role is invalid.' }, { status: 400 });
    }
    if (hasStatus && typeof record.isActive !== 'boolean') {
      return NextResponse.json({ error: 'Account status is invalid.' }, { status: 400 });
    }

    const changed = await updateManagedUser(result.auth!.user.id, record.id, hasRole
      ? { role: record.role as (typeof ADMIN_USER_ROLES)[number] }
      : { isActive: record.isActive as boolean });
    if (!changed.ok) return NextResponse.json({ error: changed.error }, { status: changed.status });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin user update failed', error);
    return NextResponse.json({ error: 'Unable to update this user.' }, { status: 500 });
  }
}
