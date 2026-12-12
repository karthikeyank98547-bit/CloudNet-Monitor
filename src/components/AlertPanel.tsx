import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { NetworkAlert } from '../types/network';

interface AlertPanelProps {
  alerts: NetworkAlert[];
  onAcknowledge: (alertId: string) => void;
  onViewAll?: () => void;
  maxItems?: number;
}

export const AlertPanel: React.FC<AlertPanelProps> = ({
  alerts,
  onAcknowledge,
  onViewAll,
  maxItems = 5,
}) => {
  const visible = alerts.slice(0, maxItems);

  return (
    <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Alerts & Incidents
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Automated threshold triggers across network and cloud nodes
          </p>
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Open Alert Center
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No alerts match current filter criteria.
        </div>
      ) : (
        <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
          {visible.map((alert) => {
            const SeverityIcon =
              alert.severity === 'Critical'
                ? AlertCircle
                : alert.severity === 'Warning'
                  ? AlertTriangle
                  : Info;

            const severityColor =
              alert.severity === 'Critical'
                ? 'text-red-600 dark:text-red-400'
                : alert.severity === 'Warning'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-cyan-600 dark:text-cyan-400';

            return (
              <div
                key={alert.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <SeverityIcon
                    className={`h-4 w-4 mt-0.5 shrink-0 ${severityColor}`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {alert.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`font-medium ${severityColor}`}>
                        {alert.severity}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{alert.deviceName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(alert.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                  {alert.status === 'Open' ? (
                    <button
                      type="button"
                      onClick={() => onAcknowledge(alert.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                    >
                      Acknowledge
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {alert.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
