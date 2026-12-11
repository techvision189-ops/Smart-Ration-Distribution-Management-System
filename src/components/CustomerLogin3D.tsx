import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Store,
  UserCheck,
  UserPlus,
  Users,
  Wheat,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type { AuthUser, District, Shop, Taluk, Village } from '../types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';

const FAMILY_3D_IMG = '/src/assets/images/customer_login_3d_family_1796954025473.jpg';
const RATION_CARD_3D_IMG = '/src/assets/images/customer_ration_card_3d_1796958081889.jpg';
const RICE_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';
const WHEAT_IMG = '/src/assets/images/commodity_wheat_1796812992599.jpg';
const REMEMBER_CUSTOMER_KEY = 'sr_customer_remember_id';

interface LocationsResponse {
  districts: District[];
  taluks: Taluk[];
  villages: Village[];
  shops: Shop[];
}

interface RegisterResponse {
  token: string;
  user: AuthUser;
  customerId?: number;
  formattedCustomerId?: string;
}

interface ForgotResetResponse {
  reset: boolean;
  customerId?: number;
  formattedCustomerId?: string;
  message: string;
}

interface CustomerLogin3DProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
  onBackToService: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

const CARD_QUOTA_PREVIEW: Record<'AAY' | 'BPL' | 'APL', string> = {
  AAY: '20 kg Rice · 10 kg Wheat · 5 kg Jowar · 10 kg Ragi · 2 kg Sugar',
  BPL: '15 kg Rice · 5 kg Wheat · 5 kg Jowar · 5 kg Ragi · 1 kg Sugar',
  APL: '10 kg Rice · 5 kg Wheat · 1 kg Sugar',
};

function sanitizeRememberedIdentifier(): string {
  try {
    const saved = localStorage.getItem(REMEMBER_CUSTOMER_KEY) || '';
    if (saved.trim().toLowerCase().endsWith('@smartration.demo')) {
      localStorage.removeItem(REMEMBER_CUSTOMER_KEY);
      return '';
    }
    return saved;
  } catch {
    return '';
  }
}

export function CustomerLogin3D({ onAuthenticated, onBackToService }: CustomerLogin3DProps) {
  const { lang, tr } = useLanguage();
  const [mode, setMode] = useState<AuthMode>('login');
  const [locations, setLocations] = useState<LocationsResponse | null>(null);
  const [locationsLoading, setLocationsLoading] = useState(true);

  // Sign-In State (never pre-filled with demo credentials)
  const [identifier, setIdentifier] = useState<string>(() => sanitizeRememberedIdentifier());
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => Boolean(sanitizeRememberedIdentifier()));

  // Registration State
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regCardNo, setRegCardNo] = useState('');
  const [regCardType, setRegCardType] = useState<'AAY' | 'BPL' | 'APL'>('BPL');
  const [regMembers, setRegMembers] = useState(4);
  const [regDistrictId, setRegDistrictId] = useState<number | ''>('');
  const [regTalukId, setRegTalukId] = useState<number | ''>('');
  const [regVillageId, setRegVillageId] = useState<number | ''>('');
  const [regShopId, setRegShopId] = useState<number | ''>('');
  const [registeredSuccess, setRegisteredSuccess] = useState<RegisterResponse | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Forgot Password State
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotCardNo, setForgotCardNo] = useState('');
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotPw, setShowForgotPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLocationsLoading(true);
    void apiFetch<LocationsResponse>('/api/public/locations')
      .then((loc) => {
        if (!active) return;
        setLocations(loc);
        if (loc.districts.length > 0) {
          const firstDist = loc.districts[0].id;
          setRegDistrictId(firstDist);
          const matchingTaluks = (loc.taluks || []).filter((t) => t.district_id === firstDist);
          const firstTaluk: number | '' = matchingTaluks.length > 0 ? matchingTaluks[0].id : '';
          setRegTalukId(firstTaluk);
          const matchingVillages = loc.villages.filter(
            (v) => v.district_id === firstDist && (firstTaluk === '' || !v.taluk_id || v.taluk_id === firstTaluk)
          );
          const firstVillage: number | '' = matchingVillages.length > 0 ? matchingVillages[0].id : '';
          setRegVillageId(firstVillage);
          const matchingShops = loc.shops.filter(
            (s) => s.district_id === firstDist && (firstVillage === '' || s.village_id === firstVillage)
          );
          if (matchingShops.length > 0) setRegShopId(matchingShops[0].id);
        }
      })
      .catch(() => {
        // Location load errors are handled when submitting registration
      })
      .finally(() => {
        if (active) setLocationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredTaluks = useMemo(() => {
    if (!locations || regDistrictId === '') return [];
    return (locations.taluks || []).filter((t) => t.district_id === Number(regDistrictId));
  }, [locations, regDistrictId]);

  const filteredVillages = useMemo(() => {
    if (!locations || regDistrictId === '') return [];
    return locations.villages.filter(
      (v) =>
        v.district_id === Number(regDistrictId) &&
        (regTalukId === '' || !v.taluk_id || v.taluk_id === Number(regTalukId))
    );
  }, [locations, regDistrictId, regTalukId]);

  const filteredShops = useMemo(() => {
    if (!locations || regDistrictId === '') return [];
    return locations.shops.filter(
      (s) =>
        s.district_id === Number(regDistrictId) &&
        (regVillageId === '' || s.village_id === Number(regVillageId))
    );
  }, [locations, regDistrictId, regVillageId]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setSuccessMsg('');
    setRegisteredSuccess(null);
  };

  const handleDistrictChange = (dId: number) => {
    setRegDistrictId(dId);
    const tlks = (locations?.taluks || []).filter((t) => t.district_id === dId);
    const firstTaluk: number | '' = tlks.length > 0 ? tlks[0].id : '';
    setRegTalukId(firstTaluk);
    const vils =
      locations?.villages.filter(
        (v) => v.district_id === dId && (firstTaluk === '' || !v.taluk_id || v.taluk_id === firstTaluk)
      ) || [];
    const firstVil: number | '' = vils.length > 0 ? vils[0].id : '';
    setRegVillageId(firstVil);
    const shps =
      locations?.shops.filter((s) => s.district_id === dId && (firstVil === '' || s.village_id === firstVil)) || [];
    setRegShopId(shps.length > 0 ? shps[0].id : '');
  };

  const handleTalukChange = (tId: number | '') => {
    setRegTalukId(tId);
    const vils =
      locations?.villages.filter(
        (v) => v.district_id === Number(regDistrictId) && (tId === '' || !v.taluk_id || v.taluk_id === Number(tId))
      ) || [];
    const firstVil: number | '' = vils.length > 0 ? vils[0].id : '';
    setRegVillageId(firstVil);
    const shps =
      locations?.shops.filter(
        (s) => s.district_id === Number(regDistrictId) && (firstVil === '' || s.village_id === firstVil)
      ) || [];
    setRegShopId(shps.length > 0 ? shps[0].id : '');
  };

  const handleVillageChange = (vId: number) => {
    setRegVillageId(vId);
    const shps =
      locations?.shops.filter((s) => s.district_id === Number(regDistrictId) && s.village_id === vId) || [];
    setRegShopId(shps[0]?.id ?? '');
  };

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Please enter your registered Customer ID or Ration Card Number.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_CUSTOMER_KEY, cleanId);
      } else {
        localStorage.removeItem(REMEMBER_CUSTOMER_KEY);
      }
    } catch {
      // Ignore storage errors
    }

    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { identifier: cleanId, password, role: 'customer' },
      });
      setSuccessMsg('Login successful. Opening Customer Dashboard...');
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Customer ID, Ration Card Number, or password.');
    } finally {
      setLoading(false);
    }
  }

  function validateRegistrationClient(): string | null {
    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim();
    const phoneDigits = regPhone.replace(/\D/g, '');
    const cleanCard = regCardNo.trim().toUpperCase().replace(/\s+/g, '');

    if (cleanName.length < 2) {
      return 'Please enter your full name (minimum 2 letters).';
    }
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(cleanEmail)) {
      return 'Please enter a valid email address.';
    }
    if (!/^\d{10}$/.test(phoneDigits)) {
      return 'Please enter a valid 10-digit mobile number.';
    }
    if (!/^[A-Z0-9-]{6,24}$/.test(cleanCard) || cleanCard.replace(/-/g, '').length < 6) {
      return 'Ration Card Number must be 6 to 24 characters (letters, digits, or hyphens).';
    }
    if (!Number.isInteger(regMembers) || regMembers < 1 || regMembers > 15) {
      return 'Family members count must be between 1 and 15.';
    }
    if (regDistrictId === '' || regVillageId === '' || regShopId === '') {
      return 'Please select your District, Village, and assigned Fair Price Shop.';
    }
    if (regPassword.trim().length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    if (regPassword !== regConfirmPassword) {
      return 'Password and Confirm Password do not match.';
    }
    return null;
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const validationError = validateRegistrationClient();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<RegisterResponse>('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: regName.trim(),
          email: regEmail.trim().toLowerCase(),
          phone: regPhone.replace(/\D/g, ''),
          password: regPassword.trim(),
          rationCardNo: regCardNo.trim().toUpperCase().replace(/\s+/g, ''),
          cardType: regCardType,
          familyMembers: Number(regMembers),
          districtId: Number(regDistrictId),
          talukId: regTalukId === '' ? undefined : Number(regTalukId),
          villageId: Number(regVillageId),
          shopId: Number(regShopId),
        },
      });
      setRegisteredSuccess(res);
      setSuccessMsg('Customer registration verified and saved! Save your assigned Customer ID below.');
      setRegPassword('');
      setRegConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please verify your details.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanEmail = forgotEmail.trim().toLowerCase();
    const cleanCard = forgotCardNo.trim().toUpperCase().replace(/\s+/g, '');
    const cleanPhone = forgotPhone.replace(/\D/g, '');

    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(cleanEmail)) {
      setError('Please enter your registered email address.');
      return;
    }
    if (cleanCard.replace(/-/g, '').length < 6) {
      setError('Please enter your full registered Ration Card Number.');
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setError('Please enter your registered 10-digit mobile number.');
      return;
    }
    if (forgotNewPassword.trim().length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<ForgotResetResponse>('/api/auth/customer-forgot-password', {
        method: 'POST',
        body: {
          identifier: forgotIdentifier.trim() || undefined,
          email: cleanEmail,
          rationCardNo: cleanCard,
          phone: cleanPhone,
          newPassword: forgotNewPassword.trim(),
        },
      });
      setMode('login');
      if (res.formattedCustomerId) {
        setIdentifier(res.formattedCustomerId);
      } else {
        setIdentifier(cleanCard);
      }
      setPassword('');
      setForgotNewPassword('');
      setForgotConfirmPassword('');
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify identity details.');
    } finally {
      setLoading(false);
    }
  }

  const handleCopyCustomerId = (formattedId: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(formattedId).then(() => {
        setCopiedId(true);
        setTimeout(() => setCopiedId(false), 2000);
      });
    }
  };

  const voiceText =
    lang === 'kn'
      ? mode === 'register'
        ? 'ಹೊಸ ರೇಷನ್ ಕಾರ್ಡ್ ನೋಂದಣಿ. ನಿಮ್ಮ ಹೆಸರು, ಇಮೇಲ್, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ರೇಷನ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಮತ್ತು ಅಂಗಡಿಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ನೋಂದಾಯಿಸಿ.'
        : mode === 'forgot'
          ? 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವಿಕೆ. ನಿಮ್ಮ ನೋಂದಾಯಿತ ಇಮೇಲ್, ರೇಷನ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಮತ್ತು ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ.'
          : 'ಗ್ರಾಹಕರ ಲಾಗಿನ್ ಪುಟ. ನಿಮ್ಮ ಗ್ರಾಹಕ ಐಡಿ ಅಥವಾ ರೇಷನ್ ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ ಲಾಗಿನ್ ಒತ್ತಿ.'
      : lang === 'hi'
        ? mode === 'register'
          ? 'नया ग्राहक पंजीकरण। अपना नाम, ईमेल, मोबाइल नंबर, राशन कार्ड नंबर और दुकान चुनकर पंजीकरण पूरा करें।'
          : mode === 'forgot'
            ? 'पासवर्ड रीसेट। अपना पंजीकृत ईमेल, पूरा राशन कार्ड नंबर और मोबाइल नंबर दर्ज करें।'
            : 'ग्राहक लॉगिन पृष्ठ। अपना ग्राहक आईडी या राशन कार्ड नंबर और पासवर्ड दर्ज करें और लॉगिन दबाएं।'
        : mode === 'register'
          ? 'Register New Customer Account. Fill in your full name, email, 10-digit mobile number, Ration Card Number, Fair Price Shop, and password.'
          : mode === 'forgot'
            ? 'Customer Password Recovery. Verify your registered email, full Ration Card Number, and mobile number to set a new password.'
            : 'Customer Login Portal. Enter your Customer ID or Ration Card Number and your password, then select Login to open your Customer Dashboard.';

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-br from-[#071b14] via-[#0f2d24] to-[#05140e] text-[#fffdf5] flex flex-col relative">
      {/* 3D Lighting & Depth Backdrop Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 -left-20 w-[440px] sm:w-[520px] h-[440px] sm:h-[520px] bg-emerald-400/15 rounded-full blur-[130px]" />
        <div className="absolute top-1/3 right-[-10%] w-[460px] sm:w-[560px] h-[460px] sm:h-[560px] bg-amber-400/12 rounded-full blur-[140px]" />
        <div className="absolute -bottom-28 left-1/3 w-[400px] sm:w-[480px] h-[400px] sm:h-[480px] bg-emerald-500/10 rounded-full blur-[120px]" />
      </div>

      {/* Subtle Floating Grain Badges on Wide Viewports */}
      <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-amber-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md fixed top-24 left-8 z-10 animate-float-slow pointer-events-none">
        <div className="w-9 h-9 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={RICE_IMG} alt="Monthly Rice Allocation" className="w-full h-full object-cover" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-[#fffdf5]">Family Ration Quota</p>
          <p className="text-[10px] text-emerald-200">Rice · Wheat · Sugar</p>
        </div>
      </div>

      <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#1b4d3e]/75 border border-emerald-400/30 shadow-[0_16px_36px_rgba(0,0,0,0.45)] backdrop-blur-md fixed bottom-20 left-10 z-10 animate-float-delayed pointer-events-none">
        <div className="w-9 h-9 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={WHEAT_IMG} alt="Wheat Entitlement" className="w-full h-full object-cover" />
        </div>
        <div className="text-left">
          <p className="text-[11px] font-bold text-amber-300">Digital Smart Token</p>
          <p className="text-[10px] text-[#faf6ea]/80">Queue-Free Collection</p>
        </div>
      </div>

      {/* Responsive Top Header */}
      <header className="relative z-20 bg-[#0a231b]/90 backdrop-blur-xl border-b border-amber-500/25 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={onBackToService}
          className="group inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-semibold transition-all shadow-[0_6px_18px_rgba(0,0,0,0.3)] hover:-translate-y-0.5 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform shrink-0" />
          <span>Back to Service Options</span>
        </button>

        <div className="flex items-center gap-2.5 shrink-0">
          <SpeakButton text={voiceText} compact />
          <LanguageSwitcher dark />
        </div>
      </header>

      {/* Main 3D Customer Auth Stage */}
      <main className="flex-1 relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center animate-fade-in">
          {/* Left Column: 3D Family & Ration Card Illustration */}
          <div className="lg:col-span-6 space-y-5 text-center lg:text-left min-w-0">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-300">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>SMART RATION BENEFICIARY PORTAL</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-display font-black tracking-tight text-[#fffdf5] drop-shadow-[0_8px_20px_rgba(0,0,0,0.75)] text-balance">
                {mode === 'register'
                  ? 'CUSTOMER REGISTRATION'
                  : mode === 'forgot'
                    ? 'PASSWORD RECOVERY'
                    : 'CUSTOMER LOGIN'}
              </h1>
              <p className="text-sm sm:text-base text-[#faf6ea]/85 max-w-lg mx-auto lg:mx-0 leading-relaxed">
                {mode === 'register'
                  ? 'Register your family ration card once to receive your digital Customer ID, verify assigned Fair Price Shop stock, and book collection tokens.'
                  : mode === 'forgot'
                    ? 'Verify your registered email, full Ration Card Number, and mobile number to securely update your customer account password.'
                    : 'Sign in with your Customer ID or Ration Card Number and your personal password to manage monthly rations, tokens, and distribution records.'}
              </p>
            </div>

            {/* 3D Layered Family & Smart Card Illustration */}
            <div className="relative max-w-md mx-auto lg:mx-0 group">
              <div className="absolute -inset-2 bg-gradient-to-r from-amber-400/40 via-emerald-400/35 to-amber-500/40 rounded-3xl blur-xl opacity-60 group-hover:opacity-90 transition-opacity duration-500" />
              <div className="relative bg-gradient-to-br from-[#1b4d3e]/95 via-[#0f2d24]/95 to-[#0a231b]/95 border border-amber-400/35 rounded-3xl p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl">
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-amber-400/30 shadow-inner bg-[#071b14]">
                  <ResilientImage
                    src={mode === 'register' ? RATION_CARD_3D_IMG : FAMILY_3D_IMG}
                    alt={
                      mode === 'register'
                        ? '3D Digital Smart Ration Card with Golden Emblem and Grain Supply'
                        : '3D Illustration of Family Receiving Ration Supplies and Smart Ration Card'
                    }
                    className="w-full h-full object-cover transform group-hover:scale-[1.03] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071b14]/85 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#071b14]/85 backdrop-blur-md border border-amber-400/30 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                      <Users className="w-3.5 h-3.5" />
                      <span>Verified Ration Access</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-mono text-[11px]">
                      <Wheat className="w-3.5 h-3.5" />
                      <span>Smart PDS</span>
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-[#0a231b]/85 border border-emerald-400/20">
                    <CreditCard className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                    <p className="text-[11px] font-semibold text-[#fffdf5]">Customer ID</p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0a231b]/85 border border-emerald-400/20">
                    <Store className="w-4 h-4 text-emerald-300 mx-auto mb-1" />
                    <p className="text-[11px] font-semibold text-[#fffdf5]">Shop Mapping</p>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0a231b]/85 border border-emerald-400/20">
                    <ShieldCheck className="w-4 h-4 text-amber-300 mx-auto mb-1" />
                    <p className="text-[11px] font-semibold text-[#fffdf5]">Encrypted Login</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Cream-White 3D Auth Card */}
          <div className="lg:col-span-6 flex justify-center min-w-0">
            <div className="w-full max-w-[470px] mx-auto relative">
              <div className="absolute -inset-1 bg-gradient-to-br from-amber-400/45 via-emerald-400/30 to-amber-500/45 rounded-[2rem] blur-lg opacity-60 pointer-events-none" />

              <div className="relative bg-gradient-to-b from-[#fffdf5] to-[#f4f7f1] text-slate-900 rounded-3xl sm:rounded-[1.85rem] border border-amber-300/70 shadow-[0_28px_70px_rgba(0,0,0,0.72),inset_0_2px_0_rgba(255,255,255,0.9)] p-5 sm:p-7">
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-emerald-900/10">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0f2d24] to-[#1b4d3e] text-amber-300 flex items-center justify-center shadow-[0_10px_20px_rgba(15,45,36,0.35)] border border-amber-400/40 shrink-0">
                      {mode === 'login' ? (
                        <Users className="w-5 h-5" />
                      ) : mode === 'register' ? (
                        <UserPlus className="w-5 h-5" />
                      ) : (
                        <KeyRound className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-display font-extrabold text-[#0f2d24] tracking-tight truncate">
                        {mode === 'login'
                          ? 'Beneficiary Sign In'
                          : mode === 'register'
                            ? 'Register New Account'
                            : 'Reset Password'}
                      </h2>
                      <p className="text-xs text-emerald-800/80 font-medium mt-0.5 truncate">
                        {tr('beneficiaryPortal')} · {tr('roleCustomer')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Mode Switch Tabs (Sign In / Register New Account) */}
                {mode !== 'forgot' && !registeredSuccess && (
                  <div className="mt-4 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-emerald-950/10 border border-emerald-900/10">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        mode === 'login'
                          ? 'bg-[#0f2d24] text-amber-300 shadow-sm'
                          : 'text-[#0f2d24]/75 hover:text-[#0f2d24]'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Customer Login</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className={`py-2.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        mode === 'register'
                          ? 'bg-[#0f2d24] text-amber-300 shadow-sm'
                          : 'text-[#0f2d24]/75 hover:text-[#0f2d24]'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>Register New Account</span>
                    </button>
                  </div>
                )}

                {/* Error & Success Messages */}
                {error && (
                  <div
                    role="alert"
                    className="mt-4 p-3 rounded-xl bg-red-50 border border-red-300 text-xs font-medium text-red-900 flex items-start gap-2 shadow-sm"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-medium text-emerald-900 flex items-start gap-2 shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* VIEW 1: LOGIN FORM */}
                {mode === 'login' && (
                  <form onSubmit={handleLoginSubmit} autoComplete="off" className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="customer-identifier" className="block text-xs font-bold text-[#0f2d24] mb-1.5">
                        Customer ID or Ration Card Number
                      </label>
                      <div className="relative">
                        <CreditCard className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="customer-identifier"
                          name="customer_identifier"
                          type="text"
                          required
                          autoComplete="username"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="Enter Customer ID, Email, or Ration Card No"
                          className="w-full pl-10 pr-4 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 font-mono placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">
                        Use your registered Customer ID (e.g. <span className="font-mono font-semibold">CUST-0001</span> or email) or Ration Card Number.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="customer-password" className="block text-xs font-bold text-[#0f2d24] mb-1.5">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="customer-password"
                          name="customer_password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-12 py-3 text-sm bg-white border-2 border-emerald-900/15 rounded-xl text-slate-900 placeholder-slate-400 shadow-inner focus:outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-400/20 transition-all"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-emerald-800 bg-emerald-50/70 hover:bg-amber-100 hover:text-[#0f2d24] border border-emerald-900/10 transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none text-slate-700 font-medium">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-emerald-700 text-[#0f2d24] focus:ring-amber-400"
                        />
                        <span>Remember ID</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:text-amber-700 transition-colors"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Forgot Password?</span>
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 px-6 text-sm font-display font-black tracking-wider text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 rounded-2xl border border-amber-500/80 shadow-[0_12px_28px_rgba(245,158,11,0.45),0_4px_0_#b45309,inset_0_2px_0_rgba(255,255,255,0.75)] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-[0_6px_15px_rgba(245,158,11,0.35),0_2px_0_#b45309] transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <Users className="w-4 h-4" />
                      <span>{loading ? 'SIGNING IN...' : 'LOGIN'}</span>
                    </button>

                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className="text-xs font-bold text-emerald-900 hover:text-amber-700 underline underline-offset-4 transition-colors"
                      >
                        New Beneficiary? Register New Account
                      </button>
                    </div>
                  </form>
                )}

                {/* VIEW 2A: REGISTRATION CONFIRMATION */}
                {mode === 'register' && registeredSuccess && (
                  <div className="mt-5 space-y-4">
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0f2d24] to-[#184437] text-[#fffdf5] border border-amber-400/40 shadow-lg space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          Assigned Customer ID
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyCustomerId(
                              registeredSuccess.formattedCustomerId ||
                                `CUST-${String(registeredSuccess.user.beneficiary_id || '').padStart(4, '0')}`
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-[11px] font-semibold transition-colors"
                        >
                          {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                        </button>
                      </div>

                      <p className="text-2xl font-mono font-black tracking-wider text-amber-300 tabular-nums">
                        {registeredSuccess.formattedCustomerId ||
                          `CUST-${String(registeredSuccess.user.beneficiary_id || '').padStart(4, '0')}`}
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/15 text-xs">
                        <div>
                          <span className="text-emerald-200/80 block text-[11px]">Ration Card</span>
                          <span className="font-mono font-semibold text-[#fffdf5]">
                            {registeredSuccess.user.ration_card_no}
                          </span>
                        </div>
                        <div>
                          <span className="text-emerald-200/80 block text-[11px]">Assigned Shop</span>
                          <span className="font-semibold text-[#fffdf5] truncate block">
                            {registeredSuccess.user.shop_code} · {registeredSuccess.user.shop_name}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">
                      Your account is active. You can sign in using your Customer ID (
                      <strong className="font-mono text-[#0f2d24]">
                        {registeredSuccess.formattedCustomerId}
                      </strong>
                      ) or your Ration Card Number with the password you created.
                    </p>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const assignedId =
                            registeredSuccess.formattedCustomerId ||
                            (registeredSuccess.user.beneficiary_id
                              ? `CUST-${String(registeredSuccess.user.beneficiary_id).padStart(4, '0')}`
                              : registeredSuccess.user.email);
                          setIdentifier(assignedId);
                          setPassword('');
                          setRegisteredSuccess(null);
                          setMode('login');
                          setError('');
                          setSuccessMsg(
                            `Account ready! Enter your password below to sign in with ${assignedId} or your Ration Card Number.`
                          );
                        }}
                        className="w-full py-3.5 px-5 text-xs sm:text-sm font-display font-black tracking-wider text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 rounded-2xl border border-amber-500/80 shadow-[0_10px_24px_rgba(245,158,11,0.4),0_4px_0_#b45309] hover:brightness-105 transition-all flex items-center justify-center gap-2"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>PROCEED TO LOGIN</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onAuthenticated(registeredSuccess.token, registeredSuccess.user)}
                        className="w-full py-3 px-5 text-xs font-bold text-[#0f2d24] bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-xl transition-colors flex items-center justify-center gap-2"
                      >
                        <span>Open Customer Dashboard Now</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* VIEW 2B: REGISTRATION FORM */}
                {mode === 'register' && !registeredSuccess && (
                  <form onSubmit={handleRegisterSubmit} autoComplete="off" className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-fullname" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Full Name
                        </label>
                        <input
                          id="reg-fullname"
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Head of household name"
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/25"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-email" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Email Address
                        </label>
                        <input
                          id="reg-email"
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="name@domain.com"
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/25"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-card-no" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Ration Card Number
                        </label>
                        <input
                          id="reg-card-no"
                          type="text"
                          required
                          maxLength={24}
                          value={regCardNo}
                          onChange={(e) => setRegCardNo(e.target.value.toUpperCase())}
                          placeholder="e.g. KA-BLR-BPL-9001"
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 font-mono uppercase focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/25"
                        />
                      </div>
                      <div>
                        <label htmlFor="reg-phone" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          10-Digit Mobile Number
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={10}
                          value={regPhone}
                          onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit mobile number"
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-400/25"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-card-type" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Card Category
                        </label>
                        <select
                          id="reg-card-type"
                          value={regCardType}
                          onChange={(e) => setRegCardType(e.target.value as 'AAY' | 'BPL' | 'APL')}
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        >
                          <option value="AAY">AAY (Antyodaya)</option>
                          <option value="BPL">BPL (Priority)</option>
                          <option value="APL">APL (Above Poverty)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-members" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Family Members (1–15)
                        </label>
                        <input
                          id="reg-members"
                          type="number"
                          min={1}
                          max={15}
                          required
                          value={regMembers}
                          onChange={(e) => setRegMembers(Math.max(1, Math.min(15, Number(e.target.value) || 1)))}
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 tabular-nums focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-emerald-900/80 font-medium bg-emerald-50/90 border border-emerald-900/10 rounded-lg px-2.5 py-1.5">
                      {regCardType} Quota: {CARD_QUOTA_PREVIEW[regCardType]}
                    </p>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-district" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          District
                        </label>
                        <select
                          id="reg-district"
                          required
                          disabled={locationsLoading}
                          value={regDistrictId}
                          onChange={(e) => handleDistrictChange(Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        >
                          {(locations?.districts || []).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-taluk" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Taluk
                        </label>
                        <select
                          id="reg-taluk"
                          disabled={locationsLoading}
                          value={regTalukId}
                          onChange={(e) => handleTalukChange(e.target.value === '' ? '' : Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        >
                          {filteredTaluks.length === 0 ? (
                            <option value="">All Taluks</option>
                          ) : (
                            filteredTaluks.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-village" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Village / Ward
                        </label>
                        <select
                          id="reg-village"
                          required
                          disabled={locationsLoading}
                          value={regVillageId}
                          onChange={(e) => handleVillageChange(Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        >
                          {filteredVillages.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-shop" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Fair Price Shop
                        </label>
                        <select
                          id="reg-shop"
                          required
                          disabled={locationsLoading || filteredShops.length === 0}
                          value={regShopId}
                          onChange={(e) => setRegShopId(Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        >
                          {filteredShops.length === 0 ? (
                            <option value="">No shop in selected village</option>
                          ) : (
                            filteredShops.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.shop_code} · {s.name}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="reg-password" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Create Password (min 6)
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="reg-password"
                            type={showRegPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="Minimum 6 chars"
                            className="w-full pl-8 pr-9 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPassword((prev) => !prev)}
                            aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f2d24]"
                          >
                            {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="reg-confirm-password" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Confirm Password
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="reg-confirm-password"
                            type={showRegConfirm ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={regConfirmPassword}
                            onChange={(e) => setRegConfirmPassword(e.target.value)}
                            placeholder="Re-enter password"
                            className="w-full pl-8 pr-9 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegConfirm((prev) => !prev)}
                            aria-label={showRegConfirm ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f2d24]"
                          >
                            {showRegConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || filteredShops.length === 0}
                      className="w-full mt-1 py-3.5 px-5 text-xs sm:text-sm font-display font-black tracking-wider text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 rounded-2xl border border-amber-500/80 shadow-[0_10px_24px_rgba(245,158,11,0.4),0_4px_0_#b45309] hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0.5 transition-all duration-200 disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{loading ? 'REGISTERING ACCOUNT...' : 'CREATE CUSTOMER ACCOUNT'}</span>
                    </button>
                  </form>
                )}

                {/* VIEW 3: VERIFIED FORGOT PASSWORD FLOW */}
                {mode === 'forgot' && (
                  <form onSubmit={handleForgotSubmit} autoComplete="off" className="mt-4 space-y-3.5">
                    <p className="text-xs text-slate-700 leading-relaxed bg-emerald-50/90 border border-emerald-200 rounded-xl p-3">
                      Verify your registered Email, full Ration Card Number, and 10-digit Mobile Number to securely reset your password.
                    </p>

                    <div>
                      <label htmlFor="forgot-email" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                        Registered Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="forgot-email"
                          type="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="Enter your registered email"
                          className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="forgot-card" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Full Ration Card No
                        </label>
                        <div className="relative">
                          <CreditCard className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="forgot-card"
                            type="text"
                            required
                            value={forgotCardNo}
                            onChange={(e) => setForgotCardNo(e.target.value.toUpperCase())}
                            placeholder="Full card number"
                            className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 font-mono uppercase focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="forgot-phone" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Registered Mobile No
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="forgot-phone"
                            type="tel"
                            inputMode="numeric"
                            required
                            maxLength={10}
                            value={forgotPhone}
                            onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            placeholder="10-digit mobile"
                            className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-amber-500"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="forgot-cust-id" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                        Customer ID (Optional)
                      </label>
                      <input
                        id="forgot-cust-id"
                        type="text"
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="Optional e.g. CUST-0010"
                        className="w-full px-3 py-2 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 font-mono focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="forgot-new-pw" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          New Password (min 6)
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="forgot-new-pw"
                            type={showForgotPw ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={forgotNewPassword}
                            onChange={(e) => setForgotNewPassword(e.target.value)}
                            placeholder="New password"
                            className="w-full pl-8 pr-9 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowForgotPw((prev) => !prev)}
                            aria-label={showForgotPw ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#0f2d24]"
                          >
                            {showForgotPw ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="forgot-confirm-pw" className="block text-[11px] font-bold text-[#0f2d24] mb-1">
                          Confirm New Password
                        </label>
                        <input
                          id="forgot-confirm-pw"
                          type={showForgotPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={forgotConfirmPassword}
                          onChange={(e) => setForgotConfirmPassword(e.target.value)}
                          placeholder="Confirm password"
                          className="w-full px-3 py-2.5 text-xs bg-white border border-emerald-900/20 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 px-5 text-xs sm:text-sm font-display font-black tracking-wider text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-amber-500 rounded-2xl border border-amber-500/80 shadow-[0_10px_24px_rgba(245,158,11,0.4),0_4px_0_#b45309] hover:brightness-105 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{loading ? 'VERIFYING & UPDATING...' : 'VERIFY & RESET PASSWORD'}</span>
                    </button>

                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Unable to verify online? Please visit your assigned Fair Price Shop or District Food &amp; Civil Supplies helpdesk with your physical Ration Card.
                    </p>
                  </form>
                )}

                {/* Bottom Navigation Links */}
                <div className="mt-5 pt-4 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={onBackToService}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f2d24] hover:text-amber-700 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Service Options</span>
                  </button>

                  {mode === 'forgot' ? (
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="text-xs font-bold text-emerald-800 hover:text-amber-700 transition-colors"
                    >
                      Back to Customer Sign In →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
                      className="text-xs font-bold text-emerald-800 hover:text-amber-700 transition-colors"
                    >
                      {mode === 'login' ? 'Register New Account →' : 'Already Registered? Login →'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 py-4 px-6 text-center text-xs text-amber-200/75 border-t border-amber-500/20 bg-[#071b14]/85 backdrop-blur-md">
        Smart Ration Distribution Management System · Digital Public Ration Distribution Portal
      </footer>
    </div>
  );
}
