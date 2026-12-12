import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AUDIT_LOGS,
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
  AuditLogEntry,
  CloudInstance,
  CloudWatchSeriesPoint,
  DeviceFormInput,
  NavPageId,
  NetworkAlert,
  NetworkDevice,
  NetworkIncident,
  S3BucketInfo,
  SystemSettings,
  TopologyNode,
} from './types/network';
import { useTheme } from './hooks/useTheme';
import { useLiveTelemetry } from './hooks/useLiveTelemetry';
import { getApiBaseUrl, hasAuthToken, setAuthToken } from './services/api';
import { deviceService } from './services/deviceService';
import {
  monitoringService,
  type BackendAuthUser,
} from './services/monitoringService';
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
  const [cloudInstances, setCloudInstances] = useState<CloudInstance[]>(
    INITIAL_CLOUD_INSTANCES,
  );
  const [s3Buckets, setS3Buckets] = useState<S3BucketInfo[]>(INITIAL_S3_BUCKETS);
  const [cloudWatchSeries, setCloudWatchSeries] =
    useState<CloudWatchSeriesPoint[]>(CLOUDWATCH_SERIES);
  const [cloudSource, setCloudSource] = useState<'aws' | 'demo'>('demo');
  const [awsConnected, setAwsConnected] = useState<boolean>(false);
  const [awsStatusMessage, setAwsStatusMessage] = useState<string>('');
  const [incidents, setIncidents] = useState<NetworkIncident[]>([
    {
      id: 'inc-701',
      alertId: 'alt-501',
      alertTitle: 'Storage host unreachable via ICMP & SNMP',
      deviceName: 'backup-nas-sfo-02',
      severity: 'Critical',
      summary: 'NAS storage host outage investigation in DC-West San Jose',
      rootCause: 'Pending physical rack PDU & SFP transceiver verification',
      status: 'Investigating',
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    },
  ]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(AUDIT_LOGS);
  const [isLiveAudit, setIsLiveAudit] = useState(false);

  const [topologyNodes] = useState(INITIAL_TOPOLOGY_NODES);
  const [topologyEdges] = useState(INITIAL_TOPOLOGY_EDGES);

  const [settings, setSettings] = useState<SystemSettings>(() => ({
    ...DEFAULT_SETTINGS,
    apiBaseUrl: getApiBaseUrl(),
  }));
  const [apiStatus, setApiStatus] = useState<ApiConnectionStatus>('demo');
  const [apiBanner, setApiBanner] = useState<string | null>(null);
  const [selectedTopologyNodeId, setSelectedTopologyNodeId] = useState<string | null>(
    INITIAL_TOPOLOGY_NODES[0]?.id ?? null,
  );
  const [inspectedDeviceFromSearch, setInspectedDeviceFromSearch] =
    useState<NetworkDevice | null>(null);

  const syncFromBackend = useCallback(async (baseUrl?: string) => {
    const [devRes, alertRes, incidentRes, cloudRes, setRes] = await Promise.all([
      deviceService.listDevices(baseUrl),
      monitoringService.fetchAlerts(baseUrl),
      monitoringService.fetchIncidents(baseUrl),
      monitoringService.fetchCloudStatus(baseUrl),
      monitoringService.fetchSettings(baseUrl),
    ]);

    if (devRes.ok && devRes.data && devRes.data.length > 0) {
      setDevices(devRes.data);
    }
    if (alertRes.ok && alertRes.data && alertRes.data.length > 0) {
      setAlerts(alertRes.data);
    }
    if (incidentRes.ok && incidentRes.data) {
      setIncidents(incidentRes.data);
    }
    if (cloudRes.ok && cloudRes.data) {
      if (cloudRes.data.instances?.length) {
        setCloudInstances(cloudRes.data.instances);
      }
      if (cloudRes.data.buckets?.length) {
        setS3Buckets(cloudRes.data.buckets);
      }
      if (cloudRes.data.cloudWatchSeries?.length) {
        setCloudWatchSeries(cloudRes.data.cloudWatchSeries);
      }
      if (cloudRes.data.source) {
        setCloudSource(cloudRes.data.source);
      }
      setAwsConnected(Boolean(cloudRes.data.awsConnected));
      setAwsStatusMessage(cloudRes.data.statusMessage ?? '');
    }
    if (setRes.ok && setRes.data) {
      setSettings((prev) => ({
        ...prev,
        ...setRes.data,
      }));
    }

    if (hasAuthToken()) {
      const auditRes = await monitoringService.fetchAuditLogs(baseUrl);
      if (auditRes.ok && auditRes.data) {
        setAuditLogs(auditRes.data);
        setIsLiveAudit(true);
      }
    }
  }, []);

  const handleBackendPoll = useCallback(async () => {
    if (apiStatus !== 'connected') return;
    if (hasAuthToken()) {
      await monitoringService.triggerMonitoringPoll(settings.apiBaseUrl);
    }
    const liveRes = await monitoringService.fetchLiveMonitoring(settings.apiBaseUrl);
    if (liveRes.ok && liveRes.data?.devices?.length) {
      setDevices(liveRes.data.devices);
    }
  }, [apiStatus, settings.apiBaseUrl]);

  const telemetry = useLiveTelemetry(
    settings.monitoringIntervalSec,
    setDevices,
    setInterfaces,
    handleBackendPoll,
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
        await syncFromBackend();
      } else {
        setApiStatus('demo');
      }
    };
    probeIfConfigured();
    return () => {
      active = false;
    };
  }, [syncFromBackend]);

  const handleApiStatusChange = useCallback(
    (status: ApiConnectionStatus) => {
      setApiStatus(status);
      if (status === 'connected') {
        void syncFromBackend(settings.apiBaseUrl);
      }
    },
    [settings.apiBaseUrl, syncFromBackend],
  );

  const openAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'Open').length,
    [alerts],
  );

  const formatBackendError = (label: string, status: number, error?: string) => {
    if (status === 401) {
      return `${label} requires Flask JWT sign-in. Open Sign Out -> Sign In to authenticate with the backend.`;
    }
    return `${label} failed: ${error ?? 'Unknown error'}`;
  };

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
        setApiBanner(formatBackendError('Flask POST /api/devices', res.status, res.error));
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
        setApiBanner(
          formatBackendError(`Flask PUT /api/devices/${id}`, res.status, res.error),
        );
        return;
      }
      if (res.data) {
        setDevices((prev) => prev.map((d) => (d.id === id ? res.data! : d)));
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
        setApiBanner(
          formatBackendError(`Flask DELETE /api/devices/${id}`, res.status, res.error),
        );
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
        setApiBanner(
          formatBackendError(
            `Flask PATCH /api/alerts/${alertId}/acknowledge`,
            res.status,
            res.error,
          ),
        );
        return;
      }
      if (res.data) {
        setAlerts((prev) => prev.map((a) => (a.id === alertId ? res.data! : a)));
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

  const handleResolveAlert = async (alertId: string) => {
    if (apiStatus === 'connected') {
      const res = await monitoringService.resolveAlert(alertId, settings.apiBaseUrl);
      if (!res.ok) {
        setApiBanner(
          formatBackendError(
            `Flask PATCH /api/alerts/${alertId}/resolve`,
            res.status,
            res.error,
          ),
        );
        return;
      }
      if (res.data) {
        setAlerts((prev) => prev.map((a) => (a.id === alertId ? res.data! : a)));
        return;
      }
    }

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

  const handleCreateIncident = async (
    alertId: string,
    summary: string,
    rootCause?: string,
  ) => {
    if (apiStatus === 'connected') {
      const res = await monitoringService.createIncident(
        { alertId, summary, rootCause },
        settings.apiBaseUrl,
      );
      if (!res.ok) {
        setApiBanner(
          formatBackendError('Flask POST /api/incidents', res.status, res.error),
        );
        return;
      }
      if (res.data) {
        setIncidents((prev) => [res.data!, ...prev]);
        return;
      }
    }

    const sourceAlert = alerts.find((a) => a.id === alertId);
    const localIncident: NetworkIncident = {
      id: `inc-${Math.floor(702 + Math.random() * 290)}`,
      alertId,
      alertTitle: sourceAlert?.title ?? 'Manual Incident Escalation',
      deviceName: sourceAlert?.deviceName ?? 'unknown-node',
      severity: sourceAlert?.severity ?? 'Warning',
      summary,
      rootCause: rootCause ?? '',
      assignedTo: user.name,
      status: 'Investigating',
      createdAt: new Date().toISOString(),
    };
    setIncidents((prev) => [localIncident, ...prev]);
  };

  const handleUpdateIncident = async (
    incidentId: string,
    status: 'Investigating' | 'Mitigated' | 'Resolved',
  ) => {
    if (apiStatus === 'connected') {
      const res = await monitoringService.updateIncident(
        incidentId,
        { status },
        settings.apiBaseUrl,
      );
      if (!res.ok) {
        setApiBanner(
          formatBackendError(
            `Flask PATCH /api/incidents/${incidentId}`,
            res.status,
            res.error,
          ),
        );
        return;
      }
      if (res.data) {
        setIncidents((prev) => prev.map((i) => (i.id === incidentId ? res.data! : i)));
        return;
      }
    }

    setIncidents((prev) =>
      prev.map((i) =>
        i.id === incidentId
          ? {
              ...i,
              status,
              resolvedAt: status === 'Resolved' ? new Date().toISOString() : i.resolvedAt,
            }
          : i,
      ),
    );
  };

  const handleUpdateProfile = async (payload: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<{ ok: boolean; message: string }> => {
    if (apiStatus === 'connected' && hasAuthToken()) {
      const res = await monitoringService.updateProfile(payload, settings.apiBaseUrl);
      if (!res.ok) {
        return { ok: false, message: res.error ?? 'Profile update failed.' };
      }
      if (res.data?.user) {
        setUser((prev) => ({
          ...prev,
          name: res.data!.user.name,
        }));
      }
      return { ok: true, message: 'Operator profile saved in PostgreSQL via Flask.' };
    }

    if (payload.name) {
      setUser((prev) => ({ ...prev, name: payload.name! }));
    }
    return {
      ok: true,
      message: 'Updated demonstration session display name locally (connect Flask JWT to persist password changes).',
    };
  };

  const handleSaveSettings = async (nextSettings: SystemSettings) => {
    setSettings(nextSettings);
    if (apiStatus === 'connected') {
      const res = await monitoringService.saveSettings(
        nextSettings,
        nextSettings.apiBaseUrl,
      );
      if (!res.ok) {
        setApiBanner(
          formatBackendError('Flask PUT /api/settings', res.status, res.error),
        );
      }
    }
  };

  const handleSignOut = async () => {
    if (apiStatus === 'connected' && hasAuthToken()) {
      await monitoringService.logout(settings.apiBaseUrl);
    }
    setAuthToken(null);
    setIsLiveAudit(false);
    try {
      localStorage.setItem('cloudnet_authenticated', 'false');
    } catch {
      // Ignore storage access errors
    }
    setIsAuthenticated(false);
  };

  const handleLoginSuccess = (
    email: string,
    _rememberMe: boolean,
    backendUser?: BackendAuthUser,
  ) => {
    try {
      localStorage.setItem('cloudnet_authenticated', 'true');
    } catch {
      // Ignore storage access errors
    }
    if (backendUser) {
      setUser((prev) => ({
        ...prev,
        id: backendUser.id,
        name: backendUser.name,
        email: backendUser.email,
        lastLoginAt: backendUser.lastLoginAt ?? new Date().toISOString(),
      }));
      setApiStatus('connected');
      void syncFromBackend(settings.apiBaseUrl);
    } else {
      setUser((prev) => ({
        ...prev,
        email,
        lastLoginAt: new Date().toISOString(),
      }));
    }
    setIsAuthenticated(true);
    setActivePage('dashboard');
  };

  if (!isAuthenticated) {
    return (
      <Login
        apiBaseUrl={settings.apiBaseUrl}
        onLoginSuccess={handleLoginSuccess}
      />
    );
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
              apiStatus={apiStatus}
              apiBaseUrl={settings.apiBaseUrl}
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

          {activePage === 'analytics' && (
            <Analytics
              interfaces={interfaces}
              apiStatus={apiStatus}
              apiBaseUrl={settings.apiBaseUrl}
            />
          )}

          {activePage === 'cloud' && (
            <Cloud
              instances={cloudInstances}
              buckets={s3Buckets}
              cloudWatchSeries={cloudWatchSeries}
              source={cloudSource}
              awsConnected={awsConnected}
              statusMessage={awsStatusMessage}
            />
          )}

          {activePage === 'alerts' && (
            <Alerts
              alerts={alerts}
              incidents={incidents}
              onAcknowledge={handleAcknowledgeAlert}
              onResolve={handleResolveAlert}
              onCreateIncident={handleCreateIncident}
              onUpdateIncident={handleUpdateIncident}
            />
          )}

          {activePage === 'security' && (
            <Security
              auditLogs={auditLogs}
              isLiveAudit={isLiveAudit}
              currentUser={user}
              apiStatus={apiStatus}
              onUpdateProfile={handleUpdateProfile}
            />
          )}

          {activePage === 'reports' && (
            <Reports
              devices={devices}
              alerts={alerts}
              cloudInstances={cloudInstances}
              interfaces={interfaces}
              apiStatus={apiStatus}
            />
          )}

          {activePage === 'settings' && (
            <Settings
              settings={settings}
              onSaveSettings={handleSaveSettings}
              theme={theme}
              onSetTheme={setTheme}
              apiStatus={apiStatus}
              onApiStatusChange={handleApiStatusChange}
            />
          )}
        </main>
      </div>
    </div>
  );
}
