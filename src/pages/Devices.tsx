import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import type {
  DeviceCategory,
  DeviceFormInput,
  DeviceStatus,
  NetworkDevice,
  SystemSettings,
} from '../types/network';
import {
  filterAndSortDevices,
  type DeviceSortKey,
  type SortDirection,
} from '../utils/networkLogic';
import { DeviceTable } from '../components/DeviceTable';
import {
  DeleteConfirmModal,
  DeviceDetailModal,
  DeviceFormModal,
} from '../components/DeviceModal';

interface DevicesProps {
  devices: NetworkDevice[];
  settings: SystemSettings;
  onAddDevice: (input: DeviceFormInput) => void;
  onEditDevice: (id: string, input: DeviceFormInput) => void;
  onDeleteDevice: (id: string) => void;
  initialInspectedDevice?: NetworkDevice | null;
  onClearInitialInspect?: () => void;
}

const CATEGORY_FILTERS: Array<DeviceCategory | 'All'> = [
  'All',
  'Router',
  'Switch',
  'Server',
  'Workstation',
  'Virtual Machine',
  'Other',
];

const STATUS_FILTERS: Array<DeviceStatus | 'All'> = [
  'All',
  'Online',
  'Degraded',
  'Offline',
];

export const Devices: React.FC<DevicesProps> = ({
  devices,
  settings,
  onAddDevice,
  onEditDevice,
  onDeleteDevice,
  initialInspectedDevice,
  onClearInitialInspect,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<DeviceCategory | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<DeviceStatus | 'All'>('All');
  const [sortKey, setSortKey] = useState<DeviceSortKey>('name');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'add' | 'edit'>('add');
  const [editingDevice, setEditingDevice] = useState<NetworkDevice | null>(null);
  const [inspectedDevice, setInspectedDevice] = useState<NetworkDevice | null>(
    initialInspectedDevice ?? null,
  );
  const [deletingDevice, setDeletingDevice] = useState<NetworkDevice | null>(null);

  useEffect(() => {
    if (initialInspectedDevice) {
      setInspectedDevice(initialInspectedDevice);
    }
  }, [initialInspectedDevice]);

  const visibleDevices = useMemo(
    () =>
      filterAndSortDevices(devices, {
        search,
        category: categoryFilter,
        status: statusFilter,
        sortKey,
        sortDir,
      }),
    [devices, search, categoryFilter, statusFilter, sortKey, sortDir],
  );

  const handleSort = (key: DeviceSortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  return (
    <div className="space-y-5">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Network Devices Inventory
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {visibleDevices.length} of {devices.length} monitored hosts · ICMP & SNMPv3 polling
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormMode('add');
            setEditingDevice(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add Device</span>
        </button>
      </div>

      {/* Filters toolbar */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search hostname, IP, vendor, location..."
            aria-label="Filter devices"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Category</span>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as DeviceCategory | 'All')
              }
              className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
            >
              {CATEGORY_FILTERS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as DeviceStatus | 'All')
              }
              className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
            >
              {STATUS_FILTERS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Table */}
      <DeviceTable
        devices={visibleDevices}
        settings={settings}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        onInspect={(d) => setInspectedDevice(d)}
        onEdit={(d) => {
          setFormMode('edit');
          setEditingDevice(d);
          setFormOpen(true);
        }}
        onDelete={(d) => setDeletingDevice(d)}
      />

      {/* Modals */}
      <DeviceFormModal
        open={formOpen}
        mode={formMode}
        initialDevice={editingDevice}
        onClose={() => setFormOpen(false)}
        onSubmit={(input, id) => {
          if (id) onEditDevice(id, input);
          else onAddDevice(input);
        }}
      />

      <DeviceDetailModal
        device={inspectedDevice}
        onClose={() => {
          setInspectedDevice(null);
          onClearInitialInspect?.();
        }}
        onEdit={(d) => {
          setFormMode('edit');
          setEditingDevice(d);
          setFormOpen(true);
        }}
      />

      <DeleteConfirmModal
        device={deletingDevice}
        onCancel={() => setDeletingDevice(null)}
        onConfirm={(id) => {
          onDeleteDevice(id);
          setDeletingDevice(null);
        }}
      />
    </div>
  );
};
