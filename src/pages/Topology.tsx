import React, { useMemo, useState } from 'react';
import type {
  DeviceStatus,
  NetworkDevice,
  TopologyEdge,
  TopologyNode,
} from '../types/network';
import { TopologyGraph } from '../components/TopologyGraph';

interface TopologyProps {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  devices: NetworkDevice[];
  selectedNodeId: string | null;
  onSelectNode: (node: TopologyNode) => void;
  onInspectDevice: (device: NetworkDevice) => void;
}

export const Topology: React.FC<TopologyProps> = ({
  nodes,
  edges,
  devices,
  selectedNodeId,
  onSelectNode,
  onInspectDevice,
}) => {
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | 'All'>('All');

  const filteredNodes = useMemo(() => {
    if (statusFilter === 'All') return nodes;
    return nodes.filter((n) => n.status === statusFilter);
  }, [nodes, statusFilter]);

  const filteredIds = useMemo(
    () => new Set(filteredNodes.map((n) => n.id)),
    [filteredNodes],
  );

  const filteredEdges = useMemo(
    () => edges.filter((e) => filteredIds.has(e.source) && filteredIds.has(e.target)),
    [edges, filteredIds],
  );

  const activeNode =
    nodes.find((n) => n.id === selectedNodeId) ?? nodes[0] ?? null;

  const linkedEdges = useMemo(() => {
    if (!activeNode) return [];
    return edges.filter(
      (e) => e.source === activeNode.id || e.target === activeNode.id,
    );
  }, [edges, activeNode]);

  const matchedDevice = activeNode
    ? devices.find((d) => d.id === activeNode.deviceId) ?? null
    : null;

  const onlineCount = nodes.filter((n) => n.status === 'Online').length;
  const degradedCount = nodes.filter((n) => n.status === 'Degraded').length;
  const offlineCount = nodes.filter((n) => n.status === 'Offline').length;

  return (
    <div className="space-y-6">
      {/* Header & Health Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Interactive Network Topology
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {onlineCount} Online · {degradedCount} Degraded · {offlineCount} Offline · {edges.length} Physical & Cloud Links
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800">
          {(['All', 'Online', 'Degraded', 'Offline'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Canvas + Device Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        <div className="xl:col-span-3">
          <TopologyGraph
            nodes={filteredNodes}
            edges={filteredEdges}
            selectedNodeId={activeNode?.id ?? null}
            onSelectNode={onSelectNode}
          />
        </div>

        <aside
          aria-label="Selected topology node details"
          className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4"
        >
          {activeNode ? (
            <>
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Selected Node · {activeNode.layer} Layer
                </div>
                <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                  {activeNode.label}
                </h3>
                <div className="mt-1 flex items-center gap-2 text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">
                    {activeNode.ipAddress}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      activeNode.status === 'Online'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : activeNode.status === 'Degraded'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {activeNode.status}
                  </span>
                </div>
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Category</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {activeNode.category}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Location</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    {activeNode.location}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Latency</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {activeNode.status === 'Offline' ? 'Timeout' : `${activeNode.latencyMs} ms`}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Packet Loss</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {activeNode.packetLossPct}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Throughput</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {activeNode.bandwidthMbps} Mbps
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Connected Links ({linkedEdges.length})
                </div>
                <div className="space-y-2">
                  {linkedEdges.map((edge) => {
                    const peerId =
                      edge.source === activeNode.id ? edge.target : edge.source;
                    const peer = nodes.find((n) => n.id === peerId);
                    return (
                      <div
                        key={edge.id}
                        className="rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                            {peer?.label ?? peerId}
                          </span>
                          <span
                            className={`font-mono ${
                              edge.status === 'Nominal'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : edge.status === 'Degraded'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {edge.utilizationPct}%
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {edge.linkType} · {edge.status}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {matchedDevice && (
                <button
                  type="button"
                  onClick={() => onInspectDevice(matchedDevice)}
                  className="w-full py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                >
                  Open Full Device Record
                </button>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a node on the topology map to view details.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
};
