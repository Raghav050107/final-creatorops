import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { Agency, Creator, Deal, Deliverable, DealStage, DeliverableStatus, Manager } from './types/creatorops';
import { api, ApiError } from './lib/api';
import { useAuth } from './context/useAuth';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardWidgets } from './components/DashboardWidgets';
import { KanbanBoard } from './components/KanbanBoard';
import { UnifiedCalendar } from './components/UnifiedCalendar';
import { ProposalCalculator } from './components/ProposalCalculator';
import { CreatorRoster } from './components/CreatorRoster';
import { RevenueDashboard } from './components/RevenueDashboard';
import {
  AddCreatorModal,
  AddDealModal,
  AddDeliverableModal,
  EmailDigestModal
} from './components/Modals';
import { CreatorInvoiceModal } from './components/CreatorInvoiceModal';
import { AuthModal } from './components/AuthModal';
import { AuthPage } from './components/AuthPage';
import { readResetToken } from './lib/resetLink';
import { AccountSettingsModal } from './components/AccountSettingsModal';
import { SyncModal } from './components/SyncModal';
import { WorkspaceSkeleton } from './components/WorkspaceSkeleton';

// How often an open, visible tab re-reads the workspace, so a change made on
// the phone shows up on the laptop without a reload.
const REFRESH_MS = 30_000;

const FullScreenMessage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex min-h-screen items-center justify-center bg-bg px-6 text-center">
    <div className="max-w-sm text-[13.5px] text-ink-muted">{children}</div>
  </div>
);

export const App: React.FC = () => {
  const { user, agency: authAgency, isLoading, connectionError, retry } = useAuth();

  // The server is the only copy of the data. Nothing is kept in the browser.
  const [agency, setAgency] = useState<Agency | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);
  const pendingWrites = useRef(0);

  const [activeTab, setActiveTab] = useState<any>('deals');
  const [activeManager, setActiveManager] = useState<Manager | null>(null);

  // Mobile Drawer State
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Modal States
  const [isAddCreatorModalOpen, setIsAddCreatorModalOpen] = useState(false);
  const [isAddDealModalOpen, setIsAddDealModalOpen] = useState(false);
  const [isAddDeliverableModalOpen, setIsAddDeliverableModalOpen] = useState(false);
  // An emailed password-reset link opens the reset screen even if this browser is signed in.
  const [resetToken, setResetToken] = useState(readResetToken);
  useEffect(() => {
    const onHash = () => {
      const t = readResetToken();
      if (t) setResetToken(t);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [deliverablePreset, setDeliverablePreset] = useState<{ dealId?: string; date?: string }>({});
  const openScheduleModal = (dealId?: string, date?: string) => {
    setDeliverablePreset({ dealId, date });
    setIsAddDeliverableModalOpen(true);
  };
  const [isEmailDigestModalOpen, setIsEmailDigestModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAccountSettingsModalOpen, setIsAccountSettingsModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [selectedInvoiceCreatorId, setSelectedInvoiceCreatorId] = useState<string>('');
  const [selectedInvoiceDealId, setSelectedInvoiceDealId] = useState<string | undefined>();

  const showNotice = useCallback((tone: 'error' | 'ok', text: string) => {
    setNotice({ tone, text });
    window.setTimeout(() => setNotice(n => (n?.text === text ? null : n)), tone === 'error' ? 7000 : 3000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api.getAgencyWorkspace();
      // Don't overwrite the screen while a save is still in flight.
      if (pendingWrites.current === 0) setAgency(data);
      setLoadError(null);
      setActiveManager(prev => data.managers.find(m => m.id === prev?.id) ?? data.managers.find(m => m.id === user?.id) ?? data.managers[0] ?? null);
      return true;
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 401)) setLoadError((err as Error).message);
      return false;
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setAgency(null);
      return;
    }
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = window.setInterval(onVisible, REFRESH_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.clearInterval(timer);
    };
  }, [user, authAgency?.id, refresh]);

  /**
   * Shows a change straight away, saves it, and if the server refuses or
   * can't be reached, says so and reloads the real data. Nothing is ever
   * "saved locally" without the server knowing.
   */
  const save = useCallback(
    async <T,>(optimistic: ((a: Agency) => Agency) | null, call: () => Promise<T>, after?: (result: T, a: Agency) => Agency): Promise<T | undefined> => {
      const before = agency;
      if (optimistic) setAgency(prev => (prev ? optimistic(prev) : prev));
      pendingWrites.current += 1;
      try {
        const result = await call();
        if (after) setAgency(prev => (prev ? after(result, prev) : prev));
        return result;
      } catch (err) {
        showNotice('error', `Not saved: ${(err as Error).message}`);
        pendingWrites.current -= 1;
        // Show what the server really has; if it can't be reached, undo the change on screen.
        if (!(await refresh()) && optimistic) setAgency(before);
        pendingWrites.current += 1;
        return undefined;
      } finally {
        pendingWrites.current -= 1;
      }
    },
    [agency, refresh, showNotice]
  );

  if (isLoading) {
    return <WorkspaceSkeleton />;
  }

  if (connectionError) {
    return (
      <FullScreenMessage>
        <p className="text-[15px] font-medium text-ink">{connectionError}</p>
        <button type="button" onClick={retry} className="btn-primary mt-4 h-9">Try again</button>
      </FullScreenMessage>
    );
  }

  if (!user || resetToken) {
    return <AuthPage resetToken={resetToken} onResetDone={() => setResetToken('')} />;
  }

  if (!agency) {
    if (!loadError) return <WorkspaceSkeleton />;
    return (
      <FullScreenMessage>
        <p className="text-[15px] font-medium text-ink">{loadError}</p>
        <button type="button" onClick={refresh} className="btn-primary mt-4 h-9">Try again</button>
      </FullScreenMessage>
    );
  }

  const canEdit = user.role !== 'viewer';
  const managerForHeader: Manager = activeManager ?? agency.managers[0] ?? {
    id: user.id,
    agencyId: agency.id,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl || '',
    role: user.role,
  };

  const overdueDeliverables = agency.deliverables.filter(d => {
    if (d.status === 'Live') return false;
    const targetDate = new Date(d.targetLiveDate || d.dueDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return targetDate < today;
  });

  const overdueCount = overdueDeliverables.length;
  const todayStr = () => new Date().toISOString().split('T')[0];

  // --- Creators ---

  const handleSaveCreator = async (data: Omit<Creator, 'id' | 'createdAt'>) => {
    await save(null, () => api.createCreator(data), (created, a) => ({ ...a, creators: [created, ...a.creators] }));
  };

  const handleUpdateCreator = async (updated: Creator) => {
    await save(
      a => ({ ...a, creators: a.creators.map(c => (c.id === updated.id ? updated : c)) }),
      () => api.updateCreator(updated.id, updated),
      (saved, a) => ({ ...a, creators: a.creators.map(c => (c.id === saved.id ? saved : c)) })
    );
  };

  const handleDeleteCreator = async (creatorId: string) => {
    await save(
      a => ({
        ...a,
        creators: a.creators.filter(c => c.id !== creatorId),
        deliverables: a.deliverables.filter(d => d.creatorId !== creatorId),
        deals: a.deals.map(d => ({ ...d, creatorIds: d.creatorIds.filter(id => id !== creatorId) })),
      }),
      () => api.deleteCreator(creatorId)
    );
  };

  // --- Deals ---

  const handleSaveDeal = async (data: Omit<Deal, 'id' | 'createdAt' | 'activityLog'>) => {
    await save(null, () => api.createDeal(data), (created, a) => ({ ...a, deals: [created, ...a.deals] }));
  };

  const handleUpdateDeal = async (dealId: string, updates: Partial<Deal>) => {
    await save(
      a => ({ ...a, deals: a.deals.map(d => (d.id === dealId ? ({ ...d, ...updates } as Deal) : d)) }),
      () => api.updateDeal(dealId, updates),
      (saved, a) => ({ ...a, deals: a.deals.map(d => (d.id === saved.id ? saved : d)) })
    );
  };

  const handleUpdateDealStage = async (dealId: string, stage: DealStage) => {
    await save(
      a => ({
        ...a,
        deals: a.deals.map(d =>
          d.id === dealId
            ? { ...d, stage, activityLog: [{ id: `tmp_${Date.now()}`, date: todayStr(), author: user.name, text: `Stage moved from ${d.stage} to ${stage}` }, ...d.activityLog] }
            : d
        ),
      }),
      () => api.updateDeal(dealId, { stage }),
      (saved, a) => ({ ...a, deals: a.deals.map(d => (d.id === saved.id ? saved : d)) })
    );
  };

  const handleAddDealNote = async (dealId: string, noteText: string) => {
    await save(null, () => api.addDealNote(dealId, noteText), (created, a) => ({
      ...a,
      deals: a.deals.map(d => (d.id === dealId ? { ...d, notesList: [created, ...(d.notesList || [])] } : d)),
    }));
  };

  const handleDeleteDealNote = async (dealId: string, noteId: string) => {
    await save(
      a => ({ ...a, deals: a.deals.map(d => (d.id === dealId ? { ...d, notesList: (d.notesList || []).filter(n => n.id !== noteId) } : d)) }),
      () => api.deleteDealNote(dealId, noteId)
    );
  };

  const handleAddActivityLog = async (dealId: string, text: string) => {
    await save(null, () => api.addDealActivity(dealId, text), (entry, a) => ({
      ...a,
      deals: a.deals.map(d => (d.id === dealId ? { ...d, activityLog: [entry, ...d.activityLog] } : d)),
    }));
  };

  const handleDeleteDeal = async (dealId: string) => {
    await save(
      a => ({ ...a, deals: a.deals.filter(d => d.id !== dealId), deliverables: a.deliverables.filter(del => del.dealId !== dealId) }),
      () => api.deleteDeal(dealId)
    );
  };

  // --- Deliverables ---

  const replaceDeliverable = (saved: Deliverable, a: Agency): Agency => ({
    ...a,
    deliverables: a.deliverables.map(d => (d.id === saved.id ? saved : d)),
  });

  const handleSaveDeliverable = async (data: Omit<Deliverable, 'id' | 'createdAt' | 'finalMetrics'>) => {
    await save(null, () => api.createDeliverable(data), (created, a) => ({ ...a, deliverables: [created, ...a.deliverables] }));
  };

  const handleUpdateDeliverableStatus = async (deliverableId: string, status: DeliverableStatus) => {
    await save(
      a => ({ ...a, deliverables: a.deliverables.map(d => (d.id === deliverableId ? { ...d, status } : d)) }),
      () => api.updateDeliverable(deliverableId, { status }),
      replaceDeliverable
    );
  };

  const handleDeleteDeliverable = async (delivId: string) => {
    await save(a => ({ ...a, deliverables: a.deliverables.filter(d => d.id !== delivId) }), () => api.deleteDeliverable(delivId));
  };

  const handleUpdateDeliverableDetails = async (deliverableId: string, dueDate: string, targetLiveDate: string, liveUrl: string) => {
    await save(
      a => ({ ...a, deliverables: a.deliverables.map(d => (d.id === deliverableId ? { ...d, dueDate, targetLiveDate, liveUrl } : d)) }),
      () => api.updateDeliverable(deliverableId, { dueDate, targetLiveDate, liveUrl }),
      replaceDeliverable
    );
  };

  const handleUpdateDeliverableMetrics = async (deliverableId: string, views: number, likes: number, comments: number) => {
    const finalMetrics = { views, likes, comments, source: 'api' as const, lastFetchedAt: new Date().toISOString() };
    await save(
      a => ({ ...a, deliverables: a.deliverables.map(d => (d.id === deliverableId ? { ...d, finalMetrics } : d)) }),
      () => api.updateDeliverable(deliverableId, { finalMetrics }),
      replaceDeliverable
    );
  };

  const PAGE_COPY: Record<string, { title: string; subtitle: string }> = {
    dashboard: { title: 'Overview', subtitle: 'What is late, what goes live next, and who is on the roster.' },
    deals: { title: 'Deals', subtitle: 'Every brand deal from first email to payment.' },
    calendar: { title: 'Calendar', subtitle: 'Target live dates for sponsored and organic posts.' },
    calculator: { title: 'Rate calculator', subtitle: 'Build a package quote and turn it into a deal.' },
    creators: { title: 'Roster', subtitle: 'Rate cards, deals and payouts for each creator.' },
    revenue: { title: 'Revenue', subtitle: 'Deal value, agency cut and creator payouts.' },
  };
  const page = PAGE_COPY[activeTab] || { title: 'CreatorOps', subtitle: '' };

  const currentAgencyName = agency.name || authAgency?.name || '';

  return (
    <div className="flex h-screen bg-bg text-ink overflow-hidden font-sans">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        overdueCount={overdueCount}
        agencyName={currentAgencyName}
        openAddCreatorModal={() => setIsAddCreatorModalOpen(true)}
        openAddDealModal={() => setIsAddDealModalOpen(true)}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          title={page.title}
          subtitle={page.subtitle}
          managers={agency.managers}
          activeManager={managerForHeader}
          setActiveManager={setActiveManager}
          openAuthModal={() => setIsAuthModalOpen(true)}
          openAccountSettingsModal={() => setIsAccountSettingsModalOpen(true)}
          openMobileSidebar={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          openEmailDigestModal={() => setIsEmailDigestModalOpen(true)}
          openSyncModal={() => setIsSyncModalOpen(true)}
          overdueCount={overdueCount}
        />

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-10 sm:py-9">
          {activeTab === 'dashboard' && (
            <DashboardWidgets
              agency={agency}
              onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
              onUpdateDeliverableMetrics={handleUpdateDeliverableMetrics}
              onDeleteDeliverable={handleDeleteDeliverable}
              openAddDealModal={() => setIsAddDealModalOpen(true)}
              openAddCreatorModal={() => setIsAddCreatorModalOpen(true)}
              setActiveTab={setActiveTab}
            />
          )}

          {activeTab === 'deals' && (
            <KanbanBoard
              agency={agency}
              onUpdateDealStage={handleUpdateDealStage}
              onAddDealNote={handleAddDealNote}
              onDeleteDealNote={handleDeleteDealNote}
              onAddActivityLog={handleAddActivityLog}
              onDeleteDeal={handleDeleteDeal}
              openAddDealModal={() => {
                setEditingDealId(null);
                setIsAddDealModalOpen(true);
              }}
              onEditDeal={
                canEdit
                  ? (dealId: string) => {
                      setEditingDealId(dealId);
                      setIsAddDealModalOpen(true);
                    }
                  : undefined
              }
              openAddDeliverableModal={(dealId: string) => openScheduleModal(dealId)}
              onOpenInvoiceModal={(creatorId: string, dealId?: string) => {
                setSelectedInvoiceCreatorId(creatorId);
                setSelectedInvoiceDealId(dealId);
                setIsInvoiceModalOpen(true);
              }}
            />
          )}

          {activeTab === 'calendar' && (
            <UnifiedCalendar
              agency={agency}
              onUpdateDeliverableStatus={handleUpdateDeliverableStatus}
              onUpdateDeliverableDetails={handleUpdateDeliverableDetails}
              onUpdateDeliverableMetrics={handleUpdateDeliverableMetrics}
              onDeleteDeliverable={handleDeleteDeliverable}
              onOpenScheduleModal={(dealId?: string, date?: string) => openScheduleModal(dealId, date)}
            />
          )}

          {activeTab === 'calculator' && (
            <ProposalCalculator
              agency={agency}
              onSaveDealFromProposal={(data) => handleSaveDeal({
                agencyId: agency.id,
                brandName: data.brandName,
                brandContact: 'partnerships@brand.com',
                value: data.value,
                currency: 'INR',
                commissionPct: data.commissionPct,
                unseenHoursCutPct: data.commissionPct,
                stage: 'Inbound',
                creatorIds: data.creatorIds,
                targetLiveDate: data.targetLiveDate
              })}
            />
          )}

          {activeTab === 'creators' && (
            <CreatorRoster
              agency={agency}
              onAddCreator={handleSaveCreator}
              onUpdateCreator={handleUpdateCreator}
              onDeleteCreator={handleDeleteCreator}
              onOpenInvoiceModal={(creatorId) => {
                setSelectedInvoiceCreatorId(creatorId);
                setSelectedInvoiceDealId(undefined);
                setIsInvoiceModalOpen(true);
              }}
              isAddModalOpen={isAddCreatorModalOpen}
              setIsAddModalOpen={setIsAddCreatorModalOpen}
            />
          )}

          {activeTab === 'revenue' && (
            <RevenueDashboard
              agency={agency}
            />
          )}
        </main>
      </div>

      {/* ALL SYSTEM MODALS */}
      <AddCreatorModal
        agencyId={agency.id}
        isOpen={isAddCreatorModalOpen}
        onClose={() => setIsAddCreatorModalOpen(false)}
        onSaveCreator={handleSaveCreator}
      />

      <AddDealModal
        creators={agency.creators}
        isOpen={isAddDealModalOpen}
        onClose={() => {
          setIsAddDealModalOpen(false);
          setEditingDealId(null);
        }}
        onSaveDeal={handleSaveDeal}
        editingDeal={editingDealId ? agency.deals.find(d => d.id === editingDealId) ?? null : null}
        onUpdateDeal={handleUpdateDeal}
      />

      <AddDeliverableModal
        deals={agency.deals}
        creators={agency.creators}
        presetDealId={deliverablePreset.dealId}
        presetTargetLiveDate={deliverablePreset.date}
        isOpen={isAddDeliverableModalOpen}
        onClose={() => setIsAddDeliverableModalOpen(false)}
        onSaveDeliverable={handleSaveDeliverable}
      />

      <EmailDigestModal
        overdueDeliverables={overdueDeliverables}
        creators={agency.creators}
        deals={agency.deals}
        isOpen={isEmailDigestModalOpen}
        onClose={() => setIsEmailDigestModalOpen(false)}
      />

      <CreatorInvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        agency={agency}
        initialCreatorId={selectedInvoiceCreatorId}
        initialDealId={selectedInvoiceDealId}
        canEdit={canEdit}
        onSaveCreatorBilling={async (creator) => {
          await handleUpdateCreator(creator);
        }}
        onSaveAgencyBilling={async (billing) => {
          await save(
            a => ({ ...a, billing }),
            () => api.updateAgency({ billing })
          );
        }}
        onInvoicePrinted={(dealId, invoiceNo) => {
          if (canEdit && dealId) handleAddActivityLog(dealId, `Invoice ${invoiceNo} printed`);
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      <AccountSettingsModal
        isOpen={isAccountSettingsModalOpen}
        onClose={() => setIsAccountSettingsModalOpen(false)}
        managers={agency.managers}
        onRefreshWorkspace={refresh}
      />

      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
      />

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg border px-4 py-3 text-[13px] shadow-lg print:hidden ${
            notice.tone === 'error' ? 'border-warn-border bg-warn-bg text-warn' : 'border-success-border bg-success-bg text-success'
          }`}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
};
