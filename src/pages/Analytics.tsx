import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  ApiConnectionStatus,
  InterfaceStat,
  NetworkMetricPoint,
  TimeRange,
} from '../types/network';
import { generateTimeSeries } from '../data/demoData';
import { monitoringService } from '../services/monitoringService';
import { buildCsvContent, downloadCsvFile } from '../utils/networkLogic';
import { NetworkChart } from '../components/NetworkChart';

interface AnalyticsProps {
  interfaces: InterfaceStat[];
  apiStatus?: ApiConnectionStatus;
  apiBaseUrl?: string;
}

const DATE_WINDOWS: TimeRange[] = ['1H', '24H', '7D', '30D'];

export const Analytics: React.FC<AnalyticsProps> = ({
  interfaces,
  apiStatus = 'demo',
  apiBaseUrl,
}) => {
  const [range, setRange] = useState<TimeRange>('7D');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [backendSeries, setBackendSeries] = useState<NetworkMetricPoint[] | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    if (apiStatus !== 'connected') {
      setBackendSeries(null);
      return;
    }
    monitoringService.fetchMetrics(range, apiBaseUrl).then((res) => {
      if (!active) return;
      if (res.ok && res.data && res.data.length > 0) {
        setBackendSeries(res.data);
      } else {
        setBackendSeries(null);
      }
    });
    return () => {
      active = false;
    };
  }, [apiStatus, apiBaseUrl, range]);

  const demoSeries = useMemo(() => generateTimeSeries(range), [range]);
  const series = backendSeries ?? demoSeries;

  const peakDownload = useMemo(
    () => Math.max(...series.map((s) => s.downloadMbps)),
    [series],
  );
  const peakUpload = useMemo(
    () => Math.max(...series.map((s) => s.uploadMbps)),
    [series],
  );
  const avgUtilization = useMemo(() => {
    if (interfaces.length === 0) return 0;
    return Number(
      (
        interfaces.reduce((acc, i) => acc + i.utilizationPct, 0) /
        interfaces.length
      ).toFixed(1),
    );
  }, [interfaces]);

  const peakData = useMemo(
    () =>
      series.map((s) => ({
        timestamp: s.timestamp,
        peakTotalMbps: s.downloadMbps + s.uploadMbps,
        baselineMbps: Math.round((s.downloadMbps + s.uploadMbps) * 0.72),
      })),
    [series],
  );

  const handleExportCsv = () => {
    const csv = buildCsvContent(
      ['Timestamp', 'Download (Mbps)', 'Upload (Mbps)', 'Latency (ms)', 'Packet Loss (%)'],
      series.map((row) => [
        row.timestamp,
        row.downloadMbps,
        row.uploadMbps,
        row.latencyMs,
        row.packetLossPct,
      ]),
    );
    downloadCsvFile(`cloudnet-traffic-${range.toLowerCase()}.csv`, csv);
    setExportNotice(`Exported ${series.length} telemetry intervals (${range}) to CSV.`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Traffic Analytics & Capacity
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload/download throughput trends, peak usage windows, and interface saturation ·{' '}
            {backendSeries ? 'API LIVE' : 'DEMO DATA'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800">
            {DATE_WINDOWS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setRange(w)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium transition-colors ${
                  range === w
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {w}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div
          role="status"
          className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-4 py-2.5 text-xs text-emerald-600 dark:text-emerald-400"
        >
          {exportNotice}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Peak Download ({range})
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {peakDownload.toLocaleString()} Mbps
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Peak Upload ({range})
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {peakUpload.toLocaleString()} Mbps
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Mean Link Utilization
          </div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {avgUtilization}%
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <NetworkChart
          title="Ingress vs Egress Bandwidth"
          subtitle={`Historical upload & download throughput · ${range}`}
          data={series}
          xKey="timestamp"
          type="area"
          height={270}
          series={[
            { key: 'downloadMbps', label: 'Download', color: '#3B82F6', unit: 'Mbps' },
            { key: 'uploadMbps', label: 'Upload', color: '#22D3EE', unit: 'Mbps' },
          ]}
        />

        <NetworkChart
          title="Peak Usage vs Historical Baseline"
          subtitle={`Combined throughput comparison · ${range}`}
          data={peakData}
          xKey="timestamp"
          type="bar"
          height={270}
          series={[
            { key: 'peakTotalMbps', label: 'Peak Total', color: '#3B82F6', unit: 'Mbps' },
            { key: 'baselineMbps', label: '30-Day Baseline', color: '#10B981', unit: 'Mbps' },
          ]}
        />
      </div>

      {/* Interface Breakdown */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Interface Throughput Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-3 px-4">Host</th>
                <th className="py-3 px-4">Interface</th>
                <th className="py-3 px-4 text-right">RX (Mbps)</th>
                <th className="py-3 px-4 text-right">TX (Mbps)</th>
                <th className="py-3 px-4 text-right">Utilization</th>
                <th className="py-3 px-4">Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {interfaces.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/35">
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                    {row.deviceName}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                    {row.interfaceName}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {row.rxMbps}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {row.txMbps}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {row.utilizationPct}%
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-semibold ${
                        row.status === 'Up'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : row.status === 'Congested'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
