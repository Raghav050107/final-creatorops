import { Router } from 'express';
import type { Response } from 'express';
import crypto from 'crypto';
import { db } from '../db';
import { requireAuth, requireOwnerOrManager, requireOwner, hashPassword, verifyPassword, toPublicUser, type AuthenticatedRequest } from '../auth';
import { HttpError, newId, parse, ROLES, v } from '../validate';
import type { User, UserRole } from '../types';
import { publicAgency } from './auth';

export const agencyRouter = Router();

const avatarFor = (name: string) => `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`;
const roleLabel = (role: UserRole) =>
  role === 'owner' ? 'Agency Principal / Owner' : role === 'viewer' ? 'Viewer' : 'Campaign Operations Manager';

// Full workspace bundle for the signed-in user's agency.
agencyRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const agency = db.findAgencyById(agencyId)!;
  res.json({
    ...publicAgency(agency),
    currency: agency.currency || 'INR',
    managers: db.getAgencyUsers(agencyId).map(u => ({
      id: u.id,
      agencyId: u.agencyId,
      name: u.name,
      email: u.email,
      avatarUrl: u.avatarUrl || avatarFor(u.name),
      role: roleLabel(u.role),
      accessRole: u.role,
    })),
    creators: db.getAgencyCreators(agencyId),
    deals: db.getAgencyDeals(agencyId),
    deliverables: db.getAgencyDeliverables(agencyId),
    reports: db.getAgencyReports(agencyId),
  });
});

agencyRouter.put('/', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(
    req.body,
    {
      name: v.string({ max: 80 }),
      logoUrl: v.optional(v.url()),
      billing: v.optional(
        v.object({ legalName: v.optional(v.string({ max: 120 })), address: v.optional(v.string({ max: 400 })), gstin: v.optional(v.gstin()) })
      ),
    },
    { partial: true }
  );
  const agency = await db.mutate(data => {
    const a = data.agencies.find(x => x.id === req.user!.agencyId)!;
    if (body.name !== undefined) a.name = body.name;
    if ('logoUrl' in body) a.logoUrl = body.logoUrl;
    if (body.billing) a.billing = { ...a.billing, ...body.billing };
    return a;
  });
  res.json({ message: 'Agency profile updated', agency: publicAgency(agency) });
});

// Rules for team changes:
// - only an owner can grant or remove the owner role, or edit/remove an owner;
// - nobody changes their own role (no self-promotion, no locking yourself out);
// - the agency always keeps at least one owner.
function assertCanManage(actor: AuthenticatedRequest['user'], target: User | undefined, newRole?: UserRole) {
  if (!target) throw new HttpError(404, 'Team member not found');
  if (actor!.role !== 'owner' && (target.role === 'owner' || newRole === 'owner')) {
    throw new HttpError(403, 'Only an owner can change owner accounts');
  }
  if (target.id === actor!.userId && newRole && newRole !== target.role) {
    throw new HttpError(403, 'You cannot change your own role');
  }
}

const memberSpec = {
  name: v.string({ max: 80 }),
  email: v.email(),
  password: v.password(),
  role: v.optional(v.oneOf(ROLES)),
};

async function addMember(req: AuthenticatedRequest, res: Response) {
  const body = parse(req.body, memberSpec);
  const role: UserRole = body.role ?? 'manager';
  if (role === 'owner' && req.user!.role !== 'owner') throw new HttpError(403, 'Only an owner can add another owner');
  if (db.findUserByEmail(body.email)) throw new HttpError(409, 'An account with this email already exists');

  const user: User = {
    id: newId('user'),
    agencyId: req.user!.agencyId,
    name: body.name,
    email: body.email,
    passwordHash: await hashPassword(body.password),
    role,
    avatarUrl: avatarFor(body.name),
    tokenVersion: 0,
    createdAt: new Date().toISOString(),
  };
  await db.mutate(data => {
    if (data.users.some(u => u.email.toLowerCase() === user.email)) throw new HttpError(409, 'An account with this email already exists');
    data.users.push(user);
  });
  res.status(201).json({ message: 'Team member added', user: toPublicUser(user) });
}

agencyRouter.post('/managers', requireAuth, requireOwnerOrManager, addMember);

agencyRouter.put('/managers/:managerId', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(req.body, { name: v.string({ max: 80 }), email: v.email(), role: v.optional(v.oneOf(ROLES)) });
  const agencyId = req.user!.agencyId;
  const target = db.getRaw().users.find(u => u.id === req.params.managerId && u.agencyId === agencyId);
  assertCanManage(req.user, target, body.role);

  const other = db.findUserByEmail(body.email);
  if (other && other.id !== target!.id) throw new HttpError(409, 'This email is already used by another account');

  const updated = await db.mutate(data => {
    const u = data.users.find(x => x.id === target!.id)!;
    const roleChanged = body.role !== undefined && body.role !== u.role;
    const emailChanged = body.email !== u.email.toLowerCase();
    if (roleChanged && u.role === 'owner' && data.users.filter(x => x.agencyId === agencyId && x.role === 'owner').length <= 1) {
      throw new HttpError(409, 'The agency needs at least one owner');
    }
    u.name = body.name;
    u.email = body.email;
    u.avatarUrl = avatarFor(body.name);
    if (body.role) u.role = body.role;
    // A changed role or email signs that person out so the change applies everywhere.
    if (roleChanged || emailChanged) u.tokenVersion = (u.tokenVersion ?? 0) + 1;
    return u;
  });
  res.json({ message: 'Team member updated', user: toPublicUser(updated) });
});

agencyRouter.delete('/managers/:managerId', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  if (req.params.managerId === req.user!.userId) throw new HttpError(400, 'You cannot remove your own account');
  const target = db.getRaw().users.find(u => u.id === req.params.managerId && u.agencyId === agencyId);
  assertCanManage(req.user, target);

  await db.mutate(data => {
    data.users = data.users.filter(u => u.id !== target!.id);
  });
  res.json({ message: 'Team member removed' });
});

// Permanently deletes the agency and everything in it. Owner only, and the
// owner's password is required so a stolen session can't wipe the data.
agencyRouter.delete('/', requireAuth, requireOwner, async (req: AuthenticatedRequest, res: Response) => {
  const { currentPassword } = parse(req.body, { currentPassword: v.string({ max: 200 }) });
  const me = db.findUserById(req.user!.userId)!;
  if (!(await verifyPassword(currentPassword, me.passwordHash))) throw new HttpError(403, 'Password is incorrect');
  const agencyId = req.user!.agencyId;
  await db.mutate(data => {
    const keep = <T extends { agencyId: string }>(list: T[]) => list.filter(x => x.agencyId !== agencyId);
    data.agencies = data.agencies.filter(a => a.id !== agencyId);
    data.users = keep(data.users);
    data.creators = keep(data.creators);
    data.deals = keep(data.deals);
    data.dealNotes = keep(data.dealNotes);
    data.deliverables = keep(data.deliverables);
    data.reports = keep(data.reports);
    data.pairingCodes = keep(data.pairingCodes);
  });
  res.json({ message: 'Workspace deleted' });
});

// Hands out the next invoice number for this agency, so numbers never repeat.
agencyRouter.post('/invoice-number', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const n = await db.mutate(data => {
    const a = data.agencies.find(x => x.id === req.user!.agencyId)!;
    a.invoiceCounter = (a.invoiceCounter ?? 0) + 1;
    return a.invoiceCounter;
  });
  res.status(201).json({ invoiceNo: `INV-${String(n).padStart(4, '0')}` });
});

// Returns the private calendar feed path. Owners can rotate the key to revoke
// every feed link handed out so far.
agencyRouter.get('/calendar-feed', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const agency = await db.mutate(data => {
    const a = data.agencies.find(x => x.id === req.user!.agencyId)!;
    if (!a.calendarKey) a.calendarKey = crypto.randomBytes(24).toString('base64url');
    return a;
  });
  res.json({ path: `/api/calendar/feed.ics?key=${agency.calendarKey}` });
});

agencyRouter.post('/calendar-feed/rotate', requireAuth, requireOwner, async (req: AuthenticatedRequest, res: Response) => {
  const agency = await db.mutate(data => {
    const a = data.agencies.find(x => x.id === req.user!.agencyId)!;
    a.calendarKey = crypto.randomBytes(24).toString('base64url');
    return a;
  });
  res.json({ path: `/api/calendar/feed.ics?key=${agency.calendarKey}` });
});

export { addMember };
