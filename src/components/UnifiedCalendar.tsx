import React, { useState } from 'react';
import { postCreatorIds, postCreators, postCreatorNames } from '../lib/posts';
import type { Agency, Creator, Deal, Deliverable, DeliverableStatus, CreatorRepresentationType } from '../types/creatorops';
import { ChevronLeft, ChevronRight, Plus, Check, ExternalLink, Download, Link2 } from 'lucide-react';
import { api } from '../lib/api';
import { createGoogleCalendarEventUrl, downloadICSFile } from '../lib/googleCalendar';

interface UnifiedCalendarProps {
  agency?: Agency;
  deliverables?: Deliverable[];
  creators?: Creator[];
  deals?: Deal[];
  onUpdateDeliverableStatus: (deliverableId: string, status: DeliverableStatus) => void;
  onUpdateDeliverableDetails?: (deliverableId: string, dueDate: string, targetLiveDate: string, liveUrl: string) => void;
  onUpdateDeliverableMetrics?: (deliverableId: string, views: number, likes: number, comments: number) => void;
  onDeleteDeliverable?: (delivId: string) => void;
  onOpenScheduleContentModal?: (targetLiveDate?: string) => void;
  onOpenScheduleModal?: (presetDealIdOrDate?: string, presetTargetLiveDate?: string) => void;
}

export const UnifiedCalendar: React.FC<UnifiedCalendarProps> = ({
  agency,
  deliverables: deliverablesProp,
  creators: creatorsProp,
  deals: dealsProp,
  onUpdateDeliverableStatus,
  onOpenScheduleContentModal,
  onOpenScheduleModal
}) => {
  const deliverables = deliverablesProp || agency?.deliverables || [];
  const creators = creatorsProp || agency?.creators || [];
  const deals = dealsProp || agency?.deals || [];

  const [currentDate, setCurrentDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedCreatorId, setSelectedCreatorId] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'sponsored' | 'organic'>('all');
  const [representationFilter, setRepresentationFilter] = useState<'all' | CreatorRepresentationType>('all');

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Functional updates, so quick repeated clicks each move one month.
  const prevMonth = () => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () => setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const goToToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const filteredDeliverables = deliverables.filter(item => {
    if (selectedCreatorId !== 'all' && !postCreatorIds(item).includes(selectedCreatorId)) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    
    if (representationFilter !== 'all') {
      const onPost = postCreators(item, creators);
      if (!onPost.some(c => c.representationType === representationFilter)) return false;
    }
    return true;
  });

  const getDeliverablesForDate = (dayNumber: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
    return filteredDeliverables.filter(d => {
      const liveDate = d.targetLiveDate || d.dueDate;
      return liveDate === dateStr;
    });
  };

  const [feedState, setFeedState] = useState<'idle' | 'copied' | 'error'>('idle');
  // Copies the private subscribe link; Google Calendar keeps it up to date.
  const handleCopyFeed = async () => {
    try {
      await navigator.clipboard.writeText(await api.getCalendarFeedUrl());
      setFeedState('copied');
    } catch {
      setFeedState('error');
    }
    window.setTimeout(() => setFeedState('idle'), 2500);
  };

  const handleExportICS = () => {
    downloadICSFile(filteredDeliverables, creators, deals);
  };

  const handleScheduleClick = (targetLiveDate?: string) => {
    if (onOpenScheduleContentModal) {
      onOpenScheduleContentModal(targetLiveDate);
    } else if (onOpenScheduleModal) {
      onOpenScheduleModal(undefined, targetLiveDate);
    }
  };

  const today = new Date();
  const totalCells = Math.ceil((firstDayOfMonth + daysInMonth) / 7) * 7;
  const monthCount = filteredDeliverables.filter((d) =>
    (d.targetLiveDate || d.dueDate).startsWith(`${year}-${String(month + 1).padStart(2, '0')}`),
  ).length;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="mr-2 flex items-center gap-1">
          <button onClick={prevMonth} className="icon-btn" aria-label="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button onClick={nextMonth} className="icon-btn" aria-label="Next month">
            <ChevronRight className="h-4 w-4" />
          </button>
          <h2 className="display ml-2 min-w-[160px] text-[22px] leading-none text-ink">
            {monthNames[month]} <span className="text-ink-muted">{year}</span>
          </h2>
          <button onClick={goToToday} className="btn-secondary ml-1 h-8 px-2.5 text-[13px]">
            Today
          </button>
        </div>

        <div className="segmented" role="group" aria-label="Content type">
          {([
            ['all', 'All'],
            ['sponsored', 'Sponsored'],
            ['organic', 'Organic'],
          ] as const).map(([value, label]) => (
            <button key={value} aria-pressed={categoryFilter === value} onClick={() => setCategoryFilter(value)}>
              {label}
            </button>
          ))}
        </div>

        <div className="segmented" role="group" aria-label="Representation">
          {([
            ['all', 'All creators'],
            ['In-House Exclusive', 'Exclusive'],
            ['Non-Exclusive / Other', 'Non-exclusive'],
          ] as const).map(([value, label]) => (
            <button key={value} aria-pressed={representationFilter === value} onClick={() => setRepresentationFilter(value)}>
              {label}
            </button>
          ))}
        </div>

        <select
          value={selectedCreatorId}
          onChange={(e) => setSelectedCreatorId(e.target.value)}
          aria-label="Filter by creator"
          className="field h-9 w-auto py-0 pr-8 text-[13px]"
        >
          <option value="all">Any creator</option>
          {creators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={handleCopyFeed}
            title="Copy a private link to subscribe in Google or Apple Calendar. It updates by itself."
            className="btn-secondary h-9"
          >
            {feedState === 'copied' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" strokeWidth={1.75} />}
            {feedState === 'copied' ? 'Link copied' : feedState === 'error' ? 'Could not copy' : 'Subscribe link'}
          </button>
          <button
            onClick={handleExportICS}
            title="Download an .ics file for Google or Apple Calendar"
            aria-label="Export .ics calendar file"
            className="btn-secondary h-9 w-9 px-0"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <button onClick={() => handleScheduleClick()} className="btn-primary h-9">
            <Plus className="h-4 w-4" />
            Schedule post
          </button>
        </div>
      </div>

      <p className="text-[13px] text-ink-muted">
        {monthCount === 0 ? 'Nothing scheduled this month.' : `${monthCount} post${monthCount === 1 ? '' : 's'} scheduled this month.`}
        <span className="ml-3 inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-white ring-1 ring-slate-300" /> Sponsored
        </span>
        <span className="ml-3 inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-purple-100 ring-1 ring-purple-300" /> Organic
        </span>
      </p>

      {/* Grid */}
      <div className="panel overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border text-[12.5px] text-ink-muted">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="px-3 py-2.5">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {Array.from({ length: totalCells }).map((_, index) => {
            const dayNumber = index - firstDayOfMonth + 1;
            const inMonth = dayNumber >= 1 && dayNumber <= daysInMonth;
            const isLastCol = index % 7 === 6;
            const isLastRow = index >= totalCells - 7;
            const cellBorder = `${isLastCol ? '' : 'border-r'} ${isLastRow ? '' : 'border-b'} border-border`;

            if (!inMonth) {
              return <div key={`pad-${index}`} className={`min-h-[128px] bg-slate-50/70 ${cellBorder}`} />;
            }

            const items = getDeliverablesForDate(dayNumber);
            const isToday =
              dayNumber === today.getDate() && month === today.getMonth() && year === today.getFullYear();
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;

            return (
              <div key={`day-${dayNumber}`} className={`group flex min-h-[128px] flex-col p-1.5 ${cellBorder}`}>
                <div className="flex items-center justify-between px-1 pb-1">
                  <span
                    className={`flex h-6 min-w-6 items-center justify-center rounded-full text-[12.5px] tabular-nums ${
                      isToday ? 'bg-accent px-1.5 font-medium text-white' : 'text-ink-muted'
                    }`}
                  >
                    {dayNumber}
                  </span>
                  <button
                    onClick={() => handleScheduleClick(dateStr)}
                    className="rounded p-0.5 text-ink-light opacity-0 transition-opacity hover:text-ink focus:opacity-100 group-hover:opacity-100"
                    aria-label={`Schedule a post on ${dateStr}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex-1 space-y-1 overflow-y-auto">
                  {items.map((deliv) => {
                    const creator = creators.find((c) => c.id === deliv.creatorId);
                    const deal = deals.find((d) => d.id === deliv.dealId);
                    const isOrganic = deliv.category === 'organic';
                    const isLive = deliv.status === 'Live';

                    return (
                      <div
                        key={deliv.id}
                        className={`group/item rounded-md border px-2 py-1.5 text-[12px] leading-snug ${
                          isOrganic ? 'border-purple-200 bg-purple-50' : 'border-border bg-white'
                        }`}
                        style={{ boxShadow: `inset 2px 0 0 ${creator?.colorCode || '#9CA3A7'}` }}
                      >
                        <div className="flex items-start gap-1">
                          <p className={`flex-1 truncate font-medium ${isLive ? 'text-ink-muted line-through decoration-ink-light' : 'text-ink'}`}>
                            {deliv.title}
                          </p>
                          <a
                            href={createGoogleCalendarEventUrl(deliv, creator, deal)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Add to Google Calendar"
                            className="shrink-0 text-ink-light opacity-0 hover:text-ink focus:opacity-100 group-hover/item:opacity-100"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <p className="truncate text-[11.5px] text-ink-muted">
                          {postCreatorNames(deliv, creators)}, {deliv.platform}
                        </p>
                        <div className="mt-0.5 flex items-center">
                          <select
                            value={deliv.status}
                            onChange={(e) => onUpdateDeliverableStatus(deliv.id, e.target.value as DeliverableStatus)}
                            aria-label={`Status of ${deliv.title}`}
                            className="-ml-0.5 flex-1 cursor-pointer appearance-none bg-transparent text-[11.5px] text-ink-muted hover:text-ink focus:outline-none"
                          >
                            <option value="Not started">Not started</option>
                            <option value="Draft">Draft</option>
                            <option value="Submitted">Submitted</option>
                            <option value="Approved">Approved</option>
                            <option value="Live">Live</option>
                          </select>
                          {isLive && <Check className="h-3 w-3 text-emerald-600" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
