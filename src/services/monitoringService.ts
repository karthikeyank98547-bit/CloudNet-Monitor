import { apiRequest, type ApiResponse } from './api';
import type {
  AuditLogEntry,
  CloudInstance,
  CloudWatchSeriesPoint,
  MonitoringHistoryEntry,
  NetworkAlert,
  NetworkDevice,
  NetworkIncident,
  NetworkMetricPoint,
  S3BucketInfo,
  SystemSettings,
  TimeRange,
} from '../types/network';

export interface HealthResponse {
  status: string;
  database: string;
  version?: string;
  timestamp?: string;
}

export interface CloudStatusResponse {
  instances: CloudInstance[];
  buckets: S3BucketInfo[];
  region: string;
  cloudWatchSeries?: CloudWatchSeriesPoint[];
  source?: 'aws' | 'demo';
  configured?: boolean;
  awsConnected?: boolean;
  statusMessage?: string;
}

export interface AuthSetupStatusResponse {
  needsSetup: boolean;
}

export interface BackendAuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  lastLoginAt?: string | null;
}

export interface AuthLoginResponse {
  token: string;
  user: BackendAuthUser;
}

export interface LiveMonitoringResponse {
  host: {
    cpuPct: number;
    memoryPct: number;
    diskPct: number;
    netSentMbps: number;
    netRecvMbps: number;
    uptimeSeconds: number;
  };
  devices: NetworkDevice[];
  timestamp: string;
}

export const monitoringService = {
  async checkHealth(baseUrl?: string): Promise<ApiResponse<HealthResponse>> {
    return apiRequest<HealthResponse>('/api/health', { method: 'GET' }, baseUrl);
  },

  async getAuthSetupStatus(
    baseUrl?: string,
  ): Promise<ApiResponse<AuthSetupStatusResponse>> {
    return apiRequest<AuthSetupStatusResponse>(
      '/api/auth/setup-status',
      { method: 'GET' },
      baseUrl,
    );
  },

  async setupAdmin(
    payload: { name?: string; email: string; password: string },
    baseUrl?: string,
  ): Promise<ApiResponse<AuthLoginResponse>> {
    return apiRequest<AuthLoginResponse>(
      '/api/auth/setup-admin',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async registerUser(
    payload: { name: string; email: string; password: string; role?: string },
    baseUrl?: string,
  ): Promise<ApiResponse<AuthLoginResponse>> {
    return apiRequest<AuthLoginResponse>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async updateProfile(
    payload: { name?: string; currentPassword?: string; newPassword?: string },
    baseUrl?: string,
  ): Promise<ApiResponse<{ user: BackendAuthUser }>> {
    return apiRequest<{ user: BackendAuthUser }>(
      '/api/auth/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async login(
    email: string,
    password: string,
    baseUrl?: string,
  ): Promise<ApiResponse<AuthLoginResponse>> {
    return apiRequest<AuthLoginResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      baseUrl,
    );
  },

  async logout(baseUrl?: string): Promise<ApiResponse<{ loggedOut: boolean }>> {
    return apiRequest<{ loggedOut: boolean }>(
      '/api/auth/logout',
      { method: 'POST' },
      baseUrl,
    );
  },

  async fetchMetrics(
    range: TimeRange = '24H',
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkMetricPoint[]>> {
    return apiRequest<NetworkMetricPoint[]>(
      `/api/metrics?range=${encodeURIComponent(range)}`,
      { method: 'GET' },
      baseUrl,
    );
  },

  async fetchLiveMonitoring(
    baseUrl?: string,
  ): Promise<ApiResponse<LiveMonitoringResponse>> {
    return apiRequest<LiveMonitoringResponse>(
      '/api/monitoring/live',
      { method: 'GET' },
      baseUrl,
    );
  },

  async triggerMonitoringPoll(
    baseUrl?: string,
  ): Promise<ApiResponse<{ polled: number; timestamp: string }>> {
    return apiRequest<{ polled: number; timestamp: string }>(
      '/api/monitoring/poll',
      { method: 'POST' },
      baseUrl,
    );
  },

  async fetchAlerts(baseUrl?: string): Promise<ApiResponse<NetworkAlert[]>> {
    return apiRequest<NetworkAlert[]>('/api/alerts', { method: 'GET' }, baseUrl);
  },

  async acknowledgeAlert(
    alertId: string,
    acknowledgedBy: string,
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkAlert>> {
    return apiRequest<NetworkAlert>(
      `/api/alerts/${encodeURIComponent(alertId)}/acknowledge`,
      {
        method: 'PATCH',
        body: JSON.stringify({ acknowledgedBy }),
      },
      baseUrl,
    );
  },

  async resolveAlert(
    alertId: string,
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkAlert>> {
    return apiRequest<NetworkAlert>(
      `/api/alerts/${encodeURIComponent(alertId)}/resolve`,
      { method: 'PATCH' },
      baseUrl,
    );
  },

  async fetchCloudStatus(baseUrl?: string): Promise<ApiResponse<CloudStatusResponse>> {
    return apiRequest<CloudStatusResponse>(
      '/api/cloud/status',
      { method: 'GET' },
      baseUrl,
    );
  },

  async fetchSettings(
    baseUrl?: string,
  ): Promise<ApiResponse<Partial<SystemSettings>>> {
    return apiRequest<Partial<SystemSettings>>(
      '/api/settings',
      { method: 'GET' },
      baseUrl,
    );
  },

  async saveSettings(
    settings: Partial<SystemSettings>,
    baseUrl?: string,
  ): Promise<ApiResponse<Partial<SystemSettings>>> {
    return apiRequest<Partial<SystemSettings>>(
      '/api/settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      },
      baseUrl,
    );
  },

  async fetchAuditLogs(baseUrl?: string): Promise<ApiResponse<AuditLogEntry[]>> {
    return apiRequest<AuditLogEntry[]>(
      '/api/security/audit-logs',
      { method: 'GET' },
      baseUrl,
    );
  },

  async fetchIncidents(baseUrl?: string): Promise<ApiResponse<NetworkIncident[]>> {
    return apiRequest<NetworkIncident[]>(
      '/api/incidents',
      { method: 'GET' },
      baseUrl,
    );
  },

  async createIncident(
    payload: { alertId: string; summary: string; rootCause?: string },
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkIncident>> {
    return apiRequest<NetworkIncident>(
      '/api/incidents',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async updateIncident(
    id: string,
    payload: {
      summary?: string;
      rootCause?: string;
      status?: 'Investigating' | 'Mitigated' | 'Resolved';
    },
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkIncident>> {
    return apiRequest<NetworkIncident>(
      `/api/incidents/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async fetchMonitoringHistory(
    deviceId?: string,
    baseUrl?: string,
  ): Promise<ApiResponse<MonitoringHistoryEntry[]>> {
    const query = deviceId ? `?deviceId=${encodeURIComponent(deviceId)}` : '';
    return apiRequest<MonitoringHistoryEntry[]>(
      `/api/monitoring/history${query}`,
      { method: 'GET' },
      baseUrl,
    );
  },
};
