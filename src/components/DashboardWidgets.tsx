import React from 'react';
import { postCreators, joinNames } from '../lib/posts';
import { agencyCutOf } from '../lib/money';
import type { Agency, Deliverable, Deal, DeliverableStatus } from '../types/creatorops';
import { RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatINR } from '../lib/format';
import { STAGES, STAGE_TONE } from '../lib/stages';

interface DashboardWidgetsProps {
  agency: Agency;
  onUpdateDeliverableStatus: (deliverableId: string, status: DeliverableStatus) => void;
  onUpdateDeliverableMetrics: (deliverableId: string, views: number, likes: number, comments: number) => void;
  onDeleteDeliverable?: (deliverableId: string) => void;
  openAddDealModal: () => void;
  openAddCreatorModal: () => void;
  setActiveTab: (tab: any) => void;
}

const STATUSES: DeliverableStatus[] = ['Not started', 'Draft', 'Submitted', 'Approved', 'Live'];

const dayParts = (iso: string) => {
  const d = new Date(iso + 'T00:00:00');
  return {
    day: d.getDate(),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
  };
};

const daysBetween = (fromISO: string, toISO: string) =>
  Math.round((new Date(toISO + 'T00:00:00').getTime() - new Date(fromISO + 'T00:00:00').getTime()) / 86400000);

const cutOf = agencyCutOf;

export const DashboardWidgets: React.FC<DashboardWidgetsProps> = ({
  agency,
  onUpdateDeliverableStatus,
  onUpdateDeliverableMetrics,
  onDeleteDeliverable,
  openAddDealModal,
  setActiveTab,
}) => {
  const [loadingFetchId, setLoadingFetchId] = React.useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const liveDate = (d: Deliverable) => d.targetLiveDate || d.dueDate;

  const openDeals = agency.deals.filter((d) => d.stage !== 'Paid');
  const paidDeals = agency.deals.filter((d) => d.stage === 'Paid');
  const pipelineValue = openDeals.reduce((s, d) => s + d.value, 0);
  const paidValue = paidDeals.reduce((s, d) => s + d.value, 0);
  const cutEarned = paidDeals.reduce((s, d) => s + cutOf(d), 0);

  const overdue = agency.deliverables
    .filter((d) => d.status !== 'Live' && liveDate(d) < todayStr)
    .sort((a, b) => liveDate(a).localeCompare(liveDate(b)));

  const upcoming = agency.deliverables
    .filter((d) => d.status !== 'Live' && liveDate(d) >= todayStr)
    .sort((a, b) => liveDate(a).localeCompare(liveDate(b)));

  const getDeal = (id?: string): Deal | undefined => agency.deals.find((d) => d.id === id);

  const handleQuickYouTubeSync = async (deliv: Deliverable) => {
    if (!deliv.liveUrl) return;
    setLoadingFetchId(deliv.id);
    try {
      const metrics = await api.getYouTubeStats(deliv.liveUrl);
      onUpdateDeliverableMetrics(deliv.id, metrics.views, metrics.likes, metrics.comments);
    } catch (err) {
      alert((err as Error)?.message || 'Views could not be fetched.');
    } finally {
      setLoadingFetchId(null);
    }
  };

  const stageTotals = STAGES.map((stage) => {
    const list = agency.deals.filter((d) => d.stage === stage);
    return { stage, count: list.length, value: list.reduce((s, d) => s + d.value, 0) };
  });
  const allValue = stageTotals.reduce((s, x) => s + x.value, 0);

  const renderRow = (deliv: Deliverable, isLate: boolean) => {
    const people = postCreators(deliv, agency.creators);
    const deal = getDeal(deliv.dealId);
    const date = dayParts(liveDate(deliv));
    const lateBy = isLate ? daysBetween(liveDate(deliv), todayStr) : 0;

    return (
      <li key={deliv.id} className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
        <div className="w-11 shrink-0 text-center">
          <div className={`figure text-[22px] leading-none ${isLate ? 'text-warn' : 'text-ink'}`}>{date.day}</div>
          <div className="mt-1 text-[11.5px] text-ink-muted">{date.month}</div>
        </div>

        <div className="flex shrink-0 -space-x-2">
          {people.slice(0, 3).map((c) => (
            <img key={c.id} loading="lazy" decoding="async" src={c.photoUrl} alt="" className="h-8 w-8 rounded-full object-cover ring-2 ring-white" />
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-medium text-ink">{deliv.title}</p>
          <p className="truncate text-[12.5px] text-ink-muted">
            {joinNames(people.map((c) => c.name)) || 'Unassigned'} for {deal?.brandName || 'organic'}, {deliv.platform}
            {isLate && <span className="text-warn">, {lateBy} day{lateBy === 1 ? '' : 's'} late</span>}
          </p>
        </div>

        <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
          {deliv.platform === 'YouTube' && deliv.liveUrl && (
            <button
              onClick={() => handleQuickYouTubeSync(deliv)}
              disabled={loadingFetchId === deliv.id}
              className="icon-btn"
              title="Fetch YouTube views"
              aria-label="Fetch YouTube views"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingFetchId === deliv.id ? 'animate-spin' : ''}`} />
            </button>
          )}
          <select
            value={deliv.status}
            onChange={(e) => onUpdateDeliverableStatus(deliv.id, e.target.value as DeliverableStatus)}
            aria-label={`Status of ${deliv.title}`}
            className="field h-8 w-[130px] py-0 pr-7 text-[12.5px]"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          {onDeleteDeliverable && (
            <button
              onClick={() => {
                if (confirm(`Delete "${deliv.title}"?`)) onDeleteDeliverable(deliv.id);
              }}
              className="icon-btn opacity-0 hover:bg-warn-bg hover:text-warn focus:opacity-100 group-hover:opacity-100"
              title="Delete deliverable"
              aria-label={`Delete ${deliv.title}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      {/* The ledger: what has been paid, split into the agency's cut and the creators' payouts. */}
      <section className="panel grid overflow-hidden lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="p-6 sm:p-8">
          <p className="text-[13px] text-ink-muted">Paid to date</p>
          <p className="figure mt-3 text-[44px] leading-none tracking-tight text-ink sm:text-[56px]">{formatINR(paidValue)}</p>
          <p className="mt-3 text-[13px] text-ink-muted">
            {paidDeals.length} deal{paidDeals.length === 1 ? '' : 's'} closed and paid
          </p>

          <div className="mt-7">
            <div className="split-bar h-2" role="img" aria-label="Paid value split into agency cut and creator payouts">
              {paidValue > 0 && (
                <>
                  <span className="cut" style={{ width: `${(cutEarned / paidValue) * 100}%` }} />
                  <span className="share" style={{ width: `${((paidValue - cutEarned) / paidValue) * 100}%` }} />
                </>
              )}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-6">
              <div>
                <dt className="flex items-center gap-2 text-[13px] text-ink-muted">
                  <span className="h-2 w-2 rounded-full bg-brass-400" /> Agency cut earned
                </dt>
                <dd className="figure mt-1.5 text-[24px] leading-none text-ink">{formatINR(cutEarned)}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-[13px] text-ink-muted">
                  <span className="h-2 w-2 rounded-full bg-accent" /> Paid out to creators
                </dt>
                <dd className="figure mt-1.5 text-[24px] leading-none text-ink">{formatINR(paidValue - cutEarned)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-2 border-t border-border lg:grid-cols-1 lg:border-l lg:border-t-0">
          <Figure label="Open pipeline" value={formatINR(pipelineValue)} note={`${openDeals.length} deal${openDeals.length === 1 ? '' : 's'} not yet paid`} />
          <Figure
            label="Overdue deliverables"
            value={String(overdue.length)}
            note={overdue.length ? 'Past their target live date' : 'Nothing is late'}
            tone={overdue.length ? 'warn' : undefined}
          />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          {overdue.length > 0 && (
            <section className="panel overflow-hidden border-warn-border/70">
              <SectionHead title="Late" count={overdue.length} tone="warn" />
              <ul className="divide-y divide-border">{overdue.map((d) => renderRow(d, true))}</ul>
            </section>
          )}

          <section className="panel overflow-hidden">
            <SectionHead
              title="Going live next"
              count={upcoming.length}
              action={
                <button onClick={() => setActiveTab('calendar')} className="text-[13px] text-accent hover:underline">
                  Open calendar
                </button>
              }
            />
            {upcoming.length === 0 ? (
              <p className="px-5 pb-8 pt-2 text-[13.5px] text-ink-muted">
                Nothing is scheduled. Add a deliverable from a deal on the Deals board.
              </p>
            ) : (
              <ul className="divide-y divide-border">{upcoming.slice(0, 6).map((d) => renderRow(d, false))}</ul>
            )}
          </section>
        </div>

        <div className="space-y-8">
          <section className="panel p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[14.5px] font-semibold text-ink">Pipeline by stage</h2>
              <button onClick={() => setActiveTab('deals')} className="text-[13px] text-accent hover:underline">
                Board
              </button>
            </div>

            {allValue === 0 ? (
              <div className="mt-4">
                <p className="text-[13.5px] text-ink-muted">No deals yet.</p>
                <button onClick={openAddDealModal} className="btn-secondary mt-3 h-8 text-[13px]">
                  Add the first deal
                </button>
              </div>
            ) : (
              <>
                <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-slate-100" role="img" aria-label="Deal value by stage">
                  {stageTotals.map(
                    ({ stage, value }) =>
                      value > 0 && (
                        <div
                          key={stage}
                          style={{ width: `${(value / allValue) * 100}%`, backgroundColor: STAGE_TONE[stage] }}
                          className="border-r-2 border-white last:border-r-0"
                        />
                      ),
                  )}
                </div>
                <dl className="mt-4 space-y-2">
                  {stageTotals.map(({ stage, count, value }) => (
                    <div key={stage} className="flex items-center gap-2.5 text-[13px]">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STAGE_TONE[stage] }} />
                      <dt className="flex-1 text-ink-muted">
                        {stage} <span className="text-ink-light">{count}</span>
                      </dt>
                      <dd className="tabular-nums text-ink">{formatINR(value)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </section>

          <section className="panel p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[14.5px] font-semibold text-ink">
                Roster <span className="text-ink-light">{agency.creators.length}</span>
              </h2>
              <button onClick={() => setActiveTab('creators')} className="text-[13px] text-accent hover:underline">
                All creators
              </button>
            </div>
            <ul className="mt-3 space-y-1">
              {agency.creators.map((c) => {
                const open = agency.deals.filter((d) => d.creatorIds.includes(c.id) && d.stage !== 'Paid').length;
                return (
                  <li key={c.id} className="flex items-center gap-3 py-2">
                    <img loading="lazy" decoding="async" src={c.photoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-medium text-ink">{c.name}</p>
                      <p className="truncate text-[12px] text-ink-muted">{c.platforms.join(', ')}</p>
                    </div>
                    <span className="text-[12.5px] text-ink-muted">
                      {open} open deal{open === 1 ? '' : 's'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};

const Figure: React.FC<{ label: string; value: string; note: string; tone?: 'warn' }> = ({ label, value, note, tone }) => (
  <div className="flex min-w-0 flex-col justify-center border-border p-5 first:border-r sm:p-7 lg:first:border-b lg:first:border-r-0">
    <p className="text-[13px] text-ink-muted">{label}</p>
    <p className={`figure mt-2 text-[28px] leading-none sm:text-[34px] ${tone === 'warn' ? 'text-warn' : 'text-ink'}`}>{value}</p>
    <p className="mt-2 text-[12.5px] text-ink-muted">{note}</p>
  </div>
);

const SectionHead: React.FC<{ title: string; count: number; tone?: 'warn'; action?: React.ReactNode }> = ({
  title,
  count,
  tone,
  action,
}) => (
  <div className="flex items-baseline justify-between border-b border-border px-5 py-4">
    <h2 className={`text-[14.5px] font-semibold ${tone === 'warn' ? 'text-warn' : 'text-ink'}`}>
      {title} <span className={tone === 'warn' ? 'text-warn/60' : 'text-ink-light'}>{count}</span>
    </h2>
    {action}
  </div>
);
