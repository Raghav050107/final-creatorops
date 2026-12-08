import React, { useState, useRef, useEffect } from 'react';
import type { Manager } from '../types/creatorops';
import { Mail, LogOut, Settings, Menu, Smartphone, Check } from 'lucide-react';
import { useAuth } from '../context/useAuth';

interface HeaderProps {
  title: string;
  subtitle?: string;
  managers: Manager[];
  activeManager: Manager;
  setActiveManager: (manager: Manager) => void;
  openEmailDigestModal: () => void;
  openAuthModal?: () => void;
  openAccountSettingsModal?: () => void;
  openMobileSidebar?: () => void;
  openSyncModal?: () => void;
  overdueCount: number;
  searchQuery?: string;
  setSearchQuery?: (query: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  managers,
  activeManager,
  setActiveManager,
  openEmailDigestModal,
  openAccountSettingsModal,
  openMobileSidebar,
  openSyncModal,
  overdueCount,
}) => {
  const { user, agency, logout } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setIsMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const displayName = user?.name || activeManager?.name || 'Agency owner';
  const rawRole = user?.role || activeManager?.role || '';
  const displayRole = rawRole ? rawRole.charAt(0).toUpperCase() + rawRole.slice(1) : '';
  const avatar = user?.avatarUrl || activeManager?.avatarUrl;

  return (
    <header className="z-30 shrink-0 bg-bg/85 px-4 backdrop-blur-md sm:px-10">
      <div className="flex h-[96px] items-center gap-4 border-b border-border">
        {openMobileSidebar && (
          <button onClick={openMobileSidebar} aria-label="Open menu" className="icon-btn -ml-1 md:hidden">
            <Menu className="h-5 w-5" />
          </button>
        )}

        <div className="min-w-0 flex-1">
          <h1 className="display truncate text-[30px] leading-none tracking-tight text-ink sm:text-[34px]">{title}</h1>
          {subtitle && <p className="mt-2 hidden truncate text-[13.5px] text-ink-muted sm:block">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={openEmailDigestModal}
            className="icon-btn relative"
            title="Overdue digest email"
            aria-label="Overdue digest email"
          >
            <Mail className="h-[18px] w-[18px]" strokeWidth={1.75} />
            {overdueCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-warn ring-2 ring-bg" />
            )}
          </button>

          {openSyncModal && (
            <button
              onClick={openSyncModal}
              className="icon-btn"
              title="Link a phone with a sync code"
              aria-label="Link a phone"
            >
              <Smartphone className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </button>
          )}

          <div className="relative ml-2" ref={menuRef}>
            <button
              onClick={() => setIsMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-label={`Account menu for ${displayName}`}
              className="flex items-center gap-2.5 rounded-full border border-transparent py-1 pl-1 pr-1 transition-colors hover:border-border hover:bg-white sm:pr-3"
            >
              {avatar ? (
                <img decoding="async" src={avatar} alt="" className="h-8 w-8 rounded-full object-cover ring-1 ring-border" />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[12px] font-semibold text-white">
                  {displayName.slice(0, 1)}
                </span>
              )}
              <span className="hidden text-left sm:block">
                <span className="block max-w-[140px] truncate text-[13px] font-medium leading-tight text-ink">{displayName}</span>
                {displayRole && (
                  <span className="block max-w-[140px] truncate text-[12px] leading-tight text-ink-muted">{displayRole}</span>
                )}
              </span>
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-white p-1.5 shadow-2xl"
              >
                <div className="px-3 pb-2.5 pt-2">
                  <p className="text-[13px] font-medium text-ink">{agency?.name || 'Your agency'}</p>
                  <p className="truncate text-[12px] text-ink-muted">{user?.email}</p>
                </div>

                <div className="my-1 h-px bg-border" />

                {openAccountSettingsModal && (
                  <MenuItem
                    icon={Settings}
                    onClick={() => {
                      setIsMenuOpen(false);
                      openAccountSettingsModal();
                    }}
                  >
                    Account and workspace
                  </MenuItem>
                )}
                {openSyncModal && (
                  <MenuItem
                    icon={Smartphone}
                    onClick={() => {
                      setIsMenuOpen(false);
                      openSyncModal();
                    }}
                  >
                    Link a phone
                  </MenuItem>
                )}

                {managers && managers.length > 1 && (
                  <>
                    <div className="my-1 h-px bg-border" />
                    <p className="px-3 pb-1 pt-2 text-[12px] text-ink-muted">Working as</p>
                    {managers.map((m) => (
                      <button
                        key={m.id}
                        role="menuitemradio"
                        aria-checked={activeManager?.id === m.id}
                        onClick={() => {
                          setActiveManager(m);
                          setIsMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-left text-[13px] text-ink hover:bg-slate-50"
                      >
                        <img loading="lazy" decoding="async" src={m.avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover" />
                        <span className="flex-1 truncate">{m.name}</span>
                        {activeManager?.id === m.id && <Check className="h-4 w-4 text-accent" />}
                      </button>
                    ))}
                  </>
                )}

                <div className="my-1 h-px bg-border" />
                <MenuItem
                  icon={LogOut}
                  onClick={() => {
                    setIsMenuOpen(false);
                    logout();
                  }}
                >
                  Sign out
                </MenuItem>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

const MenuItem: React.FC<{ icon: React.ElementType; onClick: () => void; children: React.ReactNode }> = ({
  icon: Icon,
  onClick,
  children,
}) => (
  <button
    role="menuitem"
    onClick={onClick}
    className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] text-ink hover:bg-slate-50"
  >
    <Icon className="h-4 w-4 text-ink-light" strokeWidth={1.75} />
    {children}
  </button>
);
