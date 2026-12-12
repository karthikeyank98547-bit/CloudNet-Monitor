import type {
  AlertResolutionStatus,
  AlertSeverity,
  DeviceCategory,
  DeviceFormInput,
  DeviceStatus,
  FleetKpis,
  NetworkAlert,
  NetworkDevice,
  SystemSettings,
} from '../types/network';

export type DeviceSortKey =
  | 'name'
  | 'ipAddress'
  | 'category'
  | 'status'
  | 'latencyMs'
  | 'packetLossPct'
  | 'uptimePct';

export type SortDirection = 'asc' | 'desc';

export interface DeviceFilterOptions {
  search: string;
  category: DeviceCategory | 'All';
  status: DeviceStatus | 'All';
  sortKey: DeviceSortKey;
  sortDir: SortDirection;
}

export interface ValidationErrors {
  [field: string]: string;
}

const IPV4_REGEX =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const HOSTNAME_REGEX =
  /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z]{2,}$/;
const MAC_REGEX = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidIpOrHost(value: string): boolean {
  const trimmed = value.trim();
  return IPV4_REGEX.test(trimmed) || HOSTNAME_REGEX.test(trimmed);
}

export function validateDeviceForm(input: DeviceFormInput): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!input.name.trim()) {
    errors.name = 'Device hostname is required.';
  } else if (input.name.trim().length < 3) {
    errors.name = 'Hostname must be at least 3 characters.';
  }

  if (!input.ipAddress.trim()) {
    errors.ipAddress = 'IP address or FQDN is required.';
  } else if (!isValidIpOrHost(input.ipAddress)) {
    errors.ipAddress = 'Enter a valid IPv4 address (e.g. 10.20.4.12) or FQDN.';
  }

  if (input.macAddress.trim() && !MAC_REGEX.test(input.macAddress.trim())) {
    errors.macAddress = 'MAC address must follow AA:BB:CC:DD:EE:FF format.';
  }

  if (!input.location.trim()) {
    errors.location = 'Site or rack location is required.';
  }

  if (!input.vendor.trim()) {
    errors.vendor = 'Hardware or cloud vendor is required.';
  }

  if (!input.snmpEnabled && !input.icmpEnabled) {
    errors.protocol = 'Enable at least one telemetry probe (ICMP or SNMP).';
  }

  return errors;
}

export function validateLoginForm(email: string, password: string): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!email.trim()) {
    errors.email = 'Administrator email is required.';
  } else if (!EMAIL_REGEX.test(email.trim())) {
    errors.email = 'Enter a valid corporate email address.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  return errors;
}

export function calculateFleetKpis(devices: NetworkDevice[]): FleetKpis {
  const totalDevices = devices.length;
  if (totalDevices === 0) {
    return {
      totalDevices: 0,
      onlineDevices: 0,
      degradedDevices: 0,
      offlineDevices: 0,
      networkUptimePct: 0,
      avgLatencyMs: 0,
      avgPacketLossPct: 0,
    };
  }

  let onlineDevices = 0;
  let degradedDevices = 0;
  let offlineDevices = 0;
  let latencySum = 0;
  let activeLatencyCount = 0;
  let lossSum = 0;
  let uptimeSum = 0;

  for (const d of devices) {
    if (d.status === 'Online') onlineDevices += 1;
    else if (d.status === 'Degraded') degradedDevices += 1;
    else offlineDevices += 1;

    if (d.status !== 'Offline') {
      latencySum += d.latencyMs;
      activeLatencyCount += 1;
    }
    lossSum += d.packetLossPct;
    uptimeSum += d.uptimePct;
  }

  return {
    totalDevices,
    onlineDevices,
    degradedDevices,
    offlineDevices,
    networkUptimePct: Number((uptimeSum / totalDevices).toFixed(2)),
    avgLatencyMs:
      activeLatencyCount > 0 ? Number((latencySum / activeLatencyCount).toFixed(1)) : 0,
    avgPacketLossPct: Number((lossSum / totalDevices).toFixed(2)),
  };
}

export function filterAndSortDevices(
  devices: NetworkDevice[],
  options: DeviceFilterOptions,
): NetworkDevice[] {
  const query = options.search.trim().toLowerCase();

  const filtered = devices.filter((device) => {
    if (options.category !== 'All' && device.category !== options.category) {
      return false;
    }
    if (options.status !== 'All' && device.status !== options.status) {
      return false;
    }
    if (!query) return true;
    return (
      device.name.toLowerCase().includes(query) ||
      device.ipAddress.toLowerCase().includes(query) ||
      device.location.toLowerCase().includes(query) ||
      device.vendor.toLowerCase().includes(query) ||
      device.category.toLowerCase().includes(query)
    );
  });

  const dir = options.sortDir === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    const key = options.sortKey;
    if (key === 'latencyMs' || key === 'packetLossPct' || key === 'uptimePct') {
      return (a[key] - b[key]) * dir;
    }
    return a[key].localeCompare(b[key]) * dir;
  });
}

export function filterAlerts(
  alerts: NetworkAlert[],
  severity: AlertSeverity | 'All',
  status: AlertResolutionStatus | 'All',
  search: string,
): NetworkAlert[] {
  const q = search.trim().toLowerCase();
  return alerts.filter((alert) => {
    if (severity !== 'All' && alert.severity !== severity) return false;
    if (status !== 'All' && alert.status !== status) return false;
    if (!q) return true;
    return (
      alert.title.toLowerCase().includes(q) ||
      alert.deviceName.toLowerCase().includes(q) ||
      alert.description.toLowerCase().includes(q) ||
      alert.category.toLowerCase().includes(q)
    );
  });
}

export function evaluateDeviceHealth(
  device: Pick<NetworkDevice, 'status' | 'latencyMs' | 'packetLossPct'>,
  settings: Pick<
    SystemSettings,
    'latencyWarningMs' | 'latencyCriticalMs' | 'packetLossWarningPct' | 'packetLossCriticalPct'
  >,
): 'Healthy' | 'Warning' | 'Critical' {
  if (
    device.status === 'Offline' ||
    device.latencyMs >= settings.latencyCriticalMs ||
    device.packetLossPct >= settings.packetLossCriticalPct
  ) {
    return 'Critical';
  }
  if (
    device.status === 'Degraded' ||
    device.latencyMs >= settings.latencyWarningMs ||
    device.packetLossPct >= settings.packetLossWarningPct
  ) {
    return 'Warning';
  }
  return 'Healthy';
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function buildCsvContent(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.setAttribute('download', filename);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
