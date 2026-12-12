import { apiRequest, type ApiResponse } from './api';
import type { DeviceFormInput, NetworkDevice } from '../types/network';

export const deviceService = {
  async listDevices(baseUrl?: string): Promise<ApiResponse<NetworkDevice[]>> {
    return apiRequest<NetworkDevice[]>('/api/devices', { method: 'GET' }, baseUrl);
  },

  async createDevice(
    payload: DeviceFormInput,
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkDevice>> {
    return apiRequest<NetworkDevice>(
      '/api/devices',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async updateDevice(
    id: string,
    payload: Partial<DeviceFormInput>,
    baseUrl?: string,
  ): Promise<ApiResponse<NetworkDevice>> {
    return apiRequest<NetworkDevice>(
      `/api/devices/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      baseUrl,
    );
  },

  async deleteDevice(
    id: string,
    baseUrl?: string,
  ): Promise<ApiResponse<{ deleted: boolean }>> {
    return apiRequest<{ deleted: boolean }>(
      `/api/devices/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      baseUrl,
    );
  },
};
