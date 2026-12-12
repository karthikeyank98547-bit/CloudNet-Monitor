import React from 'react';
import { Activity, Pause, Play, RefreshCw } from 'lucide-react';
import type { InterfaceStat, NetworkDevice } from '../types/network';
import type { LiveTelemetryState } from '../hooks/useLiveTelemetry';
import { NetworkChart } from '../components/NetworkChart';

interface MonitoringProps {
  devices: NetworkDevice[];
  interfaces: InterfaceStat[];
  telemetry: LiveTelemetryState;
  onChangeInterval: (sec: 2 | 5 | 10 | 30 | 60) => void;
}

const INTERVAL_OPTIONS: Array<2 | 5 | 10 | 30 | 60> = [2, 5, 10, 30, 60];

export const Monitoring: React.FC<MonitoringProps> = ({
  devices,
  interfaces,
  telemetry,
  onChangeInterval,
}) => {
  const { isStreaming, setIsStreaming, intervalSec, lastTickAt, liveSeries, triggerProbeNow } =
    telemetry;

  return (
    <div className="space-y-6">
      {/* Monitoring Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Live Network Monitoring
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time ICMP, SNMPv3, and psutil probe stream · Last sample:{' '}
            <span className="font-mono">
              {new Date(lastTickAt).toLocaleTimeString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 rounded-lg px-3 h-9">
            <span>Refresh Interval</span>
            <select
              value={intervalSec}
              onChange={(e) =>
                onChangeInterval(Number(e.target.value) as 2 | 5 | 10 | 30 | 60)
              }
              aria-label="Monitoring refresh interval"
              className="bg-transparent font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
            >
              {INTERVAL_OPTIONS.map((sec) => (
                <option key={sec} value={sec} className="bg-white dark:bg-[#0D1424]">
                  {sec}s
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={triggerProbeNow}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Poll Now</span>
          </button>

          <button
            type="button"
            onClick={() => setIsStreaming(!isStreaming)}
            className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-lg text-xs font-semibold text-white transition-colors ${
              isStreaming
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Stream</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume Stream</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Graphs */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <NetworkChart
          title="Live Bandwidth Stream"
          subtitle="Rolling real-time TX/RX throughput (DEMO DATA)"
          data={liveSeries}
          xKey="timestamp"
          type="area"
          height={250}
          series={[
            { key: 'downloadMbps', label: 'Ingress', color: '#3B82F6', unit: 'Mbps' },
            { key: 'uploadMbps', label: 'Egress', color: '#22D3EE', unit: 'Mbps' },
          ]}
        />

        <NetworkChart
          title="Live Response Time & Packet Loss"
          subtitle="Rolling ICMP RTT & drop percentage (DEMO DATA)"
          data={liveSeries}
          xKey="timestamp"
          type="line"
          height={250}
          series={[
            { key: 'latencyMs', label: 'Response Time', color: '#10B981', unit: 'ms' },
            { key: 'packetLossPct', label: 'Packet Loss', color: '#EF4444', unit: '%' },
          ]}
        />
      </div>

      {/* Network Interface Statistics */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Network Interface Statistics
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              SNMP IF-MIB counters and interface link utilization
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500 dark:text-slate-400">
            <Activity className="h-3.5 w-3.5 text-blue-500" />
            {interfaces.length} Active Ports
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-3 px-4">Device / Interface</th>
                <th className="py-3 px-4">Link Speed</th>
                <th className="py-3 px-4 text-right">RX (Mbps)</th>
                <th className="py-3 px-4 text-right">TX (Mbps)</th>
                <th className="py-3 px-4">Utilization</th>
                <th className="py-3 px-4 text-right">Errors/min</th>
                <th className="py-3 px-4">Port State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {interfaces.map((iface) => (
                <tr key={iface.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/35">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {iface.deviceName}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {iface.interfaceName}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {iface.linkSpeedGbps} Gbps
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {iface.rxMbps}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {iface.txMbps}
                  </td>
                  <td className="py-3 px-4 min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            iface.utilizationPct > 80
                              ? 'bg-amber-500'
                              : iface.utilizationPct === 0
                                ? 'bg-red-500'
                                : 'bg-blue-500'
                          }`}
                          style={{ width: `${Math.min(100, iface.utilizationPct)}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums w-11 text-right text-slate-700 dark:text-slate-300">
                        {iface.utilizationPct}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {iface.errorsPerMin}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-semibold ${
                        iface.status === 'Up'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : iface.status === 'Congested'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {iface.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Host Response Grid */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Per-Node Live Probe Matrix
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {devices.map((d) => (
            <div
              key={d.id}
              className="rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 p-3 text-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {d.name}
                </span>
                <span
                  className={`font-semibold shrink-0 ${
                    d.status === 'Online'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : d.status === 'Degraded'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {d.status}
                </span>
              </div>
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-slate-400">
                <span>{d.ipAddress}</span>
                <span>{d.status === 'Offline' ? 'Timeout' : `${d.latencyMs} ms`}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>CPU: {d.cpuPct}%</span>
                <span>Loss: {d.packetLossPct}%</span>
                <span>{d.bandwidthMbps} Mbps</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
