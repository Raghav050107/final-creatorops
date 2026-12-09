import { Router } from 'express';
import type { Response } from 'express';
import { db } from '../db';
import { requireAuth, requireOwnerOrManager, type AuthenticatedRequest } from '../auth';
import { HttpError, newId, parse, PLATFORMS, REPRESENTATION, v } from '../validate';
import type { Creator } from '../types';

export const creatorsRouter = Router();

const handle = v.optional(v.string({ max: 100 }));
const creatorSpec = {
  name: v.string({ max: 80 }),
  photoUrl: v.optional(v.url()),
  colorCode: v.optional(v.color()),
  platforms: v.optional(v.array(v.oneOf(PLATFORMS), { max: PLATFORMS.length })),
  handles: v.optional(
    v.object({ youtube: handle, instagram: handle, x: handle, tiktok: handle, twitch: handle, linkedin: handle })
  ),
  instaReelRate: v.optional(v.number({ min: 0, max: 1e10 })),
  youtubeLongVideoRate: v.optional(v.number({ min: 0, max: 1e10 })),
  rateNotes: v.optional(v.string({ max: 2000 })),
  representationType: v.optional(v.oneOf(REPRESENTATION)),
  billing: v.optional(
    v.object({
      legalName: v.optional(v.string({ max: 120 })),
      address: v.optional(v.string({ max: 400 })),
      pan: v.optional(v.pan()),
      gstin: v.optional(v.gstin()),
      accountHolder: v.optional(v.string({ max: 120 })),
      bankName: v.optional(v.string({ max: 120 })),
      bankBranch: v.optional(v.string({ max: 120 })),
      accountNo: v.optional(v.accountNumber()),
      ifsc: v.optional(v.ifsc()),
    })
  ),
};

// Drops keys whose value is undefined so stored records stay clean.
const compact = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined)) as T;

creatorsRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  res.json(db.getAgencyCreators(req.user!.agencyId));
});

creatorsRouter.post('/', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(req.body, creatorSpec);
  const creator: Creator = {
    id: newId('c'),
    agencyId: req.user!.agencyId,
    name: body.name,
    photoUrl: body.photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
    colorCode: body.colorCode || '#512C4D',
    platforms: body.platforms ?? ['YouTube', 'Instagram'],
    handles: compact(body.handles ?? {}),
    instaReelRate: body.instaReelRate,
    youtubeLongVideoRate: body.youtubeLongVideoRate,
    rateNotes: body.rateNotes ?? '',
    representationType: body.representationType ?? 'In-House Exclusive',
    billing: body.billing ? compact(body.billing) : undefined,
    createdAt: new Date().toISOString(),
  };
  await db.mutate(data => {
    data.creators.unshift(compact(creator));
  });
  res.status(201).json(compact(creator));
});

creatorsRouter.put('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const body = parse(req.body, creatorSpec, { partial: true });
  const updated = await db.mutate(data => {
    const c = data.creators.find(x => x.id === req.params.id && x.agencyId === req.user!.agencyId);
    if (!c) throw new HttpError(404, 'Creator not found');
    for (const [k, val] of Object.entries(body)) {
      if (val === undefined) {
        if (k === 'name' || k === 'platforms' || k === 'handles') continue;
        delete (c as any)[k];
      } else {
        (c as any)[k] = k === 'handles' || k === 'billing' ? compact(val as object) : val;
      }
    }
    return c;
  });
  res.json(updated);
});

creatorsRouter.delete('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const id = req.params.id as string;
  await db.mutate(data => {
    if (!data.creators.some(c => c.id === id && c.agencyId === agencyId)) throw new HttpError(404, 'Creator not found');
    data.creators = data.creators.filter(c => !(c.id === id && c.agencyId === agencyId));
    // A post shared with other creators stays, without this one; a post that was only theirs goes.
    data.deliverables = data.deliverables.filter(d => {
      if (d.agencyId !== agencyId) return true;
      const ids = d.creatorIds?.length ? d.creatorIds : [d.creatorId];
      if (!ids.includes(id)) return true;
      const rest = ids.filter(cid => cid !== id);
      if (rest.length === 0) return false;
      d.creatorIds = rest;
      d.creatorId = rest[0];
      return true;
    });
    for (const deal of data.deals) {
      if (deal.agencyId === agencyId) deal.creatorIds = deal.creatorIds.filter(cid => cid !== id);
    }
  });
  res.json({ message: 'Creator deleted' });
});
