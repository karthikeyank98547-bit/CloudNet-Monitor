import { apiRequest, type ApiResponse } from './api';
import type {
  CloudInstance,
  NetworkAlert,
  NetworkMetricPoint,
  S3BucketInfo,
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
}

export const monitoringService = {
  async checkHealth(baseUrl?: string): Promise<ApiResponse<HealthResponse>> {
    return apiRequest<HealthResponse>('/api/health', { method: 'GET' }, baseUrl);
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

  async fetchCloudStatus(baseUrl?: string): Promise<ApiResponse<CloudStatusResponse>> {
    return apiRequest<CloudStatusResponse>(
      '/api/cloud/status',
      { method: 'GET' },
      baseUrl,
    );
  },
};
