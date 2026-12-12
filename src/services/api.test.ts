import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Activity } from 'lucide-react';
import { apiRequest, getAuthToken, hasAuthToken, setAuthToken } from './api';
import { monitoringService } from './monitoringService';
import { MetricCard } from '../components/MetricCard';
import { AlertPanel } from '../components/AlertPanel';
import { CloudMetrics } from '../components/CloudMetrics';
import { Login } from '../pages/Login';
import {
  INITIAL_ALERTS,
  INITIAL_CLOUD_INSTANCES,
  INITIAL_S3_BUCKETS,
} from '../data/demoData';

test('JWT token store stays in memory and attaches Authorization header', async () => {
  setAuthToken(null);
  assert.equal(hasAuthToken(), false);
  assert.equal(getAuthToken(), null);

  let capturedAuth = '';
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const hdrs = (init?.headers ?? {}) as Record<string, string>;
    capturedAuth = hdrs.Authorization ?? '';
    return new Response(
      JSON.stringify({ status: 'ok', database: 'connected' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    setAuthToken('jwt-sample-token-123');
    assert.equal(hasAuthToken(), true);

    const res = await apiRequest<{ status: string }>(
      '/api/health',
      { method: 'GET' },
      'http://localhost:5000',
    );
    assert.equal(res.ok, true);
    assert.equal(res.connectionStatus, 'connected');
    assert.equal(capturedAuth, 'Bearer jwt-sample-token-123');
  } finally {
    setAuthToken(null);
    globalThis.fetch = originalFetch;
  }
});

test('monitoringService handles registerUser, incidents, and unreachable fallback cleanly', async () => {
  const originalFetch = globalThis.fetch;
  const calls: Array<{ url: string; method: string; body?: string }> = [];

  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const urlStr = String(url);
    calls.push({
      url: urlStr,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? init.body : undefined,
    });

    if (urlStr.endsWith('/api/auth/register')) {
      return new Response(
        JSON.stringify({
          token: 'new-operator-jwt',
          user: {
            id: 'usr-2',
            name: 'Alex Rivera',
            email: 'alex@cloudnet-noc.io',
            role: 'SOC Analyst',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (urlStr.endsWith('/api/incidents')) {
      return new Response(
        JSON.stringify([
          {
            id: 'inc-701',
            alertId: 'alt-501',
            alertTitle: 'Storage host unreachable',
            deviceName: 'backup-nas-sfo-02',
            severity: 'Critical',
            summary: 'Investigating rack PDU',
            rootCause: 'Pending check',
            status: 'Investigating',
            createdAt: '2026-12-11T20:00:00Z',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    throw new Error('Connection refused');
  }) as typeof fetch;

  try {
    const regRes = await monitoringService.registerUser(
      {
        name: 'Alex Rivera',
        email: 'alex@cloudnet-noc.io',
        password: 'SecurePassword123!',
        role: 'SOC Analyst',
      },
      'http://localhost:5000',
    );
    assert.equal(regRes.ok, true);
    assert.equal(regRes.data?.user.email, 'alex@cloudnet-noc.io');

    const incRes = await monitoringService.fetchIncidents('http://localhost:5000');
    assert.equal(incRes.ok, true);
    assert.equal(incRes.data?.[0]?.id, 'inc-701');

    const offlineRes = await monitoringService.checkHealth('http://localhost:5000');
    assert.equal(offlineRes.ok, false);
    assert.equal(offlineRes.connectionStatus, 'unreachable');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('UI components and Login registration view render clean semantic markup', () => {
  const cardHtml = renderToStaticMarkup(
    React.createElement(MetricCard, {
      title: 'Online Devices',
      value: 10,
      statusLabel: '83% healthy',
      tone: 'emerald',
      icon: Activity,
      trendData: [{ v: 8 }, { v: 10 }],
      subtitle: 'ICMP active',
    }),
  );
  assert.match(cardHtml, /Online Devices/);
  assert.match(cardHtml, /83% healthy/);

  const alertHtml = renderToStaticMarkup(
    React.createElement(AlertPanel, {
      alerts: INITIAL_ALERTS,
      onAcknowledge: () => {},
    }),
  );
  assert.match(alertHtml, /Recent Alerts/);
  assert.match(alertHtml, /backup-nas-sfo-02/);

  const cloudHtml = renderToStaticMarkup(
    React.createElement(CloudMetrics, {
      instances: INITIAL_CLOUD_INSTANCES,
      buckets: INITIAL_S3_BUCKETS,
    }),
  );
  assert.match(cloudHtml, /AWS Cloud Infrastructure/);
  assert.match(cloudHtml, /EC2 CPU Utilization/);

  const loginHtml = renderToStaticMarkup(
    React.createElement(Login, {
      onLoginSuccess: () => {},
    }),
  );
  assert.match(loginHtml, /Sign in to Operations Console/);
  assert.match(loginHtml, /Register Account/);
  assert.match(loginHtml, /Enter Demo Workspace/);
});
