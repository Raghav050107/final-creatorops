import { Router } from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import { db } from '../db';
import { rateLimit } from '../security';

export const calendarRouter = Router();

// RFC 5545 text escaping. Without it a deliverable title containing a line
// break could inject extra properties or events into the feed.
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n|\r/g, '\\n');

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const feedLimit = rateLimit({ windowMs: 60_000, max: 30, message: 'Too many calendar requests. Try again in a minute.' });

// GET /api/calendar/feed.ics?key=<agency calendar key>
// Calendar apps can't send an Authorization header, so the feed is protected
// by a per-agency secret in the URL (see GET /api/agency/calendar-feed).
// Session tokens are no longer accepted here: putting a login token in a URL
// leaks it to calendar providers and server logs.
calendarRouter.get('/feed.ics', feedLimit, async (req: Request, res: Response) => {
  const key = typeof req.query.key === 'string' ? req.query.key : '';
  const agency = key ? db.getRaw().agencies.find(a => a.calendarKey && safeEqual(a.calendarKey, key)) : undefined;
  if (!agency) {
    res.status(404).json({ error: 'Calendar feed not found' });
    return;
  }

  const creators = db.getAgencyCreators(agency.id);
  const deals = db.getAgencyDeals(agency.id);

  const icsDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const events = db.getAgencyDeliverables(agency.id).flatMap(deliv => {
    const day = icsDate(deliv.targetLiveDate || deliv.dueDate);
    if (!day) return [];
    const names = (deliv.creatorIds?.length ? deliv.creatorIds : [deliv.creatorId])
      .map(id => creators.find(c => c.id === id)?.name)
      .filter(Boolean)
      .join(' & ');
    const deal = deals.find(d => d.id === deliv.dealId);
    const summary = `${names || 'Creator'} - ${deliv.platform} ${deliv.type} (${deliv.status})`;
    const description = `Deliverable: ${deliv.title}\nBrand: ${deal?.brandName ?? 'Direct'}\nStatus: ${deliv.status}\nCategory: ${deliv.category}`;
    return [
      [
        'BEGIN:VEVENT',
        `UID:${esc(deliv.id)}@creatorops`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${day}`,
        `SUMMARY:${esc(summary)}`,
        `DESCRIPTION:${esc(description)}`,
        `STATUS:${deliv.status === 'Live' ? 'CONFIRMED' : 'TENTATIVE'}`,
        'END:VEVENT',
      ].join('\r\n'),
    ];
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CreatorOps//Release Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(agency.name)} release calendar`,
    'X-WR-TIMEZONE:Asia/Kolkata',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const filename = agency.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'calendar';
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}-calendar.ics"`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.send(ics);
});
