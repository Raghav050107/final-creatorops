import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import { db } from '../db';
import { requireAuth, requireOwnerOrManager, type AuthenticatedRequest } from '../auth';
import { rateLimit } from '../security';
import { HttpError, newId, parse, v } from '../validate';
import type { Report } from '../types';

export const reportsRouter = Router();

reportsRouter.get('/', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  res.json(db.getAgencyReports(req.user!.agencyId));
});

reportsRouter.post('/', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  const { dealId } = parse(req.body, { dealId: v.id() });
  const deal = db.getRaw().deals.find(d => d.id === dealId && d.agencyId === agencyId);
  if (!deal) throw new HttpError(404, 'Deal not found');

  // The slug is the only thing protecting a public report, so it carries 128
  // random bits. The old brand-name-plus-4-digits slug could be guessed.
  const brand = deal.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'report';
  const report: Report = {
    id: newId('rep'),
    agencyId,
    publicSlug: `${brand}-${crypto.randomBytes(16).toString('base64url')}`,
    dealId,
    generatedAt: new Date().toISOString(),
  };
  await db.mutate(data => {
    data.reports.unshift(report);
  });
  res.status(201).json(report);
});

reportsRouter.delete('/:id', requireAuth, requireOwnerOrManager, async (req: AuthenticatedRequest, res: Response) => {
  const agencyId = req.user!.agencyId;
  await db.mutate(data => {
    if (!data.reports.some(r => r.id === req.params.id && r.agencyId === agencyId)) throw new HttpError(404, 'Report not found');
    data.reports = data.reports.filter(r => !(r.id === req.params.id && r.agencyId === agencyId));
  });
  res.json({ message: 'Report link revoked' });
});

const publicLimit = rateLimit({ windowMs: 60_000, max: 60, message: 'Too many requests. Try again in a minute.' });

// Public, no sign-in: the page a brand sees. Returns only what the brand
// needs: no commission, agency cut, payment status, internal notes, rate
// cards or contact details.
reportsRouter.get('/public/:slug', publicLimit, async (req: Request, res: Response) => {
  const raw = db.getRaw();
  const slug = String(req.params.slug);
  const report = raw.reports.find(r => r.publicSlug === slug);
  const deal = report && raw.deals.find(d => d.id === report.dealId && d.agencyId === report.agencyId);
  if (!report || !deal) {
    res.status(404).json({ error: 'This report link is not valid or has been revoked' });
    return;
  }
  const agency = raw.agencies.find(a => a.id === report.agencyId);

  res.json({
    report: { publicSlug: report.publicSlug, dealId: report.dealId, generatedAt: report.generatedAt },
    agency: { name: agency?.name ?? '', logoUrl: agency?.logoUrl },
    deal: { id: deal.id, brandName: deal.brandName, stage: deal.stage, targetLiveDate: deal.targetLiveDate, creatorIds: deal.creatorIds },
    creators: raw.creators
      .filter(c => c.agencyId === report.agencyId && deal.creatorIds.includes(c.id))
      .map(c => ({ id: c.id, name: c.name, photoUrl: c.photoUrl, colorCode: c.colorCode, platforms: c.platforms, handles: c.handles })),
    deliverables: raw.deliverables
      .filter(d => d.dealId === deal.id && d.agencyId === report.agencyId)
      .map(d => ({
        id: d.id,
        creatorId: d.creatorId,
        title: d.title,
        type: d.type,
        platform: d.platform,
        status: d.status,
        targetLiveDate: d.targetLiveDate,
        liveUrl: d.liveUrl,
        finalMetrics: d.finalMetrics,
      })),
  });
});
