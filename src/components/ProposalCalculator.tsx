import React, { useState } from 'react';
import type { Agency, Creator, DeliverableType, PlatformType } from '../types/creatorops';
import { Copy, Check, Plus, X } from 'lucide-react';
import { formatINR } from '../lib/format';

interface DeliverableSelection {
  id: string;
  creatorId: string;
  title: string;
  type: DeliverableType;
  platform: PlatformType;
  unitPrice: number;
  quantity: number;
}

interface ProposalCalculatorProps {
  agency: Agency;
  onSaveDealFromProposal: (dealData: { brandName: string; value: number; commissionPct: number; creatorIds: string[]; targetLiveDate: string }) => void;
}

const DELIVERABLE_PRESETS: { label: string; type: DeliverableType; platform: PlatformType; defaultPrice: number }[] = [
  { label: 'YouTube dedicated video', type: 'video', platform: 'YouTube', defaultPrice: 75000 },
  { label: 'YouTube 60s integration', type: 'video', platform: 'YouTube', defaultPrice: 30000 },
  { label: 'Instagram reel', type: 'reel', platform: 'Instagram', defaultPrice: 25000 },
  { label: 'TikTok short', type: 'short', platform: 'TikTok', defaultPrice: 28000 },
  { label: 'X thread or post', type: 'post', platform: 'X', defaultPrice: 8000 },
  { label: 'Podcast sponsorship', type: 'podcast', platform: 'YouTube', defaultPrice: 60000 },
  { label: 'Livestream integration', type: 'livestream', platform: 'Twitch', defaultPrice: 20000 },
];

export const ProposalCalculator: React.FC<ProposalCalculatorProps> = ({
  agency,
  onSaveDealFromProposal
}) => {
  const [brandName, setBrandName] = useState('');
  const [commissionPct, setCommissionPct] = useState<number>(15);
  const [bundleDiscountPct, setBundleDiscountPct] = useState<number>(0);
  const [selectedCreatorId, setSelectedCreatorId] = useState<string>(agency.creators[0]?.id || '');
  
  // Start with one example line, but only when there is a creator to put it against.
  const [deliverables, setDeliverables] = useState<DeliverableSelection[]>(() =>
    agency.creators[0]
      ? [
          {
            id: 'sel_1',
            creatorId: agency.creators[0].id,
            title: 'YouTube 60s integration',
            type: 'video',
            platform: 'YouTube',
            unitPrice: 30000,
            quantity: 1,
          },
        ]
      : []
  );

  const [copied, setCopied] = useState(false);
  const [converted, setConverted] = useState(false);

  const getCreator = (creatorId: string): Creator | undefined => {
    return agency.creators.find(c => c.id === creatorId);
  };

  const handleAddPreset = (preset: typeof DELIVERABLE_PRESETS[0]) => {
    const creator = getCreator(selectedCreatorId);
    if (!creator) return;

    let inferredPrice = preset.defaultPrice;
    if (preset.label.toLowerCase().includes('dedicated') && (creator.rateNotes || '').includes('₹')) {
      const match = (creator.rateNotes || '').match(/Dedicated[^₹]*₹([\d,]+)/i);
      if (match) inferredPrice = parseInt(match[1].replace(/,/g, ''), 10);
    } else if (preset.label.toLowerCase().includes('integration') && (creator.rateNotes || '').includes('₹')) {
      const match = (creator.rateNotes || '').match(/Integration[^₹]*₹([\d,]+)/i);
      if (match) inferredPrice = parseInt(match[1].replace(/,/g, ''), 10);
    } else if (preset.label.toLowerCase().includes('reel') && (creator.rateNotes || '').includes('₹')) {
      const match = (creator.rateNotes || '').match(/Reel[^₹]*₹([\d,]+)/i);
      if (match) inferredPrice = parseInt(match[1].replace(/,/g, ''), 10);
    }

    const newItem: DeliverableSelection = {
      id: `sel_${Date.now()}_${Math.random().toString().slice(-3)}`,
      creatorId: selectedCreatorId,
      title: preset.label,
      type: preset.type,
      platform: preset.platform,
      unitPrice: inferredPrice,
      quantity: 1
    };

    setDeliverables([...deliverables, newItem]);
  };

  const handleRemoveItem = (id: string) => {
    setDeliverables(deliverables.filter(item => item.id !== id));
  };

  const handleUpdatePrice = (id: string, newPrice: number) => {
    setDeliverables(deliverables.map(item => item.id === id ? { ...item, unitPrice: newPrice } : item));
  };

  const handleUpdateQty = (id: string, newQty: number) => {
    setDeliverables(deliverables.map(item => item.id === id ? { ...item, quantity: Math.max(1, newQty) } : item));
  };

  // Base rate set is the gross quote for the brand. The agency cut is deducted from the gross rate.
  const grossBaseTotal = deliverables.reduce((sum, item) => sum + (item.unitPrice * item.quantity), 0);
  const discountAmount = (grossBaseTotal * bundleDiscountPct) / 100;
  const finalBrandQuote = grossBaseTotal - discountAmount;

  const agencyCutAmount = (finalBrandQuote * commissionPct) / 100;
  const netCreatorPayout = finalBrandQuote - agencyCutAmount;

  const uniqueCreatorIds = Array.from(new Set(deliverables.map(d => d.creatorId)));
  const uniqueCreators = uniqueCreatorIds.map(id => getCreator(id)).filter(Boolean) as Creator[];

  const generateProposalText = (): string => {
    const brandLabel = brandName.trim() || 'your brand';
    let text = `Campaign proposal: ${brandLabel}\n\n`;
    text += `Creators: ${uniqueCreators.map(c => c.name).join(', ')}\n\n`;
    text += `Deliverables\n`;

    deliverables.forEach((item, index) => {
      const creator = getCreator(item.creatorId);
      text += `${index + 1}. ${item.title} (${creator?.name}): ${formatINR(item.unitPrice * item.quantity)}\n`;
    });

    text += `\n`;
    if (bundleDiscountPct > 0) {
      text += `Package discount (${bundleDiscountPct}%): -${formatINR(discountAmount)}\n`;
    }
    text += `Total: ${formatINR(finalBrandQuote)}\n`;
    text += `Includes production, publishing and ${agency.name || 'agency'} usage rights.\n\n`;
    text += `If this works for you, we'll confirm live dates for each deliverable.`;

    return text;
  };

  const handleCopyProposal = () => {
    navigator.clipboard.writeText(generateProposalText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleConvertToDeal = () => {
    if (deliverables.length === 0) return;
    const todayStr = new Date().toISOString().split('T')[0];
    onSaveDealFromProposal({
      brandName: brandName.trim() || 'Untitled brand',
      value: finalBrandQuote,
      commissionPct,
      creatorIds: uniqueCreatorIds,
      targetLiveDate: todayStr
    });
    setConverted(true);
    setTimeout(() => setConverted(false), 2500);
  };

  return (
    <div className="mx-auto grid max-w-[1180px] grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      {/* Quote sheet */}
      <div className="space-y-6">
        <section className="panel p-6">
          <label className="block">
            <span className="label">Brand</span>
            <input
              type="text"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Who is this quote for?"
              className="display mt-1 w-full border-0 border-b border-border bg-transparent px-0 pb-2 text-[30px] text-ink placeholder:text-ink-light focus:border-accent focus:outline-none focus:ring-0"
            />
          </label>

          <div className="mt-6 flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="label">Add a line for</span>
              <select
                value={selectedCreatorId}
                onChange={(e) => setSelectedCreatorId(e.target.value)}
                className="field mt-1 h-9 w-auto py-0 pr-8 text-[13px]"
              >
                {agency.creators.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DELIVERABLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  onClick={() => handleAddPreset(preset)}
                  disabled={agency.creators.length === 0}
                  className="h-9 rounded-md border border-border bg-white px-3 text-[13px] text-ink transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel overflow-hidden">
          <div className="flex items-baseline justify-between px-6 pb-3 pt-5">
            <h2 className="text-[14.5px] font-semibold text-ink">
              Line items <span className="text-ink-light">{deliverables.length}</span>
            </h2>
            <span className="text-[13px] text-ink-muted">
              {uniqueCreators.length} creator{uniqueCreators.length === 1 ? '' : 's'}
            </span>
          </div>

          {deliverables.length === 0 ? (
            <p className="border-t border-border px-6 py-10 text-center text-[13.5px] text-ink-muted">
              {agency.creators.length === 0
                ? 'Add a creator to the roster first. Quotes are built from their rates.'
                : 'Pick a creator and a deliverable above to start the quote.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="text-[12.5px] text-ink-muted">
                  <tr>
                    <th className="px-6 py-2 font-normal">Deliverable</th>
                    <th className="px-3 py-2 font-normal">Qty</th>
                    <th className="px-3 py-2 font-normal">Rate</th>
                    <th className="px-3 py-2 text-right font-normal">Amount</th>
                    <th className="w-12 px-3 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border border-t border-border">
                  {deliverables.map((item) => {
                    const creator = getCreator(item.creatorId);
                    return (
                      <tr key={item.id} className="group">
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-3">
                            <img loading="lazy" decoding="async" src={creator?.photoUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                            <div>
                              <p className="font-medium text-ink">{item.title}</p>
                              <p className="text-[12px] text-ink-muted">{creator?.name}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => handleUpdateQty(item.id, Number(e.target.value))}
                            aria-label={`Quantity of ${item.title}`}
                            className="field h-8 w-16 px-2 py-0 text-center text-[13px]"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="relative w-28">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-light">₹</span>
                            <input
                              type="number"
                              min="0"
                              step="1000"
                              value={item.unitPrice}
                              onChange={(e) => handleUpdatePrice(item.id, Number(e.target.value))}
                              aria-label={`Rate for ${item.title}`}
                              className="field h-8 py-0 pl-6 pr-2 text-[13px] tabular-nums"
                            />
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">{formatINR(item.unitPrice * item.quantity)}</td>
                        <td className="px-3 py-3 text-right">
                          <button
                            onClick={() => handleRemoveItem(item.id)}
                            className="icon-btn h-7 w-7 opacity-0 focus:opacity-100 group-hover:opacity-100"
                            aria-label={`Remove ${item.title}`}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[14.5px] font-semibold text-ink">Proposal text</h2>
            <button onClick={handleCopyProposal} className="flex items-center gap-1.5 text-[13px] text-accent hover:underline">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-[13.5px] leading-relaxed text-ink-muted">{generateProposalText()}</pre>
        </section>
      </div>

      {/* Summary */}
      <aside className="lg:sticky lg:top-0 lg:self-start">
        <section className="panel p-6">
          <dl className="space-y-4 text-[13.5px]">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Subtotal</dt>
              <dd className="tabular-nums text-ink">{formatINR(grossBaseTotal)}</dd>
            </div>

            <div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Package discount {bundleDiscountPct}%</dt>
                <dd className="tabular-nums text-ink">{discountAmount ? `-${formatINR(discountAmount)}` : formatINR(0)}</dd>
              </div>
              <input
                type="range"
                min="0"
                max="25"
                step="5"
                value={bundleDiscountPct}
                onChange={(e) => setBundleDiscountPct(Number(e.target.value))}
                aria-label="Package discount"
                className="mt-2 w-full accent-[#1E4A3B]"
              />
            </div>
          </dl>

          <div className="my-5 border-y border-border py-5">
            <p className="text-[13px] text-ink-muted">Brand pays</p>
            <p className="figure mt-2 text-[44px] leading-none tracking-tight text-ink">{formatINR(finalBrandQuote)}</p>
            <div className="split-bar mt-5 h-2">
              <span className="cut transition-[width] duration-300" style={{ width: `${commissionPct}%` }} />
              <span className="share transition-[width] duration-300" style={{ width: `${100 - commissionPct}%` }} />
            </div>
          </div>

          <dl className="space-y-4 text-[13.5px]">
            <div>
              <div className="flex justify-between">
                <dt className="flex items-center gap-2 text-ink-muted"><span className="h-2 w-2 rounded-full bg-brass-400" />Agency cut {commissionPct}%</dt>
                <dd className="tabular-nums text-ink">{formatINR(agencyCutAmount)}</dd>
              </div>
              <input
                type="range"
                min="5"
                max="35"
                step="1"
                value={commissionPct}
                onChange={(e) => setCommissionPct(Number(e.target.value))}
                aria-label="Agency cut percentage"
                className="mt-2 w-full accent-[#A8834A]"
              />
            </div>
            <div className="flex justify-between">
              <dt className="flex items-center gap-2 font-medium text-ink"><span className="h-2 w-2 rounded-full bg-accent" />Creator share</dt>
              <dd className="tabular-nums font-medium text-ink">{formatINR(netCreatorPayout)}</dd>
            </div>
          </dl>

          <div className="mt-6 space-y-2">
            <button onClick={handleConvertToDeal} disabled={deliverables.length === 0} className="btn-primary h-10 w-full">
              {converted ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {converted ? 'Deal added to Inbound' : 'Create deal from quote'}
            </button>
            <button onClick={handleCopyProposal} className="btn-secondary h-10 w-full">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Proposal copied' : 'Copy proposal text'}
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
};
