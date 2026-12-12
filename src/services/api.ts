import type { ApiConnectionStatus } from '../types/network';

export interface ApiResponse<T> {
  ok: boolean;
  data?: T;
  error?: string;
  status: number;
  connectionStatus: ApiConnectionStatus;
}

const DEFAULT_BASE_URL =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL ||
  'http://localhost:5000';

// Keep JWT solely in memory to avoid exposing session tokens in localStorage/sessionStorage.
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token && token.trim() ? token.trim() : null;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function hasAuthToken(): boolean {
  return authToken !== null;
}

export function getApiBaseUrl(): string {
  try {
    const saved = localStorage.getItem('cloudnet_api_base_url');
    if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_BASE_URL.replace(/\/+$/, '');
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  baseUrlOverride?: string,
): Promise<ApiResponse<T>> {
  const baseUrl = (baseUrlOverride ?? getApiBaseUrl()).replace(/\/+$/, '');
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (authToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      let message = `HTTP ${response.status} ${response.statusText}`;
      try {
        const body = (await response.json()) as { error?: string; message?: string };
        if (body.error || body.message) {
          message = body.error || body.message || message;
        }
      } catch {
        // Non-JSON error body
      }
      return {
        ok: false,
        error: message,
        status: response.status,
        connectionStatus: 'connected',
      };
    }

    const data = (await response.json()) as T;
    return {
      ok: true,
      data,
      status: response.status,
      connectionStatus: 'connected',
    };
  } catch (err) {
    clearTimeout(timeout);
    const reason =
      err instanceof Error && err.name === 'AbortError'
        ? 'Flask API request timed out after 3.5s.'
        : err instanceof Error
          ? err.message
          : 'Unable to reach Python Flask backend.';

    return {
      ok: false,
      error: reason,
      status: 0,
      connectionStatus: 'unreachable',
    };
  }
}
