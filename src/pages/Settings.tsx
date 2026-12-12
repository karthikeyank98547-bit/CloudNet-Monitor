import React, { useEffect, useState } from 'react';
import { Check, Database, RefreshCw, Save, Server } from 'lucide-react';
import type { ApiConnectionStatus, SystemSettings } from '../types/network';
import type { ThemeMode } from '../hooks/useTheme';
import { monitoringService } from '../services/monitoringService';

interface SettingsProps {
  settings: SystemSettings;
  onSaveSettings: (next: SystemSettings) => void;
  theme: ThemeMode;
  onSetTheme: (t: ThemeMode) => void;
  apiStatus: ApiConnectionStatus;
  onApiStatusChange: (status: ApiConnectionStatus) => void;
}

const POSTGRES_TABLES = [
  {
    name: 'users',
    columns: 'id UUID PK, email VARCHAR UNIQUE, password_hash TEXT, role VARCHAR, created_at TIMESTAMPTZ',
  },
  {
    name: 'devices',
    columns: 'id UUID PK, hostname VARCHAR, ip_address INET, mac_address MACADDR, category VARCHAR, status VARCHAR, updated_at TIMESTAMPTZ',
  },
  {
    name: 'network_metrics',
    columns: 'id BIGSERIAL PK, device_id UUID FK->devices.id, latency_ms NUMERIC, packet_loss_pct NUMERIC, rx_mbps NUMERIC, tx_mbps NUMERIC, recorded_at TIMESTAMPTZ',
  },
  {
    name: 'cloud_metrics',
    columns: 'id BIGSERIAL PK, instance_id VARCHAR, region VARCHAR, cpu_pct NUMERIC, memory_pct NUMERIC, storage_used_gb NUMERIC, recorded_at TIMESTAMPTZ',
  },
  {
    name: 'alerts',
    columns: 'id UUID PK, device_id UUID FK->devices.id, severity VARCHAR, metric_value VARCHAR, status VARCHAR, acknowledged_by UUID FK->users.id, created_at TIMESTAMPTZ',
  },
  {
    name: 'incidents',
    columns: 'id UUID PK, alert_id UUID FK->alerts.id, summary TEXT, root_cause TEXT, resolved_at TIMESTAMPTZ',
  },
  {
    name: 'audit_logs',
    columns: 'id BIGSERIAL PK, user_id UUID FK->users.id, action VARCHAR, target VARCHAR, source_ip INET, created_at TIMESTAMPTZ',
  },
  {
    name: 'system_settings',
    columns: 'id INTEGER PK, monitoring_interval_sec INT, latency_warning_ms INT, latency_critical_ms INT, updated_at TIMESTAMPTZ',
  },
];

export const Settings: React.FC<SettingsProps> = ({
  settings,
  onSaveSettings,
  theme,
  onSetTheme,
  apiStatus,
  onApiStatusChange,
}) => {
  const [draft, setDraft] = useState<SystemSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [healthResult, setHealthResult] = useState<string | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('cloudnet_api_base_url', draft.apiBaseUrl);
    } catch {
      // Ignore storage access errors
    }
    onSaveSettings(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleTestBackend = async () => {
    setCheckingHealth(true);
    setHealthResult(null);
    onApiStatusChange('checking');
    const res = await monitoringService.checkHealth(draft.apiBaseUrl);
    setCheckingHealth(false);
    if (res.ok && res.data) {
      onApiStatusChange('connected');
      setHealthResult(`Connected: ${res.data.status} · Database: ${res.data.database}`);
    } else {
      onApiStatusChange('unreachable');
      setHealthResult(
        `Backend unreachable (${res.error ?? 'Connection refused'}). Demonstration data remains active.`,
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          System Settings & Backend Integration
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Configure polling intervals, alert thresholds, notifications, theme, and Flask REST API integration
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Monitoring & Thresholds */}
          <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Polling Intervals & Alert Thresholds
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  Monitoring Interval (Seconds)
                </span>
                <select
                  value={draft.monitoringIntervalSec}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      monitoringIntervalSec: Number(e.target.value) as 2 | 5 | 10 | 30 | 60,
                    })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                >
                  {[2, 5, 10, 30, 60].map((v) => (
                    <option key={v} value={v}>
                      Every {v} seconds
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  Interface Theme
                </span>
                <select
                  value={theme}
                  onChange={(e) => onSetTheme(e.target.value as ThemeMode)}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                >
                  <option value="dark">Deep Navy NOC (Dark Default)</option>
                  <option value="light">Operations Daylight (Light)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  Latency Warning (ms)
                </span>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={draft.latencyWarningMs}
                  onChange={(e) =>
                    setDraft({ ...draft, latencyWarningMs: Number(e.target.value) })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  Latency Critical (ms)
                </span>
                <input
                  type="number"
                  min={10}
                  max={2000}
                  value={draft.latencyCriticalMs}
                  onChange={(e) =>
                    setDraft({ ...draft, latencyCriticalMs: Number(e.target.value) })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  Packet Loss Warning (%)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={50}
                  value={draft.packetLossWarningPct}
                  onChange={(e) =>
                    setDraft({ ...draft, packetLossWarningPct: Number(e.target.value) })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                  Bandwidth Alert Threshold (%)
                </span>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={draft.bandwidthWarningPct}
                  onChange={(e) =>
                    setDraft({ ...draft, bandwidthWarningPct: Number(e.target.value) })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          </div>

          {/* Notifications & AWS Non-Secret Settings */}
          <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Notifications & AWS CloudWatch Scope
            </h3>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 cursor-pointer">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    Email Incident Alerts
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Send SMTP alerts on Critical device downtime
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.emailAlertsEnabled}
                  onChange={(e) =>
                    setDraft({ ...draft, emailAlertsEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded text-blue-600"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 cursor-pointer">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    Webhook / Slack NOC Escalation
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Dispatch JSON payloads via Flask backend worker
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.slackWebhookEnabled}
                  onChange={(e) =>
                    setDraft({ ...draft, slackWebhookEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded text-blue-600"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                    Primary AWS Region
                  </span>
                  <input
                    type="text"
                    value={draft.awsRegion}
                    onChange={(e) => setDraft({ ...draft, awsRegion: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                    S3 Archive Bucket
                  </span>
                  <input
                    type="text"
                    value={draft.s3TelemetryBucket}
                    onChange={(e) =>
                      setDraft({ ...draft, s3TelemetryBucket: e.target.value })
                    }
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
                  />
                </label>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                IAM Role ARN: <span className="font-mono">{draft.iamRoleArn}</span> (AWS access keys are never stored or exposed in browser code).
              </p>
            </div>
          </div>
        </div>

        {/* Flask API Integration */}
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-blue-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Python Flask REST API Configuration
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Status:{' '}
              <strong
                className={
                  apiStatus === 'connected'
                    ? 'text-emerald-500'
                    : apiStatus === 'unreachable'
                      ? 'text-amber-500'
                      : 'text-blue-400'
                }
              >
                {apiStatus === 'connected'
                  ? 'Connected'
                  : apiStatus === 'unreachable'
                    ? 'Unreachable (DEMO DATA active)'
                    : 'Demo Mode'}
              </strong>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <label className="flex-1 text-xs">
              <span className="text-slate-600 dark:text-slate-300 font-medium block mb-1">
                API Base URL (VITE_API_BASE_URL)
              </span>
              <input
                type="url"
                value={draft.apiBaseUrl}
                onChange={(e) => setDraft({ ...draft, apiBaseUrl: e.target.value })}
                placeholder="http://localhost:5000"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100"
              />
            </label>

            <button
              type="button"
              onClick={handleTestBackend}
              disabled={checkingHealth}
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`}
              />
              <span>Test GET /api/health</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Settings</span>
            </button>
          </div>

          {healthResult && (
            <div className="rounded-lg bg-slate-100 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs font-mono text-slate-700 dark:text-slate-300">
              {healthResult}
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Settings saved and applied to active monitors.</span>
            </div>
          )}
        </div>
      </form>

      {/* PostgreSQL Schema & Endpoint Contract */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-cyan-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            PostgreSQL Relational Schema & Flask API Contract
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Endpoints expected by frontend services: <span className="font-mono">GET /api/devices</span>,{' '}
          <span className="font-mono">POST /api/devices</span>,{' '}
          <span className="font-mono">GET /api/metrics</span>,{' '}
          <span className="font-mono">GET /api/alerts</span>,{' '}
          <span className="font-mono">PATCH /api/alerts/:id/acknowledge</span>,{' '}
          <span className="font-mono">GET /api/cloud/status</span>,{' '}
          <span className="font-mono">GET /api/health</span>.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {POSTGRES_TABLES.map((tbl) => (
            <div
              key={tbl.name}
              className="rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 p-3 text-xs"
            >
              <div className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                {tbl.name}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {tbl.columns}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
