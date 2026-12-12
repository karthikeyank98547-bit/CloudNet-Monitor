import React from 'react';
import {
  Activity,
  BarChart3,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FileSpreadsheet,
  LayoutDashboard,
  Network,
  Server,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ApiConnectionStatus, NavPageId } from '../types/network';

export interface NavItem {
  id: NavPageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface SidebarProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  openAlertsCount: number;
  apiStatus: ApiConnectionStatus;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
  { id: 'devices', label: 'Network Devices', icon: Server },
  { id: 'monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'topology', label: 'Network Topology', icon: Network },
  { id: 'analytics', label: 'Traffic Analytics', icon: BarChart3 },
  { id: 'cloud', label: 'Cloud Infrastructure', icon: Cloud },
  { id: 'alerts', label: 'Alerts & Incidents', icon: BellRing },
  { id: 'security', label: 'Security Center', icon: ShieldCheck },
  { id: 'reports', label: 'Reports & Analytics', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  openAlertsCount,
  apiStatus,
}) => {
  const handleSelect = (page: NavPageId) => {
    onNavigate(page);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-[#0D1424] border-r border-slate-200 dark:border-slate-800/80 select-none">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-lg py-1"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-sm">
            <Network className="h-4 w-4" />
          </span>
          {!collapsed && (
            <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              CloudNet Monitor
            </span>
          )}
        </button>

        {/* Desktop collapse toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>

        {/* Mobile close */}
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation list */}
      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const showAlertCount = item.id === 'alerts' && openAlertsCount > 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={`group flex w-full items-center ${
                collapsed ? 'justify-center px-2' : 'justify-between px-3'
              } h-10 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                isActive
                  ? 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>

              {!collapsed && showAlertCount && (
                <span className="ml-2 text-xs font-mono tabular-nums font-semibold text-red-600 dark:text-red-400">
                  {openAlertsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer mode summary */}
      <div className="border-t border-slate-200 dark:border-slate-800/80 p-3 shrink-0">
        {collapsed ? (
          <div
            className="flex justify-center text-[11px] font-mono text-slate-500 dark:text-slate-400"
            title={apiStatus === 'connected' ? 'Flask API Connected' : 'DEMO DATA Mode'}
          >
            {apiStatus === 'connected' ? 'API' : 'DEMO'}
          </div>
        ) : (
          <div className="rounded-lg bg-slate-100/80 dark:bg-[#080D19] px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 font-medium">
              <span>{apiStatus === 'connected' ? 'Flask REST API' : 'DEMO DATA'}</span>
              <span
                className={`font-mono text-[11px] ${
                  apiStatus === 'connected'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {apiStatus === 'connected' ? 'Live' : 'Simulated'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {apiStatus === 'connected'
                ? 'Synced with PostgreSQL backend.'
                : 'Demonstration telemetry active until Flask backend is running.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{navContent}</div>
        </div>
      )}
    </>
  );
};
