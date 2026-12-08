import React, { useState } from 'react';
import { agencyCutPct } from '../lib/money';
import { Paged } from './Paged';
import type { Agency, Creator, Deal, PaymentStatusType, CreatorRepresentationType } from '../types/creatorops';
import { Plus, Trash2, Printer, Receipt } from 'lucide-react';
import { formatINR, dealMonths } from '../lib/format';
import { EditRateCardModal } from './Modals';
import { PrintPortal } from './PrintPortal';
import { printNextFrame } from '../lib/print';

interface CreatorRosterProps {
  agency: Agency;
  onAddCreator: (creator: Omit<Creator, 'id' | 'createdAt'>) => void;
  onUpdateCreator: (creator: Creator) => void;
  onDeleteCreator: (creatorId: string) => void;
  onOpenInvoiceModal?: (creatorId: string) => void;
  isAddModalOpen: boolean;
  setIsAddModalOpen: (open: boolean) => void;
}

const PAYMENT_DOT: Record<PaymentStatusType, string> = {
  'Invoice Pending': '#A8834A',
  'Invoice Sent': '#527593',
  'Payment Processing': '#3B715B',
  'Paid & Completed': '#2F6B4F',
  Overdue: '#B42318',
};

export const CreatorRoster: React.FC<CreatorRosterProps> = ({
  agency,
  onUpdateCreator,
  onDeleteCreator,
  onOpenInvoiceModal,
  setIsAddModalOpen
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [representationFilter, setRepresentationFilter] = useState<'all' | CreatorRepresentationType>('all');
  const [printingCreator, setPrintingCreator] = useState<Creator | null>(null);
  const [editingRateCardCreator, setEditingRateCardCreator] = useState<Creator | null>(null);

  const filteredCreators = agency.creators.filter(c => {
    if (representationFilter !== 'all' && c.representationType !== representationFilter) return false;
    return true;
  });

  const getCreatorDeals = (creatorId: string): Deal[] => {
    let creatorDeals = agency.deals.filter(d => d.creatorIds.includes(creatorId));
    
    if (selectedMonth !== 'all') {
      creatorDeals = creatorDeals.filter(d => {
        const dealDate = d.targetLiveDate || d.createdAt;
        return dealDate.startsWith(selectedMonth);
      });
    }
    return creatorDeals;
  };

  const handlePrintStatement = async (creator: Creator) => {
    setPrintingCreator(creator);
    await printNextFrame();
  };

  const months = dealMonths(agency.deals);

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="segmented" role="group" aria-label="Representation">
          {([
            ['all', `All ${agency.creators.length}`],
            ['In-House Exclusive', 'Exclusive'],
            ['Non-Exclusive / Other', 'Non-exclusive'],
          ] as const).map(([value, label]) => (
            <button key={value} aria-pressed={representationFilter === value} onClick={() => setRepresentationFilter(value)}>
              {label}
            </button>
          ))}
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Month"
          className="field h-9 w-auto py-0 pr-8 text-[13px]"
        >
          <option value="all">All months</option>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <button onClick={() => setIsAddModalOpen(true)} className="btn-primary ml-auto h-9">
          <Plus className="h-4 w-4" />
          Add creator
        </button>
      </div>

      {filteredCreators.length === 0 && (
        <div className="panel px-6 py-14 text-center">
          {agency.creators.length === 0 ? (
            <>
              <p className="display text-[24px] text-ink">No creators yet</p>
              <p className="mx-auto mt-2 max-w-sm text-[13.5px] text-ink-muted">
                Add the creators you represent. Their rates fill in quotes, and every deal and payout is tracked against them.
              </p>
              <button onClick={() => setIsAddModalOpen(true)} className="btn-primary mt-5 h-10">
                <Plus className="h-4 w-4" />
                Add your first creator
              </button>
            </>
          ) : (
            <>
              <p className="text-[14px] text-ink">No creators match this filter.</p>
              <p className="mt-1 text-[13px] text-ink-muted">Switch to All to see the whole roster.</p>
            </>
          )}
        </div>
      )}

      {filteredCreators.map((creator) => {
        const creatorDeals = getCreatorDeals(creator.id);
        const openDeals = creatorDeals.filter((d) => d.stage !== 'Paid');
        const isExclusive = (creator.representationType || 'In-House Exclusive') === 'In-House Exclusive';
        const gross = creatorDeals.reduce((sum, d) => sum + d.value, 0);
        const netPayout = creatorDeals.reduce((sum, d) => {
          const cutPct = agencyCutPct(d);
          return sum + (d.value * (100 - cutPct)) / 100;
        }, 0);

        return (
          <article key={creator.id} className="panel overflow-hidden">
            {/* Identity and totals */}
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 px-6 pb-5 pt-6">
              <div className="flex min-w-[240px] flex-1 items-center gap-4">
                <img loading="lazy" decoding="async" src={creator.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover ring-1 ring-border ring-offset-2" />
                <div className="min-w-0">
                  <h2 className="display text-[28px] leading-tight tracking-tight text-ink">{creator.name}</h2>
                  <p className="mt-0.5 text-[13px] text-ink-muted">
                    <span className={isExclusive ? 'text-accent' : ''}>{isExclusive ? 'Exclusive' : 'Non-exclusive'}</span>
                    <span className="mx-1.5 text-ink-light">/</span>
                    {creator.platforms.join(', ')}
                  </p>
                </div>
              </div>

              <dl className="flex gap-8">
                <div className="min-w-[150px]">
                  <dt className="text-[12.5px] text-ink-muted">Deal value</dt>
                  <dd className="figure mt-0.5 text-[20px] text-ink">{formatINR(gross)}</dd>
                  <div className="split-bar mt-2 h-1" title={`Creator ${formatINR(netPayout)} · agency ${formatINR(gross - netPayout)}`}>
                    {gross > 0 && (
                      <>
                        <span className="cut" style={{ width: `${((gross - netPayout) / gross) * 100}%` }} />
                        <span className="share" style={{ width: `${(netPayout / gross) * 100}%` }} />
                      </>
                    )}
                  </div>
                </div>
                <div>
                  <dt className="text-[12.5px] text-ink-muted">Creator share</dt>
                  <dd className="figure mt-0.5 text-[20px] text-ink">{formatINR(netPayout)}</dd>
                </div>
                <div>
                  <dt className="text-[12.5px] text-ink-muted">Open deals</dt>
                  <dd className="figure mt-0.5 text-[20px] text-ink">{openDeals.length}</dd>
                </div>
              </dl>

              <div className="flex items-center gap-1.5">
                <button onClick={() => handlePrintStatement(creator)} className="btn-secondary h-8 px-3 text-[13px]">
                  <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Statement
                </button>
                {onOpenInvoiceModal && (
                  <button onClick={() => onOpenInvoiceModal(creator.id)} className="btn-secondary h-8 px-3 text-[13px]">
                    <Receipt className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Payout invoice
                  </button>
                )}
                <button
                  onClick={() => {
                    if (confirm(`Remove ${creator.name} from the roster? Their deals stay, without this creator attached.`)) onDeleteCreator(creator.id);
                  }}
                  className="icon-btn hover:bg-warn-bg hover:text-warn"
                  title="Remove from roster"
                  aria-label={`Remove ${creator.name} from roster`}
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Rate card */}
            <div className="flex flex-wrap items-center gap-x-10 gap-y-3 border-y border-border bg-slate-50/60 px-6 py-3.5 text-[13px]">
              <span className="font-medium text-ink">Rate card</span>
              <span className="text-ink-muted">
                Instagram reel <span className="ml-1 tabular-nums text-ink">{formatINR(creator.instaReelRate || 25000)}</span>
              </span>
              <span className="text-ink-muted">
                YouTube video <span className="ml-1 tabular-nums text-ink">{formatINR(creator.youtubeLongVideoRate || 80000)}</span>
              </span>
              {creator.rateNotes && <span className="min-w-0 flex-1 truncate text-ink-muted">{creator.rateNotes}</span>}
              <button onClick={() => setEditingRateCardCreator(creator)} className="ml-auto text-[13px] text-accent hover:underline">
                Edit rates
              </button>
            </div>

            {/* Deals */}
            {creatorDeals.length === 0 ? (
              <p className="px-6 py-6 text-[13px] text-ink-muted">
                No deals{selectedMonth !== 'all' ? ' in this month' : ' yet'}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead className="text-[12.5px] text-ink-muted">
                    <tr>
                      <th className="px-6 py-2.5 font-normal">Brand</th>
                      <th className="px-3 py-2.5 font-normal">Stage</th>
                      <th className="px-3 py-2.5 font-normal">Payment</th>
                      <th className="px-3 py-2.5 text-right font-normal">Deal value</th>
                      <th className="px-3 py-2.5 text-right font-normal">Agency cut</th>
                      <th className="px-6 py-2.5 text-right font-normal">Creator share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border border-t border-border">
                    {<Paged items={creatorDeals} pageSize={10} wrap={(b) => <tr><td colSpan={6} className="px-6 py-2">{b}</td></tr>}>{(visible) => visible.map((deal) => {
                      const cutPct = agencyCutPct(deal);
                      const agencyCutVal = (deal.value * cutPct) / 100;
                      const status = deal.paymentStatus || 'Invoice Pending';
                      return (
                        <tr key={deal.id} className="hover:bg-slate-50/70">
                          <td className="px-6 py-3">
                            <p className="font-medium text-ink">{deal.brandName}</p>
                            <p className="text-[12px] text-ink-muted">{deal.brandContact}</p>
                          </td>
                          <td className="px-3 py-3 text-ink">{deal.stage}</td>
                          <td className="px-3 py-3">
                            <span className="inline-flex items-center gap-1.5 text-ink">
                              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: PAYMENT_DOT[status] }} />
                              {status}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-ink">{formatINR(deal.value)}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                            {formatINR(agencyCutVal)} <span className="text-ink-light">{cutPct}%</span>
                          </td>
                          <td className="px-6 py-3 text-right tabular-nums font-medium text-ink">
                            {formatINR(deal.value - agencyCutVal)}
                          </td>
                        </tr>
                      );
                    })}</Paged>}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        );
      })}

      {printingCreator && (
        <PrintPortal>
          <CreatorStatement
            agencyName={agency.billing?.legalName || agency.name}
            creator={printingCreator}
            deals={getCreatorDeals(printingCreator.id)}
            period={selectedMonth === 'all' ? 'All deals to date' : months.find(m => m.value === selectedMonth)?.label || selectedMonth}
          />
        </PrintPortal>
      )}

      {/* EDIT RATE CARD MODAL */}
      <EditRateCardModal
        creator={editingRateCardCreator}
        isOpen={!!editingRateCardCreator}
        onClose={() => setEditingRateCardCreator(null)}
        onUpdateCreator={onUpdateCreator}
      />
    </div>
  );
};

// Printed payout statement for one creator: every deal in the chosen period,
// with the agency cut and the creator's share. Deals with several creators
// are split evenly, the same way the invoice does it.
const CreatorStatement: React.FC<{ agencyName: string; creator: Creator; deals: Deal[]; period: string }> = ({ agencyName, creator, deals, period }) => {
  const rows = deals.map(d => {
    const split = Math.max(1, d.creatorIds.length);
    const cutPct = agencyCutPct(d);
    const value = d.value / split;
    const cut = (value * cutPct) / 100;
    return { d, value, cut, share: value - cut, cutPct, split };
  });
  const sum = (k: 'value' | 'cut' | 'share') => rows.reduce((t, r) => t + r[k], 0);
  const paid = rows.filter(r => r.d.stage === 'Paid').reduce((t, r) => t + r.share, 0);
  const cell = 'border-b border-neutral-300 px-2 py-2';

  return (
    <div className="mx-auto max-w-[760px] space-y-6 bg-white p-10 font-sans text-[12.5px] text-black">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[22px] font-bold">Payout statement</h1>
          <p className="mt-1">{creator.name} · {period}</p>
        </div>
        <div className="text-right">
          <p className="font-bold">{agencyName}</p>
          <p>Printed {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <p>No deals in this period.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="text-left font-bold">
              <th className={cell}>Brand</th>
              <th className={cell}>Live date</th>
              <th className={cell}>Stage</th>
              <th className={cell}>Payment</th>
              <th className={`${cell} text-right`}>Deal value</th>
              <th className={`${cell} text-right`}>Agency cut</th>
              <th className={`${cell} text-right`}>Creator share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ d, value, cut, share, cutPct, split }) => (
              <tr key={d.id}>
                <td className={cell}>{d.brandName}{split > 1 ? ` (1/${split})` : ''}</td>
                <td className={cell}>{d.targetLiveDate || '—'}</td>
                <td className={cell}>{d.stage}</td>
                <td className={cell}>{d.paymentStatus || '—'}</td>
                <td className={`${cell} text-right tabular-nums`}>{formatINR(value)}</td>
                <td className={`${cell} text-right tabular-nums`}>{formatINR(cut)} <span className="text-neutral-500">({cutPct}%)</span></td>
                <td className={`${cell} text-right tabular-nums`}>{formatINR(share)}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="px-2 py-2" colSpan={4}>Total</td>
              <td className="px-2 py-2 text-right tabular-nums">{formatINR(sum('value'))}</td>
              <td className="px-2 py-2 text-right tabular-nums">{formatINR(sum('cut'))}</td>
              <td className="px-2 py-2 text-right tabular-nums">{formatINR(sum('share'))}</td>
            </tr>
          </tbody>
        </table>
      )}

      <p>Paid to date: <span className="font-bold">{formatINR(paid)}</span>. Still to be paid: <span className="font-bold">{formatINR(sum('share') - paid)}</span>.</p>
    </div>
  );
};
