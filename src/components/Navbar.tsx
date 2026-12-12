import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Pause,
  Play,
  Search,
  Server,
  Settings as SettingsIcon,
  Sun,
  User,
} from 'lucide-react';
import type {
  ApiConnectionStatus,
  AuthUser,
  CloudInstance,
  NavPageId,
  NetworkAlert,
  NetworkDevice,
} from '../types/network';
import type { ThemeMode } from '../hooks/useTheme';
import { NAV_ITEMS } from './Sidebar';

interface NavbarProps {
  activePage: NavPageId;
  onNavigate: (page: NavPageId) => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isStreaming: boolean;
  onToggleStreaming: () => void;
  intervalSec: number;
  apiStatus: ApiConnectionStatus;
  user: AuthUser;
  onSignOut: () => void;
  devices: NetworkDevice[];
  alerts: NetworkAlert[];
  cloudInstances: CloudInstance[];
  onAcknowledgeAlert: (id: string) => void;
  onSelectDeviceFromSearch: (device: NetworkDevice) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  isStreaming,
  onToggleStreaming,
  intervalSec,
  apiStatus,
  user,
  onSignOut,
  devices,
  alerts,
  cloudInstances,
  onAcknowledgeAlert,
  onSelectDeviceFromSearch,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const alertsWrapperRef = useRef<HTMLDivElement>(null);
  const userMenuWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        alertsOpen &&
        alertsWrapperRef.current &&
        !alertsWrapperRef.current.contains(target)
      ) {
        setAlertsOpen(false);
      }
      if (
        userMenuOpen &&
        userMenuWrapperRef.current &&
        !userMenuWrapperRef.current.contains(target)
      ) {
        setUserMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAlertsOpen(false);
        setUserMenuOpen(false);
        setSearchFocused(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [alertsOpen, userMenuOpen]);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage);
  const openAlerts = useMemo(
    () => alerts.filter((a) => a.status !== 'Resolved'),
    [alerts],
  );
  const unackCount = useMemo(
    () => alerts.filter((a) => a.status === 'Open').length,
    [alerts],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { devices: [], alerts: [], cloud: [] };
    return {
      devices: devices
        .filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            d.ipAddress.toLowerCase().includes(q) ||
            d.category.toLowerCase().includes(q),
        )
        .slice(0, 4),
      alerts: alerts
        .filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.deviceName.toLowerCase().includes(q),
        )
        .slice(0, 3),
      cloud: cloudInstances
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.instanceId.toLowerCase().includes(q),
        )
        .slice(0, 3),
    };
  }, [searchQuery, devices, alerts, cloudInstances]);

  const hasSearchResults =
    searchResults.devices.length > 0 ||
    searchResults.alerts.length > 0 ||
    searchResults.cloud.length > 0;

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0D1424]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
      {/* Left: Mobile menu + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
            CloudNet Monitor
          </span>
          <span className="hidden sm:inline text-slate-400 dark:text-slate-600">/</span>
          <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
            {currentNav?.label ?? 'Overview Dashboard'}
          </h1>
        </div>
      </div>

      {/* Center: Global Search */}
      <div
        ref={searchWrapperRef}
        className="relative hidden md:block flex-1 max-w-md"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search devices, IPs, alerts, EC2 instances..."
            aria-label="Global infrastructure search"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-100 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
        </div>

        {searchFocused && searchQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 mt-2 rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shadow-xl p-2 z-50">
            {!hasSearchResults ? (
              <div className="px-3 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                No matching devices, alerts, or cloud instances for "{searchQuery}".
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {searchResults.devices.length > 0 && (
                  <div>
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                      Network Devices
                    </div>
                    {searchResults.devices.map((dev) => (
                      <button
                        key={dev.id}
                        type="button"
                        onMouseDown={() => {
                          onSelectDeviceFromSearch(dev);
                          setSearchQuery('');
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800/70"
                      >
                        <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                          <Server className="h-3.5 w-3.5 text-blue-500" />
                          {dev.name}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {dev.ipAddress} · {dev.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.alerts.length > 0 && (
                  <div>
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                      Active Alerts
                    </div>
                    {searchResults.alerts.map((al) => (
                      <button
                        key={al.id}
                        type="button"
                        onMouseDown={() => {
                          onNavigate('alerts');
                          setSearchQuery('');
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800/70"
                      >
                        <span className="truncate font-medium text-slate-900 dark:text-slate-100 pr-2">
                          {al.title}
                        </span>
                        <span className="shrink-0 font-mono text-slate-500 dark:text-slate-400">
                          {al.severity}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.cloud.length > 0 && (
                  <div>
                    <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                      AWS Cloud Instances
                    </div>
                    {searchResults.cloud.map((inst) => (
                      <button
                        key={inst.id}
                        type="button"
                        onMouseDown={() => {
                          onNavigate('cloud');
                          setSearchQuery('');
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800/70"
                      >
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {inst.name}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {inst.instanceType} · {inst.region}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Live status, notifications, theme toggle, admin profile */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Live monitoring status control */}
        <button
          type="button"
          onClick={onToggleStreaming}
          title="Toggle live telemetry stream"
          className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
        >
          {isStreaming ? (
            <>
              <span
                className="h-2 w-2 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span>Live · {intervalSec}s</span>
              <Pause className="h-3 w-3 text-slate-400" />
            </>
          ) : (
            <>
              <Activity className="h-3.5 w-3.5 text-amber-500" />
              <span>Paused</span>
              <Play className="h-3 w-3 text-slate-400" />
            </>
          )}
        </button>

        {/* Clear demonstration data label */}
        <span className="hidden xl:inline-block text-[11px] font-mono text-amber-600 dark:text-amber-400 px-2 whitespace-nowrap">
          {apiStatus === 'connected' ? 'API LIVE' : 'DEMO DATA'}
        </span>

        {/* Notification bell */}
        <div ref={alertsWrapperRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setAlertsOpen((v) => !v);
              setUserMenuOpen(false);
            }}
            aria-label={`Notifications, ${unackCount} unacknowledged alerts`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unackCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-mono font-semibold text-white">
                {unackCount}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shadow-xl z-50">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Active Notifications
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAlertsOpen(false);
                    onNavigate('alerts');
                  }}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  View all alerts
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800/80">
                {openAlerts.length === 0 ? (
                  <div className="p-4 text-xs text-center text-slate-500 dark:text-slate-400">
                    All incidents are resolved.
                  </div>
                ) : (
                  openAlerts.map((al) => (
                    <div key={al.id} className="p-3 text-xs space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {al.title}
                        </span>
                        <span
                          className={`shrink-0 font-mono font-semibold ${
                            al.severity === 'Critical'
                              ? 'text-red-600 dark:text-red-400'
                              : al.severity === 'Warning'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-cyan-600 dark:text-cyan-400'
                          }`}
                        >
                          {al.severity}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{al.deviceName}</span>
                        {al.status === 'Open' ? (
                          <button
                            type="button"
                            onClick={() => onAcknowledgeAlert(al.id)}
                            className="text-blue-600 dark:text-blue-400 font-medium hover:underline"
                          >
                            Acknowledge
                          </button>
                        ) : (
                          <span>{al.status}</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Theme toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-slate-700" />
          )}
        </button>

        {/* Administrator profile dropdown */}
        <div ref={userMenuWrapperRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setUserMenuOpen((v) => !v);
              setAlertsOpen(false);
            }}
            aria-label="Administrator account menu"
            aria-expanded={userMenuOpen}
            className="flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="h-6 w-6 rounded-md object-cover bg-slate-700"
            />
            <span className="hidden sm:inline text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
              {user.name}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50">
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {user.name}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user.email} · {user.role}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onNavigate('security');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
              >
                <User className="h-3.5 w-3.5 text-slate-400" />
                <span>Access & Security Profile</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onNavigate('settings');
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
              >
                <SettingsIcon className="h-3.5 w-3.5 text-slate-400" />
                <span>System Preferences</span>
              </button>

              <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  onSignOut();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
