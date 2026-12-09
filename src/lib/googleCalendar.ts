import type { Deliverable, Creator, Deal } from '../types/creatorops';
import { postCreatorNames } from './posts';

// All-day events end on the following day: the end date is exclusive in both
// iCalendar and Google Calendar, so start == end means a zero-length event.
const compactDate = (d: Date) => `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
function dayRange(dateStr: string): [string, string] | null {
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const next = new Date(d.getTime() + 86_400_000);
  return [compactDate(d), compactDate(next)];
}

// RFC 5545 text escaping, so commas, semicolons and line breaks in titles don't break the file.
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

export function createGoogleCalendarEventUrl(
  deliverable: Deliverable,
  creator?: Creator,
  deal?: Deal
): string {
  const title = encodeURIComponent(`[Live Release] ${deliverable.title} (${creator?.name || 'Creator'})`);
  const details = encodeURIComponent(
    `Creator: ${creator?.name || 'Unassigned'}\n` +
    `Brand / Deal: ${deal?.brandName || 'Organic Solo Content'}\n` +
    `Platform: ${deliverable.platform} (${deliverable.type})\n` +
    `Status: ${deliverable.status}\n` +
    `Live URL: ${deliverable.liveUrl || 'N/A'}\n\n` +
    `Managed via CreatorOps Agency Hub`
  );

  const range = dayRange(deliverable.targetLiveDate || deliverable.dueDate);
  const dates = range ? `${range[0]}/${range[1]}` : '';

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=${dates}`;
}

export function generateICSFeedContent(
  deliverables: Deliverable[],
  creators: Creator[],
  deals: Deal[]
): string {
  let ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CreatorOps Agency Hub//Roster Calendar Feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:CreatorOps Agency Roster Schedule',
    'X-WR-TIMEZONE:Asia/Kolkata'
  ];

  deliverables.forEach(deliv => {
    const names = postCreatorNames(deliv, creators);
    const deal = deals.find(d => d.id === deliv.dealId);
    const range = dayRange(deliv.targetLiveDate || deliv.dueDate);
    if (!range) return;

    ics.push(
      'BEGIN:VEVENT',
      `UID:deliv_${deliv.id}@creatorops.agency`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
      `DTSTART;VALUE=DATE:${range[0]}`,
      `DTEND;VALUE=DATE:${range[1]}`,
      `SUMMARY:${esc(`[${deliv.platform}] ${deliv.title} - ${names || 'Creator'}`)}`,
      `DESCRIPTION:${esc(`Brand: ${deal?.brandName || 'Organic'}\nCreators: ${names || 'N/A'}\nStatus: ${deliv.status}`)}`,
      `STATUS:${deliv.status === 'Live' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'END:VEVENT'
    );
  });

  ics.push('END:VCALENDAR');
  return ics.join('\r\n');
}

export function downloadICSFile(
  deliverables: Deliverable[],
  creators: Creator[],
  deals: Deal[]
): void {
  const content = generateICSFeedContent(deliverables, creators, deals);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `creatorops_agency_schedule_${new Date().toISOString().split('T')[0]}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
