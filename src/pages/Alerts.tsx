import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Search,
} from 'lucide-react';
import type {
  AlertResolutionStatus,
  AlertSeverity,
  NetworkAlert,
} from '../types/network';
import { filterAlerts } from '../utils/networkLogic';

interface AlertsProps {
  alerts: NetworkAlert[];
  onAcknowledge: (id: string) => void;
  onResolve: (id: string) => void;
}

export const Alerts: React.FC<AlertsProps> = ({
  alerts,
  onAcknowledge,
  onResolve,
}) => {
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<AlertResolutionStatus | 'All'>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(alerts[0]?.id ?? null);

  const visible = useMemo(
    () => filterAlerts(alerts, severityFilter, statusFilter, search),
    [alerts, severityFilter, statusFilter, search],
  );

  const selectedAlert =
    alerts.find((a) => a.id === selectedId) ?? visible[0] ?? null;

  const counts = useMemo(
    () => ({
      critical: alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length,
      warning: alerts.filter((a) => a.severity === 'Warning' && a.status !== 'Resolved').length,
      open: alerts.filter((a) => a.status === 'Open').length,
    }),
    [alerts],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Alerts & Incident Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {counts.critical} Critical · {counts.warning} Warning · {counts.open} Unacknowledged
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alert title, device, or category..."
            aria-label="Search incidents"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Filter by severity"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800"
          >
            {(['All', 'Critical', 'Warning', 'Info'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  severityFilter === sev
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as AlertResolutionStatus | 'All')
            }
            aria-label="Filter by incident resolution status"
            className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Acknowledged">Acknowledged</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </div>

      {/* Incident List + Detail Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className="xl:col-span-2 rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 divide-y divide-slate-200 dark:divide-slate-800/80 overflow-hidden">
          {visible.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No incidents match the selected severity and status filters.
            </div>
          ) : (
            visible.map((alert) => {
              const Icon =
                alert.severity === 'Critical'
                  ? AlertCircle
                  : alert.severity === 'Warning'
                    ? AlertTriangle
                    : Info;
              const sevColor =
                alert.severity === 'Critical'
                  ? 'text-red-600 dark:text-red-400'
                  : alert.severity === 'Warning'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-cyan-600 dark:text-cyan-400';
              const isSelected = selectedAlert?.id === alert.id;

              return (
                <div
                  key={alert.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                    isSelected
                      ? 'bg-blue-500/5 dark:bg-blue-500/10'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/35'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(alert.id)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${sevColor}`} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {alert.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className={`font-semibold ${sevColor}`}>
                          {alert.severity}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{alert.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{alert.deviceName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(alert.createdAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {alert.status === 'Open' && (
                      <button
                        type="button"
                        onClick={() => onAcknowledge(alert.id)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        Acknowledge
                      </button>
                    )}
                    {alert.status !== 'Resolved' && (
                      <button
                        type="button"
                        onClick={() => onResolve(alert.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        Resolve
                      </button>
                    )}
                    {alert.status === 'Resolved' && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Resolved
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Alert Details Side Panel */}
        <aside className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4">
          {selectedAlert ? (
            <>
              <div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Incident {selectedAlert.id} · {selectedAlert.category}
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                  {selectedAlert.title}
                </h3>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedAlert.description}
              </p>

              <dl className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Target Node</dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                    {selectedAlert.deviceName}
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Observed Value</dt>
                  <dd className="font-mono font-semibold text-red-600 dark:text-red-400">
                    {selectedAlert.metricValue}
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Configured Threshold</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100">
                    {selectedAlert.thresholdValue}
                  </dd>
                </div>
                <div className="py-2 flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Incident State</dt>
                  <dd className="font-semibold text-slate-900 dark:text-slate-100">
                    {selectedAlert.status}
                  </dd>
                </div>
                {selectedAlert.acknowledgedBy && (
                  <div className="py-2 flex justify-between">
                    <dt className="text-slate-500 dark:text-slate-400">Acknowledged By</dt>
                    <dd className="text-slate-900 dark:text-slate-100">
                      {selectedAlert.acknowledgedBy}
                    </dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select an incident to inspect telemetry thresholds and acknowledgement logs.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
};
