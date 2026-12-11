import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Landmark,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wheat,
} from 'lucide-react';
import { apiFetch } from '../api';
import adminShieldImg from '../assets/images/admin_login_3d_shield_1796908665989.jpg';
import riceImg from '../assets/images/commodity_rice_1796812990052.jpg';
import { useLanguage } from '../context/LanguageContext';
import type { AuthStatusResponse, AuthUser } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';

const REMEMBER_EMAIL_KEY = 'sr_admin_remember_email';
const LEGACY_ADMIN_EMAILS = new Set(['admin@smartration.demo', 'chief.admin@gov.in', '__pending_admin_setup__']);

interface AdminLogin3DProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
  onBackToService: () => void;
}

export function AdminLogin3D({ onAuthenticated, onBackToService }: AdminLogin3DProps) {
  const { lang, tr } = useLanguage();
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [email, setEmail] = useState(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
      if (LEGACY_ADMIN_EMAILS.has(saved.trim().toLowerCase())) {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
        return '';
      }
      return saved;
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
      return Boolean(saved && !LEGACY_ADMIN_EMAILS.has(saved.trim().toLowerCase()));
    } catch {
      return false;
    }
  });

  // One-time secure Admin Credential Setup state (active only while Admin credentials are unclaimed)
  const [setupIdentifier, setSetupIdentifier] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirmPassword, setSetupConfirmPassword] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [showSetupPassword, setShowSetupPassword] = useState(false);
  const [showSetupConfirmPassword, setShowSetupConfirmPassword] = useState(false);
  const [showSetupToken, setShowSetupToken] = useState(false);
  const [setupLoading, setSetupLoading] = useState(false);

  // Authorized Admin password recovery panel state (shown only when user clicks "Forgot Password?")
  const [showRecoveryPanel, setShowRecoveryPanel] = useState(false);
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [authorizationToken, setAuthorizationToken] = useState('');
  const [showAuthToken, setShowAuthToken] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    void apiFetch<AuthStatusResponse>('/api/auth/status')
      .then((status) => {
        if (!active) return;
        setAuthStatus(status);
        if (!status.adminClaimed && !status.envAdminPasscodeSet) {
          try {
            localStorage.removeItem(REMEMBER_EMAIL_KEY);
          } catch {
            // Ignore storage cleanup errors
          }
          setEmail('');
          setRememberMe(false);
        }
      })
      .catch(() => {
        // Fallback cleanly to standard login if status check fails
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isSetupMode = Boolean(authStatus && !authStatus.adminClaimed && !authStatus.envAdminPasscodeSet);

  async function handleAdminSetup(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const cleanId = setupIdentifier.trim();
    if (cleanId.length < 3 || cleanId.length > 100 || /\s/.test(cleanId)) {
      setError('Enter a valid Admin Username / Admin ID (3-100 characters, no spaces).');
      return;
    }
    if (setupPassword.trim().length < 8) {
      setError('New administrator password must be at least 8 characters.');
      return;
    }
    if (setupPassword !== setupConfirmPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }
    if (authStatus?.adminRequiresInitToken && !setupToken.trim()) {
      setError('Enter the configured server initialization token.');
      return;
    }

    setSetupLoading(true);
    try {
      const payload: Record<string, string> = {
        identifier: cleanId,
        password: setupPassword.trim(),
      };
      if (authStatus?.adminRequiresInitToken && setupToken.trim()) {
        payload.setupToken = setupToken.trim();
      }

      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/bootstrap-admin', {
        method: 'POST',
        body: payload,
      });

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, cleanId);
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage failures
      }

      setSetupPassword('');
      setSetupConfirmPassword('');
      setSetupToken('');
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save new administrator credentials.');
    } finally {
      setSetupLoading(false);
    }
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);
    try {
      if (rememberMe && email.trim()) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
      }
    } catch {
      // Ignore storage failures
    }

    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { identifier: email.trim(), password, role: 'admin' },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid administrator credentials.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAuthorizedRecovery(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const targetId = (recoveryIdentifier || email).trim();
    if (!targetId) {
      setError('Enter your existing Admin username.');
      return;
    }
    if (newPassword.trim().length < 8) {
      setError('New administrator password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setRecoveryLoading(true);
    try {
      const res = await apiFetch<{ recovered: boolean; message: string }>('/api/auth/admin-recover', {
        method: 'POST',
        body: {
          authorizationToken: authorizationToken.trim(),
          identifier: targetId,
          newPassword: newPassword.trim(),
        },
      });
      setEmail(targetId);
      setPassword('');
      setAuthorizationToken('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowRecoveryPanel(false);
      setSuccessMessage(res.message || 'Administrator password updated. Sign in with your new password.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authorized administrator recovery failed.');
    } finally {
      setRecoveryLoading(false);
    }
  }

  const voiceText = isSetupMode
    ? lang === 'kn'
      ? 'ಸುರಕ್ಷಿತ ನಿರ್ವಾಹಕರ ಹೊಸ ಲಾಗಿನ್ ವಿವರಗಳ ಸೆಟಪ್. ನಿಮ್ಮ ಹೊಸ ನಿರ್ವಾಹಕರ ಬಳಕೆದಾರ ಹೆಸರು ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ ಉಳಿಸಿ.'
      : lang === 'hi'
        ? 'सुरक्षित प्रशासक क्रेडेंशियल सेटअप। अपना नया एडमिन यूजरनेम और पासवर्ड दर्ज करें और सेव करें।'
        : 'Secure Administrator Credential Setup. Enter your chosen new Admin username and password to initialize administrator access.'
    : lang === 'kn'
      ? 'ನಿರ್ವಾಹಕರ ಲಾಗಿನ್ ಪುಟ. ನಿಮ್ಮ ಅಧಿಕೃತ ನಿರ್ವಾಹಕರ ಬಳಕೆದಾರ ಹೆಸರು ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ ಲಾಗಿನ್ ಒತ್ತಿ.'
      : lang === 'hi'
        ? 'प्रशासक लॉगिन पृष्ठ। अपना आधिकारिक एडमिन यूजरनेम और पासवर्ड दर्ज करें और लॉगिन दबाएं।'
        : 'Administrator Login Portal. Enter your Admin username and password, then press Login to open the Admin Dashboard.';

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071b14] via-[#0f2d24] to-[#05140e] text-[#fffdf5] flex flex-col relative overflow-x-hidden">
      {/* 3D Lighting & Depth Backdrop Orbs */}
      <div className="absolute -top-24 -left-24 w-[460px] h-[460px] bg-emerald-400/15 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute top-1/3 right-[-8%] w-[520px] h-[520px] bg-amber-400/12 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute -bottom-32 left-1/3 w-[440px] h-[440px] bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Subtle Floating Security & Ration 3D Cards */}
      <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-amber-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md absolute top-24 left-10 z-10 animate-float-slow pointer-events-none">
        <div className="w-8 h-8 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-[#fffdf5]">RBAC Protected</p>
          <p className="text-[10px] text-emerald-200">Immutable Audit Logs</p>
        </div>
      </div>

      <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-emerald-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md absolute bottom-20 left-12 z-10 animate-float-delayed pointer-events-none">
        <div className="w-9 h-9 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={riceImg} alt="Ration Grain Pool" className="w-full h-full object-cover" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-amber-300">PDS Grain Oversight</p>
          <p className="text-[10px] text-[#faf6ea]/80">District &amp; Shop Supply</p>
        </div>
      </div>

      <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-amber-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md absolute top-28 right-12 z-10 animate-float-delayed pointer-events-none">
        <div className="w-8 h-8 rounded-xl bg-emerald-400/20 border border-emerald-300/40 flex items-center justify-center text-emerald-300">
          <Landmark className="w-4 h-4" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-[#fffdf5]">Gov PDS Authority</p>
          <p className="text-[10px] text-amber-200/85">Verified Token Control</p>
        </div>
      </div>

      {/* Top Header */}
      <header className="relative z-20 bg-[#0a231b]/85 backdrop-blur-xl border-b border-amber-500/25 px-3.5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={onBackToService}
          className="group inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-semibold transition-all shadow-[0_6px_18px_rgba(0,0,0,0.3)] hover:-translate-y-0.5"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform shrink-0" />
          <span className="whitespace-nowrap">Back to Service Options</span>
        </button>

        <div className="flex items-center gap-2">
          <SpeakButton text={voiceText} compact />
          <LanguageSwitcher dark />
        </div>
      </header>

      {/* Main 3D Admin Login / Setup Stage */}
      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center animate-fade-in">
          {/* Left Column: 3D Government Emblem & Security Highlights */}
          <div className="lg:col-span-6 space-y-4 sm:space-y-5 text-center lg:text-left min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-400/15 border border-emerald-400/35 text-emerald-300 text-[11px] sm:text-xs font-semibold tracking-wider shadow-md max-w-full">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">SMART RATION DISTRIBUTION MANAGEMENT SYSTEM</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-black tracking-tight text-[#fffdf5] drop-shadow-[0_8px_20px_rgba(0,0,0,0.75)]">
                {isSetupMode ? 'ADMIN CREDENTIAL SETUP' : 'ADMIN LOGIN'}
              </h1>
              <p className="text-xs sm:text-sm lg:text-base text-[#faf6ea]/85 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                {isSetupMode
                  ? 'Previous Administrator credentials have been cleared while keeping your existing Admin account and database records intact. Configure your new Admin credentials below.'
                  : 'Authorized Food & Civil Supplies Command Console for managing districts, Fair Price Shops, monthly food grain allocations, and audit logs.'}
              </p>
            </div>

            {/* 3D Layered Government Emblem Container */}
            <div className="relative max-w-md mx-auto lg:mx-0 group">
              <div className="absolute -inset-2 bg-gradient-to-r from-amber-400/40 via-emerald-400/30 to-amber-500/40 rounded-3xl blur-xl opacity-60 group-hover:opacity-90 transition-opacity duration-500" />
              <div className="relative bg-gradient-to-br from-[#1b4d3e]/95 via-[#0f2d24]/95 to-[#0a231b]/95 border border-amber-400/35 rounded-3xl p-3 sm:p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-amber-400/30 shadow-inner">
                  <ResilientImage
                    src={adminShieldImg}
                    alt="3D Administrator Security Shield and Government Administration Emblem"
                    className="w-full h-full object-cover transform group-hover:scale-[1.03] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071b14]/85 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#071b14]/85 backdrop-blur-md border border-amber-400/30 text-[11px] sm:text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300 truncate">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {isSetupMode ? 'One-Time Credential Lock' : 'Encrypted Session Auth'}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-mono text-[11px] shrink-0">
                      <Wheat className="w-3.5 h-3.5" />
                      PDS Admin
                    </span>
                  </div>
                </div>

                {/* Governance Feature Row */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-[#0a231b]/80 border border-emerald-400/20">
                    <ShieldCheck className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                    <p className="text-[11px] font-semibold text-[#fffdf5]">Role Guard</p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0a231b]/80 border border-emerald-400/20">
                    <Landmark className="w-4 h-4 text-emerald-300 mx-auto mb-1" />
                    <p className="text-[11px] font-semibold text-[#fffdf5]">Gov Records</p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0a231b]/80 border border-emerald-400/20">
                    <KeyRound className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                    <p className="text-[11px] font-semibold text-[#fffdf5]">Audit Ready</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Cream-White & Forest-Green 3D Glassmorphic Card */}
          <div className="lg:col-span-6 flex justify-center min-w-0">
            <div className="w-full max-w-md relative group">
              {/* Outer 3D Glow & Shadow Depth */}
              <div className="absolute -inset-1 bg-gradient-to-br from-amber-400/45 via-emerald-400/25 to-amber-500/45 rounded-[2rem] blur-lg opacity-60 pointer-events-none" />

              <div className="relative bg-gradient-to-b from-[#fffdf5] to-[#f4f7f1] text-slate-900 rounded-[1.75rem] sm:rounded-[1.85rem] border border-amber-300/60 shadow-[0_28px_70px_rgba(0,0,0,0.72),inset_0_2px_0_rgba(255,255,255,0.9)] p-5 sm:p-8">
                {/* Card Header */}
                <div className="flex items-start justify-between gap-3 pb-4 sm:pb-5 border-b border-emerald-900/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#0f2d24] to-[#1b4d3e] text-amber-300 flex items-center justify-center shadow-[0_10px_20px_rgba(15,45,36,0.35)] border border-amber-400/40 shrink-0">
                      {isSetupMode ? (
                        <KeyRound className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : (
                        <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#0f2d24] tracking-tight truncate">
                        {isSetupMode ? 'Set New Admin Credentials' : 'Administrator Sign In'}
                      </h2>
                      <p className="text-xs text-emerald-800/80 font-medium mt-0.5 truncate">
                        {isSetupMode ? 'One-Time Secure Account Setup' : tr('adminConsole')}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-300 text-[11px] font-bold text-[#0f2d24] shrink-0">
                    {isSetupMode ? 'SETUP' : tr('roleAdmin')}
                  </span>
                </div>

                {/* Error & Success Alerts */}
                {error && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-medium text-red-900 flex items-start gap-2 shadow-sm break-words"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {successMessage && (
                  <div
                    role="status"
                    className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-medium text-emerald-950 flex items-start gap-2 shadow-sm break-words"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{successMessage}</span>
                  </div>
                )}

                {statusLoading ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="w-9 h-9 rounded-full border-3 border-emerald-900/20 border-t-[#0f2d24] animate-spin" />
                    <p className="text-xs font-semibold text-emerald-900/80">
                      Checking administrator authentication status...
                    </p>
                  </div>
                ) : isSetupMode ? (
                  /* One-Time Secure Admin Credential Setup Form */
                  <div className="mt-4 space-y-4">
                    <div className="p-3 rounded-xl bg-amber-50/90 border border-amber-300/80 text-xs text-amber-950 leading-relaxed">
                      <p className="font-bold text-[#0f2d24] mb-1">Replace Administrator Credentials</p>
                      <p>
                        Old Admin credentials have been cleared and existing database records are preserved. Enter your chosen new Admin Username / ID and strong password below. This setup screen locks automatically once saved.
                      </p>
                    </div>

                    <form onSubmit={handleAdminSetup} className="space-y-3.5">
                      <div>
                        <label
                          htmlFor="setup-admin-username"
                          className="block text-xs font-bold text-[#0f2d24] mb-1.5"
                        >
                          New Admin Username / Admin ID
                        </label>
                        <div className="relative">
                          <UserCheck className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="setup-admin-username"
                            type="text"
                            required
                            minLength={3}
                            maxLength={100}
                            autoComplete="username"
                            value={setupIdentifier}
                            onChange={(e) => setSetupIdentifier(e.target.value)}
                            placeholder="Choose your new Admin username or email"
                            className="w-full pl-10 pr-4 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="setup-admin-password"
                          className="block text-xs font-bold text-[#0f2d24] mb-1.5"
                        >
                          New Password (min 8 characters)
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="setup-admin-password"
                            type={showSetupPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={setupPassword}
                            onChange={(e) => setSetupPassword(e.target.value)}
                            placeholder="Create a strong new password"
                            className="w-full pl-10 pr-11 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSetupPassword((prev) => !prev)}
                            aria-label={showSetupPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#0f2d24] hover:bg-emerald-50 transition-colors"
                          >
                            {showSetupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="setup-admin-confirm"
                          className="block text-xs font-bold text-[#0f2d24] mb-1.5"
                        >
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="setup-admin-confirm"
                            type={showSetupConfirmPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={setupConfirmPassword}
                            onChange={(e) => setSetupConfirmPassword(e.target.value)}
                            placeholder="Re-enter your new password"
                            className="w-full pl-10 pr-11 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSetupConfirmPassword((prev) => !prev)}
                            aria-label={showSetupConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#0f2d24] hover:bg-emerald-50 transition-colors"
                          >
                            {showSetupConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {authStatus?.adminRequiresInitToken && (
                        <div>
                          <label
                            htmlFor="setup-init-token"
                            className="block text-xs font-bold text-[#0f2d24] mb-1.5"
                          >
                            Server Initialization Token
                          </label>
                          <div className="relative">
                            <KeyRound className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              id="setup-init-token"
                              type={showSetupToken ? 'text' : 'password'}
                              required
                              autoComplete="off"
                              value={setupToken}
                              onChange={(e) => setSetupToken(e.target.value)}
                              placeholder="Enter configured ADMIN_INIT_TOKEN"
                              className="w-full pl-10 pr-11 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                            />
                            <button
                              type="button"
                              onClick={() => setShowSetupToken((prev) => !prev)}
                              aria-label={showSetupToken ? 'Hide initialization token' : 'Show initialization token'}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#0f2d24] hover:bg-emerald-50 transition-colors"
                            >
                              {showSetupToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      )}

                      <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-slate-700 font-medium pt-0.5">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-emerald-700 text-[#0f2d24] focus:ring-amber-400"
                        />
                        <span>Remember my new Admin username on this browser</span>
                      </label>

                      <button
                        type="submit"
                        disabled={setupLoading}
                        className="w-full py-3.5 px-6 text-sm font-display font-extrabold tracking-wider text-[#071b14] bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-2xl border border-amber-500/70 shadow-[0_12px_28px_rgba(245,158,11,0.45),0_4px_0_#b45309] hover:shadow-[0_16px_34px_rgba(245,158,11,0.6),0_4px_0_#b45309] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_6px_15px_rgba(245,158,11,0.35),0_2px_0_#b45309] transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>{setupLoading ? 'SAVING CREDENTIALS...' : 'SAVE NEW CREDENTIALS & SIGN IN'}</span>
                      </button>
                    </form>
                  </div>
                ) : (
                  /* Standard 3D Admin Login Form */
                  <>
                    <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
                      {/* Username / Admin ID */}
                      <div>
                        <label
                          htmlFor="admin-username"
                          className="block text-xs font-bold text-[#0f2d24] mb-1.5"
                        >
                          Username / Admin ID
                        </label>
                        <div className="relative">
                          <UserCheck className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="admin-username"
                            type="text"
                            required
                            autoComplete="username"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Enter your Admin username"
                            className="w-full pl-10 pr-4 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                          />
                        </div>
                      </div>

                      {/* Password with Show/Hide toggle */}
                      <div>
                        <label
                          htmlFor="admin-password"
                          className="block text-xs font-bold text-[#0f2d24] mb-1.5"
                        >
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="admin-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter administrator password"
                            className="w-full pl-10 pr-11 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-500 hover:text-[#0f2d24] hover:bg-emerald-50 transition-colors"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {/* Remember Me & Forgot Password */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-700 font-medium">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="w-4 h-4 rounded border-emerald-700 text-[#0f2d24] focus:ring-amber-400"
                          />
                          <span>Remember Me</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setShowRecoveryPanel((prev) => {
                              const next = !prev;
                              if (next && !recoveryIdentifier.trim() && email.trim()) {
                                setRecoveryIdentifier(email.trim());
                              }
                              return next;
                            });
                          }}
                          className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-amber-700 transition-colors"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                          <span>Forgot Password?</span>
                        </button>
                      </div>

                      {/* Large Golden 3D LOGIN Button */}
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 px-6 text-sm font-display font-extrabold tracking-wider text-[#071b14] bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-2xl border border-amber-500/70 shadow-[0_12px_28px_rgba(245,158,11,0.45),0_4px_0_#b45309] hover:shadow-[0_16px_34px_rgba(245,158,11,0.6),0_4px_0_#b45309] hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_6px_15px_rgba(245,158,11,0.35),0_2px_0_#b45309] transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>{loading ? 'VERIFYING CREDENTIALS...' : 'LOGIN'}</span>
                      </button>
                    </form>

                    {/* Authorized Admin Password Recovery Panel (Collapsed until Forgot Password is clicked) */}
                    {showRecoveryPanel && (
                      <div className="mt-4 p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-950 shadow-sm space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#0f2d24] flex items-center gap-1.5">
                              <KeyRound className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                              <span>Authorized Admin Password Recovery</span>
                            </p>
                            <p className="text-[11px] text-emerald-900/85 mt-0.5 leading-relaxed">
                              Requires the server-side <span className="font-mono font-semibold">ADMIN_INIT_TOKEN</span> (or <span className="font-mono font-semibold">ADMIN_PASSCODE</span>) configured in AI Studio Secrets.
                            </p>
                          </div>
                        </div>

                        {authStatus?.adminRecoveryAuthorized ? (
                          <form onSubmit={handleAuthorizedRecovery} className="space-y-2.5 pt-1">
                            <div>
                              <label htmlFor="recover-admin-id" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                                Existing Admin Username
                              </label>
                              <input
                                id="recover-admin-id"
                                type="text"
                                required
                                value={recoveryIdentifier}
                                onChange={(e) => setRecoveryIdentifier(e.target.value)}
                                placeholder="Enter your existing Admin username"
                                className="w-full px-3 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
                              />
                            </div>

                            <div>
                              <label htmlFor="recover-auth-token" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                                Server Authorization Token
                              </label>
                              <div className="relative">
                                <input
                                  id="recover-auth-token"
                                  type={showAuthToken ? 'text' : 'password'}
                                  required
                                  autoComplete="off"
                                  value={authorizationToken}
                                  onChange={(e) => setAuthorizationToken(e.target.value)}
                                  placeholder="Enter configured ADMIN_INIT_TOKEN"
                                  className="w-full pl-3 pr-9 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowAuthToken((prev) => !prev)}
                                  aria-label={showAuthToken ? 'Hide authorization token' : 'Show authorization token'}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0f2d24]"
                                >
                                  {showAuthToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>

                            <div>
                              <label htmlFor="recover-new-password" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                                New Admin Password (min 8 chars)
                              </label>
                              <div className="relative">
                                <input
                                  id="recover-new-password"
                                  type={showNewPassword ? 'text' : 'password'}
                                  required
                                  minLength={8}
                                  autoComplete="new-password"
                                  value={newPassword}
                                  onChange={(e) => setNewPassword(e.target.value)}
                                  placeholder="Enter strong new password"
                                  className="w-full pl-3 pr-9 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowNewPassword((prev) => !prev)}
                                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0f2d24]"
                                >
                                  {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>

                            <div>
                              <label htmlFor="recover-confirm-password" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                                Confirm New Password
                              </label>
                              <input
                                id="recover-confirm-password"
                                type={showNewPassword ? 'text' : 'password'}
                                required
                                minLength={8}
                                autoComplete="new-password"
                                value={confirmNewPassword}
                                onChange={(e) => setConfirmNewPassword(e.target.value)}
                                placeholder="Re-enter new password"
                                className="w-full px-3 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/20"
                              />
                            </div>

                            <button
                              type="submit"
                              disabled={recoveryLoading}
                              className="w-full py-2.5 px-4 text-xs font-display font-bold tracking-wide text-[#fffdf5] bg-gradient-to-r from-[#0f2d24] to-[#1b4d3e] rounded-xl border border-amber-400/40 shadow-md hover:brightness-110 transition-all disabled:opacity-60"
                            >
                              {recoveryLoading ? 'UPDATING PASSWORD...' : 'RESET ADMIN PASSWORD'}
                            </button>
                          </form>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] text-amber-950 leading-relaxed">
                            Recovery is currently locked because <span className="font-mono font-semibold">ADMIN_INIT_TOKEN</span> is not configured yet. Add <span className="font-mono font-semibold">ADMIN_INIT_TOKEN</span> in the AI Studio <strong>Secrets</strong> panel and restart/reload the app to unlock recovery here.
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Secondary Back to Service Options Action */}
                <div className="mt-5 pt-4 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onBackToService}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f2d24] hover:text-amber-700 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Service Options</span>
                  </button>
                  <span className="text-[11px] font-mono text-emerald-800/75">
                    Protected by RBAC
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 px-4 sm:px-6 text-center text-xs text-amber-200/75 border-t border-amber-500/20 bg-[#071b14]/85 backdrop-blur-md">
        Smart Ration Distribution Management System · Government Administration Security Portal
      </footer>
    </div>
  );
}
