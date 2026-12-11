import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
} from 'lucide-react';
import { apiFetch } from '../api';
import shop3DImg from '../assets/images/shop_owner_login_3d_1796908964176.jpg';
import riceImg from '../assets/images/commodity_rice_1796812990052.jpg';
import wheatImg from '../assets/images/commodity_wheat_1796812992599.jpg';
import { useLanguage } from '../context/LanguageContext';
import type { AuthUser, ShopOwnerDirectoryAccount } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';

const REMEMBER_SHOP_KEY = 'sr_shop_remember_id';

interface ShopOwnerLogin3DProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
  onBackToService: () => void;
  adminToken?: string;
}

type VerificationMethod =
  | 'admin_session'
  | 'admin_credentials'
  | 'registered_phone'
  | 'current_password'
  | 'server_token';

interface ShopOwnerDirectoryResponse {
  accounts: ShopOwnerDirectoryAccount[];
  adminClaimed: boolean;
  serverTokenConfigured: boolean;
}

export function ShopOwnerLogin3D({ onAuthenticated, onBackToService, adminToken }: ShopOwnerLogin3DProps) {
  const { lang, tr } = useLanguage();
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [directory, setDirectory] = useState<ShopOwnerDirectoryAccount[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [adminClaimed, setAdminClaimed] = useState(false);
  const [serverTokenConfigured, setServerTokenConfigured] = useState(false);

  const [identifier, setIdentifier] = useState(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_SHOP_KEY) || '';
      const lower = saved.trim().toLowerCase();
      if (lower.endsWith('@smartration.demo') || lower === '__pending_admin_setup__') {
        localStorage.removeItem(REMEMBER_SHOP_KEY);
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
      const saved = localStorage.getItem(REMEMBER_SHOP_KEY) || '';
      const lower = saved.trim().toLowerCase();
      return Boolean(saved && !lower.endsWith('@smartration.demo') && lower !== '__pending_admin_setup__');
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Reset credentials state (never prefilled with default or hardcoded credentials)
  const [selectedOwnerId, setSelectedOwnerId] = useState<number | null>(null);
  const [newUsername, setNewUsername] = useState('');
  const [newShopCode, setNewShopCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState<VerificationMethod>(
    adminToken ? 'admin_session' : 'registered_phone'
  );
  const [registeredPhone, setRegisteredPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [serverToken, setServerToken] = useState('');
  const [showServerToken, setShowServerToken] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const loadDirectory = useCallback(async () => {
    setDirectoryLoading(true);
    setDirectoryError('');
    try {
      const dirRes = await apiFetch<ShopOwnerDirectoryResponse>('/api/auth/shop-owner-accounts');
      setDirectory(dirRes.accounts);
      setAdminClaimed(dirRes.adminClaimed);
      setServerTokenConfigured(dirRes.serverTokenConfigured);
      setSelectedOwnerId((prev) => {
        if (prev && dirRes.accounts.some((acc) => acc.owner_id === prev)) {
          return prev;
        }
        return dirRes.accounts[0]?.owner_id ?? null;
      });
    } catch (err) {
      setDirectoryError(err instanceof Error ? err.message : 'Unable to load Shop Owner accounts.');
    } finally {
      setDirectoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const selectedOwner = useMemo(
    () => directory.find((acc) => acc.owner_id === selectedOwnerId) || null,
    [directory, selectedOwnerId]
  );

  useEffect(() => {
    if (adminToken) {
      setVerificationMethod('admin_session');
    } else if (verificationMethod === 'admin_session') {
      setVerificationMethod(adminClaimed ? 'admin_credentials' : 'registered_phone');
    } else if (verificationMethod === 'current_password' && selectedOwner && !selectedOwner.has_password) {
      setVerificationMethod(adminClaimed ? 'admin_credentials' : 'registered_phone');
    }
  }, [adminToken, adminClaimed, selectedOwner, verificationMethod]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (rememberMe && identifier.trim()) {
        localStorage.setItem(REMEMBER_SHOP_KEY, identifier.trim());
      } else {
        localStorage.removeItem(REMEMBER_SHOP_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password, role: 'shop_owner' },
      });
      setSuccessMsg('Login successful. Opening Shop Owner Dashboard...');
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Shop Owner Username/Shop ID or Password');
    } finally {
      setLoading(false);
    }
  }

  function handleReviewReset(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!selectedOwner) {
      setError('Select an existing Shop Owner account first.');
      return;
    }

    const cleanUser = newUsername.trim();
    if (cleanUser.length < 3 || cleanUser.length > 100 || /\s/.test(cleanUser)) {
      setError('Enter a valid new Shop Owner Username (3-100 characters, no spaces).');
      return;
    }

    const cleanShop = newShopCode.trim().toUpperCase();
    if (cleanShop && !/^[A-Z0-9._-]{3,40}$/.test(cleanShop)) {
      setError('New Shop ID must be 3-40 characters using only letters, numbers, hyphens, underscores, or periods.');
      return;
    }

    if (newPassword.trim().length < 8 || newPassword.trim().length > 128) {
      setError('New password must be between 8 and 128 characters.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }

    if (!adminToken) {
      if (verificationMethod === 'registered_phone') {
        const digits = registeredPhone.replace(/\D/g, '');
        if (digits.length < 10) {
          setError('Enter the selected Shop Owner’s registered 10-digit mobile number to authorize this reset.');
          return;
        }
      } else if (verificationMethod === 'current_password') {
        if (!currentPassword) {
          setError('Enter the selected Shop Owner’s current password to authorize this update.');
          return;
        }
      } else if (verificationMethod === 'admin_credentials') {
        if (!adminIdentifier.trim() || !adminPassword) {
          setError('Enter your Admin Username and Admin Password to authorize this reset.');
          return;
        }
      } else if (verificationMethod === 'server_token') {
        if (!serverToken.trim()) {
          setError('Enter your configured server authorization token.');
          return;
        }
      }
    }

    setConfirmingReset(true);
  }

  async function handleConfirmReset() {
    if (!selectedOwner) return;
    setError('');
    setSuccessMsg('');
    setResetLoading(true);

    try {
      const effectiveMethod: VerificationMethod = adminToken ? 'admin_session' : verificationMethod;

      const payload: Record<string, unknown> = {
        ownerId: selectedOwner.owner_id,
        newUsername: newUsername.trim(),
        newPassword: newPassword.trim(),
        verificationMethod: effectiveMethod,
      };
      if (newShopCode.trim()) {
        payload.newShopCode = newShopCode.trim().toUpperCase();
      }
      if (!adminToken) {
        if (verificationMethod === 'registered_phone') {
          payload.registeredPhone = registeredPhone.trim();
        } else if (verificationMethod === 'current_password') {
          payload.currentPassword = currentPassword;
        } else if (verificationMethod === 'admin_credentials') {
          payload.adminIdentifier = adminIdentifier.trim();
          payload.adminPassword = adminPassword;
        } else if (verificationMethod === 'server_token') {
          payload.serverToken = serverToken.trim();
        }
      }

      const res = await apiFetch<{
        updated: boolean;
        ownerId: number;
        fullName: string;
        username: string;
        shopCode: string | null;
        message: string;
      }>('/api/auth/shop-owner-reset-credentials', {
        method: 'POST',
        token: adminToken,
        body: payload,
      });

      try {
        localStorage.removeItem(REMEMBER_SHOP_KEY);
      } catch {
        // Ignore storage cleanup errors
      }

      setIdentifier(res.username);
      setPassword('');
      setNewUsername('');
      setNewShopCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setRegisteredPhone('');
      setCurrentPassword('');
      setAdminPassword('');
      setServerToken('');
      setConfirmingReset(false);
      setMode('login');
      setSuccessMsg(res.message);
      await loadDirectory();
    } catch (err) {
      setConfirmingReset(false);
      setError(err instanceof Error ? err.message : 'Unable to replace Shop Owner credentials.');
    } finally {
      setResetLoading(false);
    }
  }

  const voiceText =
    mode === 'reset'
      ? 'Shop Owner Credential Reset. Select your existing Shop Owner account, verify authorization, and enter your new Username, optional Shop ID, and Password.'
      : lang === 'kn'
        ? 'ನ್ಯಾಯಬೆಲೆ ಅಂಗಡಿ ಮಾಲೀಕರ ಲಾಗಿನ್ ಪುಟ. ನಿಮ್ಮ ಅಂಗಡಿ ಸಂಖ್ಯೆ ಅಥವಾ ಬಳಕೆದಾರ ಹೆಸರು ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ ಲಾಗಿನ್ ಒತ್ತಿ.'
        : lang === 'hi'
          ? 'राशन दुकान मालिक लॉगिन पृष्ठ। अपना दुकान कोड या उपयोगकर्ता नाम और पासवर्ड दर्ज करें और लॉगिन दबाएं।'
          : 'Shop Owner Login Portal. Enter your Shop Owner ID and password, then click Login to open your Shop Owner Dashboard.';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#071b14] via-[#0f2d24] to-[#05140e] text-[#fffdf5] flex flex-col relative">
      {/* 3D Lighting & Depth Backdrop Orbs (strictly clipped inside viewport) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 -left-20 w-[420px] sm:w-[520px] h-[420px] sm:h-[520px] bg-emerald-400/15 rounded-full blur-[120px]" />
        <div className="absolute top-1/3 right-[-12%] w-[440px] sm:w-[560px] h-[440px] sm:h-[560px] bg-amber-400/12 rounded-full blur-[130px]" />
        <div className="absolute -bottom-24 left-1/4 w-[380px] sm:w-[460px] h-[380px] sm:h-[460px] bg-emerald-500/10 rounded-full blur-[110px]" />
      </div>

      {/* Subtle Floating Ration Grain Accents on Desktop */}
      <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-amber-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md fixed top-24 left-8 z-10 animate-float-slow pointer-events-none">
        <div className="w-9 h-9 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={riceImg} alt="Rice Stock" className="w-full h-full object-cover" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-[#fffdf5]">Rice &amp; Sugar Supply</p>
          <p className="text-[10px] text-emerald-200">Fair Price Shop Portal</p>
        </div>
      </div>

      <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-emerald-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md fixed bottom-20 left-10 z-10 animate-float-delayed pointer-events-none">
        <div className="w-9 h-9 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={wheatImg} alt="Wheat Supply" className="w-full h-full object-cover" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-amber-300">Wheat &amp; Millets</p>
          <p className="text-[10px] text-[#faf6ea]/80">Monthly Dispatch Control</p>
        </div>
      </div>

      {/* Responsive Top Header */}
      <header className="relative z-20 w-full bg-[#0a231b]/90 backdrop-blur-xl border-b border-amber-500/25 px-3.5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={onBackToService}
          className="group inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-semibold transition-all shadow-[0_6px_18px_rgba(0,0,0,0.3)] hover:-translate-y-0.5 shrink-0"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform shrink-0" />
          <span className="whitespace-nowrap">Back to Service Options</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <SpeakButton text={voiceText} compact />
          <LanguageSwitcher dark />
        </div>
      </header>

      {/* Main Centered 3D Shop Owner Login / Reset Stage */}
      <main className="flex-1 relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start lg:items-center animate-fade-in">
          {/* Left Column: Heading + 3D Ration Shop Illustration */}
          <div className="lg:col-span-5 space-y-5 text-center lg:text-left min-w-0">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-400/15 border border-emerald-400/35 text-emerald-300 text-[11px] sm:text-xs font-semibold tracking-wider shadow-md max-w-full">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">FAIR PRICE SHOP MANAGEMENT PORTAL</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-black tracking-tight text-[#fffdf5] drop-shadow-[0_8px_20px_rgba(0,0,0,0.75)]">
                {mode === 'reset' ? 'SHOP OWNER RESET' : 'SHOP OWNER LOGIN'}
              </h1>
              <p className="text-xs sm:text-base text-[#faf6ea]/85 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                {mode === 'reset'
                  ? 'Select an existing Fair Price Shop Owner account to safely replace its active Username, Shop ID, and Password while keeping all stock records and distribution history intact.'
                  : 'Authorized Fair Price Shopkeeper console to verify monthly grain receipts, issue beneficiary rations, and manage customer collection tokens.'}
              </p>
            </div>

            {/* Clean Actual 3D Fair Price Ration Shop Illustration */}
            <div className="relative w-full max-w-md mx-auto lg:mx-0 group">
              <div className="absolute -inset-2 bg-gradient-to-r from-emerald-400/40 via-amber-400/35 to-emerald-500/40 rounded-3xl blur-xl opacity-60 group-hover:opacity-90 transition-opacity duration-500" />
              <div className="relative bg-gradient-to-br from-[#1b4d3e]/95 via-[#0f2d24]/95 to-[#0a231b]/95 border border-amber-400/40 rounded-3xl p-3 sm:p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-amber-400/35 shadow-inner bg-[#071b14]">
                  <img
                    src={shop3DImg}
                    alt="3D Fair Price Ration Shop with Shopkeeper, Rice Bags, Wheat and Food Grains"
                    className="w-full h-full object-cover transform group-hover:scale-[1.02] transition-transform duration-700"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Cream-White 3D Card (Login OR Account Selection & Credential Reset) */}
          <div className="lg:col-span-7 w-full flex justify-center min-w-0">
            <div className={`w-full ${mode === 'reset' ? 'max-w-[560px]' : 'max-w-[460px]'} mx-auto relative transition-all`}>
              <div className="absolute -inset-1 bg-gradient-to-br from-amber-400/45 via-emerald-400/30 to-amber-500/45 rounded-[2rem] blur-lg opacity-60 pointer-events-none" />

              <div className="relative bg-gradient-to-b from-[#fffdf5] to-[#f4f7f1] text-slate-900 rounded-3xl sm:rounded-[1.85rem] border border-amber-300/70 shadow-[0_28px_70px_rgba(0,0,0,0.72),inset_0_2px_0_rgba(255,255,255,0.9)] p-5 sm:p-7">
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-900/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-[#0f2d24] to-[#1b4d3e] text-amber-300 flex items-center justify-center shadow-[0_10px_20px_rgba(15,45,36,0.35)] border border-amber-400/40 shrink-0">
                      {mode === 'reset' ? (
                        <KeyRound className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : (
                        <Store className="w-5 h-5 sm:w-6 sm:h-6" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#0f2d24] tracking-tight truncate">
                        {mode === 'reset' ? 'Replace Shop Owner Credentials' : 'Shopkeeper Sign In'}
                      </h2>
                      <p className="text-xs text-emerald-800/80 font-medium mt-0.5 truncate">
                        {mode === 'reset' ? 'Select Existing Account · Preserves All Data' : tr('shopOwnerConsole')}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0f2d24] whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>{tr('roleShopOwner')}</span>
                  </span>
                </div>

                {/* Mode Switcher: Sign In vs Reset Credentials */}
                <div
                  role="tablist"
                  aria-label="Shop Owner authentication modes"
                  className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-emerald-950/10 border border-emerald-900/10"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => {
                      setMode('login');
                      setConfirmingReset(false);
                      setError('');
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-display font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      mode === 'login'
                        ? 'bg-[#0f2d24] text-amber-300 shadow-sm'
                        : 'text-emerald-950/75 hover:text-[#0f2d24] hover:bg-white/60'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5 shrink-0" />
                    <span>Shopkeeper Sign In</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'reset'}
                    onClick={() => {
                      setMode('reset');
                      setConfirmingReset(false);
                      setError('');
                      setSuccessMsg('');
                      if (directory.length === 0 && !directoryLoading) {
                        void loadDirectory();
                      }
                    }}
                    className={`py-2.5 px-3 rounded-lg text-xs font-display font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      mode === 'reset'
                        ? 'bg-[#0f2d24] text-amber-300 shadow-sm'
                        : 'text-emerald-950/75 hover:text-[#0f2d24] hover:bg-white/60'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    <span>Reset Credentials</span>
                  </button>
                </div>

                {/* Error & Success Messages */}
                {error && (
                  <div
                    role="alert"
                    className="mt-4 p-3.5 rounded-xl bg-red-50 border border-red-300 text-xs font-medium text-red-900 flex items-start gap-2.5 shadow-sm"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-medium text-emerald-900 flex items-start gap-2.5 shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {mode === 'login' ? (
                  <form onSubmit={handleSubmit} autoComplete="off" className="mt-5 space-y-5">
                    {/* Shop Owner ID / Username */}
                    <div>
                      <label htmlFor="shop-owner-id" className="block text-xs font-bold text-[#0f2d24] mb-2">
                        Shop Owner Username / Shop ID
                      </label>
                      <div className="relative">
                        <UserCheck className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="shop-owner-id"
                          name="shop_owner_identifier"
                          type="text"
                          required
                          autoComplete="off"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="Enter your Shop Owner Username or Shop ID"
                          className="w-full pl-10 pr-4 py-3.5 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                        />
                      </div>
                    </div>

                    {/* Password Field */}
                    <div>
                      <label htmlFor="shop-owner-password" className="block text-xs font-bold text-[#0f2d24] mb-2">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="shop-owner-password"
                          name="shop_owner_passcode"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-12 py-3.5 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          title={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-xl text-emerald-800 bg-emerald-50/70 hover:bg-amber-100 hover:text-[#0f2d24] border border-emerald-900/10 transition-all"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Me & Forgot Credentials */}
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
                          setMode('reset');
                          setError('');
                          setSuccessMsg('');
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-amber-700 transition-colors"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Forgot Username or Password?</span>
                      </button>
                    </div>

                    {/* Golden 3D LOGIN Button */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-4 px-6 text-sm font-display font-black tracking-widest text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 rounded-2xl border border-amber-500/80 shadow-[0_14px_30px_rgba(245,158,11,0.45),0_5px_0_#b45309,inset_0_2px_0_rgba(255,255,255,0.75)] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_6px_14px_rgba(245,158,11,0.35),0_2px_0_#b45309] transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2.5"
                    >
                      <Store className="w-4 h-4" />
                      <span>{loading ? 'SIGNING IN...' : 'LOGIN'}</span>
                    </button>
                  </form>
                ) : (
                  /* Account Selection & Secure Credential Reset Flow */
                  <div className="mt-4 space-y-4">
                    {/* Step 1: Select Existing Shop Owner Account */}
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <p className="text-xs font-bold text-[#0f2d24]">
                          1. Select Existing Shop Owner Account
                        </p>
                        <span className="text-[11px] font-mono text-emerald-800/80 tabular-nums">
                          {directory.length} account(s)
                        </span>
                      </div>

                      {directoryLoading ? (
                        <div className="p-4 rounded-xl bg-white border border-emerald-900/15 text-xs text-slate-600 text-center">
                          Loading existing Shop Owner accounts...
                        </div>
                      ) : directoryError ? (
                        <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-xs text-red-900 flex items-center justify-between gap-2">
                          <span>{directoryError}</span>
                          <button
                            type="button"
                            onClick={() => void loadDirectory()}
                            className="px-2.5 py-1 rounded-lg bg-white border border-red-300 font-bold text-red-900 hover:bg-red-100 shrink-0"
                          >
                            Retry
                          </button>
                        </div>
                      ) : directory.length === 0 ? (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
                          No existing Shop Owner accounts were found in the database.
                        </div>
                      ) : (
                        <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                          {directory.map((acc) => {
                            const isSelected = selectedOwnerId === acc.owner_id;
                            return (
                              <button
                                key={acc.owner_id}
                                type="button"
                                onClick={() => {
                                  setSelectedOwnerId(acc.owner_id);
                                  setConfirmingReset(false);
                                  setError('');
                                }}
                                className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                                  isSelected
                                    ? 'bg-emerald-950 text-[#fffdf5] border-amber-400 shadow-md'
                                    : 'bg-white text-slate-900 border-emerald-900/15 hover:border-amber-400/70 hover:bg-amber-50/40'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs sm:text-sm font-display font-bold">
                                    {acc.full_name}
                                  </span>
                                  <span
                                    className={`text-[11px] font-mono font-bold tabular-nums ${
                                      isSelected ? 'text-amber-300' : 'text-emerald-800'
                                    }`}
                                  >
                                    Owner ID #{acc.owner_id} · {acc.shop_code || 'Unassigned'}
                                  </span>
                                </div>
                                <div
                                  className={`mt-1 text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 ${
                                    isSelected ? 'text-emerald-100/90' : 'text-slate-600'
                                  }`}
                                >
                                  <span>{acc.shop_name || 'No shop assigned'}</span>
                                  {acc.district_name && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{acc.district_name}</span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold">
                                    {acc.has_password ? 'Active Password' : 'Password Not Set'}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Step 2: Enter New Credentials & Authorize */}
                    {selectedOwner && !confirmingReset && (
                      <form onSubmit={handleReviewReset} autoComplete="off" className="space-y-3.5 pt-2 border-t border-emerald-900/10">
                        <div className="p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-950">
                          <p className="font-bold text-[#0f2d24]">
                            Selected Account: {selectedOwner.full_name} (ID #{selectedOwner.owner_id} · {selectedOwner.shop_code || 'No Shop'})
                          </p>
                          <p className="text-[11px] text-emerald-900/85 mt-0.5">
                            Updates only the login credentials on this existing account. Internal ID, assigned shop, stock, customer records, and distribution history remain intact.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="reset-new-username" className="block text-xs font-bold text-[#0f2d24] mb-1">
                              2. New Shop Owner Username
                            </label>
                            <input
                              id="reset-new-username"
                              type="text"
                              required
                              minLength={3}
                              maxLength={100}
                              autoComplete="off"
                              value={newUsername}
                              onChange={(e) => setNewUsername(e.target.value)}
                              placeholder="Enter new username"
                              className="w-full px-3.5 py-2.5 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20"
                            />
                          </div>

                          {selectedOwner.shop_id && (
                            <div>
                              <label htmlFor="reset-new-shop-code" className="block text-xs font-bold text-[#0f2d24] mb-1">
                                New Shop ID (Optional)
                              </label>
                              <input
                                id="reset-new-shop-code"
                                type="text"
                                maxLength={40}
                                autoComplete="off"
                                value={newShopCode}
                                onChange={(e) => setNewShopCode(e.target.value)}
                                placeholder={`Keep ${selectedOwner.shop_code} or enter new`}
                                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20"
                              />
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="reset-new-password" className="block text-xs font-bold text-[#0f2d24] mb-1">
                              New Password (min 8 chars)
                            </label>
                            <div className="relative">
                              <input
                                id="reset-new-password"
                                type={showNewPassword ? 'text' : 'password'}
                                required
                                minLength={8}
                                maxLength={128}
                                autoComplete="new-password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Create new password"
                                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20"
                              />
                              <button
                                type="button"
                                onClick={() => setShowNewPassword((prev) => !prev)}
                                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f2d24]"
                              >
                                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label htmlFor="reset-confirm-password" className="block text-xs font-bold text-[#0f2d24] mb-1">
                              Confirm New Password
                            </label>
                            <div className="relative">
                              <input
                                id="reset-confirm-password"
                                type={showConfirmPassword ? 'text' : 'password'}
                                required
                                minLength={8}
                                maxLength={128}
                                autoComplete="new-password"
                                value={confirmNewPassword}
                                onChange={(e) => setConfirmNewPassword(e.target.value)}
                                placeholder="Confirm password"
                                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20"
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f2d24]"
                              >
                                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Step 3: Strict Authorization Verification (no unauthenticated public bypass) */}
                        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-300/90 space-y-2.5">
                          <p className="text-xs font-bold text-[#0f2d24]">3. Verify Authorization (Required)</p>
                          {adminToken ? (
                            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>Authorized via your active Admin session.</span>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setVerificationMethod('registered_phone')}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                                    verificationMethod === 'registered_phone'
                                      ? 'bg-[#0f2d24] text-amber-300'
                                      : 'bg-white text-slate-700 border border-emerald-900/15'
                                  }`}
                                >
                                  Registered Mobile
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setVerificationMethod('admin_credentials')}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                                    verificationMethod === 'admin_credentials'
                                      ? 'bg-[#0f2d24] text-amber-300'
                                      : 'bg-white text-slate-700 border border-emerald-900/15'
                                  }`}
                                >
                                  Admin Credentials
                                </button>
                                {selectedOwner.has_password && (
                                  <button
                                    type="button"
                                    onClick={() => setVerificationMethod('current_password')}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                                      verificationMethod === 'current_password'
                                        ? 'bg-[#0f2d24] text-amber-300'
                                        : 'bg-white text-slate-700 border border-emerald-900/15'
                                    }`}
                                  >
                                    Current Password
                                  </button>
                                )}
                                {serverTokenConfigured && (
                                  <button
                                    type="button"
                                    onClick={() => setVerificationMethod('server_token')}
                                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                                      verificationMethod === 'server_token'
                                        ? 'bg-[#0f2d24] text-amber-300'
                                        : 'bg-white text-slate-700 border border-emerald-900/15'
                                    }`}
                                  >
                                    Server Secret Token
                                  </button>
                                )}
                              </div>

                              {verificationMethod === 'registered_phone' && (
                                <div className="relative">
                                  <Phone className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="tel"
                                    required
                                    autoComplete="off"
                                    value={registeredPhone}
                                    onChange={(e) => setRegisteredPhone(e.target.value)}
                                    placeholder="Enter selected Shop Owner's registered 10-digit mobile"
                                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                              )}

                              {verificationMethod === 'admin_credentials' && (
                                <div className="space-y-2">
                                  {!adminClaimed && (
                                    <p className="text-[11px] text-amber-950 bg-white/80 p-2 rounded-lg border border-amber-300">
                                      Admin credentials have not been set up yet. Complete <strong>Admin Login</strong> setup first to authorize via Admin, or verify using the Shop Owner&apos;s Registered Mobile.
                                    </p>
                                  )}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      required
                                      autoComplete="off"
                                      value={adminIdentifier}
                                      onChange={(e) => setAdminIdentifier(e.target.value)}
                                      placeholder="Admin Username"
                                      className="w-full px-3 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                                    />
                                    <div className="relative">
                                      <input
                                        type={showAdminPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="off"
                                        value={adminPassword}
                                        onChange={(e) => setAdminPassword(e.target.value)}
                                        placeholder="Admin Password"
                                        className="w-full pl-3 pr-8 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setShowAdminPassword((p) => !p)}
                                        aria-label={showAdminPassword ? 'Hide admin password' : 'Show admin password'}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500"
                                      >
                                        {showAdminPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {verificationMethod === 'current_password' && (
                                <div className="relative">
                                  <Lock className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type={showCurrentPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="off"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    placeholder="Enter selected Shop Owner's current password"
                                    className="w-full pl-9 pr-9 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowCurrentPassword((p) => !p)}
                                    aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                                  >
                                    {showCurrentPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              )}

                              {verificationMethod === 'server_token' && (
                                <div className="relative">
                                  <input
                                    type={showServerToken ? 'text' : 'password'}
                                    required
                                    autoComplete="off"
                                    value={serverToken}
                                    onChange={(e) => setServerToken(e.target.value)}
                                    placeholder="Enter configured ADMIN_INIT_TOKEN"
                                    className="w-full pl-3 pr-9 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowServerToken((p) => !p)}
                                    aria-label={showServerToken ? 'Hide server token' : 'Show server token'}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500"
                                  >
                                    {showServerToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        <button
                          type="submit"
                          className="w-full py-3.5 px-5 text-xs sm:text-sm font-display font-black tracking-wider text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 rounded-2xl border border-amber-500/80 shadow-[0_12px_24px_rgba(245,158,11,0.4),0_4px_0_#b45309] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2"
                        >
                          <KeyRound className="w-4 h-4" />
                          <span>SAVE / UPDATE CREDENTIALS</span>
                        </button>
                      </form>
                    )}

                    {/* Explicit Confirmation Step Before Applying Any Credential Change */}
                    {selectedOwner && confirmingReset && (
                      <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-400 space-y-3 text-xs text-slate-900">
                        <p className="font-display font-extrabold text-sm text-[#0f2d24] flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-amber-700" />
                          <span>Confirm Credential Update</span>
                        </p>
                        <div className="space-y-1.5 bg-white p-3 rounded-xl border border-amber-200">
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-600">Shop Owner Account:</span>
                            <span className="font-bold text-[#0f2d24]">
                              {selectedOwner.full_name} (ID #{selectedOwner.owner_id})
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-600">New Username:</span>
                            <span className="font-mono font-bold text-emerald-900 break-all text-right">
                              {newUsername.trim().toLowerCase()}
                            </span>
                          </div>
                          {selectedOwner.shop_code && (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-600">Shop ID:</span>
                              <span className="font-mono font-bold text-emerald-900">
                                {newShopCode.trim()
                                  ? `${selectedOwner.shop_code} → ${newShopCode.trim().toUpperCase()}`
                                  : `${selectedOwner.shop_code} (unchanged)`}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-600">Password:</span>
                            <span className="font-semibold text-emerald-800">
                              New server-hashed password (old sessions revoked)
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-amber-950 leading-relaxed">
                          The old username, old password, and active login sessions for this Shop Owner will be invalidated immediately. All shop stock, customer records, and distribution history will remain preserved.
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={resetLoading}
                            onClick={() => void handleConfirmReset()}
                            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#0f2d24] to-[#1b4d3e] text-amber-300 font-display font-bold text-xs tracking-wide border border-amber-400/50 shadow-md hover:brightness-110 disabled:opacity-60"
                          >
                            {resetLoading ? 'UPDATING CREDENTIALS...' : 'CONFIRM & SAVE CREDENTIALS'}
                          </button>
                          <button
                            type="button"
                            disabled={resetLoading}
                            onClick={() => setConfirmingReset(false)}
                            className="py-3 px-4 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50"
                          >
                            Back to Edit
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Back to Service Options */}
                <div className="mt-5 pt-4 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={onBackToService}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f2d24] hover:text-amber-700 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Service Options</span>
                  </button>
                  <span className="text-[11px] font-mono text-emerald-800/80">FPS Role Verified</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 px-4 sm:px-6 text-center text-xs text-amber-200/80 border-t border-amber-500/20 bg-[#071b14]/85 backdrop-blur-md">
        Smart Ration Distribution Management System · Digital Fair Price Shop Management Portal
      </footer>
    </div>
  );
}
