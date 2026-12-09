import React, { useEffect, useMemo, useState } from 'react';
import { agencyCutPct } from '../lib/money';
import type { Agency, AgencyBilling, Creator, CreatorBilling } from '../types/creatorops';
import { X, Printer, AlertCircle } from 'lucide-react';
import { formatINR } from '../lib/format';
import { api } from '../lib/api';
import { PrintPortal } from './PrintPortal';
import { printNextFrame } from '../lib/print';

interface CreatorInvoiceModalProps {
  agency: Agency;
  isOpen: boolean;
  onClose: () => void;
  initialCreatorId?: string;
  initialDealId?: string;
  canEdit: boolean;
  onSaveCreatorBilling: (creator: Creator) => Promise<void>;
  onSaveAgencyBilling: (billing: AgencyBilling) => Promise<void>;
  onInvoicePrinted: (dealId: string, invoiceNo: string) => void;
}

type GstMode = 'none' | 'intra' | 'inter';

function numberToWordsINR(num: number): string {
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const words = (n: number): string => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + words(n % 100) : '');
    if (n < 100000) return words(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + words(n % 1000) : '');
    if (n < 10000000) return words(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + words(n % 100000) : '');
    return words(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + words(n % 10000000) : '');
  };
  if (rupees <= 0 && paise <= 0) return 'Zero Rupees Only';
  return `${rupees > 0 ? words(rupees) + ' Rupees' : ''}${paise > 0 ? `${rupees > 0 ? ' and ' : ''}${words(paise)} Paise` : ''} Only`;
}

const UNSEEN_HOURS: AgencyBilling = {
  legalName: 'UNSEEN HOURS',
  address: 'Shop No. 5, First Floor\nNA-248, Old No NA-52, Vishnu Garden\nNew Delhi Delhi 110018\nIndia',
  gstin: '07AAIFU9605R1ZA',
};

const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (n: number) => Math.round(n * 100) / 100;

// Same rules as the server, checked here so mistakes show next to the field.
const CHECKS: Partial<Record<keyof CreatorBilling, [RegExp, string]>> = {
  pan: [/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'PAN looks like ABCDE1234F'],
  gstin: [/^[0-9]{2}[A-Z0-9]{13}$/, 'GSTIN has 15 characters'],
  ifsc: [/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC looks like HDFC0001234'],
  accountNo: [/^[0-9]{6,20}$/, 'Account number is 6 to 20 digits'],
};

const clean = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]).filter(([, v]) => v !== '' && v !== undefined)) as T;

export const CreatorInvoiceModal: React.FC<CreatorInvoiceModalProps> = ({
  agency,
  isOpen,
  onClose,
  initialCreatorId,
  initialDealId,
  canEdit,
  onSaveCreatorBilling,
  onSaveAgencyBilling,
  onInvoicePrinted,
}) => {
  const [creatorId, setCreatorId] = useState('');
  const [dealId, setDealId] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [posts, setPosts] = useState(1);
  const [gstMode, setGstMode] = useState<GstMode>('none');
  const [billing, setBilling] = useState<CreatorBilling>({});
  const [to, setTo] = useState<AgencyBilling>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Reset the form each time the dialog opens.
  useEffect(() => {
    if (!isOpen) return;
    const cid = initialCreatorId || agency.creators[0]?.id || '';
    const deals = agency.deals.filter(d => d.creatorIds.includes(cid));
    setCreatorId(cid);
    setDealId(initialDealId && deals.some(d => d.id === initialDealId) ? initialDealId : deals[0]?.id || '');
    setInvoiceNo('');
    setInvoiceDate(new Date().toISOString().split('T')[0]);
    setPosts(1);
    setError('');
    // Unseen Hours' details come from their invoice template until they save their own.
    const preset = /unseen\s*hours/i.test(agency.name) ? UNSEEN_HOURS : undefined;
    setTo({
      legalName: agency.billing?.legalName || preset?.legalName || agency.name,
      address: agency.billing?.address || preset?.address || '',
      gstin: agency.billing?.gstin || preset?.gstin || '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialCreatorId, initialDealId]);

  const creator = agency.creators.find(c => c.id === creatorId);
  const creatorDeals = useMemo(() => agency.deals.filter(d => d.creatorIds.includes(creatorId)), [agency.deals, creatorId]);
  const deal = creatorDeals.find(d => d.id === dealId);

  // Load the creator's saved payout details when the creator changes.
  useEffect(() => {
    if (!isOpen || !creator) return;
    setBilling({ legalName: creator.name, accountHolder: creator.name, ...creator.billing });
    setGstMode(creator.billing?.gstin ? 'intra' : 'none');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, creatorId]);

  if (!isOpen) return null;

  // A deal with several creators is split evenly between them.
  const shareCount = Math.max(1, deal?.creatorIds.length ?? 1);
  const cutPct = deal ? agencyCutPct(deal) : 0;
  const amount = deal ? round2(((deal.value * (100 - cutPct)) / 100) / shareCount) : 0;
  const rate = round2(amount / Math.max(1, posts));
  const half = round2(amount * 0.09);
  const sgst = gstMode === 'intra' ? half : 0;
  const cgst = gstMode === 'intra' ? half : 0;
  const igst = gstMode === 'inter' ? round2(amount * 0.18) : 0;
  const total = round2(amount + sgst + cgst + igst);

  const fieldError = (key: keyof CreatorBilling) => {
    const value = billing[key]?.trim();
    const check = CHECKS[key];
    return value && check && !check[0].test(value.toUpperCase().replace(key === 'accountNo' ? /\s/g : /$^/, '')) ? check[1] : '';
  };
  const errors = (Object.keys(CHECKS) as (keyof CreatorBilling)[]).map(fieldError).filter(Boolean);

  const set = (key: keyof CreatorBilling) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setBilling(b => ({ ...b, [key]: e.target.value }));

  const handlePrint = async () => {
    if (!creator || !deal) return;
    setError('');
    if (errors.length) {
      setError(errors[0]);
      return;
    }
    const missing = [!billing.pan && 'PAN', !billing.accountNo && 'account number', !billing.ifsc && 'IFSC'].filter(Boolean);
    if (missing.length && !window.confirm(`The invoice has no ${missing.join(', ')}. Print anyway?`)) return;

    setBusy(true);
    try {
      let number = invoiceNo.trim();
      if (canEdit) {
        // Save details so the next invoice for this creator is pre-filled, on any device.
        const nextBilling = clean({
          ...billing,
          pan: billing.pan?.toUpperCase(),
          gstin: billing.gstin?.toUpperCase(),
          ifsc: billing.ifsc?.toUpperCase(),
          accountNo: billing.accountNo?.replace(/\s/g, ''),
        });
        if (JSON.stringify(nextBilling) !== JSON.stringify(clean(creator.billing ?? {}))) {
          await onSaveCreatorBilling({ ...creator, billing: nextBilling });
        }
        const nextTo = clean({ ...to, gstin: to.gstin?.toUpperCase() });
        if (JSON.stringify(nextTo) !== JSON.stringify(clean(agency.billing ?? {}))) await onSaveAgencyBilling(nextTo);
        if (!number) {
          number = (await api.nextInvoiceNumber()).invoiceNo;
          setInvoiceNo(number);
        }
      }
      if (!number) {
        setError('Enter an invoice number.');
        return;
      }
      await printNextFrame();
      onInvoicePrinted(deal.id, number);
    } catch (err: any) {
      setError(err?.message || 'Could not prepare the invoice.');
    } finally {
      setBusy(false);
    }
  };

  const sheet = creator && deal && (
    <InvoiceSheet
      creatorName={creator.name}
      billing={billing}
      to={to}
      invoiceNo={invoiceNo || (canEdit ? 'Assigned when printed' : '')}
      invoiceDate={invoiceDate}
      brandName={deal.brandName}
      posts={posts}
      rate={rate}
      amount={amount}
      sgst={sgst}
      cgst={cgst}
      igst={igst}
      total={total}
    />
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto modal-overlay p-4 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="invoice-title" className="my-auto flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-modal">
        <div className="flex items-center justify-between gap-3 border-b border-border px-6 pb-4 pt-5">
          <h3 id="invoice-title" className="display text-[22px] leading-tight text-ink">
            Invoice{creator ? ` from ${creator.name}` : ''}
          </h3>
          <div className="flex items-center gap-2">
            <button onClick={handlePrint} disabled={!deal || busy} className="btn-primary h-9">
              <Printer className="h-4 w-4" />
              {busy ? 'Preparing…' : 'Print or save PDF'}
            </button>
            <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 border-b border-border bg-bg px-6 py-5">
          {error && (
            <p role="alert" className="flex items-center gap-2 rounded-md border border-warn-border bg-warn-bg px-3 py-2.5 text-[13px] text-warn">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Labeled label="Creator">
              <select value={creatorId} onChange={e => { setCreatorId(e.target.value); const d = agency.deals.find(x => x.creatorIds.includes(e.target.value)); setDealId(d?.id || ''); }} className="field">
                {agency.creators.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Labeled>
            <Labeled label="Deal">
              {creatorDeals.length === 0 ? (
                <p className="py-2 text-[13px] text-warn">No deals for this creator yet</p>
              ) : (
                <select value={dealId} onChange={e => setDealId(e.target.value)} className="field">
                  {creatorDeals.map(d => <option key={d.id} value={d.id}>{d.brandName} ({formatINR(d.value)})</option>)}
                </select>
              )}
            </Labeled>
            <Labeled label="Invoice number">
              <input value={invoiceNo} onChange={e => setInvoiceNo(e.target.value)} placeholder={canEdit ? 'Next number' : ''} className="field" />
            </Labeled>
            <Labeled label="Invoice date">
              <input type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} className="field" />
            </Labeled>
            <Labeled label="Posts">
              <input type="number" min={1} max={100} value={posts} onChange={e => setPosts(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} className="field" />
            </Labeled>
            <Labeled label="GST">
              <select value={gstMode} onChange={e => setGstMode(e.target.value as GstMode)} className="field">
                <option value="none">No GST</option>
                <option value="intra">CGST 9% + SGST 9%</option>
                <option value="inter">IGST 18%</option>
              </select>
            </Labeled>
            <Labeled label="Amount" className="sm:col-span-2">
              <p className="py-2 text-[13px] text-ink-muted">
                {deal ? `${formatINR(deal.value)} less ${cutPct}% agency cut${shareCount > 1 ? `, split ${shareCount} ways` : ''} = ${formatINR(amount)}` : '—'}
              </p>
            </Labeled>
          </div>

          <fieldset className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <legend className="mb-2 text-[13px] font-medium text-ink">Creator's details <span className="font-normal text-ink-muted">(saved for next time)</span></legend>
            <Labeled label="Name on invoice"><input value={billing.legalName ?? ''} onChange={set('legalName')} className="field" /></Labeled>
            <Labeled label="PAN" hint={fieldError('pan')}><input value={billing.pan ?? ''} onChange={set('pan')} autoCapitalize="characters" className="field uppercase" /></Labeled>
            <Labeled label="GSTIN (optional)" hint={fieldError('gstin')}><input value={billing.gstin ?? ''} onChange={set('gstin')} autoCapitalize="characters" className="field uppercase" /></Labeled>
            <Labeled label="Address" className="sm:col-span-2 lg:col-span-3"><textarea rows={2} value={billing.address ?? ''} onChange={set('address')} className="field resize-y" /></Labeled>
            <Labeled label="Account holder"><input value={billing.accountHolder ?? ''} onChange={set('accountHolder')} className="field" /></Labeled>
            <Labeled label="Account number" hint={fieldError('accountNo')}><input value={billing.accountNo ?? ''} onChange={set('accountNo')} inputMode="numeric" className="field" /></Labeled>
            <Labeled label="IFSC" hint={fieldError('ifsc')}><input value={billing.ifsc ?? ''} onChange={set('ifsc')} autoCapitalize="characters" className="field uppercase" /></Labeled>
            <Labeled label="Bank"><input value={billing.bankName ?? ''} onChange={set('bankName')} className="field" /></Labeled>
            <Labeled label="Branch"><input value={billing.bankBranch ?? ''} onChange={set('bankBranch')} className="field" /></Labeled>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <legend className="mb-2 text-[13px] font-medium text-ink">Billed to <span className="font-normal text-ink-muted">(your agency, saved for every invoice)</span></legend>
            <Labeled label="Legal name"><input value={to.legalName ?? ''} onChange={e => setTo(t => ({ ...t, legalName: e.target.value }))} className="field" /></Labeled>
            <Labeled label="GSTIN"><input value={to.gstin ?? ''} onChange={e => setTo(t => ({ ...t, gstin: e.target.value }))} className="field uppercase" /></Labeled>
            <Labeled label="Address" className="sm:col-span-3"><textarea rows={3} value={to.address ?? ''} onChange={e => setTo(t => ({ ...t, address: e.target.value }))} className="field resize-y" /></Labeled>
          </fieldset>
        </div>

        {/* On-screen preview */}
        {sheet ? (
          <div className="overflow-x-auto bg-white">
            <div className="min-w-[640px]">{sheet}</div>
          </div>
        ) : (
          <div className="space-y-2 p-12 text-center text-[13px] text-ink-muted">
            <AlertCircle className="mx-auto h-8 w-8 text-warn" />
            <p className="text-[14px] font-medium text-ink">{creator?.name ?? 'This creator'} has no deals yet.</p>
            <p>Add them to a deal on the Deals board to make an invoice.</p>
          </div>
        )}
      </div>

      {/* What actually prints: a copy outside the modal */}
      {sheet && <PrintPortal>{sheet}</PrintPortal>}
    </div>
  );
};

const Labeled: React.FC<{ label: string; hint?: string; className?: string; children: React.ReactNode }> = ({ label, hint, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-[12px] text-warn">{hint}</span>}
  </label>
);

interface SheetProps {
  creatorName: string;
  billing: CreatorBilling;
  to: AgencyBilling;
  invoiceNo: string;
  invoiceDate: string;
  brandName: string;
  posts: number;
  rate: number;
  amount: number;
  sgst: number;
  cgst: number;
  igst: number;
  total: number;
}

// Laid out to match the organisation's invoice template (invoice draft.pdf).
const cell = 'border border-black px-2.5 py-1.5 align-top';
const head = `${cell} text-[13px] font-bold leading-snug`;

const InvoiceSheet: React.FC<SheetProps> = ({ creatorName, billing, to, invoiceNo, invoiceDate, brandName, posts, rate, amount, sgst, cgst, igst, total }) => {
  const date = invoiceDate ? new Date(`${invoiceDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  const taxRows: [string, string, number][] = [
    ['SGST', sgst ? '9%' : '', sgst],
    ['CGST', cgst ? '9%' : '', cgst],
    ['IGST', igst ? '18%' : '', igst],
  ];
  const line = (label: string, value?: string) => (
    <p>
      <span className="font-bold">{label}</span> {value}
    </p>
  );

  return (
    <div className="mx-auto max-w-[760px] bg-white px-14 py-12 text-[11px] print:p-0 leading-[1.35] text-black" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
      <h1 className="mb-1 text-center text-[16px] font-bold underline underline-offset-2">Invoice</h1>

      <div>
        {line('NAME:', billing.legalName || creatorName)}
        <div className="flex gap-1">
          <span className="font-bold">Address:</span>
          <span className="whitespace-pre-line">{billing.address}</span>
        </div>
        {line('Invoice Number:', invoiceNo)}
        {line('Invoice Date:', date)}
        <p className="mt-0.5">To :</p>
        <p className="uppercase">{to.legalName}</p>
        {to.address && <p className="whitespace-pre-line">{to.address}</p>}
        {to.gstin && <p>GSTIN- {to.gstin.toUpperCase()}</p>}
      </div>

      <p className="mt-6 text-center text-[11px] font-bold leading-tight">
        INVOICE
        <br />
        FOR SERVICES PROVIDED
      </p>

      <table className="w-full border-collapse">
        <colgroup>
          <col className="w-[7%]" />
          <col className="w-[52%]" />
          <col className="w-[14.5%]" />
          <col className="w-[11%]" />
          <col className="w-[15.5%]" />
        </colgroup>
        <thead>
          <tr className="text-left">
            <th className={head}>S.<br />No.</th>
            <th className={`${head} text-center`}>Service Description</th>
            <th className={head}>Units/<br />Posts<br />(Nos.)</th>
            <th className={head}>Rate<br />(Rs.)</th>
            <th className={head}>Amount<br />(Rs.)</th>
          </tr>
        </thead>
        <tbody className="text-[12px]">
          <tr className="h-[200px]">
            <td className={cell}>1</td>
            <td className={cell}>
              Influencer marketing services for the {brandName} campaign: content creation and promotion by {creatorName}.
            </td>
            <td className={`${cell} align-middle`}>{posts}</td>
            <td className={`${cell} align-middle tabular-nums`}>{money(rate)}</td>
            <td className={`${cell} align-middle tabular-nums`}>{money(amount)}</td>
          </tr>
          {taxRows.map(([label, pct, value]) => (
            <tr key={label} className="h-9">
              <td className={cell} />
              <td className={cell} />
              <td className={`${cell} align-middle`}>{label}</td>
              <td className={`${cell} align-middle`}>{pct}</td>
              <td className={`${cell} align-middle tabular-nums`}>{value ? money(value) : '0'}</td>
            </tr>
          ))}
          <tr className="h-[72px]">
            <td className={cell} />
            <td className={cell}>
              <p className="text-[13px] font-bold">Amount (in words)</p>
              <p className="mt-1">{numberToWordsINR(total)}</p>
            </td>
            <td className={`${cell} text-[13px] font-bold`}>Total</td>
            <td className={cell}>Rs</td>
            <td className={`${cell} font-bold tabular-nums`}>{money(total)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-12">
        <p className="font-bold underline underline-offset-2">Service Provider Details:</p>
        <p>PAN: {billing.pan?.toUpperCase()}</p>
        {billing.gstin && <p>GSTIN: {billing.gstin.toUpperCase()}</p>}

        <p className="mt-3 font-bold underline underline-offset-2">Banking Details</p>
        <p>Account Holder Name: {billing.accountHolder || creatorName}</p>
        <p>Bank Name : {billing.bankName}</p>
        <p>Bank Branch : {billing.bankBranch}</p>
        <p>Account No.: {billing.accountNo}</p>
        <p>IFSC Code: {billing.ifsc?.toUpperCase()}</p>
        <p className="mt-1">Signature:</p>
        <div className="h-12" />
      </div>
    </div>
  );
};
