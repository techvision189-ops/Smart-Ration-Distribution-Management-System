import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  Eye,
  History,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Store,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import rationCard3dImg from '../assets/images/customer_ration_card_3d_1796958081889.jpg';
import familyRationImg from '../assets/images/customer_login_3d_family_1796954025473.jpg';
import { apiFetch } from '../api';
import type {
  BeneficiaryRow,
  CustomerDetailResponse,
  District,
  Shop,
  Taluk,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface CustomerManagement3DProps {
  token: string;
  month: string;
  beneficiaries: BeneficiaryRow[];
  districts: District[];
  taluks: Taluk[];
  shops: Shop[];
  onRefreshAll: () => Promise<void>;
}

type SearchFieldMode = 'all' | 'name' | 'card' | 'id';

const OFFICIAL_CARD_QUOTAS: Record<
  'AAY' | 'BPL' | 'APL',
  { rice: number; wheat: number; jowar: number; ragi: number; sugar: number }
> = {
  AAY: { rice: 20, wheat: 10, jowar: 5, ragi: 5, sugar: 2 },
  BPL: { rice: 15, wheat: 5, jowar: 5, ragi: 4, sugar: 1 },
  APL: { rice: 10, wheat: 5, jowar: 0, ragi: 2, sugar: 0 },
};

const CREAM_3D =
  'bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#efe9d5] text-[#071b14] border border-amber-300/75 rounded-3xl shadow-[0_18px_40px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.9)]';

const EMERALD_3D =
  'bg-gradient-to-br from-[#12382b] via-[#0c261d] to-[#071912] text-[#fffdf5] border border-amber-400/35 rounded-3xl shadow-[0_22px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]';

const SELECT_3D =
  'w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-b from-[#fffdf7] to-[#f4eedc] text-[#071b14] border border-amber-400/60 shadow-[0_6px_16px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition cursor-pointer';

const INPUT_3D =
  'w-full px-3.5 py-2.5 text-sm rounded-xl bg-white text-[#071b14] border border-emerald-900/20 shadow-[inset_0_2px_5px_rgba(7,27,20,0.05)] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition';

export function CustomerManagement3D({
  token,
  month,
  beneficiaries,
  districts,
  taluks,
  shops,
  onRefreshAll,
}: CustomerManagement3DProps) {
  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchFieldMode>('all');
  const [filterDistrictId, setFilterDistrictId] = useState<number | ''>('');
  const [filterTalukId, setFilterTalukId] = useState<number | ''>('');
  const [filterStatus, setFilterStatus] = useState<'All' | 'active' | 'suspended'>('All');

  // Pagination state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Feedback alerts
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Registration drawer toggle & form states
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regSaving, setRegSaving] = useState(false);
  const [bFullName, setBFullName] = useState('');
  const [bEmail, setBEmail] = useState('');
  const [bPhone, setBPhone] = useState('');
  const [bCardNo, setBCardNo] = useState('');
  const [bCardType, setBCardType] = useState<'AAY' | 'BPL' | 'APL'>('BPL');
  const [bMembers, setBMembers] = useState(4);
  const [bShopId, setBShopId] = useState<number | ''>(() => (shops[0]?.id ?? ''));
  const [bPass, setBPass] = useState('');

  // View Details Modal state
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<CustomerDetailResponse | null>(null);

  // Edit Customer Modal state
  const [editingCustomer, setEditingCustomer] = useState<BeneficiaryRow | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [confirmEditOpen, setConfirmEditOpen] = useState(false);

  // Status Confirmation Modal state
  const [statusTarget, setStatusTarget] = useState<{
    customer: BeneficiaryRow;
    nextStatus: 'active' | 'suspended';
  } | null>(null);
  const [statusSaving, setStatusSaving] = useState(false);

  useEffect(() => {
    if (bShopId === '' && shops.length > 0) {
      setBShopId(shops[0].id);
    }
  }, [shops, bShopId]);

  // Customer Overview KPI Metrics (strictly from real database rows)
  const overviewStats = useMemo(() => {
    const totalCustomers = beneficiaries.length;
    const activeCustomers = beneficiaries.filter((b) => b.status === 'active').length;
    const suspendedCustomers = totalCustomers - activeCustomers;

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const newRegistrations = beneficiaries.filter((b) => {
      const regStamp = b.created_at || b.user_registered_at || '';
      if (!regStamp) return false;
      if (regStamp.slice(0, 7) === month) return true;
      const parsed = Date.parse(regStamp.replace(' ', 'T') + (regStamp.includes('T') ? '' : 'Z'));
      return Number.isFinite(parsed) && parsed >= thirtyDaysAgo;
    }).length;

    const aayCount = beneficiaries.filter((b) => b.card_type === 'AAY').length;
    const bplCount = beneficiaries.filter((b) => b.card_type === 'BPL').length;
    const aplCount = beneficiaries.filter((b) => b.card_type === 'APL').length;

    return {
      totalCustomers,
      activeCustomers,
      suspendedCustomers,
      newRegistrations,
      totalRationCards: totalCustomers,
      aayCount,
      bplCount,
      aplCount,
    };
  }, [beneficiaries, month]);

  const filteredTaluks = useMemo(() => {
    if (filterDistrictId === '') return taluks;
    return taluks.filter((t) => t.district_id === Number(filterDistrictId));
  }, [taluks, filterDistrictId]);

  const filteredBeneficiaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const shopLookup = new Map(shops.map((s) => [s.id, s]));

    return beneficiaries.filter((b) => {
      const resolvedTalukId = b.taluk_id ?? shopLookup.get(b.shop_id)?.taluk_id ?? null;

      if (filterDistrictId !== '' && b.district_id !== Number(filterDistrictId)) return false;
      if (filterTalukId !== '' && resolvedTalukId !== Number(filterTalukId)) return false;
      if (filterStatus !== 'All' && b.status !== filterStatus) return false;

      if (!q) return true;
      if (searchMode === 'name') {
        return b.full_name.toLowerCase().includes(q);
      }
      if (searchMode === 'card') {
        return b.ration_card_no.toLowerCase().includes(q);
      }
      if (searchMode === 'id') {
        const normalizedQ = q.replace(/^#/, '');
        return String(b.id) === normalizedQ || String(b.id).includes(normalizedQ);
      }

      const normalizedQ = q.replace(/^#/, '');
      return (
        b.full_name.toLowerCase().includes(q) ||
        b.ration_card_no.toLowerCase().includes(q) ||
        String(b.id) === normalizedQ ||
        String(b.id).includes(normalizedQ) ||
        b.shop_code.toLowerCase().includes(q) ||
        b.shop_name.toLowerCase().includes(q) ||
        b.district_name.toLowerCase().includes(q) ||
        (b.taluk_name || '').toLowerCase().includes(q)
      );
    });
  }, [beneficiaries, shops, searchQuery, searchMode, filterDistrictId, filterTalukId, filterStatus]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, searchMode, filterDistrictId, filterTalukId, filterStatus, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredBeneficiaries.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredBeneficiaries.slice(start, start + pageSize);
  }, [filteredBeneficiaries, safePage, pageSize]);

  async function handleOpenDetails(customerId: number) {
    setErrorMsg('');
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await apiFetch<CustomerDetailResponse>(`/api/admin/beneficiaries/${customerId}/details`, {
        token,
      });
      setDetailData(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load customer details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleRegisterCustomer(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const shopObj = shops.find((s) => s.id === Number(bShopId));
    if (!shopObj) {
      setErrorMsg('Please select a valid Fair Price Shop.');
      return;
    }
    if (bFullName.trim().length < 2) {
      setErrorMsg('Customer full name must be at least 2 characters.');
      return;
    }
    if (bCardNo.trim().length < 5) {
      setErrorMsg('Enter a valid ration card number.');
      return;
    }
    if (bPass.trim().length > 0 && bPass.trim().length < 6) {
      setErrorMsg('Initial password must be at least 6 characters if provided.');
      return;
    }

    setRegSaving(true);
    try {
      await apiFetch('/api/admin/beneficiaries', {
        method: 'POST',
        token,
        body: {
          fullName: bFullName.trim(),
          email: bEmail.trim(),
          phone: bPhone.trim(),
          password: bPass,
          rationCardNo: bCardNo.trim(),
          cardType: bCardType,
          familyMembers: bMembers,
          districtId: shopObj.district_id,
          villageId: shopObj.village_id,
          shopId: shopObj.id,
        },
      });
      setBFullName('');
      setBEmail('');
      setBPhone('');
      setBCardNo('');
      setBPass('');
      setBMembers(4);
      setShowRegisterForm(false);
      setSuccessMsg('Customer ration card registered successfully with official entitlement quota.');
      await onRefreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not register customer ration card.');
    } finally {
      setRegSaving(false);
    }
  }

  function handleRequestEditConfirm(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (!editingCustomer) return;
    if (editingCustomer.full_name.trim().length < 2) {
      setErrorMsg('Customer name must be at least 2 characters.');
      return;
    }
    if (!Number.isFinite(editingCustomer.family_members) || editingCustomer.family_members < 1 || editingCustomer.family_members > 15) {
      setErrorMsg('Family members count must be between 1 and 15.');
      return;
    }
    setConfirmEditOpen(true);
  }

  async function handleConfirmSaveEdit() {
    if (!editingCustomer) return;
    setEditSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await apiFetch(`/api/admin/beneficiaries/${editingCustomer.id}`, {
        method: 'PUT',
        token,
        body: {
          fullName: editingCustomer.full_name.trim(),
          phone: editingCustomer.phone.trim(),
          cardType: editingCustomer.card_type,
          familyMembers: editingCustomer.family_members,
          shopId: editingCustomer.shop_id,
          status: editingCustomer.status,
        },
      });
      const editedId = editingCustomer.id;
      const editedName = editingCustomer.full_name.trim();
      setConfirmEditOpen(false);
      setEditingCustomer(null);
      setSuccessMsg(`Customer record #${editedId} (${editedName}) updated with official card entitlement.`);
      await onRefreshAll();
      if (detailData && detailData.customer.id === editedId) {
        void handleOpenDetails(editedId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update customer information.');
      setConfirmEditOpen(false);
    } finally {
      setEditSaving(false);
    }
  }

  async function handleConfirmStatusToggle() {
    if (!statusTarget) return;
    setStatusSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await apiFetch(`/api/admin/beneficiaries/${statusTarget.customer.id}/status`, {
        method: 'PATCH',
        token,
        body: { status: statusTarget.nextStatus },
      });
      const targetId = statusTarget.customer.id;
      const label = statusTarget.nextStatus === 'active' ? 'activated' : 'deactivated';
      setStatusTarget(null);
      setSuccessMsg(`Customer #${targetId} (${statusTarget.customer.full_name}) account ${label} successfully.`);
      await onRefreshAll();
      if (detailData && detailData.customer.id === targetId) {
        void handleOpenDetails(targetId);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to change customer account status.');
      setStatusTarget(null);
    } finally {
      setStatusSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ==================== 3D HERO BANNER ==================== */}
      <section className={`${EMERALD_3D} relative overflow-hidden p-6 sm:p-8`}>
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 left-1/4 w-64 h-64 rounded-full bg-emerald-400/10 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold tracking-[0.2em] uppercase text-amber-300">
              <Users className="w-4 h-4 text-amber-300" />
              Beneficiary Registry & Ration Cards · Cycle {month}
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-[#fffdf5]">
              CUSTOMER MANAGEMENT
            </h2>
            <p className="text-sm text-emerald-100/80 leading-relaxed max-w-2xl">
              Manage registered ration cardholders, inspect household entitlements, monitor distribution and token
              history, and administer account access across all mapped Fair Price Shops.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowRegisterForm((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-yellow-500 rounded-xl shadow-[0_8px_20px_rgba(245,158,11,0.35),inset_0_1px_0_rgba(255,255,255,0.6)] hover:brightness-105 active:translate-y-0.5 transition whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                {showRegisterForm ? 'Hide Registration Form' : 'Register New Customer Card'}
              </button>
              <span className="text-xs text-emerald-100/75 font-mono tabular-nums">
                Privacy Masking Active · {overviewStats.totalCustomers} Records
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl overflow-hidden border border-amber-400/40 shadow-[0_14px_30px_rgba(0,0,0,0.45)] bg-[#071912] aspect-[4/3]">
              <ResilientImage
                src={rationCard3dImg}
                alt="3D Digital Ration Card"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="rounded-2xl overflow-hidden border border-amber-400/40 shadow-[0_14px_30px_rgba(0,0,0,0.45)] bg-[#071912] aspect-[4/3]">
              <ResilientImage
                src={familyRationImg}
                alt="Ration Cardholder Family Illustration"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Alerts */}
      {successMsg && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl bg-emerald-900/95 border border-emerald-400/50 text-emerald-50 px-5 py-3.5 text-sm shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-emerald-200 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl bg-red-950/95 border border-red-400/50 text-red-100 px-5 py-3.5 text-sm shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-300 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')} className="text-red-200 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== CUSTOMER OVERVIEW (4 3D SUMMARY CARDS) ==================== */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-extrabold text-sm uppercase tracking-wider text-amber-300">
            CUSTOMER OVERVIEW
          </h3>
          <span className="text-xs text-emerald-100/70 tabular-nums">Live Database Summary</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className={`${EMERALD_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-amber-300 uppercase tracking-wider">
              <span>Total Registered Customers</span>
              <Users className="w-4 h-4 text-amber-300" />
            </div>
            <p className="font-mono font-black text-3xl text-[#fffdf5] mt-3 tabular-nums">
              {overviewStats.totalCustomers.toLocaleString()}
            </p>
            <p className="text-xs text-emerald-100/75 mt-2">
              Verified beneficiary household accounts
            </p>
          </div>

          <div className={`${CREAM_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <span>Active Customers</span>
              <UserCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="font-mono font-black text-3xl text-emerald-900 mt-3 tabular-nums">
              {overviewStats.activeCustomers.toLocaleString()}
            </p>
            <p className="text-xs text-slate-600 mt-2 tabular-nums">
              {overviewStats.suspendedCustomers} suspended accounts
            </p>
          </div>

          <div className={`${CREAM_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <span>New Registrations</span>
              <UserPlus className="w-4 h-4 text-amber-700" />
            </div>
            <p className="font-mono font-black text-3xl text-[#071b14] mt-3 tabular-nums">
              {overviewStats.newRegistrations.toLocaleString()}
            </p>
            <p className="text-xs text-slate-600 mt-2">
              Registered in {month} or last 30 days
            </p>
          </div>

          <div className={`${CREAM_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <span>Total Ration Cards</span>
              <CreditCard className="w-4 h-4 text-emerald-800" />
            </div>
            <p className="font-mono font-black text-3xl text-[#071b14] mt-3 tabular-nums">
              {overviewStats.totalRationCards.toLocaleString()}
            </p>
            <p className="text-xs text-slate-600 mt-2 font-mono tabular-nums">
              {overviewStats.aayCount} AAY · {overviewStats.bplCount} BPL · {overviewStats.aplCount} APL
            </p>
          </div>
        </div>
      </section>

      {/* ==================== OPTIONAL COLLAPSIBLE REGISTRATION FORM ==================== */}
      {showRegisterForm && (
        <form onSubmit={handleRegisterCustomer} className={`${CREAM_3D} p-6 space-y-4`}>
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-900/10">
            <div>
              <h3 className="font-display font-extrabold text-lg text-[#071b14]">
                Register New Customer & Ration Card
              </h3>
              <p className="text-xs text-slate-600">
                Monthly commodity entitlements are assigned automatically from the official card category (AAY / BPL / APL).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRegisterForm(false)}
              className="text-xs font-bold text-slate-600 hover:text-[#071b14]"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="Customer Full Name"
                value={bFullName}
                onChange={(e) => setBFullName(e.target.value)}
                className={INPUT_3D}
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Email Address *</label>
              <input
                type="email"
                required
                placeholder="customer@example.com"
                value={bEmail}
                onChange={(e) => setBEmail(e.target.value)}
                className={INPUT_3D}
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Phone Number</label>
              <input
                type="tel"
                placeholder="10-digit mobile"
                value={bPhone}
                onChange={(e) => setBPhone(e.target.value)}
                className={INPUT_3D}
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Initial Password (Optional)</label>
              <input
                type="password"
                placeholder="Min 6 characters"
                value={bPass}
                onChange={(e) => setBPass(e.target.value)}
                className={INPUT_3D}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Ration Card Number *</label>
              <input
                type="text"
                required
                placeholder="e.g. KA-BLR-BPL-4499"
                value={bCardNo}
                onChange={(e) => setBCardNo(e.target.value)}
                className={`${INPUT_3D} font-mono`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Ration Card Category</label>
              <select
                value={bCardType}
                onChange={(e) => setBCardType(e.target.value as 'AAY' | 'BPL' | 'APL')}
                className={SELECT_3D}
              >
                <option value="BPL">BPL (15R / 5W / 5J / 4Rg / 1S KG)</option>
                <option value="AAY">AAY (20R / 10W / 5J / 5Rg / 2S KG)</option>
                <option value="APL">APL (10R / 5W / 0J / 2Rg / 0S KG)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Family Members (1–15)</label>
              <input
                type="number"
                min={1}
                max={15}
                value={bMembers}
                onChange={(e) => setBMembers(Number(e.target.value))}
                className={`${INPUT_3D} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-extrabold text-emerald-950 mb-1">Assigned Fair Price Shop</label>
              <select
                value={bShopId}
                onChange={(e) => setBShopId(Number(e.target.value))}
                className={SELECT_3D}
              >
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shop_code} · {s.name} ({s.district_name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={regSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold text-[#071b14] bg-gradient-to-b from-amber-300 to-amber-500 rounded-xl shadow hover:brightness-105 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {regSaving ? 'Registering...' : 'Confirm & Register Customer'}
            </button>
          </div>
        </form>
      )}

      {/* ==================== CUSTOMER SEARCH & FILTER CONTROLS ==================== */}
      <section className={`${CREAM_3D} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#071b14] flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-800" />
              CUSTOMER SEARCH & FILTER CONTROLS
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Search by Customer Name, Ration Card Number, or Customer ID and narrow by District, Taluk, or Account
              Status.
            </p>
          </div>
          {(searchQuery !== '' || filterDistrictId !== '' || filterTalukId !== '' || filterStatus !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchMode('all');
                setFilterDistrictId('');
                setFilterTalukId('');
                setFilterStatus('All');
              }}
              className="text-xs font-extrabold text-emerald-900 hover:text-amber-700 underline underline-offset-4 self-start sm:self-auto"
            >
              Reset All Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3.5">
          <div className="xl:col-span-2">
            <label htmlFor="cust-search-mode" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Search By
            </label>
            <select
              id="cust-search-mode"
              value={searchMode}
              onChange={(e) => setSearchMode(e.target.value as SearchFieldMode)}
              className={SELECT_3D}
            >
              <option value="all">All Fields</option>
              <option value="name">Customer Name</option>
              <option value="card">Ration Card No</option>
              <option value="id">Customer ID</option>
            </select>
          </div>

          <div className="xl:col-span-4">
            <label htmlFor="cust-search-input" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Search Query
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                id="cust-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchMode === 'name'
                    ? 'Enter customer name...'
                    : searchMode === 'card'
                      ? 'Enter ration card number...'
                      : searchMode === 'id'
                        ? 'Enter numeric Customer ID (e.g. 1)...'
                        : 'Search Name, Card No, or Customer ID...'
                }
                className={`${INPUT_3D} pl-10`}
              />
            </div>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="cust-filter-district" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Filter by District
            </label>
            <select
              id="cust-filter-district"
              value={filterDistrictId}
              onChange={(e) => {
                setFilterDistrictId(e.target.value === '' ? '' : Number(e.target.value));
                setFilterTalukId('');
              }}
              className={SELECT_3D}
            >
              <option value="">All Districts ({districts.length})</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="cust-filter-taluk" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Filter by Taluk
            </label>
            <select
              id="cust-filter-taluk"
              value={filterTalukId}
              onChange={(e) => setFilterTalukId(e.target.value === '' ? '' : Number(e.target.value))}
              className={SELECT_3D}
            >
              <option value="">All Taluks ({filteredTaluks.length})</option>
              {filteredTaluks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="xl:col-span-2">
            <label htmlFor="cust-filter-status" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Account Status
            </label>
            <select
              id="cust-filter-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'All' | 'active' | 'suspended')}
              className={SELECT_3D}
            >
              <option value="All">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="suspended">Suspended Only</option>
            </select>
          </div>
        </div>
      </section>

      {/* ==================== CUSTOMER RECORDS TABLE & RESPONSIVE MOBILE CARDS ==================== */}
      <section className={`${CREAM_3D} overflow-hidden`}>
        <div className="px-6 py-4 bg-gradient-to-r from-[#0d2d22] to-[#081f17] text-[#fffdf5] border-b border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#fffdf5]">
              CUSTOMER RECORDS ({filteredBeneficiaries.length})
            </h3>
            <p className="text-xs text-emerald-100/75 mt-0.5">
              Authorized administrative ledger · Showing page {safePage} of {totalPages}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="cust-page-size" className="text-emerald-100/80 font-semibold">
              Rows per page:
            </label>
            <select
              id="cust-page-size"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg bg-[#143c2f] text-amber-300 border border-amber-400/35 font-mono font-bold focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        {/* Desktop & Tablet Table */}
        <div className="hidden md:block overflow-x-auto bg-white/85">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                <th className="py-3.5 px-4">Customer ID</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Ration Card Number</th>
                <th className="py-3.5 px-3">District · Taluk</th>
                <th className="py-3.5 px-4">Assigned Fair Price Shop</th>
                <th className="py-3.5 px-3">Card Category</th>
                <th className="py-3.5 px-3">Account Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {paginatedRows.map((b) => (
                <tr key={b.id} className="hover:bg-amber-50/75 transition">
                  <td className="py-3.5 px-4 font-mono font-extrabold text-emerald-900 tabular-nums">
                    #{b.id}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-sm text-[#071b14]">{b.full_name}</div>
                    <div className="text-[11px] text-slate-500">
                      {b.email} {b.phone ? `· ${b.phone}` : ''}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-[#071b14] tabular-nums">
                    {b.ration_card_no}
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold text-[#071b14]">{b.district_name}</div>
                    <div className="text-[11px] text-slate-500">{b.taluk_name || '-'}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#071b14]">
                      <span className="font-mono text-emerald-900">{b.shop_code}</span> · {b.shop_name}
                    </div>
                    <div className="text-[11px] text-slate-500">{b.village_name}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-mono font-extrabold text-[#071b14]">{b.card_type}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">{b.family_members} members</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <span
                      className={`font-extrabold ${
                        b.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {b.status === 'active' ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleOpenDetails(b.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] hover:bg-[#154b38] rounded-lg transition whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-300" /> View Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg('');
                          setEditingCustomer({ ...b });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold text-[#071b14] bg-amber-300/75 hover:bg-amber-300 rounded-lg transition whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setStatusTarget({
                            customer: b,
                            nextStatus: b.status === 'active' ? 'suspended' : 'active',
                          })
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold rounded-lg transition whitespace-nowrap ${
                          b.status === 'active'
                            ? 'bg-red-100 text-red-800 hover:bg-red-200'
                            : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {b.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {paginatedRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No customer records match your current search or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Responsive 3D Cards (< md) */}
        <div className="md:hidden divide-y divide-emerald-900/10 bg-white/75">
          {paginatedRows.map((b) => (
            <div key={b.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-extrabold text-emerald-900">ID #{b.id}</span>
                  <h4 className="font-display font-extrabold text-base text-[#071b14]">{b.full_name}</h4>
                  <p className="font-mono text-xs text-slate-700 font-semibold">{b.ration_card_no}</p>
                </div>
                <span
                  className={`text-xs font-extrabold ${
                    b.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {b.status === 'active' ? 'Active' : 'Suspended'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 bg-emerald-950/5 p-3 rounded-2xl">
                <div>
                  <span className="text-slate-500 block text-[10px]">District & Taluk</span>
                  <strong className="text-[#071b14]">
                    {b.district_name} · {b.taluk_name || '-'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Card Category</span>
                  <strong className="text-[#071b14] font-mono">
                    {b.card_type} ({b.family_members} members)
                  </strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 block text-[10px]">Assigned Fair Price Shop</span>
                  <strong className="text-[#071b14]">
                    {b.shop_code} · {b.shop_name}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleOpenDetails(b.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] rounded-xl"
                >
                  <Eye className="w-3.5 h-3.5 text-amber-300" /> View Details
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCustomer({ ...b })}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-extrabold text-[#071b14] bg-amber-300 rounded-xl"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStatusTarget({
                      customer: b,
                      nextStatus: b.status === 'active' ? 'suspended' : 'active',
                    })
                  }
                  className={`inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-extrabold rounded-xl ${
                    b.status === 'active' ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {b.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
          {paginatedRows.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-500">
              No customer records match your current search or filters.
            </div>
          )}
        </div>

        {/* Pagination Bar */}
        <div className="px-6 py-4 bg-emerald-950/5 border-t border-emerald-900/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <span className="text-slate-600 font-semibold tabular-nums">
            {filteredBeneficiaries.length === 0
              ? 'Showing 0 of 0 records'
              : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                  safePage * pageSize,
                  filteredBeneficiaries.length
                )} of ${filteredBeneficiaries.length} records`}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-900/20 font-bold text-[#071b14] hover:bg-amber-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="px-3 py-1.5 font-mono font-bold text-[#071b14] tabular-nums">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-emerald-900/20 font-bold text-[#071b14] hover:bg-amber-50 disabled:opacity-40"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ==================== CUSTOMER DETAILS MODAL ==================== */}
      {(detailLoading || detailData) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customer Full Details"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-4xl bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#f0ead6] text-[#071b14] border-2 border-amber-400 rounded-3xl shadow-[0_32px_80px_rgba(0,0,0,0.65)] overflow-hidden my-auto max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 bg-gradient-to-r from-[#0e3427] to-[#081f17] text-[#fffdf5] border-b border-amber-400/35 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <h4 className="font-display font-black text-lg truncate">
                    {detailData
                      ? `Customer Details — ${detailData.customer.full_name} (#${detailData.customer.id})`
                      : 'Loading Customer Record...'}
                  </h4>
                  {detailData && (
                    <p className="text-xs font-mono text-amber-300 truncate">
                      {detailData.customer.ration_card_no} · {detailData.customer.card_type} Card
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailData(null);
                  setDetailLoading(false);
                }}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200"
                aria-label="Close customer details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {detailLoading ? (
                <div className="space-y-4 animate-pulse">
                  <div className="h-24 rounded-2xl bg-emerald-950/10" />
                  <div className="h-28 rounded-2xl bg-emerald-950/10" />
                  <div className="h-36 rounded-2xl bg-emerald-950/10" />
                </div>
              ) : (
                detailData && (
                  <>
                    {/* Profile + Ration Card + Shop Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <div className="p-4 rounded-2xl bg-white border border-emerald-900/15 space-y-2">
                        <div className="font-display font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-emerald-800" /> Customer Profile
                        </div>
                        <div>
                          <span className="text-slate-500">Customer ID:</span>{' '}
                          <strong className="font-mono">#{detailData.customer.id}</strong>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{detailData.customer.email}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-mono">{detailData.customer.phone || 'Not provided'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            Registered:{' '}
                            <strong className="font-mono">
                              {detailData.customer.user_registered_at || detailData.customer.created_at || '—'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white border border-emerald-900/15 space-y-2">
                        <div className="font-display font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                          <CreditCard className="w-4 h-4 text-amber-700" /> Ration Card & Family
                        </div>
                        <div>
                          <span className="text-slate-500">Card Number:</span>{' '}
                          <strong className="font-mono">{detailData.customer.ration_card_no}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Category:</span>{' '}
                          <strong className="font-mono">{detailData.customer.card_type}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Family Members Count:</span>{' '}
                          <strong className="font-mono tabular-nums">
                            {detailData.customer.family_members} registered members
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500">Account Status:</span>{' '}
                          <strong
                            className={
                              detailData.customer.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {detailData.customer.status === 'active' ? 'Active' : 'Suspended'}
                          </strong>
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white border border-emerald-900/15 space-y-2">
                        <div className="font-display font-extrabold text-sm text-emerald-950 flex items-center gap-1.5">
                          <Store className="w-4 h-4 text-emerald-800" /> Assigned Ration Shop
                        </div>
                        <div className="font-bold text-[#071b14]">
                          <span className="font-mono text-emerald-900">{detailData.customer.shop_code}</span> ·{' '}
                          {detailData.customer.shop_name}
                        </div>
                        <div className="flex items-start gap-1.5 text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                          <span>
                            {detailData.customer.district_name} · {detailData.customer.taluk_name || '-'} ·{' '}
                            {detailData.customer.village_name}
                            {detailData.customer.pincode ? ` (${detailData.customer.pincode})` : ''}
                          </span>
                        </div>
                        {detailData.customer.shop_address && (
                          <div className="text-[11px] text-slate-500">{detailData.customer.shop_address}</div>
                        )}
                      </div>
                    </div>

                    {/* Monthly Ration Allocation */}
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0e3427] to-[#081f17] text-[#fffdf5] space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-display font-extrabold text-sm text-amber-300 flex items-center gap-1.5">
                          <Package className="w-4 h-4" /> Monthly Ration Allocation ({detailData.customer.card_type})
                        </span>
                        <span className="font-mono text-emerald-100/80">Official Card Entitlement</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                        {[
                          { label: 'Rice', kg: detailData.customer.monthly_rice_kg },
                          { label: 'Wheat', kg: detailData.customer.monthly_wheat_kg },
                          { label: 'Jowar', kg: detailData.customer.monthly_jowar_kg },
                          { label: 'Ragi', kg: detailData.customer.monthly_ragi_kg },
                          { label: 'Sugar', kg: detailData.customer.monthly_sugar_kg },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="p-3 rounded-xl bg-black/25 border border-amber-400/25 text-center"
                          >
                            <span className="text-emerald-100/75 block">{item.label}</span>
                            <strong className="font-mono font-black text-base text-amber-300 tabular-nums">
                              {item.kg} KG
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Previous Distribution History */}
                    <div className="space-y-2">
                      <h5 className="font-display font-extrabold text-sm text-[#071b14] flex items-center gap-1.5">
                        <History className="w-4 h-4 text-emerald-800" />
                        Previous Distribution History ({detailData.distributions.length})
                      </h5>
                      <div className="overflow-x-auto bg-white border border-emerald-900/15 rounded-2xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-emerald-950/5 border-b border-emerald-900/15 font-extrabold text-emerald-950">
                              <th className="py-2.5 px-3">Cycle</th>
                              <th className="py-2.5 px-3">Shop</th>
                              <th className="py-2.5 px-3 text-right">Quantities (R/W/J/Rg/S KG)</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">Timestamp</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-900/10">
                            {detailData.distributions.map((dist) => (
                              <tr key={dist.id}>
                                <td className="py-2.5 px-3 font-mono font-bold">{dist.month_year}</td>
                                <td className="py-2.5 px-3">
                                  {dist.shop_code} · {dist.shop_name}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                                  {dist.rice_kg}/{dist.wheat_kg}/{dist.jowar_kg}/{dist.ragi_kg}/{dist.sugar_kg}
                                </td>
                                <td className="py-2.5 px-3 font-bold">
                                  <span className={dist.status === 'Received' ? 'text-emerald-700' : 'text-amber-700'}>
                                    {dist.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600">{dist.distributed_at}</td>
                              </tr>
                            ))}
                            {detailData.distributions.length === 0 && (
                              <tr>
                                <td colSpan={5} className="py-5 text-center text-slate-500">
                                  No previous distribution records found for this customer.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Token Booking History */}
                    <div className="space-y-2">
                      <h5 className="font-display font-extrabold text-sm text-[#071b14] flex items-center gap-1.5">
                        <Ticket className="w-4 h-4 text-amber-700" />
                        Token Booking History ({detailData.tokens.length})
                      </h5>
                      <div className="overflow-x-auto bg-white border border-emerald-900/15 rounded-2xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-emerald-950/5 border-b border-emerald-900/15 font-extrabold text-emerald-950">
                              <th className="py-2.5 px-3">Token Code</th>
                              <th className="py-2.5 px-3">Distribution Date & Slot</th>
                              <th className="py-2.5 px-3">Shop</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">Booked At</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-900/10">
                            {detailData.tokens.map((tok) => (
                              <tr key={tok.id}>
                                <td className="py-2.5 px-3 font-mono font-bold text-[#071b14]">{tok.token_code}</td>
                                <td className="py-2.5 px-3">
                                  <span className="font-mono font-semibold">{tok.distribution_date}</span> ·{' '}
                                  {tok.slot_label}
                                </td>
                                <td className="py-2.5 px-3">
                                  {tok.shop_code} · {tok.shop_name}
                                </td>
                                <td className="py-2.5 px-3 font-bold">
                                  <span
                                    className={
                                      tok.status === 'Completed'
                                        ? 'text-emerald-700'
                                        : tok.status === 'Cancelled'
                                          ? 'text-red-700'
                                          : 'text-amber-700'
                                    }
                                  >
                                    {tok.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono text-slate-600">{tok.booked_at}</td>
                              </tr>
                            ))}
                            {detailData.tokens.length === 0 && (
                              <tr>
                                <td colSpan={5} className="py-5 text-center text-slate-500">
                                  No token bookings found for this customer.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Footer Quick Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-emerald-900/10">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCustomer({ ...detailData.customer });
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#071b14] bg-amber-300 hover:bg-amber-400 rounded-xl"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Customer
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setStatusTarget({
                            customer: detailData.customer,
                            nextStatus: detailData.customer.status === 'active' ? 'suspended' : 'active',
                          })
                        }
                        className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl ${
                          detailData.customer.status === 'active'
                            ? 'bg-red-100 text-red-800 hover:bg-red-200'
                            : 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {detailData.customer.status === 'active' ? 'Deactivate Account' : 'Activate Account'}
                      </button>
                    </div>
                  </>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== EDIT CUSTOMER MODAL ==================== */}
      {editingCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Customer Information"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <form
            onSubmit={handleRequestEditConfirm}
            className="w-full max-w-2xl bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#f0ead6] text-[#071b14] border-2 border-amber-400 rounded-3xl shadow-[0_32px_80px_rgba(0,0,0,0.65)] p-6 space-y-5 my-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-emerald-900/15">
              <div>
                <h4 className="font-display font-black text-lg text-[#071b14]">
                  Edit Permitted Customer Information (#{editingCustomer.id})
                </h4>
                <p className="text-xs font-mono text-slate-600">{editingCustomer.ration_card_no}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingCustomer(null);
                  setConfirmEditOpen(false);
                }}
                className="p-1.5 rounded-lg hover:bg-emerald-950/10 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-emerald-950 mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={editingCustomer.full_name}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, full_name: e.target.value })}
                  className={INPUT_3D}
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-emerald-950 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={editingCustomer.phone || ''}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, phone: e.target.value })}
                  className={INPUT_3D}
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-emerald-950 mb-1">Ration Card Category</label>
                <select
                  value={editingCustomer.card_type}
                  onChange={(e) =>
                    setEditingCustomer({
                      ...editingCustomer,
                      card_type: e.target.value as 'AAY' | 'BPL' | 'APL',
                    })
                  }
                  className={SELECT_3D}
                >
                  <option value="AAY">AAY</option>
                  <option value="BPL">BPL</option>
                  <option value="APL">APL</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-emerald-950 mb-1">Family Members (1–15)</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={editingCustomer.family_members}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, family_members: Number(e.target.value) })
                  }
                  className={`${INPUT_3D} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-emerald-950 mb-1">Assigned Fair Price Shop</label>
                <select
                  value={editingCustomer.shop_id}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, shop_id: Number(e.target.value) })}
                  className={SELECT_3D}
                >
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shop_code} · {s.name} ({s.district_name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-emerald-950 mb-1">Account Status</label>
                <select
                  value={editingCustomer.status}
                  onChange={(e) =>
                    setEditingCustomer({
                      ...editingCustomer,
                      status: e.target.value as 'active' | 'suspended',
                    })
                  }
                  className={SELECT_3D}
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-white border border-amber-300 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold flex items-center gap-1.5 text-emerald-900">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                Official Monthly Entitlement ({editingCustomer.card_type}):
              </span>
              <span className="font-mono font-bold text-[#071b14] tabular-nums">
                {OFFICIAL_CARD_QUOTAS[editingCustomer.card_type].rice}R /{' '}
                {OFFICIAL_CARD_QUOTAS[editingCustomer.card_type].wheat}W /{' '}
                {OFFICIAL_CARD_QUOTAS[editingCustomer.card_type].jowar}J /{' '}
                {OFFICIAL_CARD_QUOTAS[editingCustomer.card_type].ragi}Rg /{' '}
                {OFFICIAL_CARD_QUOTAS[editingCustomer.card_type].sugar}S KG
              </span>
            </div>

            {!confirmEditOpen ? (
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] hover:bg-[#154b38] rounded-xl shadow"
                >
                  Review & Save Changes
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4 space-y-3">
                <p className="text-xs font-bold text-[#071b14]">
                  Confirm saving updates to Customer #{editingCustomer.id} ({editingCustomer.full_name})?
                  {editingCustomer.status === 'suspended' &&
                    ' Suspending this account will immediately revoke active customer login sessions.'}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={editSaving}
                    onClick={() => setConfirmEditOpen(false)}
                    className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={editSaving}
                    onClick={() => void handleConfirmSaveEdit()}
                    className="px-4 py-1.5 text-xs font-extrabold text-[#071b14] bg-amber-400 hover:bg-amber-500 rounded-lg shadow disabled:opacity-50"
                  >
                    {editSaving ? 'Saving...' : 'Confirm Update'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}

      {/* ==================== ACCOUNT ACTIVATE / DEACTIVATE CONFIRMATION MODAL ==================== */}
      {statusTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Account Status Change"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-gradient-to-br from-[#fffdf5] to-[#f1ead5] text-[#071b14] border-2 border-amber-400 rounded-3xl shadow-[0_32px_80px_rgba(0,0,0,0.65)] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  statusTarget.nextStatus === 'suspended'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                <Power className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-display font-black text-base text-[#071b14]">
                  {statusTarget.nextStatus === 'suspended'
                    ? 'Deactivate Customer Account?'
                    : 'Activate Customer Account?'}
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {statusTarget.nextStatus === 'suspended'
                    ? `Deactivating Customer #${statusTarget.customer.id} (${statusTarget.customer.full_name}) will suspend ration card ${statusTarget.customer.ration_card_no} and revoke all active login sessions.`
                    : `Activating Customer #${statusTarget.customer.id} (${statusTarget.customer.full_name}) will restore portal login, monthly ration allocation, and token booking access.`}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={statusSaving}
                onClick={() => setStatusTarget(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={statusSaving}
                onClick={() => void handleConfirmStatusToggle()}
                className={`px-4 py-2 text-xs font-extrabold rounded-xl shadow disabled:opacity-50 ${
                  statusTarget.nextStatus === 'suspended'
                    ? 'bg-red-700 hover:bg-red-800 text-white'
                    : 'bg-[#0e3427] hover:bg-[#154b38] text-amber-300'
                }`}
              >
                {statusSaving
                  ? 'Updating...'
                  : statusTarget.nextStatus === 'suspended'
                    ? 'Confirm Deactivate'
                    : 'Confirm Activate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
