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

export type ManagedUserChange = { role?: UserRole; isActive?: boolean };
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
    { projection: { id: 1, role: 1, isActive: 1, tokenVersion: 1 } },
  );

  if (!user) return { ok: false, status: 404, error: 'User not found.' };

  const nextRole = change.role ?? user.role;
  const currentIsActive = user.isActive !== false;
  const nextIsActive = change.isActive ?? currentIsActive;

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
