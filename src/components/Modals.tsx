import React, { useState, useEffect } from 'react';
import type { Creator, Deal, DealStage, Deliverable, DeliverableStatus, DeliverableType, PlatformType, ContentCategory, PaymentStatusType, CreatorRepresentationType } from '../types/creatorops';
import { X, Mail, Shield, Tag, Camera, Video, Check } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { postCreatorNames } from '../lib/posts';

const PRESET_COLORS = [
  '#1E4A3B', // bottle green
  '#A8834A', // brass
  '#405D78', // harbour
  '#8E4B5A', // claret
  '#5C9179', // sage
  '#6B5B95', // heather
  '#B0683A', // umber
  '#3D4347'  // graphite
];

// 1. Add Creator Modal
interface AddCreatorModalProps {
  agencyId: string;
  isOpen: boolean;
  onClose: () => void;
  onSaveCreator: (creator: Omit<Creator, 'id' | 'createdAt'>) => void;
}

export const AddCreatorModal: React.FC<AddCreatorModalProps> = ({
  agencyId,
  isOpen,
  onClose,
  onSaveCreator
}) => {
  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [colorCode, setColorCode] = useState(PRESET_COLORS[0]);
  const [representationType, setRepresentationType] = useState<CreatorRepresentationType>('In-House Exclusive');
  const [platforms, setPlatforms] = useState<PlatformType[]>(['YouTube', 'Instagram']);
  const [youtubeHandle, setYoutubeHandle] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [xHandle, setXHandle] = useState('');
  const [instaReelRate, setInstaReelRate] = useState<number | ''>(25000);
  const [youtubeLongVideoRate, setYoutubeLongVideoRate] = useState<number | ''>(80000);
  const [rateNotes, setRateNotes] = useState('');

  if (!isOpen) return null;

  const togglePlatform = (p: PlatformType) => {
    if (platforms.includes(p)) {
      setPlatforms(platforms.filter(x => x !== p));
    } else {
      setPlatforms([...platforms, p]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const handles: Record<string, string> = {};
    if (youtubeHandle) handles.youtube = youtubeHandle;
    if (instagramHandle) handles.instagram = instagramHandle;
    if (xHandle) handles.x = xHandle;

    onSaveCreator({
      agencyId,
      name: name.trim(),
      photoUrl: photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
      colorCode,
      platforms,
      handles,
      representationType,
      instaReelRate: Number(instaReelRate) || 0,
      youtubeLongVideoRate: Number(youtubeLongVideoRate) || 0,
      rateNotes: rateNotes.trim()
    });

    setName('');
    setYoutubeHandle('');
    setInstagramHandle('');
    setXHandle('');
    setInstaReelRate(25000);
    setYoutubeLongVideoRate(80000);
    setRateNotes('');
    onClose();
  };

  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl border border-border shadow-modal max-w-md w-full overflow-hidden">
        <div className="px-6 pb-4 pt-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="display text-[22px] leading-tight text-ink">Add a creator</h3>
          </div>
          <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <label htmlFor="f-creator-or-channel-name" className="mb-1.5 block text-[13px] font-medium text-ink">Creator or channel name</label>
            <input id="f-creator-or-channel-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="As it appears on their channel"
              className="field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-ink flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-accent" />
              <span>Representation</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRepresentationType('In-House Exclusive')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                  representationType === 'In-House Exclusive'
                    ? 'bg-accent text-white border-accent shadow-subtle'
                    : 'bg-white text-ink border-border hover:bg-slate-50'
                }`}
              >
                In-House Exclusive
              </button>
              <button
                type="button"
                onClick={() => setRepresentationType('Non-Exclusive / Other')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                  representationType === 'Non-Exclusive / Other'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-subtle'
                    : 'bg-white text-ink border-border hover:bg-slate-50'
                }`}
              >
                Non-Exclusive / Other
              </button>
            </div>
          </div>

          {/* Rate Card Inputs Section */}
          <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl space-y-2.5">
            <label className="block text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-accent" />
              <span>Rate card</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="m-instagram-reel" className="mb-1.5 block text-[13px] font-medium text-ink flex items-center gap-1">
                  <Camera className="w-3 h-3 text-pink-600" />
                  <span>Instagram reel (₹)</span>
                </label>
                <input id="m-instagram-reel"
                  type="number"
                  required
                  value={instaReelRate}
                  onChange={(e) => setInstaReelRate(e.target.value ? Number(e.target.value) : '')}
                  placeholder="25000"
                  className="w-full px-2.5 py-1.5 bg-white text-ink text-xs font-mono font-bold rounded-md border border-border focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label htmlFor="m-youtube-video" className="mb-1.5 block text-[13px] font-medium text-ink flex items-center gap-1">
                  <Video className="w-3 h-3 text-red-600" />
                  <span>YouTube video (₹)</span>
                </label>
                <input id="m-youtube-video"
                  type="number"
                  required
                  value={youtubeLongVideoRate}
                  onChange={(e) => setYoutubeLongVideoRate(e.target.value ? Number(e.target.value) : '')}
                  placeholder="80000"
                  className="w-full px-2.5 py-1.5 bg-white text-ink text-xs font-mono font-bold rounded-md border border-border focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="f-photo-url" className="mb-1.5 block text-[13px] font-medium text-ink">Photo URL</label>
            <input id="f-photo-url"
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://images.unsplash.com/photo-..."
              className="field"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-ink">Calendar colour</label>
            <div className="flex items-center gap-2">
              {PRESET_COLORS.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColorCode(c)}
                  aria-label={`Calendar colour ${PRESET_COLORS.indexOf(c) + 1}`}
                  aria-pressed={colorCode === c}
                  className={`w-6 h-6 rounded-full border-2 transition-all ${
                    colorCode === c ? 'scale-110 border-slate-900 shadow-subtle' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-ink">Platforms</label>
            <div className="flex flex-wrap gap-1.5">
              {(['YouTube', 'Instagram', 'X', 'TikTok', 'Twitch', 'LinkedIn'] as PlatformType[]).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-all ${
                    platforms.includes(p)
                      ? 'bg-accent text-white border-accent'
                      : 'bg-white text-ink border-border hover:bg-slate-50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-youtube-handle" className="mb-1.5 block text-[13px] font-medium text-ink">YouTube handle</label>
              <input id="f-youtube-handle"
                type="text"
                value={youtubeHandle}
                onChange={(e) => setYoutubeHandle(e.target.value)}
                placeholder="@handle"
                className="field font-mono"
              />
            </div>
            <div>
              <label htmlFor="f-instagram-handle" className="mb-1.5 block text-[13px] font-medium text-ink">Instagram handle</label>
              <input id="f-instagram-handle"
                type="text"
                value={instagramHandle}
                onChange={(e) => setInstagramHandle(e.target.value)}
                placeholder="@handle"
                className="field font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="f-rate-notes" className="mb-1.5 block text-[13px] font-medium text-ink">Rate notes</label>
            <textarea id="f-rate-notes"
              rows={2}
              value={rateNotes}
              onChange={(e) => setRateNotes(e.target.value)}
              placeholder="Dedicated video ₹75,000, 60s integration ₹30,000"
              className="field"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={onClose} className="btn-ghost h-9">
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary h-9"
            >
              Add creator
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 2. Edit Rate Card Modal
interface EditRateCardModalProps {
  creator: Creator | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateCreator: (updatedCreator: Creator) => void;
}

export const EditRateCardModal: React.FC<EditRateCardModalProps> = ({
  creator,
  isOpen,
  onClose,
  onUpdateCreator
}) => {
  const [instaReelRate, setInstaReelRate] = useState<number | ''>(25000);
  const [youtubeLongVideoRate, setYoutubeLongVideoRate] = useState<number | ''>(80000);
  const [rateNotes, setRateNotes] = useState('');
  const [representationType, setRepresentationType] = useState<CreatorRepresentationType>('In-House Exclusive');

  useEffect(() => {
    if (creator) {
      setInstaReelRate(creator.instaReelRate || 25000);
      setYoutubeLongVideoRate(creator.youtubeLongVideoRate || 80000);
      setRateNotes(creator.rateNotes || '');
      setRepresentationType(creator.representationType || 'In-House Exclusive');
    }
  }, [creator]);

  if (!isOpen || !creator) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCreator({
      ...creator,
      instaReelRate: Number(instaReelRate) || 0,
      youtubeLongVideoRate: Number(youtubeLongVideoRate) || 0,
      rateNotes: rateNotes.trim(),
      representationType
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl border border-border shadow-modal max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-150">
        <div className="px-6 pb-4 pt-5 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="display text-[22px] leading-tight text-ink">Rates for {creator.name}</h3>
          </div>
          <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3 bg-indigo-50/80 border border-indigo-100 rounded-xl space-y-3">
            <label className="block text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-accent" />
              <span>Prices</span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="m-instagram-reel-2" className="mb-1.5 block text-[13px] font-medium text-ink flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-pink-600" />
                  <span>Instagram reel (₹)</span>
                </label>
                <input id="m-instagram-reel-2"
                  type="number"
                  required
                  value={instaReelRate}
                  onChange={(e) => setInstaReelRate(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 bg-white text-ink text-xs font-mono font-bold rounded-lg border border-border focus:outline-none focus:border-accent"
                />
              </div>

              <div>
                <label htmlFor="m-youtube-video-2" className="mb-1.5 block text-[13px] font-medium text-ink flex items-center gap-1">
                  <Video className="w-3.5 h-3.5 text-red-600" />
                  <span>YouTube video (₹)</span>
                </label>
                <input id="m-youtube-video-2"
                  type="number"
                  required
                  value={youtubeLongVideoRate}
                  onChange={(e) => setYoutubeLongVideoRate(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 bg-white text-ink text-xs font-mono font-bold rounded-lg border border-border focus:outline-none focus:border-accent"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="f-rate-notes-2" className="mb-1.5 block text-[13px] font-medium text-ink">Rate notes</label>
            <textarea id="f-rate-notes-2"
              rows={3}
              value={rateNotes}
              onChange={(e) => setRateNotes(e.target.value)}
              placeholder="Dedicated video ₹80,000, 60s integration ₹35,000"
              className="w-full px-3 py-2 bg-bg text-ink text-xs rounded-lg border border-border focus:outline-none focus:border-accent font-medium"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-ink flex items-center gap-1">
              <Shield className="w-3.5 h-3.5 text-accent" />
              <span>Representation</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRepresentationType('In-House Exclusive')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                  representationType === 'In-House Exclusive'
                    ? 'bg-accent text-white border-accent shadow-subtle'
                    : 'bg-white text-ink border-border hover:bg-slate-50'
                }`}
              >
                In-House Exclusive
              </button>
              <button
                type="button"
                onClick={() => setRepresentationType('Non-Exclusive / Other')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                  representationType === 'Non-Exclusive / Other'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-subtle'
                    : 'bg-white text-ink border-border hover:bg-slate-50'
                }`}
              >
                Non-Exclusive
              </button>
            </div>
          </div>

          <div className="pt-3 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={onClose} className="btn-ghost h-9">
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-accent text-white text-xs font-bold rounded-lg hover:bg-accent-hover transition-all flex items-center gap-1.5 shadow-subtle"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Save rates</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 3. Add Deal Modal
interface AddDealModalProps {
  creators: Creator[];
  isOpen: boolean;
  onClose: () => void;
  onSaveDeal: (deal: Omit<Deal, 'id' | 'createdAt' | 'activityLog'>) => void;
  /** When set, the form edits this deal instead of creating one. */
  editingDeal?: Deal | null;
  onUpdateDeal?: (dealId: string, updates: Partial<Deal>) => void;
}

export const AddDealModal: React.FC<AddDealModalProps> = ({
  creators,
  isOpen,
  onClose,
  onSaveDeal,
  editingDeal,
  onUpdateDeal
}) => {
  const [brandName, setBrandName] = useState('');
  const [brandContact, setBrandContact] = useState('');
  const [value, setValue] = useState('');
  const [commissionPct, setCommissionPct] = useState(15);
  const [unseenHoursCutPct, setUnseenHoursCutPct] = useState(15);
  const [stage, setStage] = useState<DealStage>('Inbound');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatusType>('Invoice Pending');
  const [selectedCreatorIds, setSelectedCreatorIds] = useState<string[]>([]);
  const [targetLiveDate, setTargetLiveDate] = useState('');
  const [invoiceSentDate, setInvoiceSentDate] = useState('');
  const [paymentDueDate, setPaymentDueDate] = useState('');
  const isEditing = !!editingDeal;

  // Fill the form from the deal being edited, or clear it for a new deal, each time it opens.
  useEffect(() => {
    if (!isOpen) return;
    const d = editingDeal;
    setBrandName(d?.brandName ?? '');
    setBrandContact(d?.brandContact ?? '');
    setValue(d ? String(d.value) : '');
    setCommissionPct(d?.commissionPct ?? 15);
    setUnseenHoursCutPct(d?.commissionPct ?? 15);
    setStage(d?.stage ?? 'Inbound');
    setPaymentStatus(d?.paymentStatus ?? 'Invoice Pending');
    setSelectedCreatorIds(d?.creatorIds ?? []);
    setTargetLiveDate(d?.targetLiveDate ?? '');
    setInvoiceSentDate(d?.invoiceSentDate ?? '');
    setPaymentDueDate(d?.paymentDueDate ?? '');
  }, [isOpen, editingDeal]);

  if (!isOpen) return null;

  const toggleCreator = (id: string) => {
    if (selectedCreatorIds.includes(id)) {
      setSelectedCreatorIds(selectedCreatorIds.filter(x => x !== id));
    } else {
      setSelectedCreatorIds([...selectedCreatorIds, id]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;

    const fields = {
      brandName: brandName.trim(),
      brandContact: brandContact.trim(),
      value: parseFloat(value) || 0,
      commissionPct,
      unseenHoursCutPct: commissionPct,
      stage,
      paymentStatus,
      creatorIds: selectedCreatorIds,
    };

    if (editingDeal && onUpdateDeal) {
      // null clears a date the user emptied; the server removes it.
      onUpdateDeal(editingDeal.id, {
        ...fields,
        targetLiveDate: (targetLiveDate || null) as unknown as string,
        invoiceSentDate: (invoiceSentDate || null) as unknown as string,
        paymentDueDate: (paymentDueDate || null) as unknown as string,
      });
    } else {
      onSaveDeal({
        agencyId: '',
        currency: 'INR',
        ...fields,
        targetLiveDate: targetLiveDate || undefined,
        invoiceSentDate: invoiceSentDate || undefined,
        paymentDueDate: paymentDueDate || undefined,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl border border-border shadow-modal max-w-md w-full overflow-hidden">
        <div className="px-6 pb-4 pt-5 border-b border-border flex items-center justify-between">
          <h3 className="display text-[22px] leading-tight text-ink">{isEditing ? `Edit ${editingDeal?.brandName}` : 'New deal'}</h3>
          <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <label htmlFor="f-brand" className="mb-1.5 block text-[13px] font-medium text-ink">Brand</label>
            <input id="f-brand"
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Brand or company name"
              className="field"
            />
          </div>

          <div>
            <label htmlFor="f-brand-contact-email" className="mb-1.5 block text-[13px] font-medium text-ink">Brand contact email</label>
            <input id="f-brand-contact-email"
              type="email"
              value={brandContact}
              onChange={(e) => setBrandContact(e.target.value)}
              placeholder="partnerships@brand.com"
              className="field"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-deal-value" className="mb-1.5 block text-[13px] font-medium text-ink">Deal value (₹)</label>
              <input id="f-deal-value"
                type="number"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="150000"
                className="field font-mono font-bold"
              />
            </div>

            <div>
              <label htmlFor="f-agency-cut" className="mb-1.5 block text-[13px] font-medium text-ink">Agency cut (%)</label>
              <input id="f-agency-cut"
                type="number"
                value={unseenHoursCutPct}
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  setUnseenHoursCutPct(val);
                  setCommissionPct(val);
                }}
                className="field font-mono font-bold text-accent"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-ink">Creators on this deal</label>
            {creators.length === 0 && (
              <p className="text-[13px] text-ink-muted">No creators on the roster yet. You can add the deal now and attach creators later with Edit.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {creators.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCreator(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-all ${
                    selectedCreatorIds.includes(c.id)
                      ? 'bg-accent text-white border-accent shadow-subtle'
                      : 'bg-white text-ink border-border hover:bg-slate-50'
                  }`}
                >
                  <img loading="lazy" decoding="async" src={c.photoUrl} alt={c.name} className="w-4 h-4 rounded-full object-cover" />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-stage" className="mb-1.5 block text-[13px] font-medium text-ink">Stage</label>
              <select id="f-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as DealStage)}
                className="field"
              >
                <option value="Inbound">Inbound</option>
                <option value="Negotiating">Negotiating</option>
                <option value="Signed">Signed</option>
                <option value="In Progress">In Progress</option>
                <option value="Delivered">Delivered</option>
                <option value="Paid">Paid</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-payment" className="mb-1.5 block text-[13px] font-medium text-ink">Payment</label>
              <select id="f-payment"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatusType)}
                className="field"
              >
                <option value="Invoice Pending">Invoice Pending</option>
                <option value="Invoice Sent">Invoice Sent</option>
                <option value="Payment Processing">Payment Processing</option>
                <option value="Paid & Completed">Paid & Completed</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="f-target-live-date" className="mb-1.5 block text-[13px] font-medium text-ink">Target live date</label>
              <input id="f-target-live-date"
                type="date"
                value={targetLiveDate}
                onChange={(e) => setTargetLiveDate(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="f-invoice-sent" className="mb-1.5 block text-[13px] font-medium text-ink">Invoice sent</label>
              <input id="f-invoice-sent"
                type="date"
                value={invoiceSentDate}
                onChange={(e) => setInvoiceSentDate(e.target.value)}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="f-payment-due" className="mb-1.5 block text-[13px] font-medium text-ink">Payment due</label>
              <input id="f-payment-due"
                type="date"
                value={paymentDueDate}
                onChange={(e) => setPaymentDueDate(e.target.value)}
                className="field"
              />
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={onClose} className="btn-ghost h-9">
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary h-9"
            >
              {isEditing ? 'Save changes' : 'Add deal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 4. Add Deliverable Modal
interface AddDeliverableModalProps {
  deals: Deal[];
  creators: Creator[];
  presetDealId?: string;
  presetTargetLiveDate?: string;
  isOpen: boolean;
  onClose: () => void;
  onSaveDeliverable: (deliv: Omit<Deliverable, 'id' | 'createdAt' | 'finalMetrics'>) => void;
}

export const AddDeliverableModal: React.FC<AddDeliverableModalProps> = ({
  deals,
  creators,
  presetDealId,
  presetTargetLiveDate,
  isOpen,
  onClose,
  onSaveDeliverable
}) => {
  const [dealId, setDealId] = useState(presetDealId || (deals[0]?.id || ''));
  const [creatorIds, setCreatorIds] = useState<string[]>(creators[0] ? [creators[0].id] : []);
  const [category, setCategory] = useState<ContentCategory>('sponsored');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<DeliverableType>('video');
  const [platform, setPlatform] = useState<PlatformType>('YouTube');
  const [dueDate, setDueDate] = useState('');
  const [targetLiveDate, setTargetLiveDate] = useState(presetTargetLiveDate || '');
  const [status, setStatus] = useState<DeliverableStatus>('Not started');
  const [liveUrl, setLiveUrl] = useState('');

  // Each time the dialog opens, start from the deal or date it was opened for.
  useEffect(() => {
    if (!isOpen) return;
    if (presetDealId) {
      setDealId(presetDealId);
      // Start with every creator on the deal; untick any who aren't in this post.
      const onDeal = deals.find((d) => d.id === presetDealId)?.creatorIds ?? [];
      if (onDeal.length) setCreatorIds(onDeal);
    }
    if (presetTargetLiveDate) setTargetLiveDate(presetTargetLiveDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, presetDealId, presetTargetLiveDate]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || creatorIds.length === 0) return;

    onSaveDeliverable({
      dealId: dealId || undefined,
      creatorId: creatorIds[0],
      creatorIds,
      category,
      title: title.trim(),
      type,
      platform,
      dueDate: dueDate || targetLiveDate || new Date().toISOString().split('T')[0],
      targetLiveDate: targetLiveDate || undefined,
      status,
      liveUrl: liveUrl.trim() || undefined
    });

    setTitle('');
    setLiveUrl('');
    onClose();
  };

  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-center justify-center p-4">
      <div className="bg-surface rounded-2xl border border-border shadow-modal max-w-md w-full overflow-hidden">
        <div className="px-6 pb-4 pt-5 border-b border-border flex items-center justify-between">
          <h3 className="display text-[22px] leading-tight text-ink">Schedule a post</h3>
          <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-ink">Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCategory('sponsored')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                  category === 'sponsored'
                    ? 'bg-accent text-white border-accent shadow-subtle'
                    : 'bg-white text-ink border-border hover:bg-slate-50'
                }`}
              >
                Sponsored
              </button>
              <button
                type="button"
                onClick={() => setCategory('organic')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                  category === 'organic'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-subtle'
                    : 'bg-white text-ink border-border hover:bg-slate-50'
                }`}
              >
                Organic
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="f-title" className="mb-1.5 block text-[13px] font-medium text-ink">Title</label>
            <input id="f-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What the post is about"
              className="field"
            />
          </div>

          <div>
            <div>
              <label htmlFor="f-deal" className="mb-1.5 block text-[13px] font-medium text-ink">Deal</label>
              <select id="f-deal"
                value={dealId}
                onChange={(e) => {
                  setDealId(e.target.value);
                  const onDeal = deals.find((d) => d.id === e.target.value)?.creatorIds ?? [];
                  if (onDeal.length) setCreatorIds(onDeal);
                }}
                className="field"
              >
                <option value="">(None / General Roster)</option>
                {deals.map(d => (
                  <option key={d.id} value={d.id}>{d.brandName}</option>
                ))}
              </select>
            </div>

          </div>

          <fieldset>
            <legend className="mb-1.5 block text-[13px] font-medium text-ink">
              Creators <span className="font-normal text-ink-muted">· pick more than one for a collaboration</span>
            </legend>
            {creators.length === 0 ? (
              <p className="text-[13px] text-ink-muted">Add a creator to the roster first.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {creators.map((c) => {
                  const on = creatorIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setCreatorIds(on ? creatorIds.filter((x) => x !== c.id) : [...creatorIds, c.id])}
                      className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] transition-colors ${
                        on ? 'border-accent bg-accent text-white' : 'border-border bg-white text-ink hover:bg-slate-50'
                      }`}
                    >
                      <img loading="lazy" decoding="async" src={c.photoUrl} alt="" className="h-4 w-4 rounded-full object-cover" />
                      {c.name}
                      {on && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            )}
            {creators.length > 0 && creatorIds.length === 0 && (
              <p className="mt-1.5 text-[12.5px] text-warn">Pick at least one creator.</p>
            )}
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-platform" className="mb-1.5 block text-[13px] font-medium text-ink">Platform</label>
              <select id="f-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as PlatformType)}
                className="field"
              >
                <option value="YouTube">YouTube</option>
                <option value="Instagram">Instagram</option>
                <option value="X">X (Twitter)</option>
                <option value="TikTok">TikTok</option>
                <option value="Twitch">Twitch</option>
                <option value="LinkedIn">LinkedIn</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-format" className="mb-1.5 block text-[13px] font-medium text-ink">Format</label>
              <select id="f-format"
                value={type}
                onChange={(e) => setType(e.target.value as DeliverableType)}
                className="field"
              >
                <option value="video">Dedicated / Integrated Video</option>
                <option value="reel">Instagram Reel</option>
                <option value="short">YouTube Short</option>
                <option value="post">Feed Post</option>
                <option value="story">Story</option>
                <option value="podcast">Podcast</option>
                <option value="livestream">Livestream</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="f-draft-due" className="mb-1.5 block text-[13px] font-medium text-ink">Draft due</label>
              <input id="f-draft-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-bg text-ink text-xs rounded-md border border-border"
              />
            </div>

            <div>
              <label htmlFor="f-target-live-date-2" className="mb-1.5 block text-[13px] font-medium text-ink">Target live date</label>
              <input id="f-target-live-date-2"
                type="date"
                required
                value={targetLiveDate}
                onChange={(e) => setTargetLiveDate(e.target.value)}
                className="w-full px-3 py-1.5 bg-bg text-ink text-xs rounded-md border border-border focus:border-accent font-bold"
              />
            </div>
          </div>

          <div>
            <label htmlFor="f-status" className="mb-1.5 block text-[13px] font-medium text-ink">Status</label>
            <select id="f-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as DeliverableStatus)}
              className="field"
            >
              <option value="Not started">Not started</option>
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted to Brand</option>
              <option value="Approved">Approved</option>
              <option value="Live">Live</option>
            </select>
          </div>

          <div>
            <label htmlFor="f-live-link" className="mb-1.5 block text-[13px] font-medium text-ink">Live link</label>
            <input id="f-live-link"
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className="field"
            />
          </div>

          <div className="pt-4 flex justify-end gap-2 border-t border-border">
            <button type="button" onClick={onClose} className="btn-ghost h-9">
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary h-9"
            >
              Schedule post
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// 5. Email Digest Modal
interface EmailDigestModalProps {
  overdueDeliverables: Deliverable[];
  creators: Creator[];
  deals: Deal[];
  isOpen: boolean;
  onClose: () => void;
}

export const EmailDigestModal: React.FC<EmailDigestModalProps> = ({
  overdueDeliverables,
  creators,
  deals,
  isOpen,
  onClose
}) => {
  const { user, agency } = useAuth();
  const [recipientEmail, setRecipientEmail] = useState(user?.email || '');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const lines = overdueDeliverables.map((deliv) => {
    const deal = deals.find((d) => d.id === deliv.dealId);
    return `- ${deliv.title}: ${postCreatorNames(deliv, creators) || 'Unassigned'} for ${deal?.brandName || 'organic'}, live date ${deliv.targetLiveDate || deliv.dueDate}`;
  });
  const subject = `${overdueDeliverables.length} overdue deliverable${overdueDeliverables.length === 1 ? '' : 's'}${agency?.name ? ` at ${agency.name}` : ''}`;
  const body = overdueDeliverables.length
    ? `These deliverables are past their live date:\n\n${lines.join('\n')}\n\nSent from CreatorOps.`
    : 'Nothing is overdue.';

  // No email service is connected, so the digest opens as a draft in the user's own mail app.
  const handleOpenEmail = (e: React.FormEvent) => {
    e.preventDefault();
    window.location.href = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 modal-overlay z-50 flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="digest-title" className="bg-surface rounded-2xl border border-border shadow-modal max-w-lg w-full overflow-hidden">
        <div className="px-6 pb-4 pt-5 border-b border-border flex items-center justify-between">
          <h3 id="digest-title" className="display text-[22px] leading-tight text-ink">Overdue digest</h3>
          <button onClick={onClose} className="icon-btn" data-close aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleOpenEmail} className="p-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">Send to</span>
            <input
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="field"
            />
          </label>

          <div className="rounded-xl border border-border bg-bg p-3">
            <div className="flex items-center justify-between text-[13px] font-medium text-ink">
              <span>In the digest</span>
              <span className={overdueDeliverables.length ? 'text-warn' : 'text-ink-muted'}>{overdueDeliverables.length} overdue</span>
            </div>
            {overdueDeliverables.length === 0 ? (
              <p className="pt-2 text-[13px] text-ink-muted">Nothing is past its live date.</p>
            ) : (
              <div className="mt-1 max-h-48 divide-y divide-border/60 overflow-y-auto pr-1">
                {overdueDeliverables.map((deliv) => {
                  const deal = deals.find((d) => d.id === deliv.dealId);
                  return (
                    <div key={deliv.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{deliv.title}</p>
                        <p className="truncate text-[12px] text-ink-muted">
                          {postCreatorNames(deliv, creators)} for {deal?.brandName || 'organic'}
                        </p>
                      </div>
                      <span className="shrink-0 text-[12px] text-warn">Live date {deliv.targetLiveDate || deliv.dueDate}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <p className="text-[12.5px] text-ink-muted">Opens a draft in your email app, ready to send.</p>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={handleCopy} className="btn-ghost h-9">
              {copied ? <Check className="h-3.5 w-3.5" /> : null}
              {copied ? 'Copied' : 'Copy text'}
            </button>
            <button type="submit" className="btn-primary h-9">
              <Mail className="h-3.5 w-3.5" />
              Open in email app
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
