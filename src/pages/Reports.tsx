import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import type {
  ApiConnectionStatus,
  CloudInstance,
  InterfaceStat,
  NetworkAlert,
  NetworkDevice,
  ReportType,
} from '../types/network';
import {
  buildCsvContent,
  calculateFleetKpis,
  downloadCsvFile,
} from '../utils/networkLogic';

interface ReportsProps {
  devices: NetworkDevice[];
  alerts: NetworkAlert[];
  cloudInstances: CloudInstance[];
  interfaces: InterfaceStat[];
  apiStatus?: ApiConnectionStatus;
}

const REPORT_TYPES: Array<{ id: ReportType; label: string; description: string }> = [
  {
    id: 'daily_network',
    label: 'Daily Network Summary',
    description: '24-hour fleet reachability, latency, and packet loss snapshot.',
  },
  {
    id: 'weekly_performance',
    label: 'Weekly Performance Report',
    description: '7-day bandwidth utilization and interface saturation profile.',
  },
  {
    id: 'monthly_executive',
    label: 'Monthly Availability & SLA',
    description: '30-day uptime compliance across core routers, switches, and servers.',
  },
  {
    id: 'device_availability',
    label: 'Device Availability Audit',
    description: 'Per-host uptime percentage, RTT, and ICMP/SNMP probe configuration.',
  },
  {
    id: 'bandwidth_utilization',
    label: 'Bandwidth Utilization Report',
    description: 'Ingress/egress Mbps and error counters per network interface.',
  },
  {
    id: 'cloud_resources',
    label: 'AWS Cloud Resource Report',
    description: 'EC2 CPU/memory utilization, EBS usage, and instance availability.',
  },
  {
    id: 'alert_history',
    label: 'Incident & Alert History',
    description: 'Chronological ledger of network alerts, severities, and acknowledgements.',
  },
];

export const Reports: React.FC<ReportsProps> = ({
  devices,
  alerts,
  cloudInstances,
  interfaces,
  apiStatus = 'demo',
}) => {
  const [selectedReport, setSelectedReport] = useState<ReportType>('daily_network');
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const kpis = useMemo(() => calculateFleetKpis(devices), [devices]);
  const activeMeta = REPORT_TYPES.find((r) => r.id === selectedReport)!;

  const tablePayload = useMemo(() => {
    switch (selectedReport) {
      case 'cloud_resources':
        return {
          headers: ['Instance Name', 'Instance ID', 'Type', 'Region', 'State', 'CPU %', 'Memory %', 'Storage (GB)'],
          rows: cloudInstances.map((c) => [
            c.name,
            c.instanceId,
            c.instanceType,
            c.availabilityZone,
            c.state,
            c.cpuPct,
            c.memoryPct,
            `${c.storageUsedGb}/${c.storageTotalGb}`,
          ]),
        };
      case 'bandwidth_utilization':
      case 'weekly_performance':
        return {
          headers: ['Device', 'Interface', 'Link (Gbps)', 'RX (Mbps)', 'TX (Mbps)', 'Utilization %', 'Status'],
          rows: interfaces.map((i) => [
            i.deviceName,
            i.interfaceName,
            i.linkSpeedGbps,
            i.rxMbps,
            i.txMbps,
            i.utilizationPct,
            i.status,
          ]),
        };
      case 'alert_history':
        return {
          headers: ['Alert ID', 'Severity', 'Device', 'Title', 'Observed', 'Status', 'Timestamp'],
          rows: alerts.map((a) => [
            a.id,
            a.severity,
            a.deviceName,
            a.title,
            a.metricValue,
            a.status,
            a.createdAt,
          ]),
        };
      default:
        return {
          headers: ['Hostname', 'IP Address', 'Category', 'Status', 'Latency (ms)', 'Packet Loss %', 'Uptime %'],
          rows: devices.map((d) => [
            d.name,
            d.ipAddress,
            d.category,
            d.status,
            d.latencyMs,
            d.packetLossPct,
            d.uptimePct,
          ]),
        };
    }
  }, [selectedReport, devices, cloudInstances, interfaces, alerts]);

  const handleExportCsv = () => {
    const csv = buildCsvContent(tablePayload.headers, tablePayload.rows);
    downloadCsvFile(`cloudnet-${selectedReport}.csv`, csv);
    setExportMessage(`Downloaded cloudnet-${selectedReport}.csv (${tablePayload.rows.length} rows).`);
    setTimeout(() => setExportMessage(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Reports & Compliance Exports
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Generate daily, weekly, monthly, cloud, and incident reports in CSV or print-ready format ·{' '}
            {apiStatus === 'connected' ? 'API LIVE' : 'DEMO DATA'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1424] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Report</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {exportMessage && (
        <div
          role="status"
          className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-400 no-print"
        >
          {exportMessage}
        </div>
      )}

      {/* Report Selector Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        {REPORT_TYPES.map((rep) => {
          const active = rep.id === selectedReport;
          return (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedReport(rep.id)}
              className={`text-left rounded-xl p-4 border transition-colors ${
                active
                  ? 'bg-blue-600/10 border-blue-500 text-slate-900 dark:text-slate-50'
                  : 'bg-white dark:bg-[#0D1424] border-slate-200 dark:border-slate-800/80 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <FileSpreadsheet
                  className={`h-4 w-4 ${active ? 'text-blue-500' : 'text-slate-400'}`}
                />
                <span>{rep.label}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {rep.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Printable Report Sheet */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              CloudNet Monitor · Generated {new Date().toLocaleDateString()} ·{' '}
              {apiStatus === 'connected' ? 'API LIVE' : 'DEMO DATA'}
            </div>
            <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
              {activeMeta.label}
            </h3>
          </div>

          <div className="flex items-center gap-6 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Devices</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {kpis.onlineDevices}/{kpis.totalDevices} Online
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Uptime</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {kpis.networkUptimePct}%
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Mean RTT</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {kpis.avgLatencyMs} ms
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                {tablePayload.headers.map((h) => (
                  <th key={h} className="py-3 px-4 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {tablePayload.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/35">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`py-2.5 px-4 ${
                        typeof cell === 'number'
                          ? 'font-mono tabular-nums text-slate-800 dark:text-slate-200'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
