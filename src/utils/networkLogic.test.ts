import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvContent,
  calculateFleetKpis,
  evaluateDeviceHealth,
  filterAlerts,
  filterAndSortDevices,
  validateDeviceForm,
  validateLoginForm,
} from './networkLogic';
import type { NetworkAlert, NetworkDevice } from '../types/network';

const sampleDevices: NetworkDevice[] = [
  {
    id: 'dev-1',
    name: 'core-rtr-01',
    ipAddress: '10.10.0.1',
    macAddress: '00:1A:2B:3C:4D:01',
    category: 'Router',
    status: 'Online',
    location: 'DC-East Rack A1',
    vendor: 'Cisco',
    osVersion: 'IOS-XE 17.9',
    latencyMs: 8.4,
    packetLossPct: 0.0,
    uptimePct: 99.99,
    cpuPct: 32,
    memoryPct: 48,
    bandwidthMbps: 4200,
    snmpEnabled: true,
    icmpEnabled: true,
    lastCheckedAt: '2026-12-11T20:40:00Z',
  },
  {
    id: 'dev-2',
    name: 'edge-sw-04',
    ipAddress: '10.10.2.14',
    macAddress: '00:1A:2B:3C:4D:02',
    category: 'Switch',
    status: 'Degraded',
    location: 'DC-West Rack B3',
    vendor: 'Arista',
    osVersion: 'EOS 4.30',
    latencyMs: 64.2,
    packetLossPct: 1.8,
    uptimePct: 99.2,
    cpuPct: 76,
    memoryPct: 68,
    bandwidthMbps: 2950,
    snmpEnabled: true,
    icmpEnabled: true,
    lastCheckedAt: '2026-12-11T20:40:00Z',
  },
  {
    id: 'dev-3',
    name: 'app-srv-09',
    ipAddress: '10.10.8.22',
    macAddress: '00:1A:2B:3C:4D:03',
    category: 'Server',
    status: 'Offline',
    location: 'DC-East Rack C2',
    vendor: 'Dell PowerEdge',
    osVersion: 'Ubuntu 24.04 LTS',
    latencyMs: 0,
    packetLossPct: 100,
    uptimePct: 94.5,
    cpuPct: 0,
    memoryPct: 0,
    bandwidthMbps: 0,
    snmpEnabled: false,
    icmpEnabled: true,
    lastCheckedAt: '2026-12-11T20:38:00Z',
  },
];

const sampleAlerts: NetworkAlert[] = [
  {
    id: 'al-1',
    title: 'Host unreachable via ICMP',
    description: 'app-srv-09 stopped responding to ICMP echo probes.',
    severity: 'Critical',
    category: 'Downtime',
    deviceId: 'dev-3',
    deviceName: 'app-srv-09',
    metricValue: '100% loss',
    thresholdValue: '> 5%',
    status: 'Open',
    createdAt: '2026-12-11T20:38:00Z',
  },
  {
    id: 'al-2',
    title: 'Elevated switch latency',
    description: 'RTT exceeded warning threshold on uplink.',
    severity: 'Warning',
    category: 'Latency',
    deviceId: 'dev-2',
    deviceName: 'edge-sw-04',
    metricValue: '64.2 ms',
    thresholdValue: '> 50 ms',
    status: 'Acknowledged',
    createdAt: '2026-12-11T20:30:00Z',
  },
];

test('calculateFleetKpis computes counts, active latency, and averages accurately', () => {
  const kpis = calculateFleetKpis(sampleDevices);
  assert.equal(kpis.totalDevices, 3);
  assert.equal(kpis.onlineDevices, 1);
  assert.equal(kpis.degradedDevices, 1);
  assert.equal(kpis.offlineDevices, 1);
  // Active latency averages dev-1 (8.4) and dev-2 (64.2), ignoring offline dev-3 (0)
  assert.equal(kpis.avgLatencyMs, 36.3);
  assert.equal(kpis.networkUptimePct, 97.9);
  assert.equal(kpis.avgPacketLossPct, 33.93);
});

test('validateDeviceForm rejects invalid IP, empty name, and disabled probes', () => {
  const errors = validateDeviceForm({
    name: '',
    ipAddress: '999.10.1.1',
    macAddress: 'invalid-mac',
    category: 'Router',
    status: 'Online',
    location: '',
    vendor: '',
    osVersion: '1.0',
    snmpEnabled: false,
    icmpEnabled: false,
  });

  assert.ok(errors.name);
  assert.ok(errors.ipAddress);
  assert.ok(errors.macAddress);
  assert.ok(errors.location);
  assert.ok(errors.vendor);
  assert.ok(errors.protocol);

  const validErrors = validateDeviceForm({
    name: 'core-edge-02',
    ipAddress: '10.20.4.9',
    macAddress: 'AA:BB:CC:DD:EE:FF',
    category: 'Router',
    status: 'Online',
    location: 'AWS us-east-1',
    vendor: 'Cisco',
    osVersion: 'IOS-XE 17.9',
    snmpEnabled: true,
    icmpEnabled: true,
  });
  assert.deepEqual(validErrors, {});
});

test('validateLoginForm validates email and password length', () => {
  const bad = validateLoginForm('not-an-email', '123');
  assert.ok(bad.email);
  assert.ok(bad.password);

  const good = validateLoginForm('admin@cloudnet.io', 'Str0ngPass!');
  assert.deepEqual(good, {});
});

test('filterAndSortDevices filters by category/status/search and sorts numerically', () => {
  const onlyRouters = filterAndSortDevices(sampleDevices, {
    search: '',
    category: 'Router',
    status: 'All',
    sortKey: 'name',
    sortDir: 'asc',
  });
  assert.equal(onlyRouters.length, 1);
  assert.equal(onlyRouters[0].id, 'dev-1');

  const sortedByLatencyDesc = filterAndSortDevices(sampleDevices, {
    search: '',
    category: 'All',
    status: 'All',
    sortKey: 'latencyMs',
    sortDir: 'desc',
  });
  assert.deepEqual(
    sortedByLatencyDesc.map((d) => d.id),
    ['dev-2', 'dev-1', 'dev-3'],
  );
});

test('filterAlerts and evaluateDeviceHealth enforce threshold and status rules', () => {
  const criticalOpen = filterAlerts(sampleAlerts, 'Critical', 'Open', 'unreachable');
  assert.equal(criticalOpen.length, 1);
  assert.equal(criticalOpen[0].id, 'al-1');

  const settings = {
    latencyWarningMs: 50,
    latencyCriticalMs: 120,
    packetLossWarningPct: 1,
    packetLossCriticalPct: 5,
  };
  assert.equal(evaluateDeviceHealth(sampleDevices[0], settings), 'Healthy');
  assert.equal(evaluateDeviceHealth(sampleDevices[1], settings), 'Warning');
  assert.equal(evaluateDeviceHealth(sampleDevices[2], settings), 'Critical');
});

test('buildCsvContent escapes commas and quotes safely', () => {
  const csv = buildCsvContent(
    ['Device', 'Location', 'Latency'],
    [['core-01', 'Rack A, Floor 2', 12.4], ['edge-"west"', 'AWS', 24]],
  );
  assert.equal(
    csv,
    'Device,Location,Latency\ncore-01,"Rack A, Floor 2",12.4\n"edge-""west""",AWS,24',
  );
});
