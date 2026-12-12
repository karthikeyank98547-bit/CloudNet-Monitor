import { useEffect, useMemo, useState } from 'react';
import {
  CLOUDWATCH_SERIES,
  DEFAULT_SETTINGS,
  DEMO_USER,
  INITIAL_ALERTS,
  INITIAL_CLOUD_INSTANCES,
  INITIAL_DEVICES,
  INITIAL_INTERFACES,
  INITIAL_S3_BUCKETS,
  INITIAL_TOPOLOGY_EDGES,
  INITIAL_TOPOLOGY_NODES,
} from './data/demoData';
import type {
  ApiConnectionStatus,
  DeviceFormInput,
  NavPageId,
  NetworkAlert,
  NetworkDevice,
  SystemSettings,
  TopologyNode,
} from './types/network';
import { useTheme } from './hooks/useTheme';
import { useLiveTelemetry } from './hooks/useLiveTelemetry';
import { deviceService } from './services/deviceService';
import { monitoringService } from './services/monitoringService';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { Devices } from './pages/Devices';
import { Monitoring } from './pages/Monitoring';
import { Topology } from './pages/Topology';
import { Analytics } from './pages/Analytics';
import { Cloud } from './pages/Cloud';
import { Alerts } from './pages/Alerts';
import { Security } from './pages/Security';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { Login } from './pages/Login';

export default function App() {
  const { theme, setTheme, toggleTheme } = useTheme();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'login') return false;
      const saved = localStorage.getItem('cloudnet_authenticated');
      return saved !== 'false';
    } catch {
      return true;
    }
  });

  const [user, setUser] = useState(DEMO_USER);
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [devices, setDevices] = useState<NetworkDevice[]>(INITIAL_DEVICES);
  const [interfaces, setInterfaces] = useState(INITIAL_INTERFACES);
  const [alerts, setAlerts] = useState<NetworkAlert[]>(INITIAL_ALERTS);
  const [cloudInstances] = useState(INITIAL_CLOUD_INSTANCES);
  const [s3Buckets] = useState(INITIAL_S3_BUCKETS);
  const [topologyNodes] = useState(INITIAL_TOPOLOGY_NODES);
  const [topologyEdges] = useState(INITIAL_TOPOLOGY_EDGES);

  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>('demo');
  const [apiBanner, setApiBanner] = useState<string | null>(null);
  const [selectedTopologyNodeId, setSelectedTopologyNodeId] = useState<string | null>(
    INITIAL_TOPOLOGY_NODES[0]?.id ?? null,
  );
  const [inspectedDeviceFromSearch, setInspectedDeviceFromSearch] =
    useState<NetworkDevice | null>(null);

  const telemetry = useLiveTelemetry(
    settings.monitoringIntervalSec,
    setDevices,
    setInterfaces,
  );

  // Non-blocking backend probe if a custom API URL was configured
  useEffect(() => {
    let active = true;
    const probeIfConfigured = async () => {
      if (!import.meta.env.VITE_API_BASE_URL) {
        setApiStatus('demo');
        return;
      }
      const res = await monitoringService.checkHealth();
      if (!active) return;
      if (res.ok) {
        setApiStatus('connected');
      } else {
        setApiStatus('demo');
      }
    };
    probeIfConfigured();
    return () => {
      active = false;
    };
  }, []);

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'Open').length,
    [alerts],
  );

  const handleAddDevice = async (input: DeviceFormInput) => {
    const now = new Date().toISOString();
    const newDevice: NetworkDevice = {
      id: `dev-${Date.now()}`,
      ...input,
      latencyMs: input.status === 'Offline' ? 0 : input.status === 'Degraded' ? 54.2 : 9.6,
      packetLossPct: input.status === 'Offline' ? 100 : input.status === 'Degraded' ? 1.4 : 0,
      uptimePct: input.status === 'Offline' ? 92.0 : 99.95,
      cpuPct: input.status === 'Offline' ? 0 : 28,
      memoryPct: input.status === 'Offline' ? 0 : 41,
      bandwidthMbps: input.status === 'Offline' ? 0 : 1250,
      lastCheckedAt: now,
    };

    if (apiStatus === 'connected') {
      const res = await deviceService.createDevice(input, settings.apiBaseUrl);
      if (!res.ok) {
        setApiBanner(`Flask POST /api/devices failed: ${res.error}`);
        return;
      }
      if (res.data) {
        setDevices((prev) => [res.data!, ...prev]);
        return;
      }
    }

    setDevices((prev) => [newDevice, ...prev]);
  };

  const handleEditDevice = async (id: string, input: DeviceFormInput) => {
    if (apiStatus === 'connected') {
      const res = await deviceService.updateDevice(id, input, settings.apiBaseUrl);
      if (!res.ok) {
        setApiBanner(`Flask PUT /api/devices/${id} failed: ${res.error}`);
        return;
      }
    }

    setDevices((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              ...input,
              latencyMs: input.status === 'Offline' ? 0 : d.latencyMs || 11.4,
              packetLossPct: input.status === 'Offline' ? 100 : d.packetLossPct,
              lastCheckedAt: new Date().toISOString(),
            }
          : d,
      ),
    );
  };

  const handleDeleteDevice = async (id: string) => {
    if (apiStatus === 'connected') {
      const res = await deviceService.deleteDevice(id, settings.apiBaseUrl);
      if (!res.ok) {
        setApiBanner(`Flask DELETE /api/devices/${id} failed: ${res.error}`);
        return;
      }
    }
    setDevices((prev) => prev.filter((d) => d.id !== id));
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    if (apiStatus === 'connected') {
      const res = await monitoringService.acknowledgeAlert(
        alertId,
        user.name,
        settings.apiBaseUrl,
      );
      if (!res.ok) {
        setApiBanner(`Flask PATCH /api/alerts/${alertId}/acknowledge failed: ${res.error}`);
        return;
      }
    }

    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: 'Acknowledged',
              acknowledgedBy: user.name,
              acknowledgedAt: new Date().toISOString(),
            }
          : a,
      ),
    );
  };

  const handleResolveAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: 'Resolved',
              resolvedAt: new Date().toISOString(),
            }
          : a,
      ),
    );
  };

  const handleSignOut = () => {
    try {
      localStorage.setItem('cloudnet_authenticated', 'false');
    } catch {
      // Ignore storage access errors
    }
    setIsAuthenticated(false);
  };

  const handleLoginSuccess = (email: string) => {
    try {
      localStorage.setItem('cloudnet_authenticated', 'true');
    } catch {
      // Ignore storage access errors
    }
    setUser((prev) => ({
      ...prev,
      email,
      lastLoginAt: new Date().toISOString(),
    }));
    setIsAuthenticated(true);
    setActivePage('dashboard');
  };

  if (!isAuthenticated) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#080D19] dark:text-slate-100">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        openAlertsCount={openAlertsCount}
        apiStatus={apiStatus}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          activePage={activePage}
          onNavigate={setActivePage}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          isStreaming={telemetry.isStreaming}
          onToggleStreaming={() => telemetry.setIsStreaming(!telemetry.isStreaming)}
          intervalSec={settings.monitoringIntervalSec}
          apiStatus={apiStatus}
          user={user}
          onSignOut={handleSignOut}
          devices={devices}
          alerts={alerts}
          cloudInstances={cloudInstances}
          onAcknowledgeAlert={handleAcknowledgeAlert}
          onSelectDeviceFromSearch={(device) => {
            setInspectedDeviceFromSearch(device);
            setActivePage('devices');
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {apiBanner && (
            <div
              role="alert"
              className="mb-4 rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-600 dark:text-red-400 flex items-center justify-between gap-3"
            >
              <span>{apiBanner}</span>
              <button
                type="button"
                onClick={() => setApiBanner(null)}
                className="font-semibold hover:underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {activePage === 'dashboard' && (
            <Dashboard
              devices={devices}
              alerts={alerts}
              cloudInstances={cloudInstances}
              s3Buckets={s3Buckets}
              topologyNodes={topologyNodes}
              topologyEdges={topologyEdges}
              onAcknowledgeAlert={handleAcknowledgeAlert}
              onNavigate={setActivePage}
              selectedTopologyNodeId={selectedTopologyNodeId}
              onSelectTopologyNode={(node: TopologyNode) => {
                setSelectedTopologyNodeId(node.id);
              }}
            />
          )}

          {activePage === 'devices' && (
            <Devices
              devices={devices}
              settings={settings}
              onAddDevice={handleAddDevice}
              onEditDevice={handleEditDevice}
              onDeleteDevice={handleDeleteDevice}
              initialInspectedDevice={inspectedDeviceFromSearch}
              onClearInitialInspect={() => setInspectedDeviceFromSearch(null)}
            />
          )}

          {activePage === 'monitoring' && (
            <Monitoring
              devices={devices}
              interfaces={interfaces}
              telemetry={telemetry}
              onChangeInterval={(sec) =>
                setSettings((prev) => ({ ...prev, monitoringIntervalSec: sec }))
              }
            />
          )}

          {activePage === 'topology' && (
            <Topology
              nodes={topologyNodes}
              edges={topologyEdges}
              devices={devices}
              selectedNodeId={selectedTopologyNodeId}
              onSelectNode={(node) => setSelectedTopologyNodeId(node.id)}
              onInspectDevice={(device) => {
                setInspectedDeviceFromSearch(device);
                setActivePage('devices');
              }}
            />
          )}

          {activePage === 'analytics' && <Analytics interfaces={interfaces} />}

          {activePage === 'cloud' && (
            <Cloud
              instances={cloudInstances}
              buckets={s3Buckets}
              cloudWatchSeries={CLOUDWATCH_SERIES}
            />
          )}

          {activePage === 'alerts' && (
            <Alerts
              alerts={alerts}
              onAcknowledge={handleAcknowledgeAlert}
              onResolve={handleResolveAlert}
            />
          )}

          {activePage === 'security' && <Security />}

          {activePage === 'reports' && (
            <Reports
              devices={devices}
              alerts={alerts}
              cloudInstances={cloudInstances}
              interfaces={interfaces}
            />
          )}

          {activePage === 'settings' && (
            <Settings
              settings={settings}
              onSaveSettings={setSettings}
              theme={theme}
              onSetTheme={setTheme}
              apiStatus={apiStatus}
              onApiStatusChange={setApiStatus}
            />
          )}
        </main>
      </div>
    </div>
  );
}
