import React from 'react';
import {
  LayoutGrid,
  Columns3,
  CalendarDays,
  Users,
  LineChart,
  Calculator,
  Plus,
  UserPlus,
  X,
} from 'lucide-react';

export type NavTab = 'dashboard' | 'deals' | 'calendar' | 'calculator' | 'creators' | 'revenue';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  agencyName: string;
  overdueCount: number;
  openAddCreatorModal: () => void;
  openAddDealModal: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const NAV_ITEMS: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutGrid },
  { id: 'deals', label: 'Deals', icon: Columns3 },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'creators', label: 'Roster', icon: Users },
  { id: 'revenue', label: 'Revenue', icon: LineChart },
  { id: 'calculator', label: 'Rate calculator', icon: Calculator },
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  agencyName,
  overdueCount,
  openAddCreatorModal,
  openAddDealModal,
  isOpenMobile,
  onCloseMobile,
}) => {
  const name = agencyName || 'Your agency';
  const close = () => onCloseMobile?.();

  const content = (
    <aside className="flex h-full w-[248px] select-none flex-col border-r border-border bg-[#FAFBFB] text-ink">
      <div className="flex items-center justify-between px-5 pb-5 pt-5">
        <ProductMark />
        {onCloseMobile && (
          <button onClick={close} aria-label="Close menu" data-close className="icon-btn -mr-2 md:hidden">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="mx-3 mb-4 flex items-center gap-3 rounded-xl border border-border bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(22,25,27,0.03)]">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-[12px] font-semibold tracking-wide text-white">
          {initials(name)}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold leading-tight text-ink">{name}</p>
          <p className="text-[12px] leading-tight text-ink-light">Workspace</p>
        </div>
      </div>

      <nav className="flex-1 space-y-px overflow-y-auto px-3" aria-label="Main">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          const showOverdue = id === 'dashboard' && overdueCount > 0;
          return (
            <button
              key={id}
              onClick={() => {
                setActiveTab(id);
                close();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-[7px] text-[13.5px] transition-colors ${
                isActive
                  ? 'bg-white font-medium text-ink shadow-[0_0_0_1px_#E1E5E6,0_1px_2px_rgba(22,25,27,0.05)]'
                  : 'text-ink-muted hover:bg-slate-100 hover:text-ink'
              }`}
            >
              {isActive && <span className="absolute -left-3 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-accent" />}
              <Icon
                className={`h-[17px] w-[17px] ${isActive ? 'text-accent' : 'text-ink-light group-hover:text-ink-muted'}`}
                strokeWidth={1.75}
              />
              <span className="flex-1 text-left">{label}</span>
              {showOverdue && (
                <span
                  className="rounded-full bg-warn px-1.5 text-[11px] font-semibold leading-[18px] text-white"
                  title={`${overdueCount} overdue deliverable${overdueCount === 1 ? '' : 's'}`}
                >
                  {overdueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="space-y-1.5 border-t border-border p-3">
        <button
          onClick={() => {
            openAddDealModal();
            close();
          }}
          className="btn-primary w-full justify-start"
        >
          <Plus className="h-4 w-4" />
          New deal
        </button>
        <button
          onClick={() => {
            openAddCreatorModal();
            close();
          }}
          className="btn-ghost w-full justify-start"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.75} />
          Add creator
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="sticky top-0 z-30 hidden h-screen md:block">{content}</div>

      {isOpenMobile && (
        <div className="modal-root fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={close} />
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
};

/** The CreatorOps mark: a ledger column split into two shares. */
export const ProductMark: React.FC<{ className?: string; inverted?: boolean }> = ({ className = '', inverted }) => (
  <div className={`flex items-center gap-2.5 ${className}`}>
    <svg viewBox="0 0 28 28" className="h-7 w-7" aria-hidden="true">
      <rect width="28" height="28" rx="8" fill={inverted ? '#FFFFFF' : '#1E4A3B'} />
      <rect x="7" y="7" width="6" height="14" rx="1.5" fill={inverted ? '#1E4A3B' : '#FFFFFF'} />
      <rect x="15" y="7" width="6" height="8.5" rx="1.5" fill="#C09A5C" />
      <rect x="15" y="17" width="6" height="4" rx="1.5" fill={inverted ? '#1E4A3B' : '#FFFFFF'} opacity="0.55" />
    </svg>
    <span className={`text-[15px] font-semibold tracking-[-0.01em] ${inverted ? 'text-white' : 'text-ink'}`}>CreatorOps</span>
  </div>
);
