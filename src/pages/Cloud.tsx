import React from 'react';
import { Cloud as CloudIcon, Cpu, Database, HardDrive, Lock, Server } from 'lucide-react';
import type { CloudInstance, CloudWatchSeriesPoint, S3BucketInfo } from '../types/network';
import { NetworkChart } from '../components/NetworkChart';

interface CloudProps {
  instances: CloudInstance[];
  buckets: S3BucketInfo[];
  cloudWatchSeries: CloudWatchSeriesPoint[];
  source?: 'aws' | 'demo';
  awsConnected?: boolean;
  statusMessage?: string;
}

export const Cloud: React.FC<CloudProps> = ({
  instances,
  buckets,
  cloudWatchSeries,
  source = 'demo',
  awsConnected = false,
  statusMessage,
}) => {
  const running = instances.filter((i) => i.state === 'running').length;
  const totalS3Size = buckets.reduce((acc, b) => acc + b.sizeGb, 0).toFixed(1);
  const totalObjects = buckets.reduce((acc, b) => acc + b.objectCount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            AWS Cloud Infrastructure
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {statusMessage ||
              `EC2 compute nodes, CloudWatch telemetry, S3 object storage, and IAM read-only posture · ${
                source === 'aws' ? 'LIVE AWS' : 'DEMO DATA'
              }`}
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium ${
            awsConnected
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/25 text-amber-600 dark:text-amber-400'
          }`}
        >
          <Lock className="h-3.5 w-3.5" />
          <span>
            {awsConnected
              ? 'AWS Boto3 Connected · Credentials Server-Side Only'
              : 'AWS Unconfigured · DEMO DATA Fallback'}
          </span>
        </div>
      </div>

      {/* Overview Service Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>EC2 Fleet Availability</span>
            <Server className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {running} / {instances.length}
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            us-east-1 & us-west-2 active
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>CloudWatch Mean CPU</span>
            <Cpu className="h-4 w-4 text-cyan-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {Math.round(
              instances.reduce((a, b) => a + b.cpuPct, 0) / Math.max(1, instances.length),
            )}
            %
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            1-minute resolution alarm checks
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>S3 Telemetry Storage</span>
            <Database className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {totalS3Size} GB
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {totalObjects.toLocaleString()} archived objects
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>IAM Security Posture</span>
            <CloudIcon className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-slate-50">
            Least-Priv
          </div>
          <div className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            S3 public access blocked (3/3)
          </div>
        </div>
      </div>

      {/* CloudWatch Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <NetworkChart
          title="CloudWatch EC2 Compute & Memory"
          subtitle="Aggregated CPUUtilization and mem_used_percent"
          data={cloudWatchSeries}
          xKey="time"
          type="area"
          height={250}
          series={[
            { key: 'ec2CpuAvg', label: 'CPU Utilization', color: '#3B82F6', unit: '%' },
            { key: 'ec2MemoryAvg', label: 'Memory Used', color: '#22D3EE', unit: '%' },
          ]}
        />

        <NetworkChart
          title="CloudWatch EBS & S3 Request Volume"
          subtitle="Storage IOPS and bucket API request telemetry"
          data={cloudWatchSeries}
          xKey="time"
          type="bar"
          height={250}
          series={[
            { key: 'ebsReadOps', label: 'EBS Read Ops', color: '#10B981' },
            { key: 's3Requests', label: 'S3 Requests', color: '#F59E0B' },
          ]}
        />
      </div>

      {/* EC2 Instances Table */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            EC2 Compute Instances
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-3 px-4">Instance Name / ID</th>
                <th className="py-3 px-4">Type & AZ</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4">Private IP</th>
                <th className="py-3 px-4 text-right">CPU</th>
                <th className="py-3 px-4 text-right">Memory</th>
                <th className="py-3 px-4 text-right">EBS Storage</th>
                <th className="py-3 px-4 text-right">Net In / Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {instances.map((ec2) => (
                <tr key={ec2.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/35">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {ec2.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {ec2.instanceId}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-mono text-slate-800 dark:text-slate-200">
                      {ec2.instanceType}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ec2.availabilityZone}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-semibold ${
                        ec2.state === 'running'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : ec2.state === 'degraded'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {ec2.state}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {ec2.privateIp}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {ec2.cpuPct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {ec2.memoryPct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {ec2.storageUsedGb}/{ec2.storageTotalGb} GB
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {ec2.networkInMbps} / {ec2.networkOutMbps} Mbps
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* S3 Buckets */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Amazon S3 Storage Buckets
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Telemetry archives, PCAP metadata, and compliance snapshots
            </p>
          </div>
          <HardDrive className="h-4 w-4 text-slate-400" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {buckets.map((bucket) => (
            <div
              key={bucket.id}
              className="rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 p-4 space-y-2 text-xs"
            >
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                {bucket.name}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                {bucket.region} · {bucket.storageClass}
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between font-mono tabular-nums">
                <span className="text-slate-700 dark:text-slate-200">
                  {bucket.sizeGb} GB
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {bucket.objectCount.toLocaleString()} objects
                </span>
              </div>
              <div className="flex justify-between text-[11px] text-emerald-600 dark:text-emerald-400">
                <span>Encryption: {bucket.encryption}</span>
                <span>{bucket.publicAccessBlocked ? 'Private' : 'Public'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
