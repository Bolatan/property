import { Router, type Request, type Response, type NextFunction } from 'express';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { Inquiries, Properties, Users, type PropertyDoc, type UserDoc } from './models';
import type { UserProfile, UserRole } from './property-types';

const router = Router();
const PUBLIC_ROLES: UserRole[] = ['seeker', 'owner', 'agent', 'developer'];
const TOKEN_COOKIE = 'oik_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;

type Session = Pick<UserProfile, 'id' | 'email' | 'name' | 'role'> & { exp: number };

function secret() {
  const key = process.env.SESSION_SECRET;
  if (!key && process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET must be set in production.');
  return key || 'local-development-secret-change-before-deploy';
}

function sign(payload: Session) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret()).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

function verify(token?: string): Session | null {
  if (!token) return null;
  const [encoded, supplied] = token.split('.');
  if (!encoded || !supplied) return null;
  const expected = createHmac('sha256', secret()).update(encoded).digest();
  let actual: Buffer;
  try { actual = Buffer.from(supplied, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as Session;
    if (session.exp <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch { return null; }
}

function cookieValue(req: Request, key: string) {
  const header = req.headers.cookie || '';
  const part = header.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${key}=`));
  return part ? decodeURIComponent(part.slice(key.length + 1)) : undefined;
}

function setSessionCookie(res: Response, token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${TOKEN_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_SECONDS}${secure}`);
}

function clearSessionCookie(res: Response) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${TOKEN_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

function publicUser(user: UserDoc): UserProfile {
  return { id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt, phone: user.phone, organization: user.organization, verified: user.verified };
}

function currentSession(req: Request) {
  return verify(cookieValue(req, TOKEN_COOKIE));
}

function requireRoles(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const session = currentSession(req);
    if (!session) { res.status(401).json({ error: 'Please sign in to continue.' }); return; }
    if (!roles.includes(session.role)) { res.status(403).json({ error: 'Your account role cannot access this feature.' }); return; }
    res.locals.session = session;
    next();
  };
}

router.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, organization } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof password !== 'string' || password.length < 12 || !PUBLIC_ROLES.includes(role)) {
      res.status(400).json({ error: 'Enter your name, a valid email, choose an account type, and use a password with at least 12 characters.' }); return;
    }
    const users = await Users();
    if (await users.findOne({ email: normalizedEmail })) { res.status(409).json({ error: 'An account with this email already exists.' }); return; }
    const salt = randomBytes(16).toString('hex');
    const passwordHash = scryptSync(password, salt, 64).toString('hex');
    const user: UserDoc = {
      id: randomUUID(), email: normalizedEmail, name: name.trim().slice(0, 120), role,
      createdAt: new Date().toISOString(), passwordHash, passwordSalt: salt,
      phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : undefined,
      organization: typeof organization === 'string' ? organization.trim().slice(0, 160) : undefined,
      verified: false,
    };
    await users.insertOne(user);
    const { passwordHash: _hash, passwordSalt: _salt, ...profile } = user;
    setSessionCookie(res, sign({ id: user.id, email: user.email, name: user.name, role: user.role, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS }));
    res.status(201).json({ user: profile });
  } catch (error) {
    console.error('Registration failed', error);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

router.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = await (await Users()).findOne({ email }) as UserDoc | null;
    if (!user || typeof user.passwordSalt !== 'string' || typeof user.passwordHash !== 'string') { res.status(401).json({ error: 'Email or password is incorrect.' }); return; }
    const actual = scryptSync(password, user.passwordSalt, 64);
    const expected = Buffer.from(user.passwordHash, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) { res.status(401).json({ error: 'Email or password is incorrect.' }); return; }
    setSessionCookie(res, sign({ id: user.id, email: user.email, name: user.name, role: user.role, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS }));
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error('Login failed', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/api/auth/logout', (_req, res) => { clearSessionCookie(res); res.json({ ok: true }); });
router.get('/api/auth/me', (req, res) => {
  const session = currentSession(req);
  if (!session) { res.status(401).json({ error: 'Not signed in.' }); return; }
  res.json({ user: session });
});

// Admin/business accounts must be provisioned by an operator with a secret key;
// public registration can never assign privileged roles.
router.post('/api/auth/bootstrap-admin', async (req, res) => {
  try {
    const bootstrapKey = process.env.ADMIN_BOOTSTRAP_KEY;
    if (!bootstrapKey || req.get('x-admin-bootstrap-key') !== bootstrapKey) { res.status(404).json({ error: 'Not found.' }); return; }
    const users = await Users();
    if (await users.countDocuments({ role: 'admin' })) { res.status(409).json({ error: 'An administrator has already been provisioned.' }); return; }
    const { name, email, password } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || typeof password !== 'string' || password.length < 16) { res.status(400).json({ error: 'Name, valid email and password of at least 16 characters are required.' }); return; }
    if (await users.findOne({ email: normalizedEmail })) { res.status(409).json({ error: 'An account with this email already exists.' }); return; }
    const salt = randomBytes(16).toString('hex');
    const user: UserDoc = { id: randomUUID(), email: normalizedEmail, name: name.trim(), role: 'admin', createdAt: new Date().toISOString(), passwordSalt: salt, passwordHash: scryptSync(password, salt, 64).toString('hex'), verified: true };
    await users.insertOne(user);
    res.status(201).json({ ok: true, email: user.email });
  } catch (error) { console.error('Admin provisioning failed', error); res.status(500).json({ error: 'Unable to provision administrator.' }); }
});

router.get('/api/dashboard', requireRoles('seeker', 'owner', 'agent', 'developer', 'admin', 'business'), async (_req, res) => {
  try {
    const session = res.locals.session as Session;
    const [listings, inquiries, users] = await Promise.all([Properties(), Inquiries(), Users()]);
    if (session.role === 'admin' || session.role === 'business') {
      const [listingCount, leadCount, userCount, pendingVerification] = await Promise.all([
        listings.countDocuments(), inquiries.countDocuments(), users.countDocuments(), listings.countDocuments({ verificationStatus: 'pending' }),
      ]);
      res.json({ role: session.role, metrics: { listings: listingCount, leads: leadCount, users: userCount, pendingVerification } }); return;
    }
    if (session.role === 'seeker') {
      res.json({ role: session.role, metrics: { savedProperties: 0, inquiries: 0 }, message: 'Your saved listings and inquiries will appear here.' }); return;
    }
    const [listingCount, leadCount] = await Promise.all([
      listings.countDocuments({ ownerId: session.id }), inquiries.countDocuments({ ownerId: session.id }),
    ]);
    res.json({ role: session.role, metrics: { listings: listingCount, leads: leadCount, profileVerified: false } });
  } catch (error) { console.error('Dashboard load failed', error); res.status(500).json({ error: 'Unable to load your dashboard.' }); }
});

router.post('/api/listings', requireRoles('owner', 'agent', 'developer'), async (req, res) => {
  try {
    const session = res.locals.session as Session;
    const body = req.body ?? {};
    const requiredStrings = ['title', 'location', 'state', 'description', 'image'];
    if (requiredStrings.some((key) => typeof body[key] !== 'string' || !body[key].trim()) || !['land', 'house', 'apartment', 'commercial'].includes(body.type) || !['for-sale', 'rent'].includes(body.status) || !Number.isFinite(body.price) || body.price <= 0 || !Number.isFinite(body.areaSqm) || body.areaSqm <= 0) {
      res.status(400).json({ error: 'Complete the listing details with a valid type, transaction, price and area.' }); return;
    }
    const listing: PropertyDoc = {
      listingId: randomUUID(), ownerId: session.id, title: body.title.trim().slice(0, 160), location: body.location.trim().slice(0, 160), state: body.state.trim().slice(0, 80),
      type: body.type, status: body.status, price: body.price, priceLabel: typeof body.priceLabel === 'string' ? body.priceLabel.slice(0, 40) : undefined,
      bedrooms: Number.isInteger(body.bedrooms) && body.bedrooms >= 0 ? body.bedrooms : 0,
      bathrooms: Number.isInteger(body.bathrooms) && body.bathrooms >= 0 ? body.bathrooms : 0,
      areaSqm: body.areaSqm, image: body.image.trim().slice(0, 1000), description: body.description.trim().slice(0, 4000), featured: false, verified: false, verificationStatus: 'pending',
    };
    await (await Properties()).insertOne(listing);
    res.status(201).json({ ok: true, listingId: listing.listingId, verificationStatus: 'pending' });
  } catch (error) { console.error('Listing submission failed', error); res.status(500).json({ error: 'Unable to submit listing.' }); }
});

router.patch('/api/admin/listings/:listingId/verification', requireRoles('admin'), async (req, res) => {
  const status = req.body?.status;
  if (!['verified', 'rejected'].includes(status)) { res.status(400).json({ error: 'Status must be verified or rejected.' }); return; }
  try {
    const result = await (await Properties()).updateOne({ listingId: req.params.listingId }, { $set: { verificationStatus: status, verified: status === 'verified', verifiedAt: new Date().toISOString() } });
    if (!result.matchedCount) { res.status(404).json({ error: 'Listing not found.' }); return; }
    res.json({ ok: true, status });
  } catch (error) { console.error('Listing verification failed', error); res.status(500).json({ error: 'Unable to update verification.' }); }
});

export default router;
