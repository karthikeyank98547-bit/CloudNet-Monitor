import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Network, ShieldCheck } from 'lucide-react';
import { LOGIN_BACKDROP_IMAGE } from '../data/demoData';
import { validateLoginForm, type ValidationErrors } from '../utils/networkLogic';
import { setAuthToken } from '../services/api';
import { monitoringService, type BackendAuthUser } from '../services/monitoringService';

interface LoginProps {
  apiBaseUrl?: string;
  onLoginSuccess: (
    email: string,
    rememberMe: boolean,
    backendUser?: BackendAuthUser,
  ) => void;
}

export const Login: React.FC<LoginProps> = ({ apiBaseUrl, onLoginSuccess }) => {
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [email, setEmail] = useState('m.vance@cloudnet-noc.io');
  const [name, setName] = useState('Marcus Vance');
  const [role, setRole] = useState<'SOC Analyst' | 'Cloud Architect' | 'Viewer'>('SOC Analyst');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [backendReachable, setBackendReachable] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    let hasConfiguredUrl = Boolean(
      (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL,
    );
    try {
      if (localStorage.getItem('cloudnet_api_base_url')?.trim()) {
        hasConfiguredUrl = true;
      }
    } catch {
      // Ignore storage access errors
    }
    if (!hasConfiguredUrl) {
      return () => {
        active = false;
      };
    }

    const probeAuth = async () => {
      const res = await monitoringService.getAuthSetupStatus(apiBaseUrl);
      if (!active) return;
      if (res.ok && res.data) {
        setBackendReachable(true);
        setNeedsSetup(Boolean(res.data.needsSetup));
      } else {
        setBackendReachable(false);
      }
    };
    probeAuth();
    return () => {
      active = false;
    };
  }, [apiBaseUrl]);

  const isRegistrationFlow = !needsSetup && authMode === 'register';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateLoginForm(email, password);
    if ((needsSetup || isRegistrationFlow) && !name.trim()) {
      validation.name = 'Operator full name is required.';
    } else if ((needsSetup || isRegistrationFlow) && name.trim().length < 2) {
      validation.name = 'Name must be at least 2 characters.';
    }
    if ((needsSetup || isRegistrationFlow) && password.length >= 6 && password.length < 8) {
      validation.password = 'Account password must be at least 8 characters.';
    }
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    setErrors({});
    setAuthStatus(null);
    setSubmitting(true);

    const res = needsSetup
      ? await monitoringService.setupAdmin(
          { name: name.trim() || 'Network Administrator', email: email.trim(), password },
          apiBaseUrl,
        )
      : isRegistrationFlow
        ? await monitoringService.registerUser(
            { name: name.trim(), email: email.trim(), password, role },
            apiBaseUrl,
          )
        : await monitoringService.login(email.trim(), password, apiBaseUrl);

    setSubmitting(false);

    if (res.ok && res.data) {
      setAuthToken(res.data.token);
      onLoginSuccess(res.data.user.email, rememberMe, res.data.user);
      return;
    }

    if (res.connectionStatus === 'connected') {
      setAuthStatus(res.error ?? 'Authentication failed. Check credentials.');
      return;
    }

    // Flask server is not running in this environment: continue in demonstration session
    setAuthToken(null);
    onLoginSuccess(email.trim(), rememberMe);
  };

  return (
    <div className="min-h-screen bg-[#080D19] text-slate-100 grid grid-cols-1 lg:grid-cols-2">
      {/* Left visual architectural panel */}
      <div className="relative hidden lg:flex flex-col justify-between p-10 overflow-hidden border-r border-slate-800/80">
        <img
          src={LOGIN_BACKDROP_IMAGE}
          alt="CloudNet Monitor network operations fiber architecture"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#080D19] via-[#080D19]/75 to-[#080D19]/50"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-lg">
            <Network className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight">CloudNet Monitor</span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            Cloud-Based Intelligent Network Monitoring & Management
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Unified real-time ICMP/SNMP telemetry, interactive network topology mapping, AWS CloudWatch observability, and incident response.
          </p>
          <div className="pt-2 flex items-center gap-4 text-xs font-mono text-slate-400">
            <span>Flask REST API</span>
            <span aria-hidden="true">·</span>
            <span>PostgreSQL</span>
            <span aria-hidden="true">·</span>
            <span>AWS EC2 & S3</span>
          </div>
        </div>
      </div>

      {/* Right login form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white">
              <Network className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight">CloudNet Monitor</span>
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-50">
              {needsSetup
                ? 'Initialize Administrator Account'
                : isRegistrationFlow
                  ? 'Register Operator Account'
                  : 'Sign in to Operations Console'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {needsSetup ? (
                <>
                  First-run Flask setup detected. Create the primary administrator via{' '}
                  <code className="font-mono text-slate-300">/api/auth/setup-admin</code>.
                </>
              ) : isRegistrationFlow ? (
                <>
                  Provision a new console operator via{' '}
                  <code className="font-mono text-slate-300">/api/auth/register</code> with bcrypt password hashing.
                </>
              ) : (
                <>
                  Enter operator credentials to authenticate with{' '}
                  <code className="font-mono text-slate-300">/api/auth/login</code> or preview with demonstration telemetry.
                </>
              )}
            </p>
          </div>

          {!needsSetup && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 p-1 rounded-lg bg-[#0D1424] border border-slate-800 text-xs font-medium"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signin'}
                onClick={() => {
                  setAuthMode('signin');
                  setErrors({});
                  setAuthStatus(null);
                }}
                className={`py-2 rounded-md transition-colors ${
                  authMode === 'signin'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'register'}
                onClick={() => {
                  setAuthMode('register');
                  setErrors({});
                  setAuthStatus(null);
                  if (email === 'm.vance@cloudnet-noc.io') {
                    setEmail('');
                    setName('');
                  }
                }}
                className={`py-2 rounded-md transition-colors ${
                  authMode === 'register'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Register Account
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {(needsSetup || isRegistrationFlow) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={needsSetup ? 'sm:col-span-2' : ''}>
                  <label
                    htmlFor="login-name"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    {needsSetup ? 'Administrator Name' : 'Full Name'}
                  </label>
                  <input
                    id="login-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full h-10 px-3.5 rounded-lg bg-[#0D1424] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-red-400">{errors.name}</p>
                  )}
                </div>

                {isRegistrationFlow && (
                  <div>
                    <label
                      htmlFor="register-role"
                      className="block text-xs font-medium text-slate-300 mb-1.5"
                    >
                      RBAC Role
                    </label>
                    <select
                      id="register-role"
                      value={role}
                      onChange={(e) =>
                        setRole(
                          e.target.value as 'SOC Analyst' | 'Cloud Architect' | 'Viewer',
                        )
                      }
                      className="w-full h-10 px-3 rounded-lg bg-[#0D1424] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="SOC Analyst">SOC Analyst</option>
                      <option value="Cloud Architect">Cloud Architect</option>
                      <option value="Viewer">Viewer</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Corporate Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@cloudnet-noc.io"
                className="w-full h-10 px-3.5 rounded-lg bg-[#0D1424] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-400">{errors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={
                    needsSetup || isRegistrationFlow ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    needsSetup || isRegistrationFlow
                      ? 'Minimum 8 characters'
                      : 'Minimum 6 characters'
                  }
                  className="w-full h-10 pl-3.5 pr-10 rounded-lg bg-[#0D1424] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs text-red-400">{errors.password}</p>
              )}
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-600 bg-[#0D1424] text-blue-600"
                />
                <span>Remember session</span>
              </label>
              <span className="inline-flex items-center gap-1 text-slate-400">
                <Lock className="h-3 w-3" />
                {backendReachable ? 'Flask JWT Ready' : 'Offline Demo Ready'}
              </span>
            </div>

            {authStatus && (
              <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-400">
                {authStatus}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
            >
              {submitting
                ? 'Authenticating...'
                : needsSetup
                  ? 'Create Admin & Sign In'
                  : isRegistrationFlow
                    ? 'Create Account & Sign In'
                    : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800/80 space-y-3">
            <button
              type="button"
              onClick={() => {
                setAuthToken(null);
                onLoginSuccess(email || 'm.vance@cloudnet-noc.io', true);
              }}
              className="w-full h-10 rounded-lg border border-slate-700 bg-[#0D1424] text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2"
            >
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              <span>Enter Demo Workspace (Simulated Telemetry)</span>
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              No credentials are hardcoded; backend authentication integrates via Flask JWT.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
