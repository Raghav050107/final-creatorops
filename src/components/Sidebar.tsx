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
  const name = agencyName || 'Unseen Hours';
  const close = () => onCloseMobile?.();

  const content = (
    <aside className="flex h-full w-[232px] select-none flex-col bg-accent-deep text-indigo-100">
      <div className="flex items-center justify-between px-5 pb-6 pt-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-[13px] font-semibold text-accent-deep">
            {initials(name)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold leading-tight text-white">{name}</p>
            <p className="text-[12px] leading-tight text-indigo-300">CreatorOps</p>
          </div>
        </div>
        {onCloseMobile && (
          <button
            onClick={close}
            aria-label="Close menu"
            className="rounded-md p-1 text-indigo-300 hover:bg-white/10 hover:text-white md:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="px-3 pb-5">
        <button
          onClick={() => {
            openAddDealModal();
            close();
          }}
          className="flex w-full items-center gap-2 rounded-md bg-white px-3 py-2 text-[13px] font-medium text-accent-deep transition-colors hover:bg-indigo-50"
        >
          <Plus className="h-4 w-4" />
          New deal
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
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
              className={`group flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[13.5px] transition-colors ${
                isActive
                  ? 'bg-white/[0.09] text-white'
                  : 'text-indigo-200/80 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <Icon
                className={`h-[17px] w-[17px] ${isActive ? 'text-indigo-200' : 'text-indigo-300/70 group-hover:text-indigo-200'}`}
                strokeWidth={1.75}
              />
              <span className="flex-1 text-left">{label}</span>
              {showOverdue && (
                <span
                  className="rounded-full bg-[#E5484D] px-1.5 text-[11px] font-semibold leading-[18px] text-white"
                  title={`${overdueCount} overdue deliverable${overdueCount === 1 ? '' : 's'}`}
                >
                  {overdueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/[0.07] p-3">
        <button
          onClick={() => {
            openAddCreatorModal();
            close();
          }}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-[13px] text-indigo-200/80 transition-colors hover:bg-white/[0.05] hover:text-white"
        >
          <UserPlus className="h-4 w-4 text-indigo-300/70" strokeWidth={1.75} />
          Add creator
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="sticky top-0 z-30 hidden h-screen md:block">{content}</div>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-accent-deep/50 backdrop-blur-[2px]" onClick={close} />
          <div className="relative z-10 h-full shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
};
