import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export interface ChartSeriesConfig {
  key: string;
  label: string;
  color: string;
  unit?: string;
}

interface NetworkChartProps {
  title: string;
  subtitle?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Array<Record<string, any>>;
  xKey: string;
  series: ChartSeriesConfig[];
  type?: 'area' | 'line' | 'bar';
  height?: number;
  loading?: boolean;
  rightSlot?: React.ReactNode;
}

export const NetworkChart: React.FC<NetworkChartProps> = ({
  title,
  subtitle,
  data,
  xKey,
  series,
  type = 'area',
  height = 260,
  loading = false,
  rightSlot,
}) => {
  return (
    <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
        {rightSlot}
      </div>

      {loading ? (
        <div
          style={{ height }}
          className="w-full rounded-lg bg-slate-100 dark:bg-slate-800/40 animate-pulse"
        />
      ) : data.length === 0 ? (
        <div
          style={{ height }}
          className="flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg"
        >
          No telemetry points recorded for this window.
        </div>
      ) : (
        <div style={{ height }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            {type === 'area' ? (
              <AreaChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  {series.map((s) => (
                    <linearGradient
                      key={s.key}
                      id={`grad-${s.key}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor={s.color} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={s.color} stopOpacity={0.0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.14)"
                  vertical={false}
                />
                <XAxis
                  dataKey={xKey}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={28}
                  padding={{ left: 8, right: 14 }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1424',
                    borderColor: 'rgba(148, 163, 184, 0.2)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                {series.map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.unit ? `${s.label} (${s.unit})` : s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    fill={`url(#grad-${s.key})`}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            ) : type === 'line' ? (
              <LineChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.14)"
                  vertical={false}
                />
                <XAxis
                  dataKey={xKey}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={28}
                  padding={{ left: 8, right: 14 }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1424',
                    borderColor: 'rgba(148, 163, 184, 0.2)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                {series.map((s) => (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.unit ? `${s.label} (${s.unit})` : s.label}
                    stroke={s.color}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            ) : (
              <BarChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148, 163, 184, 0.14)"
                  vertical={false}
                />
                <XAxis
                  dataKey={xKey}
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={28}
                  padding={{ left: 8, right: 14 }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D1424',
                    borderColor: 'rgba(148, 163, 184, 0.2)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#F1F5F9',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                {series.map((s) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.unit ? `${s.label} (${s.unit})` : s.label}
                    fill={s.color}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
