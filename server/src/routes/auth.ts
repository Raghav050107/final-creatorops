import { Router } from 'express';
import crypto from 'crypto';
import type { Request, Response } from 'express';
import { db } from '../db';
import { hashPassword, verifyPassword, generateToken, requireAuth, toPublicUser, type AuthenticatedRequest } from '../auth';
import { rateLimit } from '../security';
import { APP_URL } from '../config';
import { mailEnabled, resetEmail, sendMail } from '../mail';
import { HttpError, newId, parse, v } from '../validate';
import type { Agency, User } from '../types';

export const authRouter = Router();

const avatarFor = (name: string) => `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`;

// 20 attempts per 15 minutes per IP, and 5 per account, so one IP can't spray
// passwords and many IPs can't hammer one account.
const loginByIp = rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many sign-in attempts. Try again in 15 minutes.' });
const loginByAccount = rateLimit({
  windowMs: 15 * 60_000,
  max: 5,
  key: req => `acct:${typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''}`,
  message: 'Too many sign-in attempts for this account. Try again in 15 minutes.',
});
const registerLimit = rateLimit({ windowMs: 60 * 60_000, max: 5, message: 'Too many workspaces created from this network. Try again later.' });
const sensitiveLimit = rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many attempts. Try again in 15 minutes.' });

// Register a new agency and its owner account.
authRouter.post('/register', registerLimit, async (req: Request, res: Response) => {
  const body = parse(req.body, {
    agencyName: v.string({ max: 80 }),
    name: v.string({ max: 80 }),
    email: v.email(),
    password: v.password(),
  });

  if (db.findUserByEmail(body.email)) throw new HttpError(409, 'An account with this email already exists');
  const passwordHash = await hashPassword(body.password);

  const agency: Agency = {
    id: newId('agency'),
    name: body.agencyName,
    slug: body.agencyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agency',
    currency: 'INR',
    createdAt: new Date().toISOString(),
  };
  const user: User = {
    id: newId('user'),
    agencyId: agency.id,
    name: body.name,
    email: body.email,
    passwordHash,
    role: 'owner',
    avatarUrl: avatarFor(body.name),
    tokenVersion: 0,
    createdAt: new Date().toISOString(),
  };

  await db.mutate(data => {
    // Re-check inside the write: another request may have registered the
    // same email while the password was hashing.
    if (data.users.some(u => u.email.toLowerCase() === user.email)) throw new HttpError(409, 'An account with this email already exists');
    data.agencies.push(agency);
    data.users.push(user);
  });

  res.status(201).json({ message: 'Workspace created', token: generateToken(user), user: toPublicUser(user), agency });
});

authRouter.post('/login', loginByIp, loginByAccount, async (req: Request, res: Response) => {
  const { email, password } = parse(req.body, { email: v.string({ max: 254 }), password: v.string({ max: 200 }) });
  const user = db.findUserByEmail(email.toLowerCase());
  // Always run bcrypt, so unknown emails and wrong passwords look the same.
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !ok) throw new HttpError(401, 'Email or password is incorrect');

  const agency = db.findAgencyById(user.agencyId);
  if (!agency) throw new HttpError(401, 'Email or password is incorrect');

  res.json({ message: 'Signed in', token: generateToken(user), user: toPublicUser(user), agency: publicAgency(agency) });
});

authRouter.get('/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const user = db.findUserById(req.user!.userId)!;
  const agency = db.findAgencyById(req.user!.agencyId)!;
  res.json({ user: toPublicUser(user), agency: publicAgency(agency), teamMembers: db.getAgencyUsers(agency.id) });
});

// Ends every session for this user, on every device.
authRouter.post('/logout-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  await db.mutate(data => {
    const u = data.users.find(x => x.id === req.user!.userId);
    if (u) u.tokenVersion = (u.tokenVersion ?? 0) + 1;
  });
  res.json({ message: 'Signed out on all devices' });
});

// Changing the email needs the current password: a stolen session token alone
// must not be enough to take over the account.
authRouter.put('/profile', requireAuth, sensitiveLimit, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(req.body, {
    name: v.string({ max: 80 }),
    email: v.email(),
    currentPassword: v.optional(v.string({ max: 200 })),
  });
  const me = db.findUserById(req.user!.userId)!;

  if (body.email !== me.email.toLowerCase()) {
    if (!body.currentPassword || !(await verifyPassword(body.currentPassword, me.passwordHash))) {
      throw new HttpError(403, 'Enter your current password to change your email');
    }
    const other = db.findUserByEmail(body.email);
    if (other && other.id !== me.id) throw new HttpError(409, 'This email is already used by another account');
  }

  const updated = await db.mutate(data => {
    const u = data.users.find(x => x.id === me.id)!;
    if (data.users.some(x => x.id !== me.id && x.email.toLowerCase() === body.email)) {
      throw new HttpError(409, 'This email is already used by another account');
    }
    // A reset link sent to the old address must not outlive the change.
    if (u.email.toLowerCase() !== body.email) data.passwordResets = data.passwordResets.filter(r => r.userId !== u.id);
    u.name = body.name;
    u.email = body.email;
    u.avatarUrl = avatarFor(body.name);
    return u;
  });

  res.json({ message: 'Profile updated', token: generateToken(updated), user: toPublicUser(updated) });
});

authRouter.put('/password', requireAuth, sensitiveLimit, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(req.body, { currentPassword: v.string({ max: 200 }), newPassword: v.password() });
  const me = db.findUserById(req.user!.userId)!;
  if (!(await verifyPassword(body.currentPassword, me.passwordHash))) throw new HttpError(403, 'Current password is incorrect');
  const passwordHash = await hashPassword(body.newPassword);

  // Bumping tokenVersion signs out every other session; this one gets a new token.
  const updated = await db.mutate(data => {
    const u = data.users.find(x => x.id === me.id)!;
    u.passwordHash = passwordHash;
    u.tokenVersion = (u.tokenVersion ?? 0) + 1;
    data.passwordResets = data.passwordResets.filter(r => r.userId !== me.id);
    return u;
  });
  res.json({ message: 'Password updated. Other devices have been signed out.', token: generateToken(updated) });
});

// --- Signing in on another device ---
//
// A signed-in device asks for a short code; the phone types it (or opens the
// link) within 10 minutes and gets its own session. Only a SHA-256 hash of
// the code is stored, each code works once, and redeeming is rate-limited, so
// the 40-bit code can't be guessed in its lifetime.

const PAIR_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L
const PAIR_TTL_MS = 10 * 60_000;
const hashCode = (code: string) => crypto.createHash('sha256').update(code).digest('hex');
const normaliseCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

authRouter.post('/pairing-codes', requireAuth, sensitiveLimit, async (req: AuthenticatedRequest, res: Response) => {
  const raw = Array.from(crypto.randomBytes(8), b => PAIR_ALPHABET[b % PAIR_ALPHABET.length]).join('');
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  const expiresAt = new Date(Date.now() + PAIR_TTL_MS).toISOString();
  await db.mutate(data => {
    const now = Date.now();
    // One live code per user; expired codes are cleaned up as we go.
    data.pairingCodes = data.pairingCodes.filter(p => p.userId !== req.user!.userId && Date.parse(p.expiresAt) > now);
    data.pairingCodes.push({ codeHash: hashCode(normaliseCode(code)), userId: req.user!.userId, agencyId: req.user!.agencyId, expiresAt });
  });
  res.status(201).json({ code, expiresAt });
});

const redeemLimit = rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many code attempts. Try again in 15 minutes.' });

authRouter.post('/pairing-codes/redeem', redeemLimit, async (req: Request, res: Response) => {
  const { code } = parse(req.body, { code: v.string({ max: 32 }) });
  const hash = hashCode(normaliseCode(code));
  const user = await db.mutate(data => {
    const entry = data.pairingCodes.find(p => p.codeHash === hash);
    data.pairingCodes = data.pairingCodes.filter(p => p !== entry && Date.parse(p.expiresAt) > Date.now());
    if (!entry || Date.parse(entry.expiresAt) <= Date.now()) return null;
    const u = data.users.find(x => x.id === entry.userId && x.agencyId === entry.agencyId);
    return u ?? null;
  });
  const agency = user && db.findAgencyById(user.agencyId);
  if (!user || !agency) throw new HttpError(400, 'That code is wrong or has expired. Make a new one on the signed-in device.');
  res.json({ message: 'Signed in', token: generateToken(user), user: toPublicUser(user), agency: publicAgency(agency) });
});

// --- Forgot password ---
//
// The password itself can't be sent: only a bcrypt hash is stored. Instead the
// user gets a one-time link valid for 30 minutes. The reply is the same whether
// or not the email has an account, only a hash of the token is stored, a new
// link replaces the old one, and using it signs out every other session.

const RESET_TTL_MIN = 30;
const forgotByIp = rateLimit({ windowMs: 15 * 60_000, max: 5, message: 'Too many reset requests. Try again in 15 minutes.' });
const forgotByAccount = rateLimit({
  windowMs: 60 * 60_000,
  max: 3,
  key: req => `reset:${typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''}`,
  message: 'Too many reset requests for this email. Try again in an hour.',
});
const resetLimit = rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many attempts. Try again in 15 minutes.' });
const SENT = 'If that email has a CreatorOps account, a reset link is on its way. It works for 30 minutes.';

authRouter.post('/forgot-password', forgotByIp, forgotByAccount, async (req: Request, res: Response) => {
  const { email } = parse(req.body, { email: v.email() });
  if (!mailEnabled()) throw new HttpError(503, "Password reset by email isn't set up yet. Ask your agency owner to help you sign in.");

  const user = db.findUserByEmail(email);
  if (user) {
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + RESET_TTL_MIN * 60_000).toISOString();
    await db.mutate(data => {
      const now = Date.now();
      data.passwordResets = data.passwordResets.filter(r => r.userId !== user.id && Date.parse(r.expiresAt) > now);
      data.passwordResets.push({ tokenHash: hashCode(token), userId: user.id, expiresAt });
    });
    const link = `${APP_URL}/#reset=${token}`;
    try {
      await sendMail({ to: user.email, ...resetEmail(user.name, link, RESET_TTL_MIN) });
    } catch {
      throw new HttpError(502, "The reset email couldn't be sent. Try again in a few minutes.");
    }
  }
  res.json({ message: SENT });
});

// Lets the reset page say early that a link has expired, before the user types a password.
authRouter.post('/reset-password/check', resetLimit, async (req: Request, res: Response) => {
  const { token } = parse(req.body, { token: v.string({ max: 100 }) });
  if (!db.hasLiveReset(hashCode(token))) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');
  res.json({ ok: true });
});

authRouter.post('/reset-password', resetLimit, async (req: Request, res: Response) => {
  const { token, password } = parse(req.body, { token: v.string({ max: 100 }), password: v.password() });
  const tokenHash = hashCode(token);
  const passwordHash = await hashPassword(password);
  const user = await db.mutate(data => {
    const entry = data.passwordResets.find(r => r.tokenHash === tokenHash);
    data.passwordResets = data.passwordResets.filter(r => r !== entry && Date.parse(r.expiresAt) > Date.now());
    if (!entry || Date.parse(entry.expiresAt) <= Date.now()) return null;
    const u = data.users.find(x => x.id === entry.userId);
    if (!u) return null;
    u.passwordHash = passwordHash;
    u.tokenVersion = (u.tokenVersion ?? 0) + 1;
    data.passwordResets = data.passwordResets.filter(r => r.userId !== u.id);
    data.pairingCodes = data.pairingCodes.filter(p => p.userId !== u.id);
    return u;
  });
  const agency = user && db.findAgencyById(user.agencyId);
  if (!user || !agency) throw new HttpError(400, 'This reset link has expired or was already used. Ask for a new one.');
  res.json({ message: 'Password changed. Other devices have been signed out.', token: generateToken(user), user: toPublicUser(user), agency: publicAgency(agency) });
});

export const publicAgency = (a: Agency) => ({
  id: a.id,
  name: a.name,
  slug: a.slug,
  logoUrl: a.logoUrl,
  currency: a.currency,
  billing: a.billing ?? {},
  createdAt: a.createdAt,
});
