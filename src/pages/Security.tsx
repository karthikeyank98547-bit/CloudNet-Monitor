import React, { useState } from 'react';
import { KeyRound, ShieldAlert, ShieldCheck, UserCog, Users } from 'lucide-react';
import type { ApiConnectionStatus, AuditLogEntry, AuthUser } from '../types/network';
import {
  AUDIT_LOGS,
  FIREWALL_POLICIES,
  LOGIN_HISTORY,
  SECURITY_ROLES,
} from '../data/demoData';

interface SecurityProps {
  auditLogs?: AuditLogEntry[];
  isLiveAudit?: boolean;
  currentUser?: AuthUser;
  apiStatus?: ApiConnectionStatus;
  onUpdateProfile?: (payload: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<{ ok: boolean; message: string }>;
}

export const Security: React.FC<SecurityProps> = ({
  auditLogs,
  isLiveAudit = false,
  currentUser,
  apiStatus = 'demo',
  onUpdateProfile,
}) => {
  const effectiveAuditLogs =
    auditLogs && auditLogs.length > 0 ? auditLogs : AUDIT_LOGS;
  const [profileName, setProfileName] = useState(currentUser?.name ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [sessions, setSessions] = useState([
    {
      id: 'sess-1',
      user: 'Marcus Vance',
      role: 'Network Administrator',
      ip: '10.20.40.104',
      client: 'Chromium 131 · Ubuntu',
      activeSince: '1h 28m',
      current: true,
    },
    {
      id: 'sess-2',
      user: 'Elena Rostova',
      role: 'Cloud Architect',
      ip: '10.30.40.18',
      client: 'Firefox 133 · macOS',
      activeSince: '2h 04m',
      current: false,
    },
  ]);

  const revokeSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile) return;
    setSavingProfile(true);
    const result = await onUpdateProfile({
      name: profileName.trim() || undefined,
      currentPassword: currentPassword || undefined,
      newPassword: newPassword || undefined,
    });
    setSavingProfile(false);
    setProfileMsg({ ok: result.ok, text: result.message });
    if (result.ok) {
      setCurrentPassword('');
      setNewPassword('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Security Center & Access Governance
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Role-based access control, active administrative sessions, audit logs, and perimeter firewall rules ·{' '}
          {isLiveAudit ? 'API LIVE' : 'DEMO DATA'}
        </p>
      </div>

      {/* Operator Profile Management */}
      {currentUser && onUpdateProfile && (
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-cyan-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Operator Profile & Credential Rotation
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {currentUser.email} · {currentUser.role} ({apiStatus === 'connected' ? 'PUT /api/auth/profile' : 'Local Session'})
            </span>
          </div>

          <form onSubmit={handleProfileSave} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label
                htmlFor="sec-profile-name"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Display Name
              </label>
              <input
                id="sec-profile-name"
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="sec-current-pw"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                Current Password (optional)
              </label>
              <input
                id="sec-current-pw"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required to change password"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="sec-new-pw"
                className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
              >
                New Password (min 8 chars)
              </label>
              <input
                id="sec-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Leave blank to keep unchanged"
                className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="h-9 px-4 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {savingProfile ? 'Updating...' : 'Save Profile'}
            </button>
          </form>

          {profileMsg && (
            <p
              className={`mt-3 text-xs ${
                profileMsg.ok
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {profileMsg.text}
            </p>
          )}
        </div>
      )}

      {/* RBAC Matrix */}
      <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users className="h-4 w-4 text-blue-500" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Role-Based Access Control (RBAC)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {SECURITY_ROLES.map((role) => (
            <div
              key={role.id}
              className="rounded-lg bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-800/80 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {role.name}
                </span>
                <span className="font-mono text-xs text-blue-600 dark:text-blue-400">
                  {role.memberCount} users
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {role.description}
              </p>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300">
                {role.permissions.join(' · ')}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Active Sessions + Firewall Status */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-cyan-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Active Authenticated Sessions
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              TLS 1.3 · JWT HttpOnly
            </span>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
            {sessions.map((sess) => (
              <div
                key={sess.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {sess.user}{' '}
                    {sess.current && (
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        (Current Session)
                      </span>
                    )}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                    {sess.role} · <span className="font-mono">{sess.ip}</span> · {sess.client}
                  </div>
                </div>
                {!sess.current && (
                  <button
                    type="button"
                    onClick={() => revokeSession(sess.id)}
                    className="px-3 py-1.5 rounded-lg border border-red-500/40 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 whitespace-nowrap"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Perimeter Firewall Policy Overview
              </h3>
            </div>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Enforcing
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Rule</th>
                  <th className="py-2.5 px-4">Proto / Port</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4 text-right">24h Hits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {FIREWALL_POLICIES.map((fw) => (
                  <tr key={fw.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {fw.ruleName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {fw.cidr}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {fw.protocol}/{fw.portRange}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`font-semibold ${
                          fw.action === 'Allow'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {fw.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      {fw.hits24h.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Audit Logs & Login History */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              User Activity & Audit Logs
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Actor</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Outcome</th>
                  <th className="py-2.5 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {effectiveAuditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {log.actor}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {log.sourceIp}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      <div>{log.action}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {log.target}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`font-semibold ${
                          log.outcome === 'Success'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {log.outcome}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800/80 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Authentication & Login History
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#080D19]/70 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 px-4">Principal</th>
                  <th className="py-2.5 px-4">Origin IP</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {LOGIN_HISTORY.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-slate-900 dark:text-slate-100">
                        {entry.email}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {entry.userAgent}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {entry.sourceIp}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`font-semibold ${
                          entry.status === 'Failed Attempt'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {new Date(entry.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
