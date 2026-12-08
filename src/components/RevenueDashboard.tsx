import React, { useState } from 'react';
import type { Agency, Deal } from '../types/creatorops';
import { formatINR, dealMonths } from '../lib/format';

interface RevenueDashboardProps {
  agency: Agency;
}

const cutPctOf = (d: Deal) => d.commissionPct + (d.unseenHoursCutPct || 0);

export const RevenueDashboard: React.FC<RevenueDashboardProps> = ({ agency }) => {
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const months = dealMonths(agency.deals);
  const monthLabel = months.find((m) => m.value === selectedMonth)?.label;

  const filteredDeals = agency.deals.filter((d) => {
    if (selectedMonth === 'all') return true;
    return (d.targetLiveDate || d.createdAt).startsWith(selectedMonth);
  });

  const paidDeals = filteredDeals.filter((d) => d.stage === 'Paid');
  const openDeals = filteredDeals.filter((d) => d.stage !== 'Paid');

  const paidValue = paidDeals.reduce((s, d) => s + d.value, 0);
  const openValue = openDeals.reduce((s, d) => s + d.value, 0);
  const cutEarned = paidDeals.reduce((s, d) => s + (d.value * cutPctOf(d)) / 100, 0);
  const cutExpected = openDeals.reduce((s, d) => s + (d.value * cutPctOf(d)) / 100, 0);
  const creatorPaid = paidValue - cutEarned;

  const rows = agency.creators
    .map((creator) => {
      const creatorDeals = filteredDeals.filter((d) => d.creatorIds.includes(creator.id));
      const paid = creatorDeals.filter((d) => d.stage === 'Paid');
      const paidVal = paid.reduce((s, d) => s + d.value, 0);
      const share = paid.reduce((s, d) => s + (d.value * (100 - cutPctOf(d))) / 100, 0);
      return { creator, dealCount: creatorDeals.length, paidVal, share, cut: paidVal - share };
    })
    .sort((a, b) => b.paidVal - a.paidVal);

  const maxPaid = Math.max(1, ...rows.map((r) => r.paidVal));

  return (
    <div className="mx-auto max-w-[1180px] space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-ink-muted">
          {selectedMonth === 'all' ? 'All deals to date.' : `Deals with a live date in ${monthLabel}.`} Amounts count a deal once it reaches
          Paid.
        </p>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Month"
          className="field h-9 w-auto py-0 pr-8 text-[13px]"
        >
          <option value="all">All time</option>
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <section className="panel grid grid-cols-2 lg:grid-cols-4">
        <Figure label="Paid deal value" value={formatINR(paidValue)} note={`${paidDeals.length} paid deal${paidDeals.length === 1 ? '' : 's'}`} />
        <Figure label="Agency cut earned" value={formatINR(cutEarned)} note={`Kept by ${agency.name || 'the agency'}`} />
        <Figure label="Paid to creators" value={formatINR(creatorPaid)} note="After the agency cut" />
        <Figure label="Cut still in pipeline" value={formatINR(cutExpected)} note={`From ${formatINR(openValue)} in open deals`} muted />
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border px-6 py-4">
          <h2 className="text-[14.5px] font-semibold text-ink">By creator</h2>
          <p className="flex items-center gap-4 text-[12.5px] text-ink-muted">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brass-400" /> Agency cut</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-accent" /> Creator share</span>
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="text-[12.5px] text-ink-muted">
              <tr>
                <th className="px-6 py-2.5 font-normal">Creator</th>
                <th className="px-3 py-2.5 font-normal">Deals</th>
                <th className="w-[32%] px-3 py-2.5 font-normal">Paid deal value</th>
                <th className="px-3 py-2.5 text-right font-normal">Creator share</th>
                <th className="px-6 py-2.5 text-right font-normal">Agency cut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border border-t border-border">
              {rows.map(({ creator, dealCount, paidVal, share, cut }) => (
                <tr key={creator.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3">
                      <img loading="lazy" decoding="async" src={creator.photoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                      <div>
                        <p className="font-medium text-ink">{creator.name}</p>
                        <p className="text-[12px] text-ink-muted">{creator.platforms.join(', ')}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 tabular-nums text-ink">{dealCount}</td>
                  <td className="px-3 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100" title={`Creator ${formatINR(share)} · agency ${formatINR(cut)}`}>
                        <div className="flex h-1.5 overflow-hidden rounded-full" style={{ width: `${(paidVal / maxPaid) * 100}%` }}>
                          <span className="h-full bg-brass-400" style={{ width: paidVal ? `${(cut / paidVal) * 100}%` : 0 }} />
                          <span className="h-full flex-1 bg-accent" />
                        </div>
                      </div>
                      <span className="w-24 text-right tabular-nums text-ink">{formatINR(paidVal)}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-ink">{formatINR(share)}</td>
                  <td className="px-6 py-3.5 text-right tabular-nums text-brass-700">{formatINR(cut)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

const Figure: React.FC<{ label: string; value: string; note: string; muted?: boolean }> = ({ label, value, note, muted }) => (
  <div className="min-w-0 border-border p-5 sm:p-6 [&:nth-child(-n+2)]:border-b [&:nth-child(odd)]:border-r lg:[&:not(:last-child)]:border-r lg:[&:nth-child(-n+2)]:border-b-0">
    <p className="text-[13px] text-ink-muted">{label}</p>
    <p className={`figure mt-2.5 text-[26px] leading-none sm:text-[34px] ${muted ? 'text-ink-muted' : 'text-ink'}`}>{value}</p>
    <p className="mt-2 text-[12.5px] text-ink-muted">{note}</p>
  </div>
);
