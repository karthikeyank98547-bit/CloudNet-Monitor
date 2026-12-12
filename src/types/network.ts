export type NavPageId =
  | 'dashboard'
  | 'devices'
  | 'monitoring'
  | 'topology'
  | 'analytics'
  | 'cloud'
  | 'alerts'
  | 'security'
  | 'reports'
  | 'settings';

export type DeviceCategory =
  | 'Router'
  | 'Switch'
  | 'Server'
  | 'Workstation'
  | 'Virtual Machine'
  | 'Other';

export type DeviceStatus = 'Online' | 'Degraded' | 'Offline';

export type TimeRange = '1H' | '24H' | '7D' | '30D';

export type AlertSeverity = 'Critical' | 'Warning' | 'Info';
export type AlertResolutionStatus = 'Open' | 'Acknowledged' | 'Resolved';

export interface NetworkDevice {
  id: string;
  name: string;
  ipAddress: string;
  macAddress: string;
  category: DeviceCategory;
  status: DeviceStatus;
  location: string;
  vendor: string;
  osVersion: string;
  latencyMs: number;
  packetLossPct: number;
  uptimePct: number;
  cpuPct: number;
  memoryPct: number;
  bandwidthMbps: number;
  snmpEnabled: boolean;
  icmpEnabled: boolean;
  lastCheckedAt: string;
}

export interface DeviceFormInput {
  name: string;
  ipAddress: string;
  macAddress: string;
  category: DeviceCategory;
  status: DeviceStatus;
  location: string;
  vendor: string;
  osVersion: string;
  snmpEnabled: boolean;
  icmpEnabled: boolean;
}

export interface NetworkMetricPoint {
  timestamp: string;
  uploadMbps: number;
  downloadMbps: number;
  latencyMs: number;
  packetLossPct: number;
  availabilityPct: number;
}

export interface InterfaceStat {
  id: string;
  deviceId: string;
  deviceName: string;
  interfaceName: string;
  linkSpeedGbps: number;
  rxMbps: number;
  txMbps: number;
  utilizationPct: number;
  errorsPerMin: number;
  status: 'Up' | 'Congested' | 'Down';
}

export interface TopologyNode {
  id: string;
  deviceId: string;
  label: string;
  ipAddress: string;
  category: DeviceCategory | 'Cloud Gateway';
  status: DeviceStatus;
  layer: 'Core' | 'Distribution' | 'Compute' | 'Edge';
  x: number;
  y: number;
  latencyMs: number;
  packetLossPct: number;
  bandwidthMbps: number;
  location: string;
}

export interface TopologyEdge {
  id: string;
  source: string;
  target: string;
  linkType: '10GbE Fiber' | '1GbE Copper' | 'AWS Direct Connect' | 'IPsec VPN';
  utilizationPct: number;
  status: 'Nominal' | 'Degraded' | 'Down';
}

export interface CloudInstance {
  id: string;
  instanceId: string;
  name: string;
  instanceType: string;
  region: string;
  availabilityZone: string;
  state: 'running' | 'stopped' | 'degraded';
  privateIp: string;
  cpuPct: number;
  memoryPct: number;
  storageUsedGb: number;
  storageTotalGb: number;
  networkInMbps: number;
  networkOutMbps: number;
  uptimeHours: number;
}

export interface S3BucketInfo {
  id: string;
  name: string;
  region: string;
  storageClass: string;
  objectCount: number;
  sizeGb: number;
  encryption: 'SSE-S3' | 'SSE-KMS';
  publicAccessBlocked: boolean;
  lastSyncedAt: string;
}

export interface CloudWatchSeriesPoint {
  time: string;
  ec2CpuAvg: number;
  ec2MemoryAvg: number;
  ebsReadOps: number;
  s3Requests: number;
}

export interface NetworkAlert {
  id: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  category: 'Downtime' | 'Latency' | 'Packet Loss' | 'Cloud Threshold' | 'Security';
  deviceId: string;
  deviceName: string;
  metricValue: string;
  thresholdValue: string;
  status: AlertResolutionStatus;
  createdAt: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export interface SecurityRole {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  permissions: string[];
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  sourceIp: string;
  outcome: 'Success' | 'Blocked' | 'Warning';
  timestamp: string;
}

export interface LoginHistoryEntry {
  id: string;
  email: string;
  location: string;
  sourceIp: string;
  userAgent: string;
  status: 'Authenticated' | 'Failed Attempt' | 'MFA Verified';
  timestamp: string;
}

export interface FirewallPolicy {
  id: string;
  ruleName: string;
  direction: 'Inbound' | 'Outbound';
  protocol: string;
  portRange: string;
  cidr: string;
  action: 'Allow' | 'Deny';
  hits24h: number;
}

export type ReportType =
  | 'daily_network'
  | 'weekly_performance'
  | 'monthly_executive'
  | 'device_availability'
  | 'bandwidth_utilization'
  | 'cloud_resources'
  | 'alert_history';

export interface SystemSettings {
  monitoringIntervalSec: 2 | 5 | 10 | 30 | 60;
  latencyWarningMs: number;
  latencyCriticalMs: number;
  packetLossWarningPct: number;
  packetLossCriticalPct: number;
  bandwidthWarningPct: number;
  cloudCpuCriticalPct: number;
  emailAlertsEnabled: boolean;
  slackWebhookEnabled: boolean;
  digestFrequency: 'Realtime' | 'Hourly' | 'Daily';
  apiBaseUrl: string;
  useDemoFallback: boolean;
  awsRegion: string;
  cloudWatchNamespace: string;
  s3TelemetryBucket: string;
  iamRoleArn: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'Network Administrator' | 'Cloud Architect' | 'SOC Analyst';
  avatarUrl: string;
  lastLoginAt: string;
}

export type ApiConnectionStatus = 'demo' | 'connected' | 'unreachable' | 'checking';

export interface FleetKpis {
  totalDevices: number;
  onlineDevices: number;
  degradedDevices: number;
  offlineDevices: number;
  networkUptimePct: number;
  avgLatencyMs: number;
  avgPacketLossPct: number;
}

export interface NetworkIncident {
  id: string;
  alertId: string;
  alertTitle: string;
  deviceName: string;
  severity: AlertSeverity;
  summary: string;
  rootCause: string;
  assignedToId?: string | null;
  assignedTo?: string | null;
  status: 'Investigating' | 'Mitigated' | 'Resolved';
  createdAt: string;
  resolvedAt?: string | null;
}

export interface MonitoringHistoryEntry {
  id: number;
  deviceId: string;
  probeType: string;
  reachable: boolean;
  status: DeviceStatus;
  latencyMs: number;
  packetLossPct: number;
  dataSource: 'actual' | 'demo';
  details: string;
  checkedAt: string;
}

