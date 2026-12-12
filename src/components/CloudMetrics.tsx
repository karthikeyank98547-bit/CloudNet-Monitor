import React from 'react';
import { Cloud, Cpu, HardDrive, MemoryStick } from 'lucide-react';
import type { CloudInstance, S3BucketInfo } from '../types/network';

interface CloudMetricsProps {
  instances: CloudInstance[];
  buckets: S3BucketInfo[];
  onViewCloudPage?: () => void;
}

export const CloudMetrics: React.FC<CloudMetricsProps> = ({
  instances,
  buckets,
  onViewCloudPage,
}) => {
  const runningCount = instances.filter((i) => i.state === 'running').length;
  const avgCpu =
    instances.length > 0
      ? Math.round(instances.reduce((s, i) => s + i.cpuPct, 0) / instances.length)
      : 0;
  const avgMem =
    instances.length > 0
      ? Math.round(instances.reduce((s, i) => s + i.memoryPct, 0) / instances.length)
      : 0;
  const totalStorageUsed = instances.reduce((s, i) => s + i.storageUsedGb, 0);
  const totalStorageCap = instances.reduce((s, i) => s + i.storageTotalGb, 0);
  const storagePct =
    totalStorageCap > 0 ? Math.round((totalStorageUsed / totalStorageCap) * 100) : 0;
  const totalS3Gb = buckets.reduce((s, b) => s + b.sizeGb, 0).toFixed(1);

  const meters = [
    {
      label: 'EC2 CPU Utilization',
      value: `${avgCpu}%`,
      pct: avgCpu,
      icon: Cpu,
      barColor: avgCpu > 80 ? 'bg-red-500' : avgCpu > 65 ? 'bg-amber-500' : 'bg-blue-500',
    },
    {
      label: 'RAM Utilization',
      value: `${avgMem}%`,
      pct: avgMem,
      icon: MemoryStick,
      barColor: avgMem > 80 ? 'bg-amber-500' : 'bg-cyan-500',
    },
    {
      label: 'EBS Storage Usage',
      value: `${totalStorageUsed} / ${totalStorageCap} GB`,
      pct: storagePct,
      icon: HardDrive,
      barColor: 'bg-emerald-500',
    },
  ];

  return (
    <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            AWS Cloud Infrastructure
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {runningCount}/{instances.length} EC2 healthy · {totalS3Gb} GB in S3
          </p>
        </div>
        {onViewCloudPage && (
          <button
            type="button"
            onClick={onViewCloudPage}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Inspect AWS
          </button>
        )}
      </div>

      <div className="space-y-3.5">
        {meters.map((m) => {
          const Icon = m.icon;
          return (
            <div key={m.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300 font-medium">
                  <Icon className="h-3.5 w-3.5 text-slate-400" />
                  {m.label}
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {m.value}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${m.barColor}`}
                  style={{ width: `${Math.min(100, m.pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <Cloud className="h-3.5 w-3.5 text-blue-500" />
          CloudWatch & IAM Read-Only
        </span>
        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">
          us-east-1 / us-west-2
        </span>
      </div>
    </div>
  );
};
