import { useEffect, useState } from 'react';
import type { InterfaceStat, NetworkDevice, NetworkMetricPoint } from '../types/network';

export interface LiveTelemetryState {
  isStreaming: boolean;
  setIsStreaming: (active: boolean) => void;
  intervalSec: number;
  lastTickAt: string;
  liveSeries: NetworkMetricPoint[];
  triggerProbeNow: () => void;
}

function buildInitialLiveBuffer(): NetworkMetricPoint[] {
  const now = Date.now();
  const points: NetworkMetricPoint[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const t = new Date(now - i * 5000);
    const label = t.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const wave = Math.sin((12 - i) * 0.7);
    points.push({
      timestamp: label,
      uploadMbps: Math.round(2740 + wave * 340),
      downloadMbps: Math.round(6280 + wave * 680),
      latencyMs: Number((16.4 + Math.abs(wave) * 6.2).toFixed(1)),
      packetLossPct: Number((0.12 + Math.abs(wave) * 0.18).toFixed(2)),
      availabilityPct: 99.6,
    });
  }
  return points;
}

export function useLiveTelemetry(
  intervalSec: number,
  onDevicePulse: (updater: (prev: NetworkDevice[]) => NetworkDevice[]) => void,
  onInterfacePulse: (updater: (prev: InterfaceStat[]) => InterfaceStat[]) => void,
  onBackendPoll?: () => void | Promise<void>,
): LiveTelemetryState {
  const [isStreaming, setIsStreaming] = useState(true);
  const [lastTickAt, setLastTickAt] = useState(() => new Date().toISOString());
  const [liveSeries, setLiveSeries] = useState<NetworkMetricPoint[]>(() =>
    buildInitialLiveBuffer(),
  );

  const runTick = () => {
    const now = new Date();
    const label = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const jitterSeed = (now.getSeconds() % 10) - 5;

    setLiveSeries((prev) => {
      const last = prev[prev.length - 1];
      const nextDownload = Math.max(
        3800,
        Math.min(8900, Math.round(last.downloadMbps + jitterSeed * 95)),
      );
      const nextUpload = Math.max(
        1800,
        Math.min(4600, Math.round(last.uploadMbps + jitterSeed * 42)),
      );
      const nextLatency = Number(
        Math.max(7.2, Math.min(42.0, last.latencyMs + jitterSeed * 0.45)).toFixed(1),
      );
      const nextLoss = Number(
        Math.max(0, Math.min(1.4, last.packetLossPct + jitterSeed * 0.02)).toFixed(2),
      );

      return [
        ...prev.slice(1),
        {
          timestamp: label,
          downloadMbps: nextDownload,
          uploadMbps: nextUpload,
          latencyMs: nextLatency,
          packetLossPct: nextLoss,
          availabilityPct: 99.6,
        },
      ];
    });

    onDevicePulse((prev) =>
      prev.map((dev, idx) => {
        if (dev.status === 'Offline') {
          return { ...dev, lastCheckedAt: now.toISOString() };
        }
        const delta = ((idx + now.getSeconds()) % 5) - 2;
        const nextLatency = Number(
          Math.max(1.8, dev.latencyMs + delta * 0.4).toFixed(1),
        );
        const nextCpu = Math.max(8, Math.min(95, Math.round(dev.cpuPct + delta)));
        const nextBw = Math.max(120, Math.round(dev.bandwidthMbps + delta * 35));
        return {
          ...dev,
          latencyMs: nextLatency,
          cpuPct: nextCpu,
          bandwidthMbps: nextBw,
          lastCheckedAt: now.toISOString(),
        };
      }),
    );

    onInterfacePulse((prev) =>
      prev.map((iface, idx) => {
        if (iface.status === 'Down') return iface;
        const delta = ((idx + now.getSeconds()) % 5) - 2;
        const nextRx = Math.max(200, Math.round(iface.rxMbps + delta * 48));
        const nextTx = Math.max(150, Math.round(iface.txMbps + delta * 30));
        const capMbps = iface.linkSpeedGbps * 1000;
        const nextUtil = Number(
          Math.min(99, ((nextRx + nextTx) / capMbps) * 100).toFixed(1),
        );
        return {
          ...iface,
          rxMbps: nextRx,
          txMbps: nextTx,
          utilizationPct: nextUtil,
          status: nextUtil > 80 ? 'Congested' : 'Up',
        };
      }),
    );

    setLastTickAt(now.toISOString());
  };

  useEffect(() => {
    if (!isStreaming) return;
    const timer = window.setInterval(runTick, intervalSec * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStreaming, intervalSec]);

  return {
    isStreaming,
    setIsStreaming,
    intervalSec,
    lastTickAt,
    liveSeries,
    triggerProbeNow: () => {
      runTick();
      void onBackendPoll?.();
    },
  };
}
