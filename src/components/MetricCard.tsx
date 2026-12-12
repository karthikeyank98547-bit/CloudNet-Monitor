import React from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';

export type MetricTone = 'blue' | 'emerald' | 'amber' | 'red' | 'cyan';

interface MetricCardProps {
  title: string;
  value: string | number;
  statusLabel: string;
  tone: MetricTone;
  icon: React.ComponentType<{ className?: string }>;
  trendData: Array<{ v: number }>;
  subtitle?: string;
}

const TONE_MAP: Record<
  MetricTone,
  { stroke: string; fill: string; text: string; iconBg: string }
> = {
  blue: {
    stroke: '#3B82F6',
    fill: '#3B82F6',
    text: 'text-blue-600 dark:text-blue-400',
    iconBg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  },
  cyan: {
    stroke: '#22D3EE',
    fill: '#22D3EE',
    text: 'text-cyan-600 dark:text-cyan-400',
    iconBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400',
  },
  emerald: {
    stroke: '#10B981',
    fill: '#10B981',
    text: 'text-emerald-600 dark:text-emerald-400',
    iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  },
  amber: {
    stroke: '#F59E0B',
    fill: '#F59E0B',
    text: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  },
  red: {
    stroke: '#EF4444',
    fill: '#EF4444',
    text: 'text-red-600 dark:text-red-400',
    iconBg: 'bg-red-500/10 text-red-600 dark:text-red-400',
  },
};

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  statusLabel,
  tone,
  icon: Icon,
  trendData,
  subtitle,
}) => {
  const styles = TONE_MAP[tone];

  return (
    <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4 flex flex-col justify-between gap-3 transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {title}
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {value}
          </div>
        </div>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.iconBg}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 text-xs">
          <span className={`font-semibold ${styles.text}`}>{statusLabel}</span>
          {subtitle && (
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {subtitle}
            </span>
          )}
        </div>

        <div className="h-9 w-20 shrink-0" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData}>
              <Area
                type="monotone"
                dataKey="v"
                stroke={styles.stroke}
                strokeWidth={1.75}
                fill={styles.fill}
                fillOpacity={0.14}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
