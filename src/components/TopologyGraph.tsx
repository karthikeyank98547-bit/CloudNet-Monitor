import React, { useState } from 'react';
import {
  Cloud,
  Laptop,
  Maximize2,
  Minimize2,
  RotateCcw,
  Router,
  Server,
  Shield,
  Network,
} from 'lucide-react';
import type { TopologyEdge, TopologyNode } from '../types/network';

interface TopologyGraphProps {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  selectedNodeId: string | null;
  onSelectNode: (node: TopologyNode) => void;
  compact?: boolean;
  onOpenFullTopology?: () => void;
}

export const TopologyGraph: React.FC<TopologyGraphProps> = ({
  nodes,
  edges,
  selectedNodeId,
  onSelectNode,
  compact = false,
  onOpenFullTopology,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });

  const handleZoomIn = () => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))));
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const getStatusStroke = (status: TopologyNode['status']) => {
    if (status === 'Online') return '#10B981';
    if (status === 'Degraded') return '#F59E0B';
    return '#EF4444';
  };

  const getEdgeStroke = (status: TopologyEdge['status']) => {
    if (status === 'Nominal') return '#3B82F6';
    if (status === 'Degraded') return '#F59E0B';
    return '#EF4444';
  };

  const renderCategoryIcon = (category: TopologyNode['category']) => {
    const props = { className: 'h-4 w-4 text-slate-100' };
    switch (category) {
      case 'Router':
        return <Router {...props} />;
      case 'Switch':
        return <Network {...props} />;
      case 'Cloud Gateway':
        return <Cloud {...props} />;
      case 'Workstation':
        return <Laptop {...props} />;
      case 'Other':
        return <Shield {...props} />;
      default:
        return <Server {...props} />;
    }
  };

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {compact ? 'Network Topology Preview' : 'Interactive Topology Canvas'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any node to inspect live metrics · Drag canvas to pan
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D19] p-0.5">
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Zoom out topology"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Minimize2 className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Zoom in topology"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset topology zoom and pan"
              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {onOpenFullTopology && (
            <button
              type="button"
              onClick={onOpenFullTopology}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 whitespace-nowrap"
            >
              Full Map
            </button>
          )}
        </div>
      </div>

      {/* Canvas Viewport */}
      <div
        data-testid="topology-canvas"
        className={`relative w-full overflow-hidden bg-slate-950/95 dark:bg-[#060A14] select-none ${
          compact ? 'h-[340px]' : 'h-[540px]'
        } ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={(e) => {
          setDragging(true);
          setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onMouseMove={(e) => {
          if (!dragging) return;
          setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
        }}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
      >
        {/* Subtle technical grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(148,163,184,0.35) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Transformed SVG + HTML Nodes */}
        <div
          className="absolute inset-0 origin-center transition-transform duration-75"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          <svg
            viewBox="0 0 920 540"
            className="w-full h-full pointer-events-none"
            preserveAspectRatio="xMidYMid meet"
          >
            {edges.map((edge) => {
              const src = nodeMap.get(edge.source);
              const dst = nodeMap.get(edge.target);
              if (!src || !dst) return null;
              const stroke = getEdgeStroke(edge.status);
              const isDown = edge.status === 'Down';

              return (
                <g key={edge.id}>
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={dst.x}
                    y2={dst.y}
                    stroke={stroke}
                    strokeOpacity={isDown ? 0.85 : 0.45}
                    strokeWidth={isDown ? 2 : 2.5}
                    strokeDasharray={isDown ? '6 5' : undefined}
                  />
                  {!compact && (
                    <text
                      x={(src.x + dst.x) / 2}
                      y={(src.y + dst.y) / 2 - 5}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {edge.utilizationPct}%
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Interactive accessible HTML node buttons mapped over the 920x540 coordinate space */}
          <div className="absolute inset-0">
            <div className="relative w-full h-full max-w-[920px] max-h-[540px] mx-auto">
              {nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const borderColor = getStatusStroke(node.status);
                const leftPct = (node.x / 920) * 100;
                const topPct = (node.y / 540) * 100;

                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNode(node);
                    }}
                    aria-label={`Select topology node ${node.label} (${node.status})`}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      borderColor: isSelected ? '#3B82F6' : borderColor,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 group focus-visible:outline-none`}
                  >
                    <span
                      style={{ borderColor: isSelected ? '#3B82F6' : borderColor }}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 bg-[#0D1424] shadow-lg transition-transform group-hover:scale-110 ${
                        isSelected ? 'ring-4 ring-blue-500/30' : ''
                      }`}
                    >
                      {renderCategoryIcon(node.category)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#080D19]/90 border border-slate-800 text-[10px] font-mono text-slate-200 whitespace-nowrap shadow">
                      {node.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Dedicated Legend Footer (zero overlap with nodes) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#080D19] text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Online
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Degraded
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" /> Offline
          </span>
        </div>
        <div className="font-mono text-slate-500 dark:text-slate-400">
          {nodes.length} Nodes · {edges.length} Links
        </div>
      </div>
    </div>
  );
};
