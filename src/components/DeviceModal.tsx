import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  DeviceCategory,
  DeviceFormInput,
  DeviceStatus,
  NetworkDevice,
} from '../types/network';
import { validateDeviceForm, type ValidationErrors } from '../utils/networkLogic';

const CATEGORIES: DeviceCategory[] = [
  'Router',
  'Switch',
  'Server',
  'Workstation',
  'Virtual Machine',
  'Other',
];

const STATUSES: DeviceStatus[] = ['Online', 'Degraded', 'Offline'];

interface DeviceFormModalProps {
  open: boolean;
  mode: 'add' | 'edit';
  initialDevice?: NetworkDevice | null;
  onClose: () => void;
  onSubmit: (input: DeviceFormInput, editingId?: string) => void;
}

export const DeviceFormModal: React.FC<DeviceFormModalProps> = ({
  open,
  mode,
  initialDevice,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState<DeviceFormInput>({
    name: '',
    ipAddress: '',
    macAddress: '',
    category: 'Router',
    status: 'Online',
    location: '',
    vendor: '',
    osVersion: '',
    snmpEnabled: true,
    icmpEnabled: true,
  });
  const [errors, setErrors] = useState<ValidationErrors>({});

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialDevice) {
      setForm({
        name: initialDevice.name,
        ipAddress: initialDevice.ipAddress,
        macAddress: initialDevice.macAddress,
        category: initialDevice.category,
        status: initialDevice.status,
        location: initialDevice.location,
        vendor: initialDevice.vendor,
        osVersion: initialDevice.osVersion,
        snmpEnabled: initialDevice.snmpEnabled,
        icmpEnabled: initialDevice.icmpEnabled,
      });
    } else {
      setForm({
        name: '',
        ipAddress: '',
        macAddress: '',
        category: 'Router',
        status: 'Online',
        location: '',
        vendor: '',
        osVersion: 'Ubuntu 24.04 LTS',
        snmpEnabled: true,
        icmpEnabled: true,
      });
    }
    setErrors({});
  }, [open, mode, initialDevice]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateDeviceForm(form);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    onSubmit(form, mode === 'edit' ? initialDevice?.id : undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="device-modal-title"
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {mode === 'add' ? 'Add Network Device' : `Edit ${initialDevice?.name}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close device modal"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dev-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Hostname *
              </label>
              <input
                id="dev-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. core-edge-09"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-500">{errors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="dev-ip"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                IP Address or FQDN *
              </label>
              <input
                id="dev-ip"
                type="text"
                value={form.ipAddress}
                onChange={(e) => setForm({ ...form, ipAddress: e.target.value })}
                placeholder="e.g. 10.20.4.9"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.ipAddress && (
                <p className="mt-1 text-xs text-red-500">{errors.ipAddress}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="dev-category"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Category
              </label>
              <select
                id="dev-category"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as DeviceCategory })
                }
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="dev-status"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Initial Status
              </label>
              <select
                id="dev-status"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as DeviceStatus })
                }
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="dev-location"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Location / Rack *
              </label>
              <input
                id="dev-location"
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="DC-East · Rack A02"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.location && (
                <p className="mt-1 text-xs text-red-500">{errors.location}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="dev-vendor"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Vendor / Model *
              </label>
              <input
                id="dev-vendor"
                type="text"
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                placeholder="Cisco Catalyst 9300"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.vendor && (
                <p className="mt-1 text-xs text-red-500">{errors.vendor}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="dev-mac"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                MAC Address (Optional)
              </label>
              <input
                id="dev-mac"
                type="text"
                value={form.macAddress}
                onChange={(e) => setForm({ ...form, macAddress: e.target.value })}
                placeholder="AA:BB:CC:DD:EE:FF"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.macAddress && (
                <p className="mt-1 text-xs text-red-500">{errors.macAddress}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="dev-os"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                OS / Firmware Version
              </label>
              <input
                id="dev-os"
                type="text"
                value={form.osVersion}
                onChange={(e) => setForm({ ...form, osVersion: e.target.value })}
                placeholder="IOS-XE 17.12"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="pt-1">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Telemetry Polling Protocols
            </span>
            <div className="flex items-center gap-6 text-xs text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.icmpEnabled}
                  onChange={(e) => setForm({ ...form, icmpEnabled: e.target.checked })}
                  className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                />
                <span>ICMP Ping (RTT & Packet Loss)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.snmpEnabled}
                  onChange={(e) => setForm({ ...form, snmpEnabled: e.target.checked })}
                  className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                />
                <span>SNMPv3 / psutil Metrics</span>
              </label>
            </div>
            {errors.protocol && (
              <p className="mt-1 text-xs text-red-500">{errors.protocol}</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
            >
              {mode === 'add' ? 'Save Device' : 'Update Device'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeviceDetailModalProps {
  device: NetworkDevice | null;
  onClose: () => void;
  onEdit: (device: NetworkDevice) => void;
}

export const DeviceDetailModal: React.FC<DeviceDetailModalProps> = ({
  device,
  onClose,
  onEdit,
}) => {
  if (!device) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="detail-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {device.name}
            </h2>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {device.ipAddress} · {device.category} · {device.status}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close device details"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80">
              <div className="text-slate-500 dark:text-slate-400">Latency</div>
              <div className="mt-1 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {device.status === 'Offline' ? 'Unreachable' : `${device.latencyMs} ms`}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80">
              <div className="text-slate-500 dark:text-slate-400">Packet Loss</div>
              <div className="mt-1 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {device.packetLossPct.toFixed(2)}%
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80">
              <div className="text-slate-500 dark:text-slate-400">CPU / Memory</div>
              <div className="mt-1 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {device.cpuPct}% / {device.memoryPct}%
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80">
              <div className="text-slate-500 dark:text-slate-400">Throughput</div>
              <div className="mt-1 text-base font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {device.bandwidthMbps} Mbps
              </div>
            </div>
          </div>

          <dl className="divide-y divide-slate-200 dark:divide-slate-800/80">
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Vendor / Hardware</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">{device.vendor}</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Operating System</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">{device.osVersion}</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">MAC Address</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">{device.macAddress || '—'}</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Site Location</dt>
              <dd className="text-slate-900 dark:text-slate-100">{device.location}</dd>
            </div>
            <div className="py-2 flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Probes Enabled</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">
                {[device.icmpEnabled && 'ICMP', device.snmpEnabled && 'SNMPv3']
                  .filter(Boolean)
                  .join(' · ')}
              </dd>
            </div>
          </dl>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-300"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(device);
              }}
              className="px-4 py-2 rounded-lg bg-blue-600 font-medium text-white hover:bg-blue-700"
            >
              Edit Device
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DeleteConfirmModalProps {
  device: NetworkDevice | null;
  onCancel: () => void;
  onConfirm: (id: string) => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  device,
  onCancel,
  onConfirm,
}) => {
  if (!device) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4">
        <h2
          id="delete-modal-title"
          className="text-base font-semibold text-slate-900 dark:text-slate-100"
        >
          Remove {device.name}?
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          Removing <span className="font-mono font-semibold">{device.ipAddress}</span> stops
          ICMP and SNMP polling for this node and removes it from active fleet KPIs.
        </p>
        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(device.id)}
            className="px-4 py-2 rounded-lg bg-red-600 text-xs font-medium text-white hover:bg-red-700"
          >
            Confirm Delete
          </button>
        </div>
      </div>
    </div>
  );
};
