import { Router } from 'express';
import type { Response } from 'express';
import { db } from '../db';
import { requireAuth, requireOwnerOrManager, type AuthenticatedRequest } from '../auth';
import { CATEGORIES, DELIVERABLE_STATUSES, DELIVERABLE_TYPES, HttpError, newId, parse, PLATFORMS, v } from '../validate';
import type { DatabaseSchema, Deliverable } from '../types';

export const deliverablesRouter = Router();

const count = v.optional(v.number({ min: 0, max: 1e13, integer: true }));
const deliverableSpec = {
  dealId: v.optional(v.id()),
  creatorId: v.id(),
  creatorIds: v.optional(v.array(v.id(), { max: 10 })),
  category: v.optional(v.oneOf(CATEGORIES)),
  title: v.string({ max: 200 }),
  type: v.optional(v.oneOf(DELIVERABLE_TYPES)),
  platform: v.optional(v.oneOf(PLATFORMS)),
  dueDate: v.date(),
  targetLiveDate: v.optional(v.date()),
  status: v.optional(v.oneOf(DELIVERABLE_STATUSES)),
  liveUrl: v.optional(v.url()),
  finalMetrics: v.optional(
    v.object({ views: count, likes: count, comments: count, lastFetchedAt: v.optional(v.date()), source: v.optional(v.oneOf(['manual', 'api'] as const)) })
  ),
};

// The creator and deal must belong to the caller's agency.
function assertRefs(data: DatabaseSchema, agencyId: string, creatorIds: (string | undefined)[], dealId?: string) {
  for (const creatorId of creatorIds) {
    if (creatorId && !data.creators.some(c => c.id === creatorId && c.agencyId === agencyId)) throw new HttpError(400, 'Creator not found');
  }
  if (dealId && !data.deals.some(d => d.id === dealId && d.agencyId === agencyId)) throw new HttpError(400, 'Deal not found');
}

// The post's creators, primary first, without repeats.
function creatorList(primary: string, others?: string[]): string[] {
  return Array.from(new Set([primary, ...(others ?? [])]));
}

deliverablesRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  res.json(db.getAgencyDeliverables(req.user!.agencyId));
});

deliverablesRouter.post('/', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const body = parse(req.body, deliverableSpec);
  const m: Partial<Deliverable["finalMetrics"]> = body.finalMetrics ?? {};
  const deliverable: Deliverable = {
    id: newId('deliv'),
    agencyId,
    dealId: body.dealId,
    creatorId: body.creatorId,
    creatorIds: creatorList(body.creatorId, body.creatorIds),
    category: body.category ?? 'sponsored',
    title: body.title,
    type: body.type ?? 'video',
    platform: body.platform ?? 'YouTube',
    dueDate: body.dueDate,
    targetLiveDate: body.targetLiveDate ?? body.dueDate,
    status: body.status ?? 'Draft',
    liveUrl: body.liveUrl,
    finalMetrics: { views: m.views ?? 0, likes: m.likes ?? 0, comments: m.comments ?? 0, source: m.source ?? 'manual' },
    createdAt: new Date().toISOString(),
  };
  await db.mutate(data => {
    assertRefs(data, agencyId, deliverable.creatorIds ?? [deliverable.creatorId], deliverable.dealId);
    data.deliverables.unshift(deliverable);
  });
  res.status(201).json(deliverable);
});

deliverablesRouter.put('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const body = parse(req.body, deliverableSpec, { partial: true });
  const updated = await db.mutate(data => {
    const d = data.deliverables.find(x => x.id === req.params.id && x.agencyId === agencyId);
    if (!d) throw new HttpError(404, 'Deliverable not found');
    assertRefs(data, agencyId, [body.creatorId, ...(body.creatorIds ?? [])], body.dealId);
    // Keep the list and the first creator in step whichever one the request changed.
    if (body.creatorIds !== undefined || body.creatorId !== undefined) {
      const list = creatorList(body.creatorId ?? body.creatorIds?.[0] ?? d.creatorId, body.creatorIds ?? d.creatorIds);
      body.creatorId = list[0];
      body.creatorIds = list;
    }
    for (const [k, val] of Object.entries(body)) {
      if (k === 'finalMetrics') {
        if (val) {
          const m = Object.fromEntries(Object.entries(val as object).filter(([, x]) => x !== undefined));
          d.finalMetrics = { ...d.finalMetrics, ...m };
        }
      } else if (val === undefined) {
        if (k === 'creatorId' || k === 'title' || k === 'dueDate' || k === 'status' || k === 'type' || k === 'platform' || k === 'category') continue;
        delete (d as any)[k];
      } else {
        (d as any)[k] = val;
      }
    }
    return d;
  });
  res.json(updated);
});

deliverablesRouter.delete('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  await db.mutate(data => {
    if (!data.deliverables.some(d => d.id === req.params.id && d.agencyId === agencyId)) throw new HttpError(404, 'Deliverable not found');
    data.deliverables = data.deliverables.filter(d => !(d.id === req.params.id && d.agencyId === agencyId));
  });
  res.json({ message: 'Deliverable deleted' });
});
