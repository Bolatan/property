import type { Filter } from 'mongodb';
import { AuditEvents, Users, type UserDoc } from '@/lib/models';
import type { UserRole } from '@/lib/property-types';

export const ADMIN_USER_ROLES: UserRole[] = [
  'seeker',
  'buyer',
  'tenant',
  'owner',
  'agent',
  'developer',
  'business',
  'admin',
];

export function isAdminUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && ADMIN_USER_ROLES.includes(value as UserRole);
}

export type ManagedUserChange =
  | { role: UserRole }
  | { isActive: boolean }
  | { profile: { name: string; phone: string; organization: string } };
export type ManagedUserResult =
  | { ok: true }
  | { ok: false; status: number; error: string };

export async function updateManagedUser(
  actorId: string,
  targetId: string,
  change: ManagedUserChange,
): Promise<ManagedUserResult> {
  const users = await Users();
  const user = await users.findOne(
    { id: targetId },
    { projection: { id: 1, name: 1, phone: 1, organization: 1, role: 1, isActive: 1, tokenVersion: 1 } },
  );

  if (!user) return { ok: false, status: 404, error: 'User not found.' };

  if ('profile' in change) {
    const { name, phone, organization } = change.profile;
    const profileFields = ['name', 'phone', 'organization'] as const;
    const currentValues = { name: user.name, phone: user.phone, organization: user.organization };
    const nextValues = { name, phone: phone || undefined, organization: organization || undefined };
    const changedFields = profileFields.filter((field) => currentValues[field] !== nextValues[field]);
    if (!changedFields.length) return { ok: true };

    const expectedProfile: Filter<UserDoc> = { id: targetId };
    for (const field of profileFields) {
      expectedProfile[field] = currentValues[field] === undefined
        ? { $exists: false }
        : currentValues[field];
    }

    const setFields: Record<string, string> = { name };
    const unsetFields: Record<string, ''> = {};
    for (const field of ['phone', 'organization'] as const) {
      const value = nextValues[field];
      if (value === undefined) unsetFields[field] = '';
      else setFields[field] = value;
    }
    const update = {
      $set: setFields,
      ...(Object.keys(unsetFields).length ? { $unset: unsetFields } : {}),
    };
    const updated = await users.updateOne(expectedProfile, update);
    if (!updated.matchedCount) {
      return { ok: false, status: 409, error: 'This profile changed. Refresh and try again.' };
    }

    await (await AuditEvents()).insertOne({
      actorId,
      action: 'user.profile.updated',
      targetType: 'user',
      targetId,
      details: { fields: changedFields },
      createdAt: new Date().toISOString(),
    });
    return { ok: true };
  }

  const nextRole = 'role' in change ? change.role : user.role;
  const currentIsActive = user.isActive !== false;
  const nextIsActive = 'isActive' in change ? change.isActive : currentIsActive;

  if (!isAdminUserRole(nextRole) || typeof nextIsActive !== 'boolean') {
    return { ok: false, status: 400, error: 'User changes are invalid.' };
  }

  if (targetId === actorId && (nextRole !== user.role || !nextIsActive)) {
    return { ok: false, status: 400, error: 'You cannot change your own administrator access.' };
  }

  if (nextRole === user.role && nextIsActive === currentIsActive) return { ok: true };

  if (user.role === 'admin' && currentIsActive && (nextRole !== 'admin' || !nextIsActive)) {
    const activeAdmins = await users.countDocuments({ role: 'admin', isActive: { $ne: false } });
    if (activeAdmins <= 1) {
      return { ok: false, status: 409, error: 'At least one active administrator must remain.' };
    }
  }

  const expectedUser: Filter<UserDoc> = { id: targetId, role: user.role };
  if (user.isActive === undefined) expectedUser.isActive = { $exists: false };
  else expectedUser.isActive = user.isActive;
  if (user.tokenVersion === undefined) expectedUser.tokenVersion = { $exists: false };
  else expectedUser.tokenVersion = user.tokenVersion;

  const updated = await users.updateOne(
    expectedUser,
    {
      $set: {
        role: nextRole,
        isActive: nextIsActive,
        tokenVersion: (user.tokenVersion ?? 0) + 1,
      },
    },
  );

  if (!updated.matchedCount) {
    return { ok: false, status: 409, error: 'This account changed. Refresh and try again.' };
  }

  const action = nextRole !== user.role ? 'user.role.changed' : 'user.status.changed';
  const details = nextRole !== user.role
    ? { previousRole: user.role, role: nextRole }
    : { isActive: nextIsActive };
  await (await AuditEvents()).insertOne({
    actorId,
    action,
    targetType: 'user',
    targetId,
    details,
    createdAt: new Date().toISOString(),
  });

  return { ok: true };
}
