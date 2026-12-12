import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Gauge,
  Server,
  WifiOff,
} from 'lucide-react';
import type {
  ApiConnectionStatus,
  CloudInstance,
  NavPageId,
  NetworkAlert,
  NetworkDevice,
  NetworkMetricPoint,
  S3BucketInfo,
  TimeRange,
  TopologyEdge,
  TopologyNode,
} from '../types/network';
import { calculateFleetKpis } from '../utils/networkLogic';
import { generateTimeSeries } from '../data/demoData';
import { monitoringService } from '../services/monitoringService';
import { MetricCard } from '../components/MetricCard';
import { NetworkChart } from '../components/NetworkChart';
import { TopologyGraph } from '../components/TopologyGraph';
import { CloudMetrics } from '../components/CloudMetrics';
import { AlertPanel } from '../components/AlertPanel';

interface DashboardProps {
  devices: NetworkDevice[];
  alerts: NetworkAlert[];
  cloudInstances: CloudInstance[];
  s3Buckets: S3BucketInfo[];
  topologyNodes: TopologyNode[];
  topologyEdges: TopologyEdge[];
  onAcknowledgeAlert: (id: string) => void;
  onNavigate: (page: NavPageId) => void;
  onSelectTopologyNode: (node: TopologyNode) => void;
  selectedTopologyNodeId: string | null;
  apiStatus?: ApiConnectionStatus;
  apiBaseUrl?: string;
}

const TIME_RANGES: TimeRange[] = ['1H', '24H', '7D', '30D'];

export const Dashboard: React.FC<DashboardProps> = ({
  devices,
  alerts,
  cloudInstances,
  s3Buckets,
  topologyNodes,
  topologyEdges,
  onAcknowledgeAlert,
  onNavigate,
  onSelectTopologyNode,
  selectedTopologyNodeId,
  apiStatus = 'demo',
  apiBaseUrl,
}) => {
  const [timeRange, setTimeRange] = useState<TimeRange>('24H');
  const [backendSeries, setBackendSeries] = useState<NetworkMetricPoint[] | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    if (apiStatus !== 'connected') {
      setBackendSeries(null);
      return;
    }
    monitoringService.fetchMetrics(timeRange, apiBaseUrl).then((res) => {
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
  }, [apiStatus, apiBaseUrl, timeRange]);

  const kpis = useMemo(() => calculateFleetKpis(devices), [devices]);
  const demoSeries = useMemo(() => generateTimeSeries(timeRange), [timeRange]);
  const series = backendSeries ?? demoSeries;

  const bwTrend = series.slice(-8).map((p) => ({ v: p.downloadMbps }));
  const latTrend = series.slice(-8).map((p) => ({ v: p.latencyMs }));
  const lossTrend = series.slice(-8).map((p) => ({ v: p.packetLossPct }));
  const uptimeTrend = series.slice(-8).map((p) => ({ v: p.availabilityPct }));

  return (
    <div className="space-y-6">
      {/* Header row with time window filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Network Operations Overview
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Unified telemetry across core routers, edge switches, servers, and AWS infrastructure ·{' '}
            {backendSeries ? 'API LIVE' : 'DEMO DATA'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Telemetry time range"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800"
        >
          {TIME_RANGES.map((range) => (
            <button
              key={range}
              type="button"
              onClick={() => setTimeRange(range)}
              className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium transition-colors whitespace-nowrap ${
                timeRange === range
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        <MetricCard
          title="Total Network Devices"
          value={kpis.totalDevices}
          statusLabel="Monitored Fleet"
          subtitle={`${kpis.degradedDevices} degraded`}
          tone="blue"
          icon={Server}
          trendData={bwTrend}
        />
        <MetricCard
          title="Online Devices"
          value={kpis.onlineDevices}
          statusLabel="Nominal"
          subtitle="ICMP & SNMP healthy"
          tone="emerald"
          icon={CheckCircle2}
          trendData={uptimeTrend}
        />
        <MetricCard
          title="Offline Devices"
          value={kpis.offlineDevices}
          statusLabel={kpis.offlineDevices > 0 ? 'Attention Required' : 'All Reachable'}
          subtitle={kpis.offlineDevices > 0 ? 'Unreachable nodes' : 'Zero outages'}
          tone={kpis.offlineDevices > 0 ? 'red' : 'emerald'}
          icon={WifiOff}
          trendData={lossTrend}
        />
        <MetricCard
          title="Network Uptime"
          value={`${kpis.networkUptimePct}%`}
          statusLabel="SLA Target 99.9%"
          subtitle={`Window: ${timeRange}`}
          tone="cyan"
          icon={Activity}
          trendData={uptimeTrend}
        />
        <MetricCard
          title="Average Latency"
          value={`${kpis.avgLatencyMs} ms`}
          statusLabel={kpis.avgLatencyMs > 45 ? 'Elevated RTT' : 'Low Jitter'}
          subtitle="Active node mean RTT"
          tone={kpis.avgLatencyMs > 45 ? 'amber' : 'blue'}
          icon={Gauge}
          trendData={latTrend}
        />
        <MetricCard
          title="Packet Loss"
          value={`${kpis.avgPacketLossPct}%`}
          statusLabel={kpis.avgPacketLossPct > 2 ? 'Loss Detected' : 'Within Threshold'}
          subtitle="Fleet average drop rate"
          tone={kpis.avgPacketLossPct > 2 ? 'amber' : 'emerald'}
          icon={AlertOctagon}
          trendData={lossTrend}
        />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <NetworkChart
          title="Bandwidth Throughput (Upload vs Download)"
          subtitle={`Aggregated Mbps across core links · ${timeRange}`}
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
          title="Latency & Packet Loss History"
          subtitle={`Round-trip latency (ms) and drop ratio (%) · ${timeRange}`}
          data={series}
          xKey="timestamp"
          type="line"
          height={270}
          series={[
            { key: 'latencyMs', label: 'Latency', color: '#F59E0B', unit: 'ms' },
            { key: 'packetLossPct', label: 'Packet Loss', color: '#EF4444', unit: '%' },
          ]}
        />
      </div>

      {/* Availability + Cloud Infrastructure */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <NetworkChart
            title="Device Availability Over Time"
            subtitle={`Percentage of reachable monitored infrastructure · ${timeRange}`}
            data={series}
            xKey="timestamp"
            type="bar"
            height={230}
            series={[
              { key: 'availabilityPct', label: 'Availability', color: '#10B981', unit: '%' },
            ]}
          />
        </div>

        <CloudMetrics
          instances={cloudInstances}
          buckets={s3Buckets}
          onViewCloudPage={() => onNavigate('cloud')}
        />
      </div>

      {/* Topology Preview + Recent Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-3">
          <TopologyGraph
            nodes={topologyNodes}
            edges={topologyEdges}
            selectedNodeId={selectedTopologyNodeId}
            onSelectNode={(node) => {
              onSelectTopologyNode(node);
            }}
            compact
            onOpenFullTopology={() => onNavigate('topology')}
          />
        </div>

        <div className="xl:col-span-2">
          <AlertPanel
            alerts={alerts}
            onAcknowledge={onAcknowledgeAlert}
            onViewAll={() => onNavigate('alerts')}
            maxItems={5}
          />
        </div>
      </div>
    </div>
  );
};
