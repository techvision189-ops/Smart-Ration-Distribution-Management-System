import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Layers,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import shopOwner3dImg from '../assets/images/shop_owner_login_3d_1796908964176.jpg';
import fpsStoreImg from '../assets/images/fair_price_shop_1796812991482.jpg';
import riceImg from '../assets/images/commodity_rice_1796812990052.jpg';
import wheatImg from '../assets/images/commodity_wheat_1796812992599.jpg';
import jowarImg from '../assets/images/commodity_jowar_1796812990349.jpg';
import ragiImg from '../assets/images/commodity_ragi_1796957655155.jpg';
import sugarImg from '../assets/images/commodity_sugar_1796957653074.jpg';
import { apiFetch } from '../api';
import type {
  District,
  RegisteredShopOwner,
  Shop,
  ShopOwnerDetailResponse,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface ShopOwnerManagement3DProps {
  token: string;
  shops: Shop[];
  districts: District[];
  onRefreshAll: () => Promise<void>;
}

type SearchMode = 'all' | 'name' | 'id' | 'email' | 'shop_id';

const CREAM_3D =
  'bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#efe9d5] text-[#071b14] border border-amber-300/75 rounded-3xl shadow-[0_18px_40px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.9)]';

const EMERALD_3D =
  'bg-gradient-to-br from-[#12382b] via-[#0c261d] to-[#071912] text-[#fffdf5] border border-amber-400/35 rounded-3xl shadow-[0_22px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]';

const SELECT_3D =
  'w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-b from-[#fffdf7] to-[#f4eedc] text-[#071b14] border border-amber-400/60 shadow-[0_6px_16px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus:border-amber-500 transition cursor-pointer';

const INPUT_3D =
  'w-full px-3.5 py-2.5 text-sm rounded-xl bg-white text-[#071b14] border border-emerald-900/20 shadow-[inset_0_2px_5px_rgba(7,27,20,0.05)] placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus:border-amber-500 transition';

function formatOwnerId(id: number): string {
  return `OWN-${String(id).padStart(4, '0')}`;
}

function generateTemporaryPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*';
  const all = upper + lower + digits + symbols;
  const arr = new Uint32Array(12);
  window.crypto.getRandomValues(arr);
  const chars = [
    upper[arr[0] % upper.length],
    lower[arr[1] % lower.length],
    digits[arr[2] % digits.length],
    symbols[arr[3] % symbols.length],
  ];
  for (let i = 4; i < 12; i++) {
    chars.push(all[arr[i] % all.length]);
  }
  return chars.join('');
}

export function ShopOwnerManagement3D({
  token,
  shops,
  districts,
  onRefreshAll,
}: ShopOwnerManagement3DProps) {
  // Real Shop Owners Registry State
  const [owners, setOwners] = useState<RegisteredShopOwner[]>([]);
  const [loadingOwners, setLoadingOwners] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('all');
  const [filterDistrictId, setFilterDistrictId] = useState<number | ''>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterAssignment, setFilterAssignment] = useState<'all' | 'assigned' | 'unassigned'>('all');

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Registration Form State
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regShowPassword, setRegShowPassword] = useState(false);
  const [regShopId, setRegShopId] = useState<number | ''>('');
  const [regCopiedPass, setRegCopiedPass] = useState(false);
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // View Owner Details Modal
  const [detailOwnerId, setDetailOwnerId] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<'profile' | 'stock' | 'history'>('profile');
  const [detailData, setDetailData] = useState<ShopOwnerDetailResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Edit Owner Modal
  const [editOwner, setEditOwner] = useState<{
    id: number;
    fullName: string;
    email: string;
    phone: string;
    newPassword: string;
  } | null>(null);
  const [editShowPass, setEditShowPass] = useState(false);
  const [editConfirmStep, setEditConfirmStep] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Assign / Change Shop Modal
  const [assignOwner, setAssignOwner] = useState<RegisteredShopOwner | null>(null);
  const [assignTargetShopId, setAssignTargetShopId] = useState<string>('');
  const [assignAllowTransfer, setAssignAllowTransfer] = useState(false);
  const [assignConfirmStep, setAssignConfirmStep] = useState(false);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  // Activate / Deactivate Confirmation Modal
  const [statusOwner, setStatusOwner] = useState<RegisteredShopOwner | null>(null);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Flash Notification
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  const showFlash = (msg: string) => {
    setFlashMessage(msg);
    setTimeout(() => setFlashMessage(null), 5000);
  };

  const fetchOwners = useCallback(async () => {
    try {
      setLoadingOwners(true);
      setLoadError(null);
      const res = await apiFetch<{ owners: RegisteredShopOwner[] }>('/api/admin/shop-owners', {
        token,
      });
      setOwners(res.owners || []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load shop owner records.');
    } finally {
      setLoadingOwners(false);
    }
  }, [token]);

  useEffect(() => {
    void fetchOwners();
  }, [fetchOwners]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, searchMode, filterDistrictId, filterStatus, filterAssignment]);

  // Derived shop sets from live DB records
  const unassignedShops = useMemo(
    () => shops.filter((s) => !s.owner_id && !s.owner_name),
    [shops]
  );

  const assignedShopsCount = useMemo(
    () => shops.filter((s) => Boolean(s.owner_id || s.owner_name)).length,
    [shops]
  );

  const overviewStats = useMemo(() => {
    const totalOwners = owners.length;
    const activeOwners = owners.filter((o) => o.status !== 'inactive').length;
    const inactiveOwners = owners.filter((o) => o.status === 'inactive').length;
    return {
      totalOwners,
      activeOwners,
      inactiveOwners,
      assignedShops: assignedShopsCount,
      unassignedShops: unassignedShops.length,
    };
  }, [owners, assignedShopsCount, unassignedShops.length]);

  const selectedRegShop = useMemo(
    () => (regShopId !== '' ? shops.find((s) => s.id === Number(regShopId)) || null : null),
    [shops, regShopId]
  );

  const nextOwnerIdPreview = useMemo(() => {
    const maxId = owners.reduce((max, o) => Math.max(max, o.id), 0);
    return formatOwnerId(maxId + 1);
  }, [owners]);

  // Filtered Shop Owners
  const filteredOwners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return owners.filter((o) => {
      if (filterStatus === 'active' && o.status === 'inactive') return false;
      if (filterStatus === 'inactive' && o.status !== 'inactive') return false;

      if (filterAssignment === 'assigned' && !o.shop_id) return false;
      if (filterAssignment === 'unassigned' && Boolean(o.shop_id)) return false;

      if (filterDistrictId !== '' && o.district_id !== Number(filterDistrictId)) return false;

      if (q) {
        const formattedId = formatOwnerId(o.id).toLowerCase();
        const nameMatch = o.full_name.toLowerCase().includes(q);
        const idMatch = String(o.id) === q || formattedId.includes(q);
        const emailMatch =
          o.email.toLowerCase().includes(q) || (o.phone || '').toLowerCase().includes(q);
        const shopIdMatch =
          (o.shop_code || '').toLowerCase().includes(q) ||
          (o.shop_id ? String(o.shop_id) === q : false);

        if (searchMode === 'name') return nameMatch;
        if (searchMode === 'id') return idMatch;
        if (searchMode === 'email') return emailMatch;
        if (searchMode === 'shop_id') return shopIdMatch;
        return (
          nameMatch ||
          idMatch ||
          emailMatch ||
          shopIdMatch ||
          (o.shop_name || '').toLowerCase().includes(q) ||
          (o.district_name || '').toLowerCase().includes(q) ||
          (o.taluk_name || '').toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [owners, searchQuery, searchMode, filterDistrictId, filterStatus, filterAssignment]);

  const totalPages = Math.max(1, Math.ceil(filteredOwners.length / pageSize));
  const paginatedOwners = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredOwners.slice(start, start + pageSize);
  }, [filteredOwners, page, pageSize]);

  // Open Details / Distribution History Modal
  const handleOpenDetails = async (
    ownerId: number,
    initialTab: 'profile' | 'stock' | 'history' = 'profile'
  ) => {
    setDetailOwnerId(ownerId);
    setDetailTab(initialTab);
    setLoadingDetail(true);
    setDetailError(null);
    setDetailData(null);
    try {
      const res = await apiFetch<ShopOwnerDetailResponse>(
        `/api/admin/shop-owners/${ownerId}/details`,
        { token }
      );
      setDetailData(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Failed to load shop owner details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  // Register New Shop Owner Handler
  const handleRegisterOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    const cleanName = regFullName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanPhone = regPhone.trim();
    const cleanPass = regPassword.trim();

    if (cleanName.length < 2) {
      setRegError('Full Name is required (minimum 2 characters).');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@') || /\s/.test(cleanEmail)) {
      setRegError('Please enter a valid Email Address / Login Username.');
      return;
    }
    if (cleanPhone && !/^[0-9+\-\s()]{7,18}$/.test(cleanPhone)) {
      setRegError('Please enter a valid Mobile Number (7–18 digits).');
      return;
    }
    if (cleanPass.length < 6) {
      setRegError('Password or temporary password must be at least 6 characters.');
      return;
    }

    try {
      setRegSubmitting(true);
      const res = await apiFetch<{ owner: RegisteredShopOwner }>('/api/admin/shop-owners', {
        method: 'POST',
        token,
        body: {
          fullName: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          password: cleanPass,
          shopId: regShopId === '' ? null : Number(regShopId),
        },
      });

      const createdId = res.owner ? formatOwnerId(res.owner.id) : '';
      showFlash(
        `Registered shop owner "${cleanName}" (${createdId}) successfully.`
      );
      setRegFullName('');
      setRegEmail('');
      setRegPhone('');
      setRegPassword('');
      setRegShopId('');
      setRegCopiedPass(false);
      setShowRegisterForm(false);
      await Promise.all([fetchOwners(), onRefreshAll()]);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Could not register shop owner.');
    } finally {
      setRegSubmitting(false);
    }
  };

  // Edit Owner Submit Handler
  const handleConfirmEditOwner = async () => {
    if (!editOwner) return;
    setEditError(null);

    try {
      setEditSubmitting(true);
      await apiFetch(`/api/admin/shop-owners/${editOwner.id}`, {
        method: 'PUT',
        token,
        body: {
          fullName: editOwner.fullName.trim(),
          email: editOwner.email.trim().toLowerCase(),
          phone: editOwner.phone.trim(),
          newPassword: editOwner.newPassword.trim() || undefined,
        },
      });
      showFlash(`Updated shop owner ${formatOwnerId(editOwner.id)} (${editOwner.fullName.trim()}).`);
      setEditOwner(null);
      setEditConfirmStep(false);
      await Promise.all([fetchOwners(), onRefreshAll()]);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update shop owner.');
      setEditConfirmStep(false);
    } finally {
      setEditSubmitting(false);
    }
  };

  // Assign / Change Shop Derived Conflict Check
  const selectedAssignShop = useMemo(() => {
    if (!assignTargetShopId) return null;
    return shops.find((s) => s.id === Number(assignTargetShopId)) || null;
  }, [shops, assignTargetShopId]);

  const assignShopConflictOwner = useMemo(() => {
    if (!selectedAssignShop || !assignOwner) return null;
    if (selectedAssignShop.owner_id && selectedAssignShop.owner_id !== assignOwner.id) {
      return {
        id: selectedAssignShop.owner_id,
        name: selectedAssignShop.owner_name || 'Current Shop Owner',
        email: selectedAssignShop.owner_email || '',
      };
    }
    return null;
  }, [selectedAssignShop, assignOwner]);

  const handleConfirmShopAssignment = async () => {
    if (!assignOwner) return;
    setAssignError(null);

    if (assignShopConflictOwner && !assignAllowTransfer) {
      setAssignError(
        `Please confirm transferring ${selectedAssignShop?.shop_code} from ${assignShopConflictOwner.name}.`
      );
      return;
    }

    try {
      setAssignSubmitting(true);
      const nextShopId = assignTargetShopId === '' ? null : Number(assignTargetShopId);
      await apiFetch(`/api/admin/shop-owners/${assignOwner.id}/shop`, {
        method: 'PUT',
        token,
        body: {
          shopId: nextShopId,
          allowReassign: Boolean(assignShopConflictOwner && assignAllowTransfer),
        },
      });

      if (nextShopId === null) {
        showFlash(`Unassigned Fair Price Shop from ${assignOwner.full_name}.`);
      } else {
        showFlash(
          `Assigned ${selectedAssignShop?.shop_code || 'Fair Price Shop'} to ${assignOwner.full_name}.`
        );
      }

      setAssignOwner(null);
      setAssignConfirmStep(false);
      setAssignAllowTransfer(false);
      await Promise.all([fetchOwners(), onRefreshAll()]);
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Failed to update shop assignment.');
      setAssignConfirmStep(false);
    } finally {
      setAssignSubmitting(false);
    }
  };

  // Activate / Deactivate Account Handler
  const handleConfirmToggleStatus = async () => {
    if (!statusOwner) return;
    setStatusError(null);
    const targetStatus = statusOwner.status === 'inactive' ? 'active' : 'inactive';

    try {
      setStatusSubmitting(true);
      await apiFetch(`/api/admin/shop-owners/${statusOwner.id}/status`, {
        method: 'PATCH',
        token,
        body: { status: targetStatus },
      });

      showFlash(
        `Shop Owner ${statusOwner.full_name} (${formatOwnerId(statusOwner.id)}) is now ${targetStatus.toUpperCase()}.`
      );
      setStatusOwner(null);
      await Promise.all([fetchOwners(), onRefreshAll()]);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setStatusSubmitting(false);
    }
  };

  const hasActiveFilters = Boolean(
    searchQuery || filterDistrictId !== '' || filterStatus !== 'all' || filterAssignment !== 'all'
  );

  return (
    <div className="space-y-8">
      {/* =========================================================================
          FLASH CONFIRMATION BANNER
      ========================================================================= */}
      {flashMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-bold text-sm shadow-[0_12px_28px_rgba(245,158,11,0.3)]"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-950 shrink-0" />
            <span>{flashMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFlashMessage(null)}
            className="p-1 rounded-lg hover:bg-black/10 text-emerald-950 transition cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          HERO HEADER — MAIN HEADING: SHOP OWNER MANAGEMENT
      ========================================================================= */}
      <div className={`${EMERALD_3D} p-6 sm:p-8 relative overflow-hidden`}>
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border-2 border-amber-400/80 shadow-[0_10px_28px_rgba(245,158,11,0.32)] bg-emerald-950">
              <ResilientImage
                src={shopOwner3dImg}
                alt="3D Fair Price Shop Owner Illustration"
                className="w-full h-full object-cover"
                fallbackTitle="Shop Owner"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-amber-300/95 tracking-wide">
                Department of Food, Civil Supplies &amp; Consumer Affairs · Fair Price Dealer Registry
              </p>
              <h2 className="text-2xl sm:text-3xl font-display font-black text-amber-300 tracking-tight text-balance">
                SHOP OWNER MANAGEMENT
              </h2>
              <p className="text-sm text-emerald-100/85 max-w-2xl leading-relaxed">
                Register authorized Fair Price Shop dealers, manage shop assignments, audit
                account credentials, and review real-time ration distribution records across all districts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowRegisterForm((prev) => !prev);
                setRegError(null);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-[#071b14] font-extrabold text-sm shadow-[0_12px_28px_rgba(245,158,11,0.38)] hover:brightness-105 active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-emerald-950 stroke-[2.5]" />
              {showRegisterForm ? 'Hide Registration Form' : 'Register New Shop Owner'}
            </button>

            <button
              type="button"
              onClick={async () => {
                await Promise.all([fetchOwners(), onRefreshAll()]);
                showFlash('Shop owner registry and Fair Price Shop assignments refreshed.');
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#092218]/90 backdrop-blur-md text-amber-300 border border-amber-400/40 font-bold text-sm hover:bg-[#0e3022] active:scale-[0.98] transition whitespace-nowrap shrink-0 cursor-pointer"
              title="Refresh shop owner records"
            >
              <RefreshCw className={`w-4 h-4 ${loadingOwners ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SHOP OWNER OVERVIEW — 5 REAL-DATA 3D SUMMARY CARDS
      ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {/* 1. Total Registered Shop Owners */}
        <div className={`${CREAM_3D} p-5 transition-transform duration-200 hover:-translate-y-1`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-emerald-900">
              Total Registered Shop Owners
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-500/40 flex items-center justify-center text-amber-800 shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.totalOwners}
          </div>
          <p className="mt-2 text-xs font-medium text-slate-600">
            Authorized dealer accounts in database
          </p>
        </div>

        {/* 2. Active Shop Owners */}
        <div className={`${CREAM_3D} p-5 transition-transform duration-200 hover:-translate-y-1`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-emerald-900">
              Active Shop Owners
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-600/15 border border-emerald-600/35 flex items-center justify-center text-emerald-800 shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-emerald-900 tabular-nums">
            {overviewStats.activeOwners}
          </div>
          <p className="mt-2 text-xs font-medium text-emerald-800">
            Authorized for portal sign-in
          </p>
        </div>

        {/* 3. Inactive Shop Owners */}
        <div className={`${CREAM_3D} p-5 transition-transform duration-200 hover:-translate-y-1`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-emerald-900">
              Inactive Shop Owners
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-600/15 border border-amber-600/35 flex items-center justify-center text-amber-800 shrink-0">
              <Power className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.inactiveOwners}
          </div>
          <p className="mt-2 text-xs font-medium text-slate-600">
            {overviewStats.inactiveOwners > 0 ? 'Deactivated · Access blocked' : 'All accounts active'}
          </p>
        </div>

        {/* 4. Assigned Ration Shops */}
        <div className={`${CREAM_3D} p-5 transition-transform duration-200 hover:-translate-y-1`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-emerald-900">
              Assigned Ration Shops
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-700/15 border border-emerald-700/35 flex items-center justify-center text-emerald-800 shrink-0">
              <Store className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.assignedShops}
          </div>
          <p className="mt-2 text-xs font-medium text-emerald-800">
            Out of {shops.length} total Fair Price Shops
          </p>
        </div>

        {/* 5. Unassigned Ration Shops */}
        <div className={`${CREAM_3D} p-5 transition-transform duration-200 hover:-translate-y-1 col-span-2 md:col-span-1`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-bold text-emerald-900">
              Unassigned Ration Shops
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-800 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-amber-800 tabular-nums">
            {overviewStats.unassignedShops}
          </div>
          <p className="mt-2 text-xs font-medium text-slate-600">
            {overviewStats.unassignedShops > 0
              ? 'Available for immediate owner assignment'
              : 'Every shop has a mapped dealer'}
          </p>
        </div>
      </div>

      {/* =========================================================================
          UNASSIGNED FAIR PRICE SHOPS ALERT (VISIBLE ONLY WHEN UNASSIGNED SHOPS EXIST)
      ========================================================================= */}
      {unassignedShops.length > 0 && (
        <div className={`${EMERALD_3D} p-5 border-amber-400/55`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-display font-bold text-base text-amber-300 flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-300 shrink-0" />
                Unassigned Fair Price Shops ({unassignedShops.length})
              </h3>
              <p className="text-xs text-emerald-100/80">
                The following outlets do not currently have an assigned shop owner:
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs font-mono text-amber-200">
                {unassignedShops.map((shop) => (
                  <button
                    key={shop.id}
                    type="button"
                    onClick={() => {
                      setShowRegisterForm(true);
                      setRegShopId(shop.id);
                      setRegError(null);
                    }}
                    className="underline decoration-amber-400/60 hover:text-white transition cursor-pointer"
                    title={`Register a new owner for ${shop.name}`}
                  >
                    {shop.shop_code} · {shop.name} ({shop.district_name})
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowRegisterForm(true);
                setRegShopId(unassignedShops[0].id);
                setRegError(null);
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-400 text-[#071b14] text-xs font-extrabold hover:bg-amber-300 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              Register Owner for Unassigned Shop
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          REGISTER NEW SHOP OWNER — COLLAPSIBLE 3D REGISTRATION FORM
      ========================================================================= */}
      {showRegisterForm && (
        <div className={`${CREAM_3D} p-6 sm:p-8 border-2 border-amber-400`}>
          <div className="flex items-start justify-between gap-4 border-b border-emerald-900/15 pb-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl overflow-hidden border border-amber-400 shrink-0 bg-emerald-950">
                <ResilientImage
                  src={shopOwner3dImg}
                  alt="Register Shop Owner"
                  className="w-full h-full object-cover"
                  fallbackTitle="Dealer"
                />
              </div>
              <div>
                <h3 className="font-display font-black text-xl text-[#071b14]">
                  Register New Shop Owner
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Creates an authorized Shop Owner account with secure scrypt password hashing and optional Fair Price Shop assignment.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowRegisterForm(false)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-black/5 transition cursor-pointer"
              aria-label="Close registration form"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {regError && (
            <div className="mb-5 p-4 rounded-2xl bg-red-100 border border-red-300 text-red-900 text-sm font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
              <span>{regError}</span>
            </div>
          )}

          <form onSubmit={handleRegisterOwner} className="space-y-6">
            {/* Row 1: Identity Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="e.g. Ramesh Gowda"
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  className={INPUT_3D}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Shop Owner ID
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${nextOwnerIdPreview} (Auto)`}
                  className="w-full px-3.5 py-2.5 text-sm font-mono font-bold rounded-xl bg-emerald-950/5 text-emerald-900 border border-emerald-900/15 cursor-not-allowed"
                  title="Assigned sequentially by the database on registration"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Mobile Number <span className="text-red-600">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9845012345"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  className={`${INPUT_3D} font-mono`}
                />
              </div>
            </div>

            {/* Row 2: Credentials (Username/Email & Secure Password) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Email Address / Login Username <span className="text-red-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. ramesh.fps@karnataka.gov.in"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className={`${INPUT_3D} font-mono`}
                />
                <p className="text-[11px] text-slate-600 mt-1">
                  Used as the unique login username. Duplicate emails are blocked automatically.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-emerald-950">
                    Password / Secure Temporary Password <span className="text-red-600">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const tempPass = generateTemporaryPassword();
                      setRegPassword(tempPass);
                      setRegShowPassword(true);
                      setRegCopiedPass(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 hover:text-amber-950 underline cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    Generate Temporary Password
                  </button>
                </div>

                <div className="relative flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={regShowPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Minimum 6 characters"
                      value={regPassword}
                      onChange={(e) => {
                        setRegPassword(e.target.value);
                        setRegCopiedPass(false);
                      }}
                      className={`${INPUT_3D} pr-10 font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => setRegShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-emerald-950 cursor-pointer"
                      aria-label={regShowPassword ? 'Hide password' : 'Show password'}
                    >
                      {regShowPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {regPassword && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(regPassword);
                          setRegCopiedPass(true);
                        } catch {
                          // ignore clipboard errors in restricted contexts
                        }
                      }}
                      className="px-3 py-2.5 rounded-xl border border-amber-400/80 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-950 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      title="Copy temporary password before saving"
                    >
                      {regCopiedPass ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      {regCopiedPass ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 mt-1">
                  Hashed securely on the server with scrypt. Existing passwords are never displayed after saving.
                </p>
              </div>
            </div>

            {/* Row 3: Shop Assignment & Address Context */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 border-t border-emerald-900/15">
              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Assigned Fair Price Shop (Optional)
                </label>
                <select
                  value={regShopId}
                  onChange={(e) =>
                    setRegShopId(e.target.value === '' ? '' : Number(e.target.value))
                  }
                  className={SELECT_3D}
                >
                  <option value="">-- Leave Unassigned (Assign Later) --</option>
                  {unassignedShops.length > 0 && (
                    <optgroup label={`Unassigned Fair Price Shops (${unassignedShops.length} Available)`}>
                      {unassignedShops.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shop_code} · {s.name} ({s.district_name})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {shops.filter((s) => Boolean(s.owner_id || s.owner_name)).length > 0 && (
                    <optgroup label="Already Assigned Shops (Use Shop Assignment to Transfer)">
                      {shops
                        .filter((s) => Boolean(s.owner_id || s.owner_name))
                        .map((s) => (
                          <option key={s.id} value={s.id} disabled>
                            {s.shop_code} · {s.name} — Assigned to {s.owner_name}
                          </option>
                        ))}
                    </optgroup>
                  )}
                </select>
                <p className="text-[11px] text-slate-600 mt-1">
                  Only unassigned shops can be selected during new registration to prevent duplicate shop assignments.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Assigned Shop Address &amp; Jurisdiction
                </label>
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-950/5 border border-emerald-900/15 text-xs text-slate-700 min-h-[42px] flex items-center">
                  {selectedRegShop ? (
                    <div>
                      <span className="font-bold text-[#071b14]">
                        {selectedRegShop.district_name} · {selectedRegShop.taluk_name || '-'} · {selectedRegShop.village_name}
                      </span>
                      <span className="block text-slate-600 mt-0.5">{selectedRegShop.address}</span>
                    </div>
                  ) : (
                    <span className="text-slate-500">
                      Select a Fair Price Shop to view its official depot address and jurisdiction.
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/15">
              <button
                type="button"
                onClick={() => setShowRegisterForm(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={regSubmitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs shadow-[0_8px_20px_rgba(245,158,11,0.35)] hover:brightness-105 active:scale-[0.98] transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {regSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-950" />
                    Registering Owner...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    Register Shop Owner
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================================
          SEARCH AND FILTER TOOLBAR
      ========================================================================= */}
      <div className={`${CREAM_3D} p-5 space-y-4`}>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Search Field Selector + Input */}
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="sm:w-44 shrink-0">
              <select
                value={searchMode}
                onChange={(e) => setSearchMode(e.target.value as SearchMode)}
                className={SELECT_3D}
                aria-label="Search field"
              >
                <option value="all">Search All Fields</option>
                <option value="name">Owner Name</option>
                <option value="id">Owner ID</option>
                <option value="email">Email / Phone</option>
                <option value="shop_id">Shop ID / Code</option>
              </select>
            </div>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-emerald-900/45 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchMode === 'name'
                    ? 'Search by Shop Owner Name...'
                    : searchMode === 'id'
                    ? 'Search by Owner ID (e.g. OWN-0002 or 2)...'
                    : searchMode === 'email'
                    ? 'Search by Email Address or Phone...'
                    : searchMode === 'shop_id'
                    ? 'Search by Assigned Shop ID (e.g. FPS-BLR-101)...'
                    : 'Search owner name, ID, email, shop code, district...'
                }
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-white text-[#071b14] border border-emerald-900/20 shadow-[inset_0_2px_5px_rgba(7,27,20,0.05)] placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Clear search query"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 xl:w-auto">
            <select
              value={filterDistrictId}
              onChange={(e) =>
                setFilterDistrictId(e.target.value === '' ? '' : Number(e.target.value))
              }
              className={SELECT_3D}
              aria-label="Filter by district"
            >
              <option value="">All Districts</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'all' | 'active' | 'inactive')}
              className={SELECT_3D}
              aria-label="Filter by account status"
            >
              <option value="all">All Account Statuses</option>
              <option value="active">Active Accounts</option>
              <option value="inactive">Inactive Accounts</option>
            </select>

            <select
              value={filterAssignment}
              onChange={(e) =>
                setFilterAssignment(e.target.value as 'all' | 'assigned' | 'unassigned')
              }
              className={SELECT_3D}
              aria-label="Filter by shop assignment"
            >
              <option value="all">All Assignments</option>
              <option value="assigned">Assigned to Shop</option>
              <option value="unassigned">Unassigned Owners</option>
            </select>
          </div>
        </div>

        {/* Clean Unboxed Results Metadata Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-emerald-900/10 text-xs">
          <div className="flex items-center gap-2 text-emerald-950 font-semibold">
            <Layers className="w-4 h-4 text-amber-700" />
            <span className="tabular-nums">
              Showing <strong className="text-amber-800">{filteredOwners.length}</strong> of{' '}
              <strong>{owners.length}</strong> registered shop owners
            </span>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              {searchQuery && <span>Query: &ldquo;{searchQuery}&rdquo;</span>}
              {filterDistrictId !== '' && (
                <span>
                  · District: {districts.find((d) => d.id === Number(filterDistrictId))?.name}
                </span>
              )}
              {filterStatus !== 'all' && <span>· Status: {filterStatus}</span>}
              {filterAssignment !== 'all' && <span>· Assignment: {filterAssignment}</span>}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterDistrictId('');
                  setFilterStatus('all');
                  setFilterAssignment('all');
                }}
                className="font-bold text-amber-800 hover:text-amber-950 underline ml-1 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          SHOP OWNER RECORDS — DESKTOP TABLE + MOBILE 3D CARDS
      ========================================================================= */}
      <div className={`${CREAM_3D} overflow-hidden`}>
        <div className="px-6 py-4 border-b border-emerald-900/15 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#faf6ea] to-[#f4eedc]">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-amber-700" />
            <h3 className="font-display font-black text-lg text-[#071b14]">
              Registered Shop Owners Directory
            </h3>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-[#071b14] font-bold cursor-pointer"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        {loadError && (
          <div className="p-6 bg-red-50 border-b border-red-200 text-red-900 text-sm font-semibold flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Desktop / Tablet Table */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-emerald-950/10 border-b border-emerald-900/15 text-xs font-bold text-emerald-950">
                <th className="py-3.5 px-5">Shop Owner ID</th>
                <th className="py-3.5 px-4">Shop Owner Name</th>
                <th className="py-3.5 px-4">Username / Email</th>
                <th className="py-3.5 px-4">Assigned Shop ID</th>
                <th className="py-3.5 px-4">Shop Name</th>
                <th className="py-3.5 px-4">District · Taluk</th>
                <th className="py-3.5 px-4">Account Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {loadingOwners ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <RefreshCw className="w-6 h-6 text-amber-600 animate-spin mx-auto mb-2" />
                    <span className="text-xs font-semibold">Loading shop owner records...</span>
                  </td>
                </tr>
              ) : paginatedOwners.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-600">
                    <Users className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-60" />
                    <p className="font-bold text-sm text-[#071b14]">
                      No shop owner records match the current filters.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Try clearing your search filters or register a new Fair Price Shop owner.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedOwners.map((owner) => {
                  const isInactive = owner.status === 'inactive';
                  return (
                    <tr
                      key={owner.id}
                      className="hover:bg-amber-100/45 transition-colors"
                    >
                      {/* Shop Owner ID */}
                      <td className="py-3.5 px-5 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="font-black text-emerald-950">{formatOwnerId(owner.id)}</div>
                        <div className="text-[11px] text-slate-500">ID #{owner.id}</div>
                      </td>

                      {/* Shop Owner Name */}
                      <td className="py-3.5 px-4">
                        <div className="font-display font-extrabold text-sm text-[#071b14]">
                          {owner.full_name}
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono tabular-nums mt-0.5">
                          {owner.phone || 'Phone not provided'}
                        </div>
                      </td>

                      {/* Username / Email */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-xs font-semibold text-emerald-900 break-all">
                          {owner.email}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {owner.is_activated ? 'Password Configured' : 'Password Pending Setup'}
                        </div>
                      </td>

                      {/* Assigned Shop ID */}
                      <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                        {owner.shop_code ? (
                          <div>
                            <span className="font-black text-emerald-950">{owner.shop_code}</span>
                            <div className="text-[11px] text-slate-500">Shop #{owner.shop_id}</div>
                          </div>
                        ) : (
                          <span className="font-sans font-bold text-amber-800">Unassigned</span>
                        )}
                      </td>

                      {/* Shop Name */}
                      <td className="py-3.5 px-4 text-xs">
                        {owner.shop_name ? (
                          <div>
                            <div className="font-bold text-[#071b14]">{owner.shop_name}</div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {owner.beneficiary_count ?? 0} cards · {owner.distribution_count ?? 0} distributions
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-500">No shop mapped</span>
                        )}
                      </td>

                      {/* District & Taluk */}
                      <td className="py-3.5 px-4 text-xs text-slate-700">
                        {owner.district_name ? (
                          <div>
                            <div className="font-bold text-emerald-950">{owner.district_name}</div>
                            <div className="text-[11px] text-slate-600">
                              {owner.taluk_name || '-'} · {owner.village_name || '-'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Account Status */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isInactive ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-red-800">
                            <Power className="w-3.5 h-3.5 text-red-700" />
                            Inactive
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                            Active
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(owner.id, 'profile')}
                            className="p-2 rounded-lg bg-amber-300/60 hover:bg-amber-300 text-[#071b14] transition cursor-pointer"
                            title="View Owner Details"
                            aria-label={`View details for ${owner.full_name}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditOwner({
                                id: owner.id,
                                fullName: owner.full_name,
                                email: owner.email,
                                phone: owner.phone || '',
                                newPassword: '',
                              });
                              setEditShowPass(false);
                              setEditConfirmStep(false);
                              setEditError(null);
                            }}
                            className="p-2 rounded-lg bg-amber-400/35 hover:bg-amber-400 text-amber-950 transition cursor-pointer"
                            title="Edit Owner Information"
                            aria-label={`Edit ${owner.full_name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setAssignOwner(owner);
                              setAssignTargetShopId(owner.shop_id ? String(owner.shop_id) : '');
                              setAssignAllowTransfer(false);
                              setAssignConfirmStep(false);
                              setAssignError(null);
                            }}
                            className="p-2 rounded-lg bg-emerald-700/15 hover:bg-emerald-700/25 text-emerald-950 transition cursor-pointer"
                            title="Assign or Change Ration Shop"
                            aria-label={`Assign shop for ${owner.full_name}`}
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenDetails(owner.id, 'history')}
                            className="p-2 rounded-lg bg-slate-200/80 hover:bg-slate-300/80 text-slate-800 transition cursor-pointer"
                            title="View Shop Distribution History"
                            aria-label={`View distribution history for ${owner.full_name}`}
                          >
                            <History className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setStatusOwner(owner);
                              setStatusError(null);
                            }}
                            className={`p-2 rounded-lg transition cursor-pointer ${
                              isInactive
                                ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                                : 'bg-red-100 hover:bg-red-200 text-red-800'
                            }`}
                            title={isInactive ? 'Activate Account' : 'Deactivate Account'}
                            aria-label={
                              isInactive
                                ? `Activate ${owner.full_name}`
                                : `Deactivate ${owner.full_name}`
                            }
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile / Tablet 3D Cards View */}
        <div className="lg:hidden divide-y divide-emerald-900/10 p-4 space-y-4">
          {loadingOwners ? (
            <div className="py-10 text-center text-slate-500">
              <RefreshCw className="w-6 h-6 text-amber-600 animate-spin mx-auto mb-2" />
              <span className="text-xs font-semibold">Loading shop owner records...</span>
            </div>
          ) : paginatedOwners.length === 0 ? (
            <div className="py-10 text-center text-slate-600 text-sm font-medium">
              No shop owner records match the selected filters.
            </div>
          ) : (
            paginatedOwners.map((owner) => {
              const isInactive = owner.status === 'inactive';
              return (
                <div
                  key={owner.id}
                  className="p-4 rounded-2xl bg-white/85 border border-amber-300/70 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs text-slate-600 tabular-nums">
                        <strong className="text-emerald-950">{formatOwnerId(owner.id)}</strong> · ID #{owner.id}
                      </div>
                      <h4 className="font-display font-extrabold text-base text-[#071b14] mt-0.5">
                        {owner.full_name}
                      </h4>
                      <div className="font-mono text-xs text-emerald-900 break-all mt-0.5">
                        {owner.email}
                      </div>
                    </div>

                    {isInactive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-red-800 shrink-0">
                        <Power className="w-3.5 h-3.5" />
                        Inactive
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-800 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Active
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-emerald-900/10 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-500 block">Assigned Shop</span>
                      {owner.shop_code ? (
                        <div className="font-bold text-[#071b14]">
                          <span className="font-mono">{owner.shop_code}</span> · {owner.shop_name}
                        </div>
                      ) : (
                        <span className="font-bold text-amber-800">Unassigned</span>
                      )}
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 block">District · Taluk</span>
                      <div className="font-semibold text-slate-800">
                        {owner.district_name
                          ? `${owner.district_name} · ${owner.taluk_name || '-'}`
                          : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Touch-Friendly Mobile Action Buttons */}
                  <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-emerald-900/10">
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(owner.id, 'profile')}
                      className="min-h-[44px] py-1.5 rounded-xl bg-amber-300/60 text-[#071b14] text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditOwner({
                          id: owner.id,
                          fullName: owner.full_name,
                          email: owner.email,
                          phone: owner.phone || '',
                          newPassword: '',
                        });
                        setEditShowPass(false);
                        setEditConfirmStep(false);
                        setEditError(null);
                      }}
                      className="min-h-[44px] py-1.5 rounded-xl bg-amber-100 text-amber-950 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAssignOwner(owner);
                        setAssignTargetShopId(owner.shop_id ? String(owner.shop_id) : '');
                        setAssignAllowTransfer(false);
                        setAssignConfirmStep(false);
                        setAssignError(null);
                      }}
                      className="min-h-[44px] py-1.5 rounded-xl bg-emerald-100 text-emerald-950 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Shop</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenDetails(owner.id, 'history')}
                      className="min-h-[44px] py-1.5 rounded-xl bg-slate-100 text-slate-800 text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>History</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setStatusOwner(owner);
                        setStatusError(null);
                      }}
                      className={`min-h-[44px] py-1.5 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                        isInactive
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{isInactive ? 'Enable' : 'Disable'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-emerald-900/15 flex items-center justify-between bg-gradient-to-r from-[#faf6ea] to-[#f4eedc]">
            <div className="text-xs text-slate-600 font-bold tabular-nums">
              Page {page} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-700 hover:bg-amber-50 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-700 hover:bg-amber-50 disabled:opacity-40 transition cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          MODAL 1: VIEW OWNER DETAILS & SHOP DISTRIBUTION HISTORY
      ========================================================================= */}
      {detailOwnerId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] p-5 sm:p-6 border-b border-amber-400/30 flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400/80 shrink-0 bg-emerald-950">
                  <ResilientImage
                    src={shopOwner3dImg}
                    alt="Shop Owner Profile"
                    className="w-full h-full object-cover"
                    fallbackTitle="Owner"
                  />
                </div>
                <div>
                  <div className="text-xs font-mono text-amber-300">
                    {formatOwnerId(detailOwnerId)} · Record #{detailOwnerId}
                    {detailData?.owner.shop_code ? ` · ${detailData.owner.shop_code}` : ' · Unassigned'}
                  </div>
                  <h3 className="font-display font-black text-xl text-amber-300 mt-0.5">
                    {detailData?.owner.full_name || 'Shop Owner Profile'}
                  </h3>
                  <div className="text-xs text-emerald-100/80 font-mono mt-0.5">
                    {detailData?.owner.email}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDetailOwnerId(null);
                  setDetailData(null);
                }}
                className="p-2 rounded-xl text-emerald-200/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Close owner details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 px-6 pt-3 border-b border-emerald-900/10 bg-[#f4eedc] overflow-x-auto">
              <button
                type="button"
                onClick={() => setDetailTab('profile')}
                className={`px-4 py-2 text-xs font-bold rounded-t-xl transition border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  detailTab === 'profile'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                Owner Profile &amp; Assigned Shop
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('stock')}
                className={`px-4 py-2 text-xs font-bold rounded-t-xl transition border-b-2 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                  detailTab === 'stock'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                <Wheat className="w-3.5 h-3.5 text-amber-700" />
                Assigned Shop Stock
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('history')}
                className={`px-4 py-2 text-xs font-bold rounded-t-xl transition border-b-2 whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                  detailTab === 'history'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                <History className="w-3.5 h-3.5 text-amber-700" />
                Shop Distribution History ({detailData?.distributions.length ?? 0})
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {loadingDetail ? (
                <div className="py-16 text-center text-slate-500 space-y-3">
                  <RefreshCw className="w-8 h-8 text-amber-600 animate-spin mx-auto" />
                  <p className="text-sm font-semibold">Loading shop owner details from database...</p>
                </div>
              ) : detailError ? (
                <div className="p-5 rounded-2xl bg-red-100 border border-red-300 text-red-900 text-sm font-semibold flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
                  <span>{detailError}</span>
                </div>
              ) : !detailData ? (
                <div className="py-12 text-center text-slate-500">No record found.</div>
              ) : (
                <>
                  {/* TAB 1: PROFILE & ASSIGNED SHOP */}
                  {detailTab === 'profile' && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-emerald-950/5 border border-emerald-900/10 space-y-1">
                          <span className="text-xs font-semibold text-slate-500">Shop Owner ID</span>
                          <div className="font-mono text-base font-black text-emerald-950 tabular-nums">
                            {formatOwnerId(detailData.owner.id)}
                          </div>
                          <div className="text-xs text-slate-500">
                            Account created: {detailData.owner.created_at?.slice(0, 10) || '—'}
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-emerald-950/5 border border-emerald-900/10 space-y-1">
                          <span className="text-xs font-semibold text-slate-500">Account Status</span>
                          <div className="pt-0.5">
                            {detailData.owner.status === 'inactive' ? (
                              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-red-800">
                                <Power className="w-4 h-4 text-red-700" />
                                Inactive (Blocked)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-800">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                                Active &amp; Authorized
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500">
                            {detailData.owner.is_activated
                              ? 'Password hash stored securely'
                              : 'Awaiting initial password'}
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-emerald-950/5 border border-emerald-900/10 space-y-1">
                          <span className="text-xs font-semibold text-slate-500">Contact Details</span>
                          <div className="text-sm font-bold text-[#071b14] flex items-center gap-1.5 font-mono">
                            <Phone className="w-3.5 h-3.5 text-amber-700" />
                            {detailData.owner.phone || 'Not provided'}
                          </div>
                          <div className="text-xs font-mono text-slate-600 flex items-center gap-1.5 break-all">
                            <Mail className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            {detailData.owner.email}
                          </div>
                        </div>
                      </div>

                      {/* Assigned Fair Price Shop Block */}
                      <div className="p-5 rounded-2xl bg-white border border-amber-300/80 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/10 pb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl overflow-hidden border border-amber-400 shrink-0 bg-emerald-950">
                              <ResilientImage
                                src={fpsStoreImg}
                                alt="Fair Price Shop"
                                className="w-full h-full object-cover"
                                fallbackTitle="Shop"
                              />
                            </div>
                            <div>
                              <h4 className="font-display font-bold text-base text-[#071b14]">
                                Assigned Fair Price Shop
                              </h4>
                              <p className="text-xs text-slate-600">
                                {detailData.shop
                                  ? `${detailData.shop.shop_code} · ${detailData.shop.name}`
                                  : 'No Fair Price Shop assigned to this owner'}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              const current = detailData.owner;
                              setDetailOwnerId(null);
                              setAssignOwner(current);
                              setAssignTargetShopId(current.shop_id ? String(current.shop_id) : '');
                              setAssignAllowTransfer(false);
                              setAssignConfirmStep(false);
                              setAssignError(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-300/70 hover:bg-amber-300 text-[#071b14] text-xs font-bold transition whitespace-nowrap cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                            {detailData.shop ? 'Change Assigned Shop' : 'Assign Fair Price Shop'}
                          </button>
                        </div>

                        {detailData.shop ? (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                            <div>
                              <span className="text-slate-500 block">District · Taluk</span>
                              <span className="font-bold text-[#071b14] text-sm">
                                {detailData.shop.district_name} · {detailData.shop.taluk_name || '-'}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Village / Ward</span>
                              <span className="font-bold text-[#071b14] text-sm">
                                {detailData.shop.village_name}
                                {detailData.shop.pincode ? ` (${detailData.shop.pincode})` : ''}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Beneficiaries &amp; Daily Cap</span>
                              <span className="font-bold text-emerald-900 text-sm font-mono tabular-nums">
                                {detailData.shop.beneficiary_count ?? 0} cards · {detailData.shop.max_daily_tokens}/day
                              </span>
                            </div>
                            <div className="sm:col-span-3 pt-2 border-t border-emerald-900/10 flex items-start gap-2">
                              <MapPin className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                              <span className="text-slate-700 font-medium">
                                {detailData.shop.address}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-600">
                            Assign an available Fair Price Shop so this dealer can manage monthly stock, issue tokens, and record ration distributions.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: ASSIGNED SHOP STOCK */}
                  {detailTab === 'stock' && (
                    <div className="space-y-5">
                      {!detailData.shop ? (
                        <div className="p-8 text-center rounded-2xl bg-amber-50 border border-amber-300 text-slate-700 text-sm font-semibold">
                          This shop owner is not currently assigned to a Fair Price Shop.
                        </div>
                      ) : !detailData.stock ? (
                        <div className="p-8 text-center rounded-2xl bg-amber-50 border border-amber-300 text-slate-700 text-sm font-semibold">
                          No stock allocation found for {detailData.shop.shop_code} in the current monthly cycle.
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300">
                              <span className="text-xs font-bold text-amber-900 block">
                                Total Monthly Allocation ({detailData.stock.month_year})
                              </span>
                              <div className="text-2xl font-display font-black text-[#071b14] tabular-nums mt-1">
                                {detailData.stock.total_allocated_kg} KG
                              </div>
                            </div>
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300">
                              <span className="text-xs font-bold text-emerald-900 block">
                                Total Distributed
                              </span>
                              <div className="text-2xl font-display font-black text-emerald-950 tabular-nums mt-1">
                                {detailData.stock.total_distributed_kg} KG
                              </div>
                            </div>
                            <div className="p-4 rounded-2xl bg-white border border-amber-400">
                              <span className="text-xs font-bold text-emerald-950 block">
                                Remaining Available Stock
                              </span>
                              <div className="text-2xl font-display font-black text-amber-800 tabular-nums mt-1">
                                {detailData.stock.total_remaining_kg} KG
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <CommodityMiniCard
                              title="Rice"
                              img={riceImg}
                              allocated={detailData.stock.allocated_rice_kg}
                              distributed={detailData.stock.distributed_rice_kg}
                              remaining={detailData.stock.remaining_rice_kg}
                            />
                            <CommodityMiniCard
                              title="Wheat"
                              img={wheatImg}
                              allocated={detailData.stock.allocated_wheat_kg}
                              distributed={detailData.stock.distributed_wheat_kg}
                              remaining={detailData.stock.remaining_wheat_kg}
                            />
                            <CommodityMiniCard
                              title="Jowar"
                              img={jowarImg}
                              allocated={detailData.stock.allocated_jowar_kg}
                              distributed={detailData.stock.distributed_jowar_kg}
                              remaining={detailData.stock.remaining_jowar_kg}
                            />
                            <CommodityMiniCard
                              title="Ragi"
                              img={ragiImg}
                              allocated={detailData.stock.allocated_ragi_kg}
                              distributed={detailData.stock.distributed_ragi_kg}
                              remaining={detailData.stock.remaining_ragi_kg}
                            />
                            <CommodityMiniCard
                              title="Sugar"
                              img={sugarImg}
                              allocated={detailData.stock.allocated_sugar_kg}
                              distributed={detailData.stock.distributed_sugar_kg}
                              remaining={detailData.stock.remaining_sugar_kg}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* TAB 3: SHOP DISTRIBUTION HISTORY */}
                  {detailTab === 'history' && (
                    <div className="space-y-4">
                      {!detailData.shop ? (
                        <div className="p-8 text-center rounded-2xl bg-amber-50 border border-amber-300 text-slate-700 text-sm font-semibold">
                          No assigned Fair Price Shop. Assign a shop to inspect its distribution history.
                        </div>
                      ) : detailData.distributions.length === 0 ? (
                        <div className="p-8 text-center rounded-2xl bg-emerald-950/5 border border-emerald-900/10 text-slate-600">
                          <History className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
                          <p className="font-bold text-sm text-[#071b14]">
                            No distribution transactions logged yet for {detailData.shop.shop_code}.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-emerald-900/15">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-emerald-950/10 border-b border-emerald-900/15 font-bold text-emerald-950">
                                <th className="py-3 px-4">Date &amp; Cycle</th>
                                <th className="py-3 px-4">Beneficiary &amp; Ration Card</th>
                                <th className="py-3 px-3 text-center">Card</th>
                                <th className="py-3 px-3 text-right">Rice</th>
                                <th className="py-3 px-3 text-right">Wheat</th>
                                <th className="py-3 px-3 text-right">Jowar</th>
                                <th className="py-3 px-3 text-right">Ragi</th>
                                <th className="py-3 px-3 text-right">Sugar</th>
                                <th className="py-3 px-4 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-900/10 bg-white">
                              {detailData.distributions.map((d) => (
                                <tr key={d.id} className="hover:bg-amber-50/70">
                                  <td className="py-2.5 px-4 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                                    <div>{d.distributed_at ? d.distributed_at.slice(0, 16) : '—'}</div>
                                    <div className="text-[10px] text-slate-400">{d.month_year}</div>
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <div className="font-bold text-[#071b14]">{d.beneficiary_name}</div>
                                    <div className="font-mono text-[11px] text-slate-500">
                                      {d.ration_card_no}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-900">
                                    {d.card_type}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.rice_kg} kg</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.wheat_kg} kg</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.jowar_kg} kg</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.ragi_kg} kg</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{d.sugar_kg} kg</td>
                                  <td className="py-2.5 px-4 text-center font-bold">
                                    <span
                                      className={
                                        d.status === 'Received' ? 'text-emerald-800' : 'text-red-700'
                                      }
                                    >
                                      {d.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="p-4 border-t border-emerald-900/10 bg-[#f4eedc] flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setDetailOwnerId(null);
                  setDetailData(null);
                }}
                className="px-5 py-2 rounded-xl text-xs font-extrabold text-[#071b14] bg-amber-400 hover:bg-amber-500 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: EDIT SHOP OWNER INFORMATION (WITH REVIEW & CONFIRM STEP)
      ========================================================================= */}
      {editOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] flex items-center justify-between border-b border-amber-400/30">
              <div className="flex items-center gap-3">
                <Edit3 className="w-5 h-5 text-amber-400" />
                <h3 className="font-display font-black text-lg text-amber-300">
                  Edit Shop Owner · {formatOwnerId(editOwner.id)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditOwner(null)}
                className="p-1.5 rounded-lg text-emerald-200 hover:text-white transition cursor-pointer"
                aria-label="Close edit modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="mx-6 mt-5 p-3.5 rounded-xl bg-red-100 text-red-900 text-xs font-bold border border-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            {!editConfirmStep ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditError(null);
                  if (editOwner.fullName.trim().length < 2) {
                    setEditError('Full Name must be at least 2 characters.');
                    return;
                  }
                  if (!editOwner.email.trim().includes('@')) {
                    setEditError('Please enter a valid Email Address / Login Username.');
                    return;
                  }
                  if (editOwner.newPassword.trim() && editOwner.newPassword.trim().length < 6) {
                    setEditError('New password must be at least 6 characters.');
                    return;
                  }
                  setEditConfirmStep(true);
                }}
                className="p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editOwner.fullName}
                    onChange={(e) => setEditOwner({ ...editOwner, fullName: e.target.value })}
                    className={INPUT_3D}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1">
                      Email Address / Login Username <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={editOwner.email}
                      onChange={(e) => setEditOwner({ ...editOwner, email: e.target.value })}
                      className={`${INPUT_3D} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="tel"
                      value={editOwner.phone}
                      onChange={(e) => setEditOwner({ ...editOwner, phone: e.target.value })}
                      className={`${INPUT_3D} font-mono`}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-emerald-900/10">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-emerald-950">
                      Set New Temporary Password (Optional)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setEditOwner({ ...editOwner, newPassword: generateTemporaryPassword() });
                        setEditShowPass(true);
                      }}
                      className="text-[11px] font-bold text-amber-800 hover:text-amber-950 underline cursor-pointer"
                    >
                      Generate Temporary Password
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={editShowPass ? 'text' : 'password'}
                      placeholder="Leave blank to keep existing password unchanged"
                      value={editOwner.newPassword}
                      onChange={(e) =>
                        setEditOwner({ ...editOwner, newPassword: e.target.value })
                      }
                      className={`${INPUT_3D} pr-10 font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => setEditShowPass((p) => !p)}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-emerald-950 cursor-pointer"
                      aria-label={editShowPass ? 'Hide password' : 'Show password'}
                    >
                      {editShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Existing password is never displayed and remains encrypted.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                  <button
                    type="button"
                    onClick={() => setEditOwner(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs shadow-md hover:brightness-105 cursor-pointer"
                  >
                    Review Changes
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                  <div className="font-bold text-amber-950">
                    Confirm Profile Changes for {formatOwnerId(editOwner.id)}:
                  </div>
                  <div>Full Name: <strong>{editOwner.fullName.trim()}</strong></div>
                  <div>Username / Email: <strong className="font-mono">{editOwner.email.trim().toLowerCase()}</strong></div>
                  <div>Mobile Number: <strong className="font-mono">{editOwner.phone.trim() || 'Not provided'}</strong></div>
                  <div>
                    Password Update:{' '}
                    <strong>
                      {editOwner.newPassword.trim()
                        ? 'Will be replaced with new securely hashed password'
                        : 'Unchanged'}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                  <button
                    type="button"
                    disabled={editSubmitting}
                    onClick={() => setEditConfirmStep(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    disabled={editSubmitting}
                    onClick={handleConfirmEditOwner}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0e3427] text-amber-300 font-black text-xs hover:bg-[#144736] shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {editSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" /> Confirm &amp; Save
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: ASSIGN / CHANGE FAIR PRICE SHOP MODAL (WITH CONFIRMATION)
      ========================================================================= */}
      {assignOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] flex items-center justify-between border-b border-amber-400/30">
              <div className="flex items-center gap-3">
                <ArrowRightLeft className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-display font-black text-lg text-amber-300">
                    Shop Assignment · {formatOwnerId(assignOwner.id)}
                  </h3>
                  <p className="text-xs text-emerald-100/80">{assignOwner.full_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssignOwner(null)}
                className="p-1.5 rounded-lg text-emerald-200 hover:text-white transition cursor-pointer"
                aria-label="Close shop assignment modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {assignError && (
              <div className="mx-6 mt-5 p-3.5 rounded-xl bg-red-100 text-red-900 text-xs font-bold border border-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{assignError}</span>
              </div>
            )}

            {!assignConfirmStep ? (
              <div className="p-6 space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-950/5 border border-emerald-900/10 text-xs">
                  <span className="text-slate-500 block">Current Fair Price Shop Assignment</span>
                  <span className="font-bold text-emerald-950 text-sm">
                    {assignOwner.shop_code
                      ? `${assignOwner.shop_code} · ${assignOwner.shop_name}`
                      : 'Currently Unassigned'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Select Fair Price Shop
                  </label>
                  <select
                    value={assignTargetShopId}
                    onChange={(e) => {
                      setAssignTargetShopId(e.target.value);
                      setAssignAllowTransfer(false);
                      setAssignError(null);
                    }}
                    className={SELECT_3D}
                  >
                    <option value="">-- Unassign Shop (No Mapped Outlet) --</option>
                    {unassignedShops.length > 0 && (
                      <optgroup label={`Unassigned Shops (${unassignedShops.length} Available)`}>
                        {unassignedShops.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.shop_code} · {s.name} ({s.district_name})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="Currently Assigned Shops">
                      {shops
                        .filter((s) => Boolean(s.owner_id || s.owner_name))
                        .map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            {s.shop_code} · {s.name} —{' '}
                            {s.owner_id === assignOwner.id
                              ? 'Current Shop'
                              : `Assigned to ${s.owner_name}`}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>

                {selectedAssignShop && (
                  <div className="p-3.5 rounded-xl bg-white border border-amber-300 text-xs space-y-1">
                    <div className="font-bold text-[#071b14]">
                      {selectedAssignShop.shop_code} · {selectedAssignShop.name}
                    </div>
                    <div className="text-slate-600">
                      {selectedAssignShop.district_name} · {selectedAssignShop.taluk_name || '-'} ·{' '}
                      {selectedAssignShop.village_name}
                    </div>
                    <div className="text-slate-500">{selectedAssignShop.address}</div>
                  </div>
                )}

                {assignShopConflictOwner && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-400 text-xs space-y-2.5">
                    <div className="flex items-start gap-2 text-amber-950 font-bold">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        Duplicate Assignment Protection: {selectedAssignShop?.shop_code} is currently assigned to{' '}
                        {assignShopConflictOwner.name} ({assignShopConflictOwner.email}).
                      </span>
                    </div>
                    <label className="flex items-start gap-2 text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={assignAllowTransfer}
                        onChange={(e) => setAssignAllowTransfer(e.target.checked)}
                        className="mt-0.5 accent-amber-600"
                      />
                      <span>
                        Confirm transfer: Unassign {assignShopConflictOwner.name} from{' '}
                        {selectedAssignShop?.shop_code} and assign this shop to {assignOwner.full_name}.
                      </span>
                    </label>
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                  <button
                    type="button"
                    onClick={() => setAssignOwner(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (assignShopConflictOwner && !assignAllowTransfer) {
                        setAssignError(
                          'Tick the confirmation box to transfer this shop from its existing owner, or choose an unassigned shop.'
                        );
                        return;
                      }
                      setAssignError(null);
                      setAssignConfirmStep(true);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs shadow-md hover:brightness-105 cursor-pointer"
                  >
                    Review Assignment
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                  <div className="font-bold text-amber-950">Confirm Shop Assignment Update:</div>
                  <div>
                    Shop Owner: <strong>{assignOwner.full_name}</strong> ({formatOwnerId(assignOwner.id)})
                  </div>
                  <div>
                    New Assignment:{' '}
                    <strong>
                      {selectedAssignShop
                        ? `${selectedAssignShop.shop_code} · ${selectedAssignShop.name}`
                        : 'Unassigned (No Fair Price Shop)'}
                    </strong>
                  </div>
                  {assignShopConflictOwner && (
                    <div className="text-amber-900 font-semibold">
                      Note: {assignShopConflictOwner.name} will be unassigned from {selectedAssignShop?.shop_code}.
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                  <button
                    type="button"
                    disabled={assignSubmitting}
                    onClick={() => setAssignConfirmStep(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={assignSubmitting}
                    onClick={handleConfirmShopAssignment}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0e3427] text-amber-300 font-black text-xs hover:bg-[#144736] shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {assignSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" /> Updating...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" /> Confirm Shop Assignment
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 4: ACTIVATE / DEACTIVATE ACCOUNT CONFIRMATION MODAL
      ========================================================================= */}
      {statusOwner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center border ${
                  statusOwner.status === 'inactive'
                    ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                    : 'bg-red-100 border-red-300 text-red-800'
                }`}
              >
                <Power className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-black text-lg text-[#071b14]">
                  {statusOwner.status === 'inactive'
                    ? 'Activate Shop Owner Account'
                    : 'Deactivate Shop Owner Account'}
                </h3>
                <span className="font-mono text-xs text-slate-500">
                  {formatOwnerId(statusOwner.id)} · {statusOwner.email}
                </span>
              </div>
            </div>

            {statusError && (
              <div className="p-3 rounded-xl bg-red-100 text-red-900 text-xs font-bold border border-red-300">
                {statusError}
              </div>
            )}

            <p className="text-sm text-slate-700 leading-relaxed">
              Are you sure you want to{' '}
              <strong>
                {statusOwner.status === 'inactive' ? 'activate' : 'deactivate'}
              </strong>{' '}
              the account for <strong>{statusOwner.full_name}</strong>?
            </p>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-medium leading-relaxed">
              {statusOwner.status === 'inactive'
                ? 'Reactivating this account immediately restores Shop Owner Portal sign-in and ration distribution access.'
                : 'Deactivating this account immediately revokes active login sessions and blocks portal access until reactivated by an Administrator.'}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-emerald-900/10">
              <button
                type="button"
                disabled={statusSubmitting}
                onClick={() => setStatusOwner(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={statusSubmitting}
                onClick={handleConfirmToggleStatus}
                className={`px-5 py-2.5 rounded-xl font-black text-xs shadow-md disabled:opacity-50 cursor-pointer ${
                  statusOwner.status === 'inactive'
                    ? 'bg-[#0e3427] text-amber-300 hover:bg-[#144736]'
                    : 'bg-red-700 text-white hover:bg-red-800'
                }`}
              >
                {statusSubmitting
                  ? 'Updating...'
                  : statusOwner.status === 'inactive'
                  ? 'Confirm Activation'
                  : 'Confirm Deactivation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CommodityMiniCard({
  title,
  img,
  allocated,
  distributed,
  remaining,
}: {
  title: string;
  img: string;
  allocated: number;
  distributed: number;
  remaining: number;
}) {
  const pct = allocated > 0 ? Math.min(100, Math.round((distributed / allocated) * 100)) : 0;
  return (
    <div className="p-4 rounded-2xl bg-white border border-amber-300/80 shadow-sm space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl overflow-hidden border border-amber-400 shrink-0 bg-emerald-950">
          <ResilientImage
            src={img}
            alt={title}
            className="w-full h-full object-cover"
            fallbackTitle={title}
          />
        </div>
        <div>
          <h5 className="font-display font-bold text-sm text-[#071b14]">{title}</h5>
          <span className="text-[11px] text-slate-500 font-semibold">Unit: KG</span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-emerald-900/10 text-xs font-mono tabular-nums">
        <div>
          <span className="font-sans text-[10px] text-slate-500 block">Allocated</span>
          <span className="font-bold text-[#071b14]">{allocated}</span>
        </div>
        <div>
          <span className="font-sans text-[10px] text-slate-500 block">Issued</span>
          <span className="font-bold text-emerald-800">{distributed}</span>
        </div>
        <div>
          <span className="font-sans text-[10px] text-slate-500 block">Left</span>
          <span className="font-bold text-amber-800">{remaining}</span>
        </div>
      </div>
      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
        <div
          className="bg-gradient-to-r from-amber-400 to-emerald-600 h-full rounded-full"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
