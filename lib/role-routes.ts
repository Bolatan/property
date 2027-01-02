import { invalidatePropertyCache } from './public-cache';
import { listingCreated, listingChanged, syncPropertyListing } from './crm-property-sync';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { Inquiries, Inspections, Properties, Users, type PropertyDoc, type UserDoc } from './models';
import { canonicalLga } from './nigeria-lgas';
import { normalizePropertyType, type UserProfile, type UserRole } from './property-types';
import { emailConfigured, sendMail } from './mailer';

const router = Router();
const PUBLIC_ROLES: UserRole[] = ['buyer', 'tenant', 'owner', 'agent', 'developer'];
const TOKEN_COOKIE = 'oik_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const EMAIL_TOKEN_SECONDS = 60 * 60;
const RESET_TOKEN_SECONDS = 30 * 60;
type Session = Pick<UserProfile, 'id' | 'email' | 'name' | 'role'> & { exp: number; version: number };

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
  const actual = Buffer.from(supplied, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const session = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as Session;
    return session.exp > Math.floor(Date.now() / 1000) ? session : null;
  } catch { return null; }
}
function hashToken(token: string) { return createHash('sha256').update(token).digest('hex'); }
function cookieValue(req: Request) {
  const item = (req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${TOKEN_COOKIE}=`));
  if (!item) return undefined;
  try { return decodeURIComponent(item.slice(TOKEN_COOKIE.length + 1)); } catch { return undefined; }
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
  return { id: user.id, email: user.email, name: user.name, role: user.role, createdAt: user.createdAt, phone: user.phone, organization: user.organization, verified: user.verified, emailVerified: user.emailVerified === true, isActive: user.isActive !== false };
}
function newSession(user: UserDoc): Session {
  return { id: user.id, email: user.email, name: user.name, role: user.role, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS, version: user.tokenVersion ?? 0 };
}
async function authenticatedUser(req: Request): Promise<{ session: Session; user: UserDoc } | null> {
  const session = verify(cookieValue(req));
  if (!session) return null;
  const user = await (await Users()).findOne({ id: session.id }) as UserDoc | null;
  if (!user || user.isActive === false || (user.tokenVersion ?? 0) !== session.version) return null;
  return { session: { ...session, role: user.role, email: user.email, name: user.name }, user };
}
function requireRoles(...roles: UserRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const auth = await authenticatedUser(req);
      if (!auth) { clearSessionCookie(res); res.status(401).json({ error: 'Please sign in to continue.' }); return; }
      if (!roles.includes(auth.user.role)) { res.status(403).json({ error: 'Your account role cannot access this feature.' }); return; }
      res.locals.session = auth.session;
      res.locals.user = auth.user;
      next();
    } catch (error) { next(error); }
  };
}
function validEmail(value: unknown): value is string {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
async function sendAccountEmail(to: string, subject: string, text: string, link: string) {
  if (process.env.NODE_ENV !== 'production' && (!emailConfigured() || !process.env.APP_URL)) {
    console.info(`[local account email] ${to}: ${link}`);
    return;
  }
  if (!emailConfigured() || !process.env.APP_URL) throw new Error('Configure SMTP_HOST, SMTP_USER, SMTP_PASS, EMAIL_FROM and APP_URL to enable account emails.');
  await sendMail({ to, subject, text: `${text}\n\n${link}` });
}
function appUrl(path: string) { return `${(process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '')}${path}`; }
function rawEmailToken() { return randomBytes(32).toString('base64url'); }

router.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role, phone, organization } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || !validEmail(normalizedEmail) || typeof password !== 'string' || password.length < 12 || !PUBLIC_ROLES.includes(role) || typeof phone !== 'string' || phone.trim().length < 7) {
      res.status(400).json({ error: 'Enter your name, valid email and phone, choose an account type, and use a password with at least 12 characters.' }); return;
    }
    const users = await Users();
    if (await users.findOne({ email: normalizedEmail })) { res.status(409).json({ error: 'An account with this email already exists.' }); return; }
    const salt = randomBytes(16).toString('hex');
    const token = rawEmailToken();
    const user: UserDoc = {
      id: randomUUID(), email: normalizedEmail, name: name.trim().slice(0, 120), role,
      createdAt: new Date().toISOString(), passwordHash: scryptSync(password, salt, 64).toString('hex'), passwordSalt: salt,
      phone: phone.trim().slice(0, 40), organization: typeof organization === 'string' ? organization.trim().slice(0, 160) : undefined,
      verified: false, emailVerified: false, isActive: true, tokenVersion: 0,
      emailVerificationTokenHash: hashToken(token), emailVerificationExpiresAt: new Date(Date.now() + EMAIL_TOKEN_SECONDS * 1000).toISOString(),
    };
    await users.insertOne(user);
    try {
      await sendAccountEmail(user.email, 'Verify your OiK account', 'Confirm your email address to activate your account.', appUrl(`/account?verify=${encodeURIComponent(token)}`));
    } catch (error) {
      console.error('Verification email delivery failed', error);
      res.status(503).json({ error: 'Your account was created, but the verification email could not be sent. Please use resend verification after email delivery is configured.' }); return;
    }
    res.status(201).json({ ok: true, requiresEmailVerification: true, message: 'Check your email for a verification link before signing in.' });
  } catch (error) { console.error('Registration failed', error); res.status(500).json({ error: 'Unable to create account right now.' }); }
});

router.post('/api/auth/verify-email', async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== 'string' || token.length < 20) { res.status(400).json({ error: 'Verification link is invalid or expired.' }); return; }
  try {
    const users = await Users();
    const user = await users.findOne({ emailVerificationTokenHash: hashToken(token) }) as UserDoc | null;
    if (!user || !user.emailVerificationExpiresAt || Date.parse(user.emailVerificationExpiresAt) < Date.now()) { res.status(400).json({ error: 'Verification link is invalid or expired. Request a new one.' }); return; }
    await users.updateOne({ id: user.id }, { $set: { emailVerified: true, emailVerificationTokenHash: null, emailVerificationExpiresAt: null } });
    res.json({ ok: true, message: 'Email verified. You can now sign in.' });
  } catch (error) { console.error('Email verification failed', error); res.status(500).json({ error: 'Unable to verify email right now.' }); }
});

router.post('/api/auth/resend-verification', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!validEmail(email)) { res.status(400).json({ error: 'Enter a valid email address.' }); return; }
  try {
    const users = await Users();
    const user = await users.findOne({ email }) as UserDoc | null;
    if (user && user.isActive !== false && user.emailVerified !== true) {
      const token = rawEmailToken();
      await users.updateOne({ id: user.id }, { $set: { emailVerificationTokenHash: hashToken(token), emailVerificationExpiresAt: new Date(Date.now() + EMAIL_TOKEN_SECONDS * 1000).toISOString() } });
      await sendAccountEmail(email, 'Verify your OiK account', 'Confirm your email address to activate your account.', appUrl(`/account?verify=${encodeURIComponent(token)}`));
    }
    res.json({ ok: true, message: 'If the account needs verification, a link will be sent to that address.' });
  } catch (error) { console.error('Verification resend failed', error); res.status(503).json({ error: 'Unable to send verification email right now.' }); }
});

router.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = await (await Users()).findOne({ email }) as UserDoc | null;
    if (!user || typeof user.passwordSalt !== 'string' || typeof user.passwordHash !== 'string' || user.isActive === false) { res.status(401).json({ error: 'Email or password is incorrect.' }); return; }
    const actual = scryptSync(password, user.passwordSalt, 64);
    const expected = Buffer.from(user.passwordHash, 'hex');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) { res.status(401).json({ error: 'Email or password is incorrect.' }); return; }
    if (user.emailVerified !== true) { res.status(403).json({ error: 'Verify your email before signing in.', code: 'EMAIL_NOT_VERIFIED' }); return; }
    setSessionCookie(res, sign(newSession(user)));
    res.json({ user: publicUser(user) });
  } catch (error) { console.error('Login failed', error); res.status(500).json({ error: 'Unable to sign in right now.' }); }
});

router.post('/api/auth/password-reset/request', async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!validEmail(email)) { res.status(400).json({ error: 'Enter a valid email address.' }); return; }
  try {
    const users = await Users();
    const user = await users.findOne({ email }) as UserDoc | null;
    // Same response for existing and unknown addresses; only verified emails get reset links.
    if (user && user.isActive !== false && user.emailVerified === true) {
      const token = rawEmailToken();
      await users.updateOne({ id: user.id }, { $set: { passwordResetTokenHash: hashToken(token), passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_SECONDS * 1000).toISOString() } });
      await sendAccountEmail(email, 'Reset your OiK password', 'Use the link below within 30 minutes to reset your password.', appUrl(`/account?reset=${encodeURIComponent(token)}`));
    }
    res.json({ ok: true, message: 'If a verified account exists for that email, a password reset link will be sent.' });
  } catch (error) { console.error('Password reset email failed', error); res.status(503).json({ error: 'Unable to send reset email right now.' }); }
});

router.post('/api/auth/password-reset/confirm', async (req, res) => {
  const { token, password } = req.body ?? {};
  if (typeof token !== 'string' || token.length < 20 || typeof password !== 'string' || password.length < 12 || password.length > 256) { res.status(400).json({ error: 'Use a valid reset link and a password between 12 and 256 characters.' }); return; }
  try {
    const users = await Users();
    const tokenHash = hashToken(token);
    const user = await users.findOne({ passwordResetTokenHash: tokenHash }) as UserDoc | null;
    const expiresAt = user?.passwordResetExpiresAt ? Date.parse(user.passwordResetExpiresAt) : Number.NaN;
    if (!user || !Number.isFinite(expiresAt) || expiresAt <= Date.now() || user.emailVerified !== true || user.isActive === false) { res.status(400).json({ error: 'Reset link is invalid or expired. Request another link.' }); return; }
    const salt = randomBytes(16).toString('hex');
    const updated = await users.updateOne(
      {
        id: user.id,
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $eq: user.passwordResetExpiresAt, $gt: new Date().toISOString() },
        emailVerified: true,
        isActive: { $ne: false },
      },
      {
        $set: {
          passwordSalt: salt,
          passwordHash: scryptSync(password, salt, 64).toString('hex'),
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
        $inc: { tokenVersion: 1 },
      },
    );
    if (!updated.matchedCount) { res.status(400).json({ error: 'Reset link is invalid or expired. Request another link.' }); return; }
    clearSessionCookie(res);
    res.json({ ok: true, message: 'Password updated. Sign in with your new password.' });
  } catch (error) { console.error('Password reset failed', error); res.status(500).json({ error: 'Unable to reset password right now.' }); }
});

router.post('/api/auth/logout', (_req, res) => { clearSessionCookie(res); res.json({ ok: true }); });
router.get('/api/auth/me', async (req, res) => {
  try {
    const auth = await authenticatedUser(req);
    if (!auth) { clearSessionCookie(res); res.status(401).json({ error: 'Not signed in.' }); return; }
    res.json({ user: publicUser(auth.user) });
  } catch (error) { console.error('Session lookup failed', error); res.status(500).json({ error: 'Unable to load account.' }); }
});

router.patch('/api/auth/profile', requireRoles('buyer', 'tenant', 'owner', 'agent', 'developer', 'admin', 'business'), async (req, res) => {
  const { name, phone, organization } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2 || typeof phone !== 'string' || phone.trim().length < 7) { res.status(400).json({ error: 'Name and a valid phone number are required.' }); return; }
  try {
    const user = res.locals.user as UserDoc;
    const organizationValue = typeof organization === 'string' ? organization.trim().slice(0, 160) : '';
    await (await Users()).updateOne({ id: user.id }, { $set: { name: name.trim().slice(0, 120), phone: phone.trim().slice(0, 40), organization: organizationValue || undefined } });
    const updated = { ...user, name: name.trim().slice(0, 120), phone: phone.trim().slice(0, 40), organization: organizationValue || undefined };
    res.json({ user: publicUser(updated) });
  } catch (error) { console.error('Profile update failed', error); res.status(500).json({ error: 'Unable to update profile.' }); }
});

router.post('/api/auth/deactivate', requireRoles('buyer', 'tenant', 'owner', 'agent', 'developer'), async (_req, res) => {
  try {
    const user = res.locals.user as UserDoc;
    await (await Users()).updateOne({ id: user.id }, { $set: { isActive: false, deactivatedAt: new Date().toISOString(), tokenVersion: (user.tokenVersion ?? 0) + 1 } });
    clearSessionCookie(res);
    res.json({ ok: true, message: 'Your account has been deactivated.' });
  } catch (error) { console.error('Account deactivation failed', error); res.status(500).json({ error: 'Unable to deactivate account.' }); }
});

// Only privileged users can be provisioned with the one-time bootstrap secret.
router.post('/api/auth/bootstrap-admin', async (req, res) => {
  try {
    const bootstrapKey = process.env.ADMIN_BOOTSTRAP_KEY;
    if (!bootstrapKey || req.get('x-admin-bootstrap-key') !== bootstrapKey) { res.status(404).json({ error: 'Not found.' }); return; }
    const users = await Users();
    if (await users.countDocuments({ role: 'admin' })) { res.status(409).json({ error: 'An administrator has already been provisioned.' }); return; }
    const { name, email, password } = req.body ?? {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (typeof name !== 'string' || name.trim().length < 2 || !validEmail(normalizedEmail) || typeof password !== 'string' || password.length < 16) { res.status(400).json({ error: 'Name, valid email and password of at least 16 characters are required.' }); return; }
    if (await users.findOne({ email: normalizedEmail })) { res.status(409).json({ error: 'An account with this email already exists.' }); return; }
    const salt = randomBytes(16).toString('hex');
    const user: UserDoc = { id: randomUUID(), email: normalizedEmail, name: name.trim(), role: 'admin', createdAt: new Date().toISOString(), passwordSalt: salt, passwordHash: scryptSync(password, salt, 64).toString('hex'), verified: true, emailVerified: true, isActive: true, tokenVersion: 0 };
    await users.insertOne(user);
    res.status(201).json({ ok: true, email: user.email });
  } catch (error) { console.error('Admin provisioning failed', error); res.status(500).json({ error: 'Unable to provision administrator.' }); }
});

router.get('/api/dashboard', requireRoles('buyer', 'tenant', 'seeker', 'owner', 'agent', 'developer', 'admin', 'business'), async (_req, res) => {
  try {
    const session = res.locals.session as Session;
    const [listings, inquiries, users] = await Promise.all([Properties(), Inquiries(), Users()]);
    if (session.role === 'admin' || session.role === 'business') {
      const [listingCount, leadCount, userCount, pendingVerification, recentInquiries, recentInspections] = await Promise.all([listings.countDocuments(), inquiries.countDocuments(), users.countDocuments(), listings.countDocuments({ verificationStatus: 'pending' }), inquiries.find({}).sort({ createdAt: -1 }).limit(5).toArray(), (await Inspections()).find({}).sort({ createdAt: -1 }).limit(5).toArray()]);
      res.json({ role: session.role, metrics: { listings: listingCount, leads: leadCount, users: userCount, pendingVerification }, inquiries: recentInquiries, inspections: recentInspections }); return;
    }
    if (['buyer', 'tenant', 'seeker'].includes(session.role)) { res.json({ role: session.role, metrics: { savedProperties: 0, inquiries: 0 }, message: 'Your saved listings and inquiries will appear here.' }); return; }
    const [listingCount, leadCount] = await Promise.all([listings.countDocuments({ ownerId: session.id }), inquiries.countDocuments({ ownerId: session.id })]);
    res.json({ role: session.role, metrics: { listings: listingCount, leads: leadCount, profileVerified: false } });
  } catch (error) { console.error('Dashboard load failed', error); res.status(500).json({ error: 'Unable to load your dashboard.' }); }
});

router.post('/api/listings', requireRoles('owner', 'agent', 'developer'), async (_req, res) => {
  try {
    const session = res.locals.session as Session;
    const body = _req.body ?? {};
    const requiredStrings = ['title', 'location', 'state', 'description', 'image'];
    const propertyType = normalizePropertyType(body.type);
    if (requiredStrings.some((key) => typeof body[key] !== 'string' || !body[key].trim()) || !propertyType || !['for-sale', 'rent', 'lease'].includes(body.status) || !Number.isFinite(body.price) || body.price <= 0 || (body.areaSqm != null && (!Number.isFinite(body.areaSqm) || body.areaSqm <= 0 || body.areaSqm > 10_000_000))) { res.status(400).json({ error: 'Complete listing details with a valid type, transaction and price; area is optional but must be positive when specified.' }); return; }
    const lga = canonicalLga(body.state, body.lga);
    if (body.lga != null && body.lga !== '' && !lga) { res.status(400).json({ error: 'Choose an LGA belonging to the selected state.' }); return; }
    const listing: PropertyDoc = { listingId: randomUUID(), ownerId: session.id, title: body.title.trim().slice(0, 160), location: body.location.trim().slice(0, 160), state: body.state.trim().slice(0, 80), ...(lga ? { lga } : {}), type: propertyType, status: body.status, price: body.price, priceLabel: typeof body.priceLabel === 'string' ? body.priceLabel.slice(0, 40) : undefined, bedrooms: Number.isInteger(body.bedrooms) && body.bedrooms >= 0 ? body.bedrooms : 0, bathrooms: Number.isInteger(body.bathrooms) && body.bathrooms >= 0 ? body.bathrooms : 0, ...(typeof body.areaSqm === 'number' ? { areaSqm: body.areaSqm } : {}), image: body.image.trim().slice(0, 1000), description: body.description.trim().slice(0, 4000), featured: false, verified: false, verificationStatus: 'pending' };
    const inserted = await (await Properties()).insertOne({...listing,...listingCreated});
    invalidatePropertyCache();
    await syncPropertyListing(inserted.insertedId);
    res.status(201).json({ ok: true, listingId: listing.listingId, verificationStatus: 'pending' });
  } catch (error) { console.error('Listing submission failed', error); res.status(500).json({ error: 'Unable to submit listing.' }); }
});

router.patch('/api/admin/listings/:listingId/verification', requireRoles('admin'), async (req, res) => {
  const status = req.body?.status;
  if (!['verified', 'rejected'].includes(status)) { res.status(400).json({ error: 'Status must be verified or rejected.' }); return; }
  try {
    const properties = await Properties();
    const row = await properties.findOne({listingId:req.params.listingId});
    const result = row && await properties.updateOne({_id:row._id}, { $set: { verificationStatus: status, verified: status === 'verified', verifiedAt: new Date().toISOString(), crmListingPending:true }, $inc:listingChanged });
    if (!row || !result || !result.matchedCount) { res.status(404).json({ error: 'Listing not found.' }); return; }
    invalidatePropertyCache();
    await syncPropertyListing(row._id);
    res.json({ ok: true, status });
  } catch (error) { console.error('Listing verification failed', error); res.status(500).json({ error: 'Unable to update verification.' }); }
});

export default router;

