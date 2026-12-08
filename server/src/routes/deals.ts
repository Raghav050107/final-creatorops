import { Router } from 'express';
import type { Response } from 'express';
import { db } from '../db';
import { requireAuth, requireOwnerOrManager, type AuthenticatedRequest } from '../auth';
import { DEAL_STAGES, HttpError, newId, parse, PAYMENT_STATUSES, v } from '../validate';
import type { DatabaseSchema, Deal, DealNote } from '../types';

export const dealsRouter = Router();

const dealSpec = {
  brandName: v.string({ max: 120 }),
  brandContact: v.optional(v.string({ max: 200 })),
  value: v.number({ min: 0, max: 1e12 }),
  currency: v.optional(v.oneOf(['INR', 'USD', 'EUR', 'GBP'] as const)),
  commissionPct: v.optional(v.number({ min: 0, max: 100 })),
  unseenHoursCutPct: v.optional(v.number({ min: 0, max: 100 })),
  stage: v.optional(v.oneOf(DEAL_STAGES)),
  targetLiveDate: v.optional(v.date()),
  invoiceSentDate: v.optional(v.date()),
  paymentDueDate: v.optional(v.date()),
  paymentStatus: v.optional(v.oneOf(PAYMENT_STATUSES)),
  creatorIds: v.optional(v.array(v.id(), { max: 50 })),
  notes: v.optional(v.string({ max: 5000 })),
};

// Creator ids must belong to the same agency. Without this check a deal could
// point at another agency's creator, and the public report would show that
// creator's profile to anyone with the link.
function assertOwnCreators(data: DatabaseSchema, agencyId: string, ids: string[] | undefined) {
  for (const id of ids ?? []) {
    if (!data.creators.some(c => c.id === id && c.agencyId === agencyId)) throw new HttpError(400, `Creator ${id} not found`);
  }
}

const today = () => new Date().toISOString().split('T')[0];
const noteDate = () =>
  new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const findDeal = (data: DatabaseSchema, id: string, agencyId: string) => {
  const deal = data.deals.find(d => d.id === id && d.agencyId === agencyId);
  if (!deal) throw new HttpError(404, 'Deal not found');
  return deal;
};

const withNotes = (agencyId: string, id: string) => db.getAgencyDeals(agencyId).find(d => d.id === id);

dealsRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  res.json(db.getAgencyDeals(req.user!.agencyId));
});

dealsRouter.post('/', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const body = parse(req.body, { ...dealSpec, initialNote: v.optional(v.string({ max: 5000 })) });
  const author = req.user!.name;
  const commissionPct = body.commissionPct ?? 15;

  const deal: Deal = {
    id: newId('deal'),
    agencyId,
    brandName: body.brandName,
    brandContact: body.brandContact ?? '',
    value: body.value,
    currency: body.currency ?? 'INR',
    commissionPct,
    unseenHoursCutPct: body.unseenHoursCutPct ?? commissionPct,
    stage: body.stage ?? 'Inbound',
    targetLiveDate: body.targetLiveDate,
    invoiceSentDate: body.invoiceSentDate,
    paymentDueDate: body.paymentDueDate,
    paymentStatus: body.paymentStatus ?? 'Invoice Pending',
    creatorIds: body.creatorIds ?? [],
    notes: body.notes,
    activityLog: [{ id: newId('act'), date: today(), author, text: `Deal created for ${body.brandName} at ${body.value} ${body.currency ?? 'INR'}` }],
    createdAt: new Date().toISOString(),
  };

  await db.mutate(data => {
    assertOwnCreators(data, agencyId, deal.creatorIds);
    data.deals.unshift(deal);
    if (body.initialNote) {
      data.dealNotes.unshift({ id: newId('note'), dealId: deal.id, agencyId, date: noteDate(), author, text: body.initialNote, createdAt: new Date().toISOString() });
    }
  });
  res.status(201).json(withNotes(agencyId, deal.id));
});

dealsRouter.put('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const body = parse(req.body, dealSpec, { partial: true });

  await db.mutate(data => {
    const deal = findDeal(data, req.params.id as string, agencyId);
    assertOwnCreators(data, agencyId, body.creatorIds);
    if (body.stage && body.stage !== deal.stage) {
      deal.activityLog.unshift({ id: newId('act'), date: today(), author: req.user!.name, text: `Stage moved from ${deal.stage} to ${body.stage}` });
    }
    for (const [k, val] of Object.entries(body)) {
      if (val === undefined) {
        if (k === 'brandName' || k === 'value' || k === 'stage' || k === 'creatorIds' || k === 'commissionPct' || k === 'currency') continue;
        delete (deal as any)[k];
      } else {
        (deal as any)[k] = val;
      }
    }
  });
  res.json(withNotes(agencyId, req.params.id as string));
});

dealsRouter.delete('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const id = req.params.id as string;
  await db.mutate(data => {
    findDeal(data, id, agencyId);
    data.deals = data.deals.filter(d => !(d.id === id && d.agencyId === agencyId));
    data.dealNotes = data.dealNotes.filter(n => !(n.dealId === id && n.agencyId === agencyId));
    data.deliverables = data.deliverables.filter(d => !(d.dealId === id && d.agencyId === agencyId));
    // Public report links for a deleted deal stop working.
    data.reports = data.reports.filter(r => !(r.dealId === id && r.agencyId === agencyId));
  });
  res.json({ message: 'Deal deleted' });
});

// Adds a line to the deal's activity history (e.g. "Invoice printed").
dealsRouter.post('/:id/activity', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const { text } = parse(req.body, { text: v.string({ max: 500 }) });
  const entry = { id: newId('act'), date: today(), author: req.user!.name, text };
  await db.mutate(data => {
    findDeal(data, req.params.id as string, req.user!.agencyId).activityLog.unshift(entry);
  });
  res.status(201).json(entry);
});

// --- Deal notes ---

dealsRouter.get('/:id/notes', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  findDeal(db.getRaw(), req.params.id as string, agencyId);
  res.json(withNotes(agencyId, req.params.id as string)?.notesList ?? []);
});

dealsRouter.post('/:id/notes', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const { text } = parse(req.body, { text: v.string({ max: 5000 }) });
  const note: DealNote = {
    id: newId('note'),
    dealId: req.params.id as string,
    agencyId,
    date: noteDate(),
    author: req.user!.name,
    text,
    createdAt: new Date().toISOString(),
  };
  await db.mutate(data => {
    findDeal(data, note.dealId, agencyId);
    data.dealNotes.unshift(note);
  });
  res.status(201).json(note);
});

dealsRouter.delete('/:dealId/notes/:noteId', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const { dealId, noteId } = req.params as { dealId: string; noteId: string };
  await db.mutate(data => {
    if (!data.dealNotes.some(n => n.id === noteId && n.dealId === dealId && n.agencyId === agencyId)) throw new HttpError(404, 'Note not found');
    data.dealNotes = data.dealNotes.filter(n => !(n.id === noteId && n.dealId === dealId && n.agencyId === agencyId));
  });
  res.json({ message: 'Note deleted' });
});
