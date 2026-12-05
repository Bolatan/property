import { createHmac, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';
import { Users, type UserDoc } from './models';
import type { UserProfile } from './property-types';

export type AuthSession = Pick<UserProfile, 'id' | 'email' | 'name' | 'role'> & { exp: number; version?: number };

export async function getAuthenticatedUser(request: NextRequest): Promise<{ session: AuthSession; user: UserDoc } | null> {
  const token = request.cookies.get('oik_session')?.value;
  const key = process.env.SESSION_SECRET;
  if (!token || !key) return null;
  const [encoded, supplied] = token.split('.');
  if (!encoded || !supplied) return null;
  const expected = createHmac('sha256', key).update(encoded).digest();
  const actual = Buffer.from(supplied, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as AuthSession;
    if (!session.id || session.exp <= Math.floor(Date.now() / 1000)) return null;
    const user = await (await Users()).findOne({ id: session.id });
    if (!user || user.isActive === false || (user.tokenVersion ?? 0) !== (session.version ?? 0)) return null;
    return { session: { ...session, role: user.role, email: user.email, name: user.name }, user };
  } catch {
    return null;
  }
}
