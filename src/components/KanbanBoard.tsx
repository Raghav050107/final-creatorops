import React, { useState } from 'react';
import { STAGES, STAGE_TONE } from '../lib/stages';
import { Paged } from './Paged';
import type { Agency, Creator, Deal, Deliverable, DealStage, CreatorRepresentationType, DealNote } from '../types/creatorops';
import { Plus, Trash2, Search, Receipt, MessageSquare, CalendarPlus, X, Pencil } from 'lucide-react';
import { formatINR } from '../lib/format';

interface KanbanBoardProps {
  agency?: Agency;
  deals?: Deal[];
  creators?: Creator[];
  deliverables?: Deliverable[];
  onUpdateDealStage: (dealId: string, newStage: DealStage) => void;
  onUpdateDealNotes?: (dealId: string, notes: string) => void;
  onAddDealNote?: (dealId: string, noteText: string) => void;
  onDeleteDealNote?: (dealId: string, noteId: string) => void;
  onAddActivityLog?: (dealId: string, text: string, author: string) => void;
  onDeleteDeal: (dealId: string) => void;
  onDeleteDeliverable?: (delivId: string) => void;
  onOpenScheduleModal?: (dealId?: string) => void;
  onOpenInvoiceModal?: (creatorId: string, dealId?: string) => void;
  openAddDealModal?: () => void;
  openAddDeliverableModal?: (dealId: string) => void;
  onEditDeal?: (dealId: string) => void;
  setIsAddDealModalOpen?: (open: boolean) => void;
  searchQuery?: string;
}

// Notes carry an ISO timestamp; format it here so the time is the reader's local time,
// not the server's (the live server runs in UTC).
const noteTime = (note: DealNote) => {
  const at = note.createdAt;
  return at
    ? new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : note.date;
};

const shortDate = (iso?: string) =>
  iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';

const todayISO = () => new Date().toISOString().split('T')[0];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  agency,
  deals: dealsProp,
  creators: creatorsProp,
  deliverables: deliverablesProp,
  onUpdateDealStage,
  onAddDealNote,
  onDeleteDealNote,
  onDeleteDeal,
  onOpenScheduleModal,
  onOpenInvoiceModal,
  openAddDealModal,
  openAddDeliverableModal,
  onEditDeal,
  setIsAddDealModalOpen,
  searchQuery,
}) => {
  const deals = dealsProp || agency?.deals || [];
  const creators = creatorsProp || agency?.creators || [];
  const deliverables = deliverablesProp || agency?.deliverables || [];

  const [searchTerm, setSearchTerm] = useState(searchQuery || '');
  const [selectedCreatorFilter, setSelectedCreatorFilter] = useState<string>('all');
  const [representationFilter, setRepresentationFilter] = useState<'all' | CreatorRepresentationType>('all');
  const [activeNotesModalDealId, setActiveNotesModalDealId] = useState<string | null>(null);
  const [newNoteInput, setNewNoteInput] = useState<string>('');

  const activeNotesModalDeal = deals.find((d) => d.id === activeNotesModalDealId) || null;

  const getNoteEntries = (deal: Deal): DealNote[] => {
    const entries: DealNote[] = deal.notesList ? [...deal.notesList] : [];
    if (deal.notes && deal.notes.trim() !== '') {
      const alreadyPresent = entries.some((e) => e.text.trim() === deal.notes?.trim());
      if (!alreadyPresent) {
        entries.push({ id: `legacy_${deal.id}`, date: 'Earlier', author: 'Agency manager', text: deal.notes });
      }
    }
    return entries;
  };

  const term = searchTerm.toLowerCase();
  const filteredDeals = deals.filter((deal) => {
    const matchesSearch =
      !term ||
      deal.brandName.toLowerCase().includes(term) ||
      deal.brandContact.toLowerCase().includes(term) ||
      getNoteEntries(deal).some((n) => n.text.toLowerCase().includes(term));
    const matchesCreator = selectedCreatorFilter === 'all' || deal.creatorIds.includes(selectedCreatorFilter);
    const matchesRepresentation =
      representationFilter === 'all' ||
      deal.creatorIds.some((cId) => creators.find((c) => c.id === cId)?.representationType === representationFilter);
    return matchesSearch && matchesCreator && matchesRepresentation;
  });

  const openAddDeal = () => {
    if (openAddDealModal) openAddDealModal();
    else setIsAddDealModalOpen?.(true);
  };

  const openAddDeliverable = (dealId: string) => {
    if (openAddDeliverableModal) openAddDeliverableModal(dealId);
    else onOpenScheduleModal?.(dealId);
  };

  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNotesModalDealId || !newNoteInput.trim()) return;
    const text = newNoteInput.trim();
    if (onAddDealNote) {
      onAddDealNote(activeNotesModalDealId, text);
    } else {
      const target = deals.find((d) => d.id === activeNotesModalDealId);
      if (target) {
        target.notesList = [{ id: `note_${Date.now()}`, date: todayISO(), author: 'Agency manager', text }, ...(target.notesList || [])];
      }
    }
    setNewNoteInput('');
  };

  const handleDeleteNoteEntry = (dealId: string, noteId: string) => {
    if (onDeleteDealNote) {
      onDeleteDealNote(dealId, noteId);
    } else {
      const target = deals.find((d) => d.id === dealId);
      if (target?.notesList) target.notesList = target.notesList.filter((n) => n.id !== noteId);
    }
  };

  const today = todayISO();
  const pipelineTotal = filteredDeals.filter((d) => d.stage !== 'Paid').reduce((s, d) => s + d.value, 0);

  return (
    <div className="flex h-full flex-col gap-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search deals</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-light" />
          <input
            type="search"
            placeholder="Search brand, contact or note"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="field h-9 py-0 pl-9 text-[13px]"
          />
        </label>

        <div className="segmented" role="group" aria-label="Representation">
          {([
            ['all', 'All'],
            ['In-House Exclusive', 'Exclusive'],
            ['Non-Exclusive / Other', 'Non-exclusive'],
          ] as const).map(([value, label]) => (
            <button key={value} aria-pressed={representationFilter === value} onClick={() => setRepresentationFilter(value)}>
              {label}
            </button>
          ))}
        </div>

        <select
          value={selectedCreatorFilter}
          onChange={(e) => setSelectedCreatorFilter(e.target.value)}
          aria-label="Filter by creator"
          className="field h-9 w-auto py-0 pr-8 text-[13px]"
        >
          <option value="all">All creators</option>
          {creators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-4">
          <p className="hidden text-[13px] text-ink-muted md:block">
            Open pipeline <span className="figure ml-1 text-[17px] text-ink">{formatINR(pipelineTotal)}</span>
          </p>
          <button onClick={openAddDeal} className="btn-primary h-9">
            <Plus className="h-4 w-4" />
            New deal
          </button>
        </div>
      </div>

      {/* Board */}
      <div className="-mx-4 flex min-h-0 flex-1 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8">
        {STAGES.map((stage) => {
          const stageDeals = filteredDeals.filter((d) => d.stage === stage);
          const stageTotal = stageDeals.reduce((s, d) => s + d.value, 0);

          return (
            <section
              key={stage}
              aria-label={stage}
              className="flex w-[284px] shrink-0 flex-col rounded-2xl border border-border/70 bg-[#ECEFEF]/60"
            >
              <header className="px-3.5 pb-3 pt-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STAGE_TONE[stage] }} />
                    {stage}
                    <span className="text-ink-light">{stageDeals.length}</span>
                  </h2>
                  <span className="figure text-[15px] text-ink-muted">{formatINR(stageTotal)}</span>
                </div>
              </header>

              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {stageDeals.length === 0 ? (
                  <p className="px-1.5 py-6 text-center text-[12.5px] text-ink-light">No deals</p>
                ) : (
                  <Paged items={stageDeals}>{(visible) => visible.map((deal) => {
                    const attached = deal.creatorIds
                      .map((id) => creators.find((c) => c.id === id))
                      .filter(Boolean) as Creator[];
                    const deliverableCount = deliverables.filter((d) => d.dealId === deal.id).length;
                    const notesCount = getNoteEntries(deal).length;
                    const isLate =
                      !!deal.targetLiveDate && deal.targetLiveDate < today && stage !== 'Delivered' && stage !== 'Paid';

                    return (
                      <article
                        key={deal.id}
                        className="group rounded-xl border border-border bg-white p-4 shadow-[0_1px_2px_rgba(22,25,27,0.04)] transition-[box-shadow,border-color] duration-200 hover:border-slate-300 hover:shadow-[0_8px_24px_-12px_rgba(16,24,22,0.22)] focus-within:border-slate-300"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-medium leading-snug text-ink">{deal.brandName}</h3>
                            <p className="truncate text-[12.5px] text-ink-muted">{deal.brandContact}</p>
                          </div>
                          <span className="figure shrink-0 text-[18px] leading-snug text-ink">{formatINR(deal.value)}</span>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between gap-2">
                          <div className="flex -space-x-1.5">
                            {attached.map((c) => (
                              <img loading="lazy" decoding="async"
                                key={c.id}
                                src={c.photoUrl}
                                alt={c.name}
                                title={c.name}
                                className="h-6 w-6 rounded-full object-cover ring-2 ring-white"
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-2.5 text-[12px] text-ink-muted">
                            {deal.targetLiveDate && (
                              <span className={isLate ? 'font-medium text-warn' : ''} title="Target live date">
                                {isLate ? 'Late, ' : ''}
                                {shortDate(deal.targetLiveDate)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-3.5" title={`Agency ${deal.commissionPct}% · creator ${100 - deal.commissionPct}%`}>
                          <div className="split-bar">
                            <span className="cut" style={{ width: `${deal.commissionPct}%` }} />
                            <span className="share" style={{ width: `${100 - deal.commissionPct}%` }} />
                          </div>
                          <div className="mt-1.5 flex justify-between gap-2 whitespace-nowrap text-[11.5px] tabular-nums text-ink-light">
                            <span>Agency <span className="text-brass-700">{formatINR(Math.round((deal.value * deal.commissionPct) / 100))}</span></span>
                            <span>Creator <span className="text-ink-muted">{formatINR(Math.round((deal.value * (100 - deal.commissionPct)) / 100))}</span></span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-1 border-t border-slate-100 pt-2">
                          <select
                            value={deal.stage}
                            onChange={(e) => onUpdateDealStage(deal.id, e.target.value as DealStage)}
                            aria-label={`Stage for ${deal.brandName}`}
                            className="-ml-1 mr-auto rounded-md border border-transparent bg-transparent py-1 pl-1 pr-6 text-[12.5px] text-ink-muted hover:border-border hover:text-ink focus:border-accent focus:outline-none"
                          >
                            {STAGES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>

                          <button
                            onClick={() => openAddDeliverable(deal.id)}
                            className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] text-ink-muted hover:bg-slate-100 hover:text-ink"
                            title="Schedule a deliverable"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {deliverableCount}
                          </button>
                          <button
                            onClick={() => {
                              setActiveNotesModalDealId(deal.id);
                              setNewNoteInput('');
                            }}
                            className={`flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] hover:bg-slate-100 hover:text-ink ${
                              notesCount > 0 ? 'text-ink' : 'text-ink-muted'
                            }`}
                            title="Notes"
                          >
                            <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} />
                            {notesCount}
                          </button>

                          {onEditDeal && (
                            <button
                              onClick={() => onEditDeal(deal.id)}
                              className="flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] text-ink-muted hover:bg-slate-100 hover:text-ink"
                              title="Edit deal"
                              aria-label={`Edit ${deal.brandName} deal`}
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                              Edit
                            </button>
                          )}

                          <div className="flex items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                            {attached[0] && onOpenInvoiceModal && (
                              <button
                                onClick={() => onOpenInvoiceModal(attached[0].id, deal.id)}
                                className="icon-btn h-7 w-7"
                                title="Payout invoice"
                                aria-label={`Payout invoice for ${deal.brandName}`}
                              >
                                <Receipt className="h-3.5 w-3.5" strokeWidth={1.75} />
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (confirm(`Delete the ${deal.brandName} deal? Its deliverables are deleted too.`)) onDeleteDeal(deal.id);
                              }}
                              className="icon-btn h-7 w-7 hover:bg-warn-bg hover:text-warn"
                              title="Delete deal"
                              aria-label={`Delete ${deal.brandName} deal`}
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}</Paged>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Notes */}
      {activeNotesModalDeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center modal-overlay p-4"
          onClick={(e) => e.target === e.currentTarget && setActiveNotesModalDealId(null)}
        >
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 pb-4 pt-5">
              <div>
                <p className="text-[12.5px] text-ink-muted">Notes</p>
                <h3 className="display mt-0.5 text-[24px] leading-tight text-ink">{activeNotesModalDeal.brandName}</h3>
                <p className="mt-1 text-[13px] text-ink-muted">
                  {activeNotesModalDeal.stage}, <span className="text-ink">{formatINR(activeNotesModalDeal.value)}</span>
                </p>
              </div>
              <button onClick={() => setActiveNotesModalDealId(null)} className="icon-btn" data-close aria-label="Close notes">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <form onSubmit={handleAddNoteSubmit}>
                <textarea
                  rows={3}
                  value={newNoteInput}
                  onChange={(e) => setNewNoteInput(e.target.value)}
                  aria-label="New note"
                  placeholder="Brief, promo code, feedback from the brand…"
                  className="field resize-none"
                />
                <div className="mt-2 flex justify-end">
                  <button type="submit" disabled={!newNoteInput.trim()} className="btn-primary h-8 px-3 text-[13px]">
                    Add note
                  </button>
                </div>
              </form>

              <div className="mt-6">
                {getNoteEntries(activeNotesModalDeal).length === 0 ? (
                  <p className="py-6 text-center text-[13px] text-ink-muted">
                    No notes yet. Notes are shared with everyone on the team.
                  </p>
                ) : (
                  <ol className="space-y-5">
                    {getNoteEntries(activeNotesModalDeal).map((note) => (
                      <li key={note.id} className="group/note">
                        <div className="flex items-center justify-between text-[12.5px] text-ink-muted">
                          <span>
                            <span className="font-medium text-ink">{note.author}</span>, {noteTime(note)}
                          </span>
                          {!note.id.startsWith('legacy') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteNoteEntry(activeNotesModalDeal.id, note.id)}
                              className="text-[12px] text-ink-light opacity-0 transition-opacity hover:text-warn focus:opacity-100 group-hover/note:opacity-100"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-ink">{note.text}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
