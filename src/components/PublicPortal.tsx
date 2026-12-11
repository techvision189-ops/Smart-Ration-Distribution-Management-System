import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  MapPin,
  ShieldCheck,
  Store,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type { AuthStatusResponse, AuthUser, District, GovConnectionStatus, Shop, Taluk, UserRole, Village } from '../types';
import { getCurrentMonthIST } from '../utils/dateIST';
import { GovStatusBanner } from './GovStatusBanner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';
import { MonthlyRationDetails3D } from './MonthlyRationDetails3D';

const HERO_IMG = '/src/assets/images/hero_karnataka_grain_1796812990264.jpg';
const RICE_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';
const WHEAT_IMG = '/src/assets/images/commodity_wheat_1796812992599.jpg';
const JOWAR_IMG = '/src/assets/images/commodity_jowar_1796812990349.jpg';

interface StockAggregateRow {
  id: number;
  name: string;
  code?: string;
  region?: string;
  pincode?: string;
  district_name?: string;
  taluk_name?: string;
  village_name?: string;
  shop_code?: string;
  shop_name?: string;
  shop_count?: number;
  verification_status?: string | null;
  allocated_rice_kg: number;
  allocated_wheat_kg: number;
  allocated_jowar_kg: number;
  allocated_ragi_kg: number;
  allocated_sugar_kg: number;
  distributed_rice_kg: number;
  distributed_wheat_kg: number;
  distributed_jowar_kg: number;
  distributed_ragi_kg: number;
  distributed_sugar_kg: number;
  remaining_rice_kg: number;
  remaining_wheat_kg: number;
  remaining_jowar_kg: number;
  remaining_ragi_kg: number;
  remaining_sugar_kg: number;
}

interface PublicOverviewResponse {
  currentMonth: string;
  govConnection: GovConnectionStatus;
  summary: {
    districts: number;
    villages: number;
    shops: number;
    beneficiaries: number;
    total_allocated_kg: number;
    total_distributed_kg: number;
    last_stock_update: string | null;
  };
  districtStocks: StockAggregateRow[];
  villageStocks: StockAggregateRow[];
  shopStocks: StockAggregateRow[];
}

interface LocationsResponse {
  districts: District[];
  taluks: Taluk[];
  villages: Village[];
  shops: Shop[];
}

interface PublicPortalProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
  initialRole?: 'admin' | 'shop_owner' | 'customer' | 'token_booking';
}

export function PublicPortal({ onAuthenticated, initialRole }: PublicPortalProps) {
  const { lang, tr } = useLanguage();
  const [overview, setOverview] = useState<PublicOverviewResponse | null>(null);
  const [locations, setLocations] = useState<LocationsResponse | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);

  const [stockLevelView, setStockLevelView] = useState<'district' | 'village' | 'shop'>('district');
  const [activeRole, setActiveRole] = useState<UserRole>(
    initialRole === 'admin' ? 'admin' : initialRole === 'shop_owner' ? 'shop_owner' : 'customer'
  );
  const [customerMode, setCustomerMode] = useState<'login' | 'register'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [activatingAccount, setActivatingAccount] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCardNo, setRegCardNo] = useState('');
  const [regCardType, setRegCardType] = useState<'AAY' | 'BPL' | 'APL'>('BPL');
  const [regMembers, setRegMembers] = useState(4);
  const [regDistrictId, setRegDistrictId] = useState<number | ''>('');
  const [regTalukId, setRegTalukId] = useState<number | ''>('');
  const [regVillageId, setRegVillageId] = useState<number | ''>('');
  const [regShopId, setRegShopId] = useState<number | ''>('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpRequested, setOtpRequested] = useState(false);

  const handleSimulateOtp = () => {
    setOtpRequested(true);
    setError('Simulated Aadhaar OTP (6-digit) sent successfully to registered mobile.');
  };

  useEffect(() => {
    if (initialRole === 'admin') setActiveRole('admin');
    else if (initialRole === 'shop_owner') setActiveRole('shop_owner');
    else if (initialRole === 'customer') setActiveRole('customer');
    else if (initialRole === 'token_booking') {
      const el = document.getElementById('districts');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [initialRole]);

  useEffect(() => {
    void Promise.all([
      apiFetch<PublicOverviewResponse>('/api/public/overview'),
      apiFetch<LocationsResponse>('/api/public/locations'),
      apiFetch<AuthStatusResponse>('/api/auth/status'),
    ])
      .then(([ov, loc, st]) => {
        setOverview(ov);
        setLocations(loc);
        setAuthStatus(st);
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
        // handled cleanly
      });
  }, []);

  const demoAccountsForRole = useMemo(() => {
    if (!authStatus) return [];
    return authStatus.demoAccounts.filter((acc) => acc.role === activeRole);
  }, [authStatus, activeRole]);

  const selectedDemoAccount = useMemo(() => {
    const clean = email.trim().toLowerCase();
    return (
      authStatus?.demoAccounts.find(
        (a) => a.email.toLowerCase() === clean || a.full_name.toLowerCase() === clean
      ) || null
    );
  }, [authStatus, email]);

  useEffect(() => {
    setError('');
    setPassword('');
    setActivatingAccount(false);
    if (activeRole === 'admin') {
      setEmail('');
    } else if (activeRole === 'shop_owner') {
      const firstOwner = authStatus?.demoAccounts.find((a) => a.role === 'shop_owner');
      if (firstOwner) {
        setEmail(firstOwner.full_name);
        setActivatingAccount(firstOwner.is_activated === 0);
      }
    } else if (activeRole === 'customer') {
      const firstCust = authStatus?.demoAccounts.find((a) => a.role === 'customer');
      if (firstCust) {
        setEmail(firstCust.email);
        setActivatingAccount(firstCust.is_activated === 0);
      }
    }
  }, [activeRole, authStatus]);

  useEffect(() => {
    if (selectedDemoAccount && selectedDemoAccount.role !== 'admin') {
      setActivatingAccount(selectedDemoAccount.is_activated === 0);
    } else {
      setActivatingAccount(false);
    }
  }, [selectedDemoAccount]);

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

  async function handleLoginOrActivate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (activatingAccount && selectedDemoAccount && selectedDemoAccount.is_activated === 0) {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/activate-demo', {
          method: 'POST',
          body: { email, password },
        });
        onAuthenticated(res.token, res.user);
      } else {
        const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: { email, password, role: activeRole },
        });
        onAuthenticated(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: regName,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
          rationCardNo: regCardNo,
          cardType: regCardType,
          familyMembers: regMembers,
          districtId: Number(regDistrictId),
          talukId: regTalukId === '' ? undefined : Number(regTalukId),
          villageId: Number(regVillageId),
          shopId: Number(regShopId),
        },
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  const heroVoiceText =
    lang === 'kn'
      ? 'ಸ್ಮಾರ್ಟ್ ರೇಷನ್ ಕರ್ನಾಟಕಕ್ಕೆ ಸ್ವಾಗತ. ಹಂತ ಒಂದು: ನಿಮ್ಮ ರೇಷನ್ ಕಾರ್ಡ್‌ನೊಂದಿಗೆ ಲಾಗಿನ್ ಅಥವಾ ನೋಂದಣಿ ಮಾಡಿ. ಹಂತ ಎರಡು: ನಿಮ್ಮ ತಿಂಗಳ ಅಕ್ಕಿ, ಗೋಧಿ, ಜೋಳ ಮತ್ತು ರಾಗಿ ಪ್ರಮಾಣವನ್ನು ನೋಡಿ. ಹಂತ ಮೂರು: ಅಂಗಡಿ ವೇಳಾಪಟ್ಟಿ ಮತ್ತು ಸಮಯದ ಸ್ಲಾಟ್ ಆಯ್ಕೆ ಮಾಡಿ ಆನ್‌ಲೈನ್ ಟೋಕನ್ ಪಡೆಯಿರಿ. ಹಂತ ನಾಲ್ಕು: ನಿಮ್ಮ ಸಮಯಕ್ಕೆ ಅಂಗಡಿಗೆ ಭೇಟಿ ನೀಡಿ ರೇಷನ್ ಪಡೆಯಿರಿ.'
      : lang === 'hi'
        ? 'स्मार्ट राशन कर्नाटक में आपका स्वागत है। चरण एक: अपने राशन कार्ड से लॉगिन या पंजीकरण करें। चरण दो: अपना मासिक चावल, गेहूं, ज्वार और रागी कोटा देखें। चरण तीन: कतार से बचने के लिए ऑनलाइन टाइम-स्लॉट टोकन बुक करें। चरण चार: अपने समय पर दुकान जाकर राशन प्राप्त करें।'
        : 'Welcome to Smart Ration Karnataka. Step 1: Sign in or register your ration card. Step 2: Check your monthly Rice, Wheat, Jowar, Ragi, and Sugar entitlement. Step 3: Book an online time-slot token to avoid long queues. Step 4: Visit your ration shop at your token timing and submit feedback.';

  const authVoiceText =
    lang === 'kn'
      ? customerMode === 'register'
        ? 'ಹೊಸ ಫಲಾನುಭವಿ ನೋಂದಣಿಗಾಗಿ ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು, ಇಮೇಲ್, ಕಾರ್ಡ್ ವರ್ಗ, ಜಿಲ್ಲೆ, ಗ್ರಾಮ ಮತ್ತು ರೇಷನ್ ಅಂಗಡಿಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.'
        : 'ಲಾಗಿನ್ ಆಗಲು ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆರಿಸಿ, ಮಾದರಿ ಖಾತೆ ಅಥವಾ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ ಸೈನ್ ಇನ್ ಒತ್ತಿ.'
      : lang === 'hi'
        ? customerMode === 'register'
          ? 'नए लाभार्थी पंजीकरण के लिए अपना पूरा नाम, ईमेल, कार्ड श्रेणी, जिला, गाँव और राशन दुकान चुनें तथा पासवर्ड दर्ज करें।'
          : 'लॉगिन करने के लिए अपनी भूमिका चुनें, खाता और पासवर्ड दर्ज करें और साइन इन बटन दबाएं।'
        : customerMode === 'register'
          ? 'To register a new ration card, enter your full name, email, card type, select your district, village, and Fair Price Shop, and choose a password.'
          : 'To sign in, select Beneficiary, Shop Owner, or Admin above, pick a sample account or enter your credentials, and press Sign In.';

  const activeAllocationRows = useMemo(() => {
    if (!overview) return [];
    if (stockLevelView === 'village') return overview.villageStocks;
    if (stockLevelView === 'shop') return overview.shopStocks;
    return overview.districtStocks;
  }, [overview, stockLevelView]);

  if (initialRole === 'token_booking') {
    return (
      <MonthlyRationDetails3D
        currentMonth={overview?.currentMonth || getCurrentMonthIST()}
        govConnection={overview?.govConnection || null}
        districts={locations?.districts || []}
        taluks={locations?.taluks || []}
        districtStocks={overview?.districtStocks || []}
        villageStocks={overview?.villageStocks || []}
        shopStocks={overview?.shopStocks || []}
        onBackToService={() => window.location.reload()}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 via-amber-500 to-red-700" />

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <a
            href="#top"
            className="text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {tr('brandTitle')}
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#overview" className="hover:text-red-700 transition-colors whitespace-nowrap shrink-0">
              {tr('navOverview')}
            </a>
            <a href="#commodities" className="hover:text-red-700 transition-colors whitespace-nowrap shrink-0">
              {tr('navCommodities')}
            </a>
            <a href="#districts" className="hover:text-red-700 transition-colors whitespace-nowrap shrink-0">
              {tr('navDistrictStock')}
            </a>
            <a href="#portal-access" className="hover:text-red-700 transition-colors whitespace-nowrap shrink-0">
              {tr('navPortalAccess')}
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitcher />
            <a
              href="#portal-access"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap shrink-0"
            >
              {tr('signInRegister')}
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 flex flex-col">
        {/* Professional Minimal Landing Hero (Fits Laptop Screen Perfectly) */}
        <section className="min-h-[calc(100vh-4rem)] bg-slate-900 text-white flex flex-col justify-center relative overflow-hidden px-6 py-8">
          <div className="absolute inset-0 opacity-15 pointer-events-none">
            <ResilientImage
              src={HERO_IMG}
              alt="Karnataka Public Distribution Grain Depots"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/70 via-slate-900/90 to-slate-900" />

          <div className="max-w-7xl mx-auto w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-semibold tracking-wide">
                <span>Karnataka Civic Supply Authority</span>
                <span aria-hidden="true">·</span>
                <span>Demonstration Portal</span>
              </div>

              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-display font-bold tracking-tight text-white leading-[1.1]"
                style={{ textWrap: 'balance' }}
              >
                {tr('heroTitle')}
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
                {tr('heroSubtitle')}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href="#portal-access"
                  className="inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold text-slate-950 bg-amber-400 rounded-xl hover:bg-amber-300 transition-colors shadow-lg shadow-amber-400/10 whitespace-nowrap"
                >
                  <span>{tr('signInRegister')}</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href="#districts"
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold text-slate-200 bg-slate-800/80 border border-slate-700 rounded-xl hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <span>View District Allocations</span>
                </a>
              </div>

              <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80">
                  <p className="text-[11px] text-slate-400">{tr('kpiDistricts')}</p>
                  <p className="text-lg font-display font-bold text-white mt-0.5 tabular-nums">
                    {overview ? overview.summary.districts : '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80">
                  <p className="text-[11px] text-slate-400">{tr('kpiShops')}</p>
                  <p className="text-lg font-display font-bold text-white mt-0.5 tabular-nums">
                    {overview ? overview.summary.shops : '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80">
                  <p className="text-[11px] text-slate-400">{tr('kpiBeneficiaries')}</p>
                  <p className="text-lg font-display font-bold text-white mt-0.5 tabular-nums">
                    {overview ? overview.summary.beneficiaries : '—'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/80">
                  <p className="text-[11px] text-slate-400">{tr('kpiStockPool')}</p>
                  <p className="text-lg font-display font-bold text-amber-300 mt-0.5 tabular-nums">
                    {overview ? `${overview.summary.total_allocated_kg.toLocaleString()} kg` : '—'}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-900/90 border border-slate-700 rounded-2xl p-5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-display font-bold text-white">System Sign-In & Portal Access</h2>
                  <p className="text-xs text-slate-400">Select your role to access dashboard</p>
                </div>
                <SpeakButton text={authVoiceText} compact />
              </div>

              <div className="flex gap-1 p-1 bg-slate-800 rounded-lg mb-4" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'customer'}
                  onClick={() => setActiveRole('customer')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeRole === 'customer' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tr('roleCustomer')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'shop_owner'}
                  onClick={() => setActiveRole('shop_owner')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeRole === 'shop_owner' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tr('roleShopOwner')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'admin'}
                  onClick={() => setActiveRole('admin')}
                  className={`flex-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeRole === 'admin' ? 'bg-amber-400 text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tr('roleAdmin')}
                </button>
              </div>

              {error && (
                <div role="alert" className="mb-3 p-2.5 rounded-lg bg-red-950/80 border border-red-800 text-xs text-red-200">
                  {error}
                </div>
              )}

              {activeRole === 'customer' && (
                <div className="flex items-center gap-3 border-b border-slate-800 pb-2.5 mb-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerMode('login');
                      setError('');
                    }}
                    className={`font-semibold pb-1 border-b-2 transition-colors ${
                      customerMode === 'login' ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    Beneficiary Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerMode('register');
                      setError('');
                    }}
                    className={`font-semibold pb-1 border-b-2 transition-colors ${
                      customerMode === 'register' ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    Register New Card
                  </button>
                </div>
              )}

              {/* Inline quick auth form */}
              {activeRole === 'customer' && customerMode === 'register' ? (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Full Name</label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Deepa N"
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Email</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="user@example.com"
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Ration Card No</label>
                      <input
                        type="text"
                        required
                        value={regCardNo}
                        onChange={(e) => setRegCardNo(e.target.value)}
                        placeholder="KA-RC-99882"
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Mobile</label>
                      <input
                        type="text"
                        required
                        maxLength={10}
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Category</label>
                      <select
                        value={regCardType}
                        onChange={(e) => setRegCardType(e.target.value as any)}
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white"
                      >
                        <option value="AAY">AAY (Antyodaya)</option>
                        <option value="BPL">BPL (Priority)</option>
                        <option value="APL">APL (Above Poverty)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Passcode</label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="4-digit/password"
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors"
                  >
                    {loading ? 'Registering...' : 'Complete Registration & Sign In'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginOrActivate} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                      {activeRole === 'admin'
                        ? 'Admin Email'
                        : activeRole === 'shop_owner'
                          ? 'Shop Owner Username / Code'
                          : 'Customer Email or Card No'}
                    </label>
                    <input
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        activeRole === 'admin'
                          ? 'admin@karnataka.gov.in'
                          : activeRole === 'shop_owner'
                            ? 'KA-BLR-FPS-01 or Ramesh'
                            : 'deepa@example.com or Card No'
                      }
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white font-mono focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1">Password / Passcode</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full px-3 py-2 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                  </div>

                  {activeRole === 'customer' && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={handleSimulateOtp}
                        disabled={otpRequested}
                        className="px-2.5 py-1.5 text-[11px] font-medium text-slate-950 bg-amber-300 rounded hover:bg-amber-200 transition-colors disabled:opacity-50"
                      >
                        {otpRequested ? 'OTP Sent (SMS/WhatsApp)' : 'Send Aadhaar OTP'}
                      </button>
                      <input
                        type="text"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        className="flex-1 px-2.5 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded text-white font-mono text-center tracking-widest"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2 px-3 text-xs font-semibold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors"
                  >
                    {loading
                      ? 'Signing In...'
                      : activatingAccount
                        ? 'Activate Sample Account & Sign In'
                        : `Sign In as ${
                            activeRole === 'admin'
                              ? tr('roleAdmin')
                              : activeRole === 'shop_owner'
                                ? tr('roleShopOwner')
                                : tr('roleCustomer')
                          }`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* Commodities Showcase */}
        <section id="commodities" className="max-w-7xl mx-auto px-6 py-12">
          <div className="mb-8">
            <h2 className="text-2xl font-display font-bold text-slate-900">
              {lang === 'kn'
                ? 'ತಿಂಗಳ ಪ್ರಮುಖ ರೇಷನ್ ಧಾನ್ಯಗಳು'
                : lang === 'hi'
                  ? 'मासिक मुख्य राशन सामग्री'
                  : 'Core Monthly Ration Commodities'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {lang === 'kn'
                ? 'ಪ್ರತಿ ರೇಷನ್ ಕಾರ್ಡ್ ವರ್ಗಕ್ಕೆ (AAY / BPL / APL) ಕಿಲೋಗ್ರಾಂ ಲೆಕ್ಕದಲ್ಲಿ ತಿಂಗಳ ಹಂಚಿಕೆ.'
                : lang === 'hi'
                  ? 'प्रत्येक राशन कार्ड श्रेणी (AAY / BPL / APL) के अनुसार किलोग्राम में मासिक कोटा।'
                  : 'Standardized sample monthly allocations tracked in kilograms per beneficiary ration card.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden border-b border-slate-200">
                <ResilientImage src={RICE_IMG} alt={tr('riceLabel')} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-display font-semibold text-slate-900">{tr('riceLabel')}</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    {lang === 'kn'
                      ? 'AAY, BPL ಮತ್ತು APL ಕುಟುಂಬಗಳಿಗೆ ಪ್ರಮುಖ ಆಹಾರ ಧಾನ್ಯ ಹಂಚಿಕೆ.'
                      : lang === 'hi'
                        ? 'AAY, BPL और APL परिवारों के लिए मुख्य अनाज आवंटन।'
                        : 'Primary staple grain allotted across AAY, BPL, and APL households with real-time shop balance verification.'}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
                  AAY: 20 kg · BPL: 15 kg · APL: 10 kg
                </div>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden border-b border-slate-200">
                <ResilientImage src={WHEAT_IMG} alt={tr('wheatLabel')} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-display font-semibold text-slate-900">{tr('wheatLabel')}</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    {lang === 'kn'
                      ? 'ಪ್ರತಿ ತಿಂಗಳ ವಿತರಣಾ ವೇಳಾಪಟ್ಟಿಯಂತೆ ಗೋಧಿ ವಿತರಣೆ.'
                      : lang === 'hi'
                        ? 'मासिक वितरण समय सारणी के अनुसार साबुत गेहूं आवंटन।'
                        : 'Whole wheat allotment scheduled alongside monthly distribution windows and tracked per depot.'}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
                  AAY: 10 kg · BPL: 5 kg · APL: 5 kg
                </div>
              </div>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[4/3] overflow-hidden border-b border-slate-200">
                <ResilientImage src={JOWAR_IMG} alt={tr('jowarLabel')} className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-display font-semibold text-slate-900">{tr('jowarLabel')} & {tr('ragiLabel')}</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    {lang === 'kn'
                      ? 'ಕರ್ನಾಟಕದ ಜಿಲ್ಲೆಗಳಿಗೆ ಪ್ರಾದೇಶಿಕ ಸಿರಿಧಾನ್ಯ (ಜೋಳ ಮತ್ತು ರಾಗಿ) ಹಾಗೂ ಸಕ್ಕರೆ ಹಂಚಿಕೆ.'
                      : lang === 'hi'
                        ? 'कर्नाटक के जिलों के लिए क्षेत्रीय ज्वार, रागी और चीनी का मासिक आवंटन।'
                        : 'Regional Karnataka millet allocation tailored for North and South Karnataka sample distribution zones.'}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
                  Jowar: 5 kg · Ragi: 5–10 kg · Sugar: 1–2 kg
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* District / Village / Shop Monthly Allocation Live Table */}
        <section id="districts" className="bg-white border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-6 py-12 space-y-6">
            <GovStatusBanner govConnection={overview?.govConnection || null} />

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-display font-bold text-slate-900">
                  {lang === 'kn'
                    ? `ತಿಂಗಳ ರೇಷನ್ ಹಂಚಿಕೆ ಮತ್ತು ಲಭ್ಯತೆ (${overview?.currentMonth || getCurrentMonthIST()})`
                    : lang === 'hi'
                      ? `मासिक सरकारी राशन आवंटन और शेष स्टॉक (${overview?.currentMonth || getCurrentMonthIST()})`
                      : `Monthly Ration Allocation & Remaining Stock (${overview?.currentMonth || getCurrentMonthIST()})`}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {lang === 'kn'
                    ? 'ಜಿಲ್ಲಾವಾರು, ಗ್ರಾಮವಾರು ಮತ್ತು ನ್ಯಾಯಬೆಲೆ ಅಂಗಡಿವಾರು ಹಂಚಿಕೆ, ವಿತರಣೆ ಮತ್ತು ಉಳಿದ ದಾಸ್ತಾನು.'
                    : lang === 'hi'
                      ? 'जिला-वार, गाँव-वार और राशन दुकान-वार आवंटित, वितरित और शेष स्टॉक विवरण।'
                      : 'District-wise, village-wise, and Fair Price Shop-wise allocated, distributed, and remaining Rice, Wheat, Jowar, Ragi, and Sugar.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
                  {(
                    [
                      { id: 'district', label: lang === 'kn' ? 'ಜಿಲ್ಲಾವಾರು' : lang === 'hi' ? 'जिला-वार' : 'By District' },
                      { id: 'village', label: lang === 'kn' ? 'ಗ್ರಾಮವಾರು' : lang === 'hi' ? 'गाँव-वार' : 'By Village' },
                      { id: 'shop', label: lang === 'kn' ? 'ಅಂಗಡಿವಾರು' : lang === 'hi' ? 'दुकान-वार' : 'By Ration Shop' },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setStockLevelView(v.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        stockLevelView === v.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">
                      {stockLevelView === 'district'
                        ? lang === 'kn'
                          ? 'ಜಿಲ್ಲೆ'
                          : lang === 'hi'
                            ? 'जिला'
                            : 'District'
                        : stockLevelView === 'village'
                          ? lang === 'kn'
                            ? 'ಗ್ರಾಮ / ವಾರ್ಡ್'
                            : lang === 'hi'
                              ? 'गाँव / वार्ड'
                              : 'Village / Ward'
                          : lang === 'kn'
                            ? 'ರೇಷನ್ ಅಂಗಡಿ'
                            : lang === 'hi'
                              ? 'राशन दुकान'
                              : 'Ration Shop'}
                    </th>
                    <th className="py-3 px-4 text-right">{tr('riceLabel')} (Rem/Alloc)</th>
                    <th className="py-3 px-4 text-right">{tr('wheatLabel')} (Rem/Alloc)</th>
                    <th className="py-3 px-4 text-right">{tr('jowarLabel')} (Rem/Alloc)</th>
                    <th className="py-3 px-4 text-right">{tr('ragiLabel')} (Rem/Alloc)</th>
                    <th className="py-3 px-4 text-right">{tr('sugarLabel')} (Rem/Alloc)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {activeAllocationRows.map((row) => (
                    <tr key={`${stockLevelView}-${row.id}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        {stockLevelView === 'district' ? (
                          <div>
                            <div className="font-medium text-slate-900">{row.name}</div>
                            <div className="text-xs text-slate-500">
                              <span className="font-mono">{row.code}</span> · {row.region} · {row.shop_count} shops
                            </div>
                          </div>
                        ) : stockLevelView === 'village' ? (
                          <div>
                            <div className="font-medium text-slate-900">
                              {row.name} <span className="font-mono text-xs text-slate-500">({row.pincode})</span>
                            </div>
                            <div className="text-xs text-slate-500">
                              {row.district_name} · {row.taluk_name || '-'} Taluk
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-medium text-slate-900">
                              <span className="font-mono text-xs">{row.shop_code}</span> · {row.shop_name}
                              {row.verification_status && (
                                <span className="ml-2 text-[11px] font-mono text-slate-500">
                                  [{row.verification_status}]
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {row.district_name} · {row.taluk_name || '-'} · {row.village_name}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span className="text-emerald-700 font-semibold">{row.remaining_rice_kg}</span>
                        <span className="text-slate-400"> / {row.allocated_rice_kg} kg</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span className="text-amber-700 font-semibold">{row.remaining_wheat_kg}</span>
                        <span className="text-slate-400"> / {row.allocated_wheat_kg} kg</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span className="text-slate-900 font-semibold">{row.remaining_jowar_kg}</span>
                        <span className="text-slate-400"> / {row.allocated_jowar_kg} kg</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span className="text-slate-900 font-semibold">{row.remaining_ragi_kg}</span>
                        <span className="text-slate-400"> / {row.allocated_ragi_kg} kg</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span className="text-slate-900 font-semibold">{row.remaining_sugar_kg}</span>
                        <span className="text-slate-400"> / {row.allocated_sugar_kg} kg</span>
                      </td>
                    </tr>
                  ))}
                  {!overview && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                        Loading demonstration stock ledger...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Role-Based Authentication & Registration Workspace */}
        <section id="portal-access" className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-2xl font-display font-bold text-slate-900">{tr('navPortalAccess')}</h2>
                <SpeakButton text={authVoiceText} compact />
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {lang === 'kn'
                  ? 'ರಾಜ್ಯ ಹಂಚಿಕೆ, ಅಂಗಡಿ ವಿತರಣೆ, ಟೋಕನ್ ಬುಕಿಂಗ್ ಅಥವಾ ತಿಂಗಳ ಕೋಟಾವನ್ನು ವೀಕ್ಷಿಸಲು ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.'
                  : lang === 'hi'
                    ? 'मासिक आवंटन, दुकान वितरण, टोकन बुकिंग या राशन कोटा देखने के लिए अपनी भूमिका चुनें।'
                    : 'Select your role to manage statewide allocations, publish schedules & token queues, or book your household ration slot.'}
              </p>

              <div className="mt-6 space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center gap-2.5 font-display font-semibold text-slate-900 text-sm">
                    <ShieldCheck className="w-4 h-4 text-red-700" />
                    <span>1. {tr('roleAdmin')}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Manage districts, villages, shops, beneficiaries, immutable stock, schedules, token statistics,
                    received/not-received reports, and feedback.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center gap-2.5 font-display font-semibold text-slate-900 text-sm">
                    <Store className="w-4 h-4 text-amber-700" />
                    <span>2. {tr('roleShopOwner')}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    Publish monthly distribution schedules & time slots, manage booked queue tokens & crowd alerts,
                    mark deliveries Received/Not Received, and view monthly reports.
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center gap-2.5 font-display font-semibold text-slate-900 text-sm">
                    <UserCheck className="w-4 h-4 text-emerald-700" />
                    <span>3. {tr('roleCustomer')}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    View eligible monthly ration, book an online token slot, hear voice guidance in English/Kannada/Hindi,
                    track live queue notifications, and rate completed deliveries.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg mb-6" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'customer'}
                  onClick={() => setActiveRole('customer')}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeRole === 'customer' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tr('roleCustomer')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'shop_owner'}
                  onClick={() => setActiveRole('shop_owner')}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeRole === 'shop_owner' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tr('roleShopOwner')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRole === 'admin'}
                  onClick={() => setActiveRole('admin')}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    activeRole === 'admin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tr('roleAdmin')}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800"
                >
                  {error}
                </div>
              )}

              {activeRole === 'customer' && (
                <div className="flex items-center gap-4 border-b border-slate-200 pb-3 mb-5">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerMode('login');
                      setError('');
                    }}
                    className={`text-sm font-semibold pb-1 border-b-2 transition-colors whitespace-nowrap ${
                      customerMode === 'login'
                        ? 'border-red-700 text-red-700'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'kn' ? 'ಫಲಾನುಭವಿ ಲಾಗಿನ್' : lang === 'hi' ? 'लाभार्थी लॉगिन' : 'Beneficiary Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerMode('register');
                      setError('');
                    }}
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold pb-1 border-b-2 transition-colors whitespace-nowrap ${
                      customerMode === 'register'
                        ? 'border-red-700 text-red-700'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="w-4 h-4" />
                    {lang === 'kn' ? 'ಹೊಸ ಕಾರ್ಡ್ ನೋಂದಣಿ' : lang === 'hi' ? 'नया राशन कार्ड पंजीकरण' : 'Register New Ration Card'}
                  </button>
                </div>
              )}

              {activeRole === 'customer' && customerMode === 'register' ? (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="e.g. Deepa Narayanan"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="9845000000"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Card Category</label>
                      <select
                        value={regCardType}
                        onChange={(e) => setRegCardType(e.target.value as 'AAY' | 'BPL' | 'APL')}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                      >
                        <option value="BPL">BPL (15R · 5W · 5J · 5Rg · 1S kg)</option>
                        <option value="AAY">AAY (20R · 10W · 5J · 10Rg · 2S kg)</option>
                        <option value="APL">APL (10R · 5W · 0J · 0Rg · 1S kg)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Family Members</label>
                      <input
                        type="number"
                        min={1}
                        max={15}
                        value={regMembers}
                        onChange={(e) => setRegMembers(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                      <select
                        value={regDistrictId}
                        onChange={(e) => handleDistrictChange(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                      >
                        {locations?.districts.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{tr('talukLabel')}</label>
                      <select
                        value={regTalukId}
                        onChange={(e) => handleTalukChange(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                      >
                        {filteredTaluks.length === 0 && <option value="">Default Taluk</option>}
                        {filteredTaluks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Village / Ward</label>
                      <select
                        value={regVillageId}
                        onChange={(e) => handleVillageChange(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                      >
                        {filteredVillages.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.pincode})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Ration Shop</label>
                      <select
                        value={regShopId}
                        onChange={(e) => setRegShopId(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
                      >
                        {filteredShops.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.shop_code} · {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Ration Card Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={regCardNo}
                        onChange={(e) => setRegCardNo(e.target.value)}
                        placeholder="Auto-generated if left blank"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Create Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60 transition-colors"
                  >
                    {loading ? 'Creating Beneficiary Account...' : 'Register & Open Beneficiary Portal'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginOrActivate} className="space-y-4">
                  {demoAccountsForRole.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Sample {activeRole === 'shop_owner' ? 'Shop Owner' : activeRole === 'admin' ? 'Admin' : 'Beneficiary'} Accounts
                      </label>
                      <select
                        value={selectedDemoAccount ? selectedDemoAccount.email : ''}
                        onChange={(e) => {
                          const chosen = demoAccountsForRole.find((a) => a.email === e.target.value);
                          if (chosen) {
                            setEmail(activeRole === 'shop_owner' ? chosen.full_name : chosen.email);
                          }
                        }}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-red-700"
                      >
                        <option value="">-- Enter custom credentials or pick a sample account --</option>
                        {demoAccountsForRole.map((acc) => (
                          <option key={acc.email} value={acc.email}>
                            {activeRole === 'shop_owner'
                              ? `${acc.full_name} (${acc.shop_code || acc.email})`
                              : `${acc.email} (${acc.full_name}${acc.ration_card_no ? ` · ${acc.ration_card_no}` : ''})`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {activatingAccount && selectedDemoAccount && (
                    <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">First-Time Demo Account Activation</p>
                        <p className="mt-0.5">
                          This sample account has not been activated yet. Enter any password (min 6 characters) below to
                          activate and sign in immediately.
                        </p>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {activeRole === 'shop_owner' ? 'Owner Name or Email' : 'Email Address'}
                    </label>
                    <input
                      type={activeRole === 'shop_owner' ? 'text' : 'email'}
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        activeRole === 'shop_owner' ? 'Enter Shop Owner Username or Shop ID' : 'Enter your registered email'
                      }
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {activatingAccount ? 'Choose Password to Activate' : 'Password / Passcode'}
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        required
                        minLength={activatingAccount ? 6 : 1}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={activatingAccount ? 'Minimum 6 characters' : 'Enter your password'}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg pr-10 focus:outline-none focus:ring-2 focus:ring-red-700"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60 transition-colors"
                  >
                    {loading
                      ? 'Authenticating...'
                      : activatingAccount
                        ? 'Activate Sample Account & Sign In'
                        : `Sign In as ${
                            activeRole === 'admin'
                              ? tr('roleAdmin')
                              : activeRole === 'shop_owner'
                                ? tr('roleShopOwner')
                                : tr('roleCustomer')
                          }`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div>
            <p className="font-semibold text-white">{tr('heroTitle')}</p>
            <p className="text-slate-400 mt-0.5">{tr('demoDisclaimer')}</p>
          </div>
          <div className="text-slate-400">SQLite Ledger · Trilingual Voice Guidance · Smart Token System</div>
        </div>
      </footer>
    </div>
  );
}
