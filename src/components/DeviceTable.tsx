import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Edit3,
  Eye,
  Trash2,
} from 'lucide-react';
import type { NetworkDevice, SystemSettings } from '../types/network';
import type { DeviceSortKey, SortDirection } from '../utils/networkLogic';
import { evaluateDeviceHealth } from '../utils/networkLogic';

interface DeviceTableProps {
  devices: NetworkDevice[];
  settings: SystemSettings;
  sortKey: DeviceSortKey;
  sortDir: SortDirection;
  onSort: (key: DeviceSortKey) => void;
  onInspect: (device: NetworkDevice) => void;
  onEdit: (device: NetworkDevice) => void;
  onDelete: (device: NetworkDevice) => void;
  loading?: boolean;
}

export const DeviceTable: React.FC<DeviceTableProps> = ({
  devices,
  settings,
  sortKey,
  sortDir,
  onSort,
  onInspect,
  onEdit,
  onDelete,
  loading = false,
}) => {
  const renderSortIcon = (key: DeviceSortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 opacity-45" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-blue-500" />
    ) : (
      <ArrowDown className="h-3 w-3 text-blue-500" />
    );
  };

  if (loading) {
    return (
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4 space-y-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="h-11 w-full rounded-lg bg-slate-100 dark:bg-slate-800/40 animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => onSort('name')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Device Hostname</span>
                  {renderSortIcon('name')}
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => onSort('ipAddress')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>IP Address</span>
                  {renderSortIcon('ipAddress')}
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => onSort('category')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Category</span>
                  {renderSortIcon('category')}
                </button>
              </th>
              <th className="py-3 px-4">
                <button
                  type="button"
                  onClick={() => onSort('status')}
                  className="inline-flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Status</span>
                  {renderSortIcon('status')}
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onSort('latencyMs')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Latency</span>
                  {renderSortIcon('latencyMs')}
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onSort('packetLossPct')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Packet Loss</span>
                  {renderSortIcon('packetLossPct')}
                </button>
              </th>
              <th className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => onSort('uptimePct')}
                  className="inline-flex items-center justify-end gap-1.5 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <span>Availability</span>
                  {renderSortIcon('uptimePct')}
                </button>
              </th>
              <th className="py-3 px-4">Last Checked</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-xs">
            {devices.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="py-10 px-4 text-center text-slate-500 dark:text-slate-400"
                >
                  No network devices match your current search or filter settings.
                </td>
              </tr>
            ) : (
              devices.map((device) => {
                const health = evaluateDeviceHealth(device, settings);
                const statusClass =
                  device.status === 'Online'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : device.status === 'Degraded'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-red-600 dark:text-red-400';

                return (
                  <tr
                    key={device.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {device.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                        {device.location}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {device.ipAddress}
                    </td>

                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {device.category}
                    </td>

                    <td className="py-3 px-4">
                      <span className={`font-semibold ${statusClass}`}>
                        {device.status}
                      </span>
                      {health !== 'Healthy' && device.status === 'Online' && (
                        <span className="ml-1.5 text-[11px] text-amber-500">
                          (Threshold)
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {device.status === 'Offline' ? '—' : `${device.latencyMs.toFixed(1)} ms`}
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {device.packetLossPct.toFixed(2)}%
                    </td>

                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {device.uptimePct.toFixed(2)}%
                    </td>

                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(device.lastCheckedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onInspect(device)}
                          aria-label={`Inspect ${device.name}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(device)}
                          aria-label={`Edit ${device.name}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(device)}
                          aria-label={`Delete ${device.name}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
