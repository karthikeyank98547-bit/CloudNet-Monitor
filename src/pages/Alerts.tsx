import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Info,
  Search,
} from 'lucide-react';
import type {
  AlertResolutionStatus,
  AlertSeverity,
  NetworkAlert,
  NetworkIncident,
} from '../types/network';
import { filterAlerts } from '../utils/networkLogic';

interface AlertsProps {
  alerts: NetworkAlert[];
  incidents?: NetworkIncident[];
  onAcknowledge: (id: string) => void;
  onResolve: (id: string) => void;
  onCreateIncident?: (alertId: string, summary: string, rootCause?: string) => void;
  onUpdateIncident?: (
    id: string,
    status: 'Investigating' | 'Mitigated' | 'Resolved',
  ) => void;
}

export const Alerts: React.FC<AlertsProps> = ({
  alerts,
  incidents = [],
  onAcknowledge,
  onResolve,
  onCreateIncident,
  onUpdateIncident,
}) => {
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<AlertResolutionStatus | 'All'>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(alerts[0]?.id ?? null);
  const [escalating, setEscalating] = useState(false);
  const [incidentSummary, setIncidentSummary] = useState('');
  const [incidentRootCause, setIncidentRootCause] = useState('');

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
      activeIncidents: incidents.filter((i) => i.status !== 'Resolved').length,
    }),
    [alerts, incidents],
  );

  const handleEscalateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAlert || !onCreateIncident || !incidentSummary.trim()) return;
    onCreateIncident(
      selectedAlert.id,
      incidentSummary.trim(),
      incidentRootCause.trim() || undefined,
    );
    setIncidentSummary('');
    setIncidentRootCause('');
    setEscalating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Alerts & Incident Management
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {counts.critical} Critical · {counts.warning} Warning · {counts.open} Unacknowledged · {counts.activeIncidents} Active Incidents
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
              No alerts match the selected severity and status filters.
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
                    onClick={() => {
                      setSelectedId(alert.id);
                      setEscalating(false);
                    }}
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
                  Alert {selectedAlert.id} · {selectedAlert.category}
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
                  <dt className="text-slate-500 dark:text-slate-400">Alert State</dt>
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

              {onCreateIncident && selectedAlert.status !== 'Resolved' && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  {!escalating ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIncidentSummary(
                          `Investigating ${selectedAlert.deviceName}: ${selectedAlert.title}`,
                        );
                        setIncidentRootCause('');
                        setEscalating(true);
                      }}
                      className="w-full h-9 rounded-lg border border-blue-500/40 bg-blue-500/10 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors"
                    >
                      Escalate to Incident
                    </button>
                  ) : (
                    <form onSubmit={handleEscalateSubmit} className="space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Incident Summary
                        </label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          value={incidentSummary}
                          onChange={(e) => setIncidentSummary(e.target.value)}
                          className="w-full h-8 px-2.5 rounded-md bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Initial Root Cause Hypothesis
                        </label>
                        <input
                          type="text"
                          value={incidentRootCause}
                          onChange={(e) => setIncidentRootCause(e.target.value)}
                          placeholder="Optional triage note..."
                          className="w-full h-8 px-2.5 rounded-md bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="flex-1 h-8 rounded-md bg-blue-600 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Open Incident
                        </button>
                        <button
                          type="button"
                          onClick={() => setEscalating(false)}
                          className="px-3 h-8 rounded-md border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select an alert to inspect telemetry thresholds and acknowledgement logs.
            </p>
          )}
        </aside>
      </div>

      {/* Incident Response Queue */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-blue-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Tracked Incident Response Queue
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {incidents.length} record{incidents.length === 1 ? '' : 's'}
          </span>
        </div>

        {incidents.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No alerts have been escalated into formal incidents yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Incident / Device</th>
                  <th className="py-2.5 px-4">Summary & Root Cause</th>
                  <th className="py-2.5 px-4">Severity</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {incidents.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {inc.id}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {inc.deviceName}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {inc.summary}
                      </div>
                      {inc.rootCause && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          Root cause: {inc.rootCause}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          inc.severity === 'Critical'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {inc.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          inc.status === 'Resolved'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : inc.status === 'Mitigated'
                              ? 'text-cyan-600 dark:text-cyan-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {inc.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {onUpdateIncident && inc.status !== 'Resolved' ? (
                        <div className="inline-flex items-center gap-1.5">
                          {inc.status === 'Investigating' && (
                            <button
                              type="button"
                              onClick={() => onUpdateIncident(inc.id, 'Mitigated')}
                              className="px-2.5 py-1 rounded border border-cyan-500/40 text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10"
                            >
                              Mark Mitigated
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onUpdateIncident(inc.id, 'Resolved')}
                            className="px-2.5 py-1 rounded border border-emerald-500/40 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                          >
                            Resolve
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Closed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
