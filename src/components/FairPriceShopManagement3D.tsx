import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  History,
  Layers,
  Lock,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import adminShieldImg from '../assets/images/admin_login_3d_shield_1796908665989.jpg';
import fpsStoreImg from '../assets/images/fair_price_shop_1796812991482.jpg';
import shopOwnerImg from '../assets/images/shop_owner_login_3d_1796908964176.jpg';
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
  ShopDetailResponse,
  Taluk,
  Village,
} from '../types';
import { ResilientImage } from './ResilientImage';

interface FairPriceShopManagement3DProps {
  token: string;
  shops: Shop[];
  districts: District[];
  taluks: Taluk[];
  villages: Village[];
  onReloadShops: () => Promise<void>;
}

type SearchFieldMode = 'all' | 'id' | 'name' | 'owner';

const CREAM_3D =
  'bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#efe9d5] text-[#071b14] border border-amber-300/75 rounded-3xl shadow-[0_18px_40px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.9)]';

const EMERALD_3D =
  'bg-gradient-to-br from-[#12382b] via-[#0c261d] to-[#071912] text-[#fffdf5] border border-amber-400/35 rounded-3xl shadow-[0_22px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]';

const SELECT_3D =
  'w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-b from-[#fffdf7] to-[#f4eedc] text-[#071b14] border border-amber-400/60 shadow-[0_6px_16px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition cursor-pointer';

const INPUT_3D =
  'w-full px-3.5 py-2.5 text-sm rounded-xl bg-white text-[#071b14] border border-emerald-900/20 shadow-[inset_0_2px_5px_rgba(7,27,20,0.05)] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition';

export function FairPriceShopManagement3D({
  token,
  shops,
  districts,
  taluks,
  villages,
  onReloadShops,
}: FairPriceShopManagement3DProps) {
  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchFieldMode>('all');
  const [filterDistrictId, setFilterDistrictId] = useState<number | ''>('');
  const [filterTalukId, setFilterTalukId] = useState<number | ''>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');

  // Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Registered Shop Owners Directory for Assignment
  const [registeredOwners, setRegisteredOwners] = useState<RegisteredShopOwner[]>([]);
  const [loadingOwners, setLoadingOwners] = useState(false);

  // New Shop Form Collapsible State
  const [showAddForm, setShowAddForm] = useState(false);
  const [isSubmittingNewShop, setIsSubmittingNewShop] = useState(false);
  const [addFormError, setAddFormError] = useState<string | null>(null);
  const [addFormSuccess, setAddFormSuccess] = useState<string | null>(null);

  // New Shop Form Fields
  const [newShopCode, setNewShopCode] = useState('');
  const [newShopName, setNewShopName] = useState('');
  const [newDistrictId, setNewDistrictId] = useState<number | ''>('');
  const [newTalukId, setNewTalukId] = useState<number | ''>('');
  const [newVillageId, setNewVillageId] = useState<number | ''>('');
  const [newAddress, setNewAddress] = useState('');
  const [newDailyTokens, setNewDailyTokens] = useState<number>(70);

  // New Shop Owner Assignment Strategy: 'existing' | 'new' | 'unassigned'
  const [ownerStrategy, setOwnerStrategy] = useState<'existing' | 'new' | 'unassigned'>('existing');
  const [selectedOwnerUserId, setSelectedOwnerUserId] = useState<number | ''>('');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newOwnerPhone, setNewOwnerPhone] = useState('');
  const [newOwnerPassword, setNewOwnerPassword] = useState('');

  // Modals state
  const [detailShopId, setDetailShopId] = useState<number | null>(null);
  const [detailData, setDetailData] = useState<ShopDetailResponse | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'owner' | 'stock' | 'history' | 'schedules'>('overview');

  // Quick Stock Modal
  const [quickStockShopId, setQuickStockShopId] = useState<number | null>(null);
  const [quickStockData, setQuickStockData] = useState<ShopDetailResponse | null>(null);
  const [loadingQuickStock, setLoadingQuickStock] = useState(false);

  // Edit Shop Modal
  const [editShop, setEditShop] = useState<Shop | null>(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editConfirmStep, setEditConfirmStep] = useState(false);

  // Assign Owner Modal
  const [assignShop, setAssignShop] = useState<Shop | null>(null);
  const [assignMode, setAssignMode] = useState<'existing' | 'new' | 'unassign'>('existing');
  const [assignOwnerUserId, setAssignOwnerUserId] = useState<number | ''>('');
  const [assignOwnerName, setAssignOwnerName] = useState('');
  const [assignOwnerEmail, setAssignOwnerEmail] = useState('');
  const [assignOwnerPhone, setAssignOwnerPhone] = useState('');
  const [assignOwnerPassword, setAssignOwnerPassword] = useState('');
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);
  const [assignError, setAssignError] = useState<string | null>(null);

  // Status Toggle Modal
  const [statusConfirmShop, setStatusConfirmShop] = useState<Shop | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Delete Confirmation Modal
  const [deleteConfirmShop, setDeleteConfirmShop] = useState<Shop | null>(null);
  const [isDeletingShop, setIsDeletingShop] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Action Flash Banner
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  const showFlash = (msg: string) => {
    setFlashMessage(msg);
    setTimeout(() => setFlashMessage(null), 5000);
  };

  // Fetch shop owners directory
  const loadShopOwners = async () => {
    try {
      setLoadingOwners(true);
      const res = await apiFetch<{ owners: RegisteredShopOwner[] }>('/api/admin/shop-owners', { token });
      setRegisteredOwners(res.owners || []);
    } catch {
      // Fallback silently if owner list fails
    } finally {
      setLoadingOwners(false);
    }
  };

  useEffect(() => {
    void loadShopOwners();
  }, [token]);

  // Handle cascaded taluks & villages for New Shop Form
  const availableTaluksForNew = useMemo(() => {
    if (!newDistrictId) return [];
    return taluks.filter((t) => t.district_id === Number(newDistrictId));
  }, [taluks, newDistrictId]);

  const availableVillagesForNew = useMemo(() => {
    if (!newDistrictId) return [];
    return villages.filter((v) => {
      if (v.district_id !== Number(newDistrictId)) return false;
      if (newTalukId && v.taluk_id !== Number(newTalukId)) return false;
      return true;
    });
  }, [villages, newDistrictId, newTalukId]);

  // Handle cascaded taluks for Search Filters
  const availableFilterTaluks = useMemo(() => {
    if (!filterDistrictId) return taluks;
    return taluks.filter((t) => t.district_id === Number(filterDistrictId));
  }, [taluks, filterDistrictId]);

  // Reset page when search or filter changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, searchMode, filterDistrictId, filterTalukId, filterStatus]);

  // Filtered shops list
  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops.filter((s) => {
      // Status filter
      if (filterStatus === 'active' && s.status === 'inactive') return false;
      if (filterStatus === 'inactive' && s.status !== 'inactive') return false;

      // District filter
      if (filterDistrictId !== '' && s.district_id !== Number(filterDistrictId)) return false;

      // Taluk filter
      if (filterTalukId !== '' && s.taluk_id !== Number(filterTalukId)) return false;

      // Search query filter
      if (q) {
        const idMatch = s.shop_code.toLowerCase().includes(q) || String(s.id).includes(q);
        const nameMatch = s.name.toLowerCase().includes(q);
        const ownerMatch =
          (s.owner_name || '').toLowerCase().includes(q) ||
          (s.owner_email || '').toLowerCase().includes(q) ||
          (s.owner_phone || '').toLowerCase().includes(q);

        if (searchMode === 'id') return idMatch;
        if (searchMode === 'name') return nameMatch;
        if (searchMode === 'owner') return ownerMatch;
        return (
          idMatch ||
          nameMatch ||
          ownerMatch ||
          (s.district_name || '').toLowerCase().includes(q) ||
          (s.taluk_name || '').toLowerCase().includes(q) ||
          (s.village_name || '').toLowerCase().includes(q) ||
          (s.address || '').toLowerCase().includes(q)
        );
      }

      return true;
    });
  }, [shops, searchQuery, searchMode, filterDistrictId, filterTalukId, filterStatus]);

  // Paginated shops
  const totalPages = Math.max(1, Math.ceil(filteredShops.length / pageSize));
  const paginatedShops = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredShops.slice(start, start + pageSize);
  }, [filteredShops, page, pageSize]);

  // Real DB summary overview counts
  const overviewStats = useMemo(() => {
    const totalShops = shops.length;
    const activeShops = shops.filter((s) => s.status !== 'inactive').length;
    const inactiveShops = shops.filter((s) => s.status === 'inactive').length;
    const assignedOwners = shops.filter((s) => Boolean(s.owner_name && s.owner_name.trim())).length;
    const totalOwners = registeredOwners.length > 0 ? registeredOwners.length : assignedOwners;
    const districtsCovered = new Set(shops.map((s) => s.district_id)).size;
    const totalBeneficiaries = shops.reduce((sum, s) => sum + (s.beneficiary_count || 0), 0);

    return {
      totalShops,
      activeShops,
      inactiveShops,
      assignedOwners,
      totalOwners,
      districtsCovered,
      totalBeneficiaries,
    };
  }, [shops, registeredOwners]);

  // Load Shop Details
  const handleOpenDetails = async (shopId: number, initialTab: 'overview' | 'owner' | 'stock' | 'history' | 'schedules' = 'overview') => {
    setDetailShopId(shopId);
    setDetailTab(initialTab);
    setLoadingDetails(true);
    setDetailError(null);
    try {
      const res = await apiFetch<ShopDetailResponse>(`/api/admin/shops/${shopId}/details`, { token });
      setDetailData(res);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Failed to load shop details.');
    } finally {
      setLoadingDetails(false);
    }
  };

  // Load Quick Stock
  const handleOpenQuickStock = async (shopId: number) => {
    setQuickStockShopId(shopId);
    setLoadingQuickStock(true);
    try {
      const res = await apiFetch<ShopDetailResponse>(`/api/admin/shops/${shopId}/details`, { token });
      setQuickStockData(res);
    } catch {
      // fallback
    } finally {
      setLoadingQuickStock(false);
    }
  };

  // Add New Shop Handler
  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddFormError(null);
    setAddFormSuccess(null);

    const cleanCode = newShopCode.trim().toUpperCase();
    const cleanName = newShopName.trim();
    const cleanAddress = newAddress.trim();

    if (!cleanCode || cleanCode.length < 3) {
      setAddFormError('Please enter a valid Shop ID / Code (at least 3 characters, e.g. FPS-BLR-109).');
      return;
    }
    if (!cleanName || cleanName.length < 3) {
      setAddFormError('Please enter a valid Fair Price Shop name.');
      return;
    }
    if (!newDistrictId || !newVillageId || !cleanAddress) {
      setAddFormError('District, Village, and detailed Street Address are required.');
      return;
    }

    if (ownerStrategy === 'existing' && selectedOwnerUserId === '') {
      setAddFormError('Please select an existing registered shop owner or choose to register a new one.');
      return;
    }

    if (ownerStrategy === 'new') {
      if (!newOwnerName.trim() || !newOwnerEmail.trim()) {
        setAddFormError('Owner full name and valid email are required to register a new owner.');
        return;
      }
      if (newOwnerPassword && newOwnerPassword.length < 6) {
        setAddFormError('Owner password must be at least 6 characters.');
        return;
      }
    }

    try {
      setIsSubmittingNewShop(true);
      await apiFetch('/api/admin/shops', {
        method: 'POST',
        token,
        body: {
          shopCode: cleanCode,
          name: cleanName,
          districtId: Number(newDistrictId),
          talukId: newTalukId ? Number(newTalukId) : undefined,
          villageId: Number(newVillageId),
          address: cleanAddress,
          maxDailyTokens: newDailyTokens,
          ownerUserId: ownerStrategy === 'existing' ? Number(selectedOwnerUserId) : undefined,
          ownerName: ownerStrategy === 'new' ? newOwnerName.trim() : undefined,
          ownerEmail: ownerStrategy === 'new' ? newOwnerEmail.trim().toLowerCase() : undefined,
          ownerPhone: ownerStrategy === 'new' ? newOwnerPhone.trim() : undefined,
          ownerPassword: ownerStrategy === 'new' ? newOwnerPassword : undefined,
        },
      });

      showFlash(`Fair Price Shop "${cleanCode}" successfully registered and operational.`);
      setNewShopCode('');
      setNewShopName('');
      setNewAddress('');
      setNewDailyTokens(70);
      setNewOwnerName('');
      setNewOwnerEmail('');
      setNewOwnerPhone('');
      setNewOwnerPassword('');
      setSelectedOwnerUserId('');
      setShowAddForm(false);
      await onReloadShops();
      void loadShopOwners();
    } catch (err) {
      setAddFormError(err instanceof Error ? err.message : 'Failed to create Fair Price Shop.');
    } finally {
      setIsSubmittingNewShop(false);
    }
  };

  // Edit Shop Handler
  const handleUpdateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editShop) return;
    setEditError(null);

    if (!editShop.name.trim() || !editShop.address.trim()) {
      setEditError('Shop name and street address are required.');
      return;
    }

    try {
      setIsSubmittingEdit(true);
      await apiFetch(`/api/admin/shops/${editShop.id}`, {
        method: 'PUT',
        token,
        body: {
          name: editShop.name.trim(),
          districtId: editShop.district_id,
          talukId: editShop.taluk_id ?? undefined,
          villageId: editShop.village_id,
          address: editShop.address.trim(),
          maxDailyTokens: editShop.max_daily_tokens,
          status: editShop.status,
        },
      });

      showFlash(`Fair Price Shop "${editShop.shop_code}" details updated successfully.`);
      setEditShop(null);
      setEditConfirmStep(false);
      await onReloadShops();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update shop details.');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // Toggle Shop Status Handler
  const handleToggleStatus = async () => {
    if (!statusConfirmShop) return;
    const targetStatus = statusConfirmShop.status === 'inactive' ? 'active' : 'inactive';

    try {
      setIsTogglingStatus(true);
      await apiFetch(`/api/admin/shops/${statusConfirmShop.id}/status`, {
        method: 'PATCH',
        token,
        body: { status: targetStatus },
      });

      showFlash(
        `Shop "${statusConfirmShop.shop_code}" status changed to ${targetStatus.toUpperCase()}.`
      );
      setStatusConfirmShop(null);
      await onReloadShops();
    } catch (err) {
      showFlash(err instanceof Error ? err.message : 'Failed to update shop status.');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  // Assign Owner Handler
  const handleSaveAssignOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignShop) return;
    setAssignError(null);

    try {
      setIsSubmittingAssign(true);
      if (assignMode === 'unassign') {
        await apiFetch(`/api/admin/shops/${assignShop.id}/owner`, {
          method: 'PUT',
          token,
          body: { ownerUserId: null },
        });
        showFlash(`Owner unassigned from Fair Price Shop "${assignShop.shop_code}".`);
      } else if (assignMode === 'existing') {
        if (!assignOwnerUserId) {
          setAssignError('Please select a registered shop owner.');
          setIsSubmittingAssign(false);
          return;
        }
        await apiFetch(`/api/admin/shops/${assignShop.id}/owner`, {
          method: 'PUT',
          token,
          body: { ownerUserId: Number(assignOwnerUserId) },
        });
        showFlash(`Assigned owner to Fair Price Shop "${assignShop.shop_code}".`);
      } else {
        if (!assignOwnerName.trim() || !assignOwnerEmail.trim()) {
          setAssignError('Full name and email are required to register a new owner.');
          setIsSubmittingAssign(false);
          return;
        }
        await apiFetch(`/api/admin/shops/${assignShop.id}/owner`, {
          method: 'PUT',
          token,
          body: {
            ownerName: assignOwnerName.trim(),
            ownerEmail: assignOwnerEmail.trim().toLowerCase(),
            ownerPhone: assignOwnerPhone.trim(),
            ownerPassword: assignOwnerPassword,
          },
        });
        showFlash(`Created and assigned owner account for "${assignShop.shop_code}".`);
      }

      setAssignShop(null);
      await onReloadShops();
      void loadShopOwners();
    } catch (err) {
      setAssignError(err instanceof Error ? err.message : 'Failed to assign owner.');
    } finally {
      setIsSubmittingAssign(false);
    }
  };

  // Delete Shop Handler
  const handleDeleteShop = async () => {
    if (!deleteConfirmShop) return;
    setDeleteError(null);

    try {
      setIsDeletingShop(true);
      await apiFetch(`/api/admin/shops/${deleteConfirmShop.id}`, {
        method: 'DELETE',
        token,
      });

      showFlash(`Fair Price Shop "${deleteConfirmShop.shop_code}" removed successfully.`);
      setDeleteConfirmShop(null);
      await onReloadShops();
      void loadShopOwners();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not remove shop. It may have linked records.');
    } finally {
      setIsDeletingShop(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* =========================================================================
          BANNER / FLASH MESSAGE
      ========================================================================= */}
      {flashMessage && (
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-bold text-sm shadow-[0_10px_25px_rgba(245,158,11,0.3)] animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-950 shrink-0" />
            <span>{flashMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setFlashMessage(null)}
            className="p-1 rounded-lg hover:bg-black/10 text-emerald-950 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          PORTAL HERO & MAIN HEADING
      ========================================================================= */}
      <div className={`${EMERALD_3D} p-6 sm:p-8 relative overflow-hidden`}>
        {/* Decorative Golden Ambient Glows */}
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 sm:gap-5">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border-2 border-amber-400/80 shadow-[0_8px_25px_rgba(245,158,11,0.35)] bg-emerald-950">
              <ResilientImage
                src={fpsStoreImg}
                alt="Fair Price Shop 3D"
                className="w-full h-full object-cover"
                fallbackTitle="Fair Price Shop"
              />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-bold tracking-wide uppercase">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                Department of Food, Civil Supplies & Consumer Affairs · e-PDS
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-black text-amber-300 tracking-tight drop-shadow-md">
                FAIR PRICE SHOP MANAGEMENT
              </h2>
              <p className="text-sm text-emerald-100/80 max-w-2xl leading-relaxed">
                Modern 3D government ration shop management portal. Inspect authorized fair price shops,
                track active shop owners, manage commodity allocations, daily token capacities, and operational statuses.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setAddFormError(null);
                setAddFormSuccess(null);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-[#071b14] font-extrabold text-sm shadow-[0_12px_28px_rgba(245,158,11,0.38)] hover:brightness-105 active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 text-emerald-950 stroke-[3]" />
              {showAddForm ? 'Hide Shop Registration' : 'Add New Ration Shop'}
            </button>

            <button
              type="button"
              onClick={() => {
                void onReloadShops();
                void loadShopOwners();
                showFlash('Fair Price Shops and owner registries refreshed from live database.');
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#092218]/90 text-amber-300 border border-amber-400/40 font-bold text-sm hover:bg-[#0c2e21] active:scale-95 transition cursor-pointer shadow-inner"
              title="Refresh database records"
            >
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SHOP OVERVIEW - 5 3D SUMMARY CARDS
      ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {/* Card 1: Total Shops */}
        <div className={`${CREAM_3D} p-5 relative overflow-hidden transition transform hover:-translate-y-1`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900/80">
              Total Fair Price Shops
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-500/40 flex items-center justify-center text-amber-700 shadow-sm">
              <Store className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.totalShops}
          </div>
          <div className="mt-2 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            100% Authorized Outlets
          </div>
        </div>

        {/* Card 2: Active Shops */}
        <div className={`${CREAM_3D} p-5 relative overflow-hidden transition transform hover:-translate-y-1`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900/80">
              Active Shops
            </span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-700 shadow-sm">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-emerald-900 tabular-nums">
            {overviewStats.activeShops}
          </div>
          <div className="mt-2 text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Disbursing Monthly Rations
          </div>
        </div>

        {/* Card 3: Inactive Shops */}
        <div className={`${CREAM_3D} p-5 relative overflow-hidden transition transform hover:-translate-y-1`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900/80">
              Inactive Shops
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-700 shadow-sm">
              <Power className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.inactiveShops}
          </div>
          <div className="mt-2 text-xs font-semibold text-slate-600 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
            {overviewStats.inactiveShops > 0 ? 'Under Maintenance / Audit' : 'Zero Inactive Shops'}
          </div>
        </div>

        {/* Card 4: Registered Shop Owners */}
        <div className={`${CREAM_3D} p-5 relative overflow-hidden transition transform hover:-translate-y-1`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900/80">
              Shop Owners
            </span>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/40 flex items-center justify-center text-indigo-700 shadow-sm">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.totalOwners}
          </div>
          <div className="mt-2 text-xs font-semibold text-indigo-900 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
            {overviewStats.assignedOwners} Assigned to Outlets
          </div>
        </div>

        {/* Card 5: Total Districts Covered */}
        <div className={`${CREAM_3D} p-5 relative overflow-hidden transition transform hover:-translate-y-1 col-span-2 md:col-span-1`}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-900/80">
              Districts Covered
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-800 shadow-sm">
              <MapPin className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-[#071b14] tabular-nums">
            {overviewStats.districtsCovered}
          </div>
          <div className="mt-2 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-emerald-700" />
            Serving {overviewStats.totalBeneficiaries} Ration Cardholders
          </div>
        </div>
      </div>

      {/* =========================================================================
          ADD NEW RATION SHOP (COLLAPSIBLE 3D FORM)
      ========================================================================= */}
      {showAddForm && (
        <div className={`${CREAM_3D} p-6 sm:p-8 border-2 border-amber-400 animate-fadeIn`}>
          <div className="flex items-center justify-between border-b border-emerald-900/15 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-400/25 border border-amber-400 flex items-center justify-center text-amber-800 shadow-inner">
                <Store className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-black text-xl text-[#071b14]">
                  Register New Fair Price Shop & Outlet Account
                </h3>
                <p className="text-xs text-slate-600">
                  Provision authorized FPS shop credentials, allocate geographic hierarchy, and configure daily distribution capacity.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-black/5 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {addFormError && (
            <div className="mb-5 p-4 rounded-2xl bg-red-100/90 border border-red-300 text-red-900 text-sm font-semibold flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
              <span>{addFormError}</span>
            </div>
          )}

          <form onSubmit={handleCreateShop} className="space-y-6">
            {/* Step 1: Shop Core Information */}
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-emerald-900 mb-3 flex items-center gap-2">
                <Store className="w-4 h-4 text-amber-600" />
                1. Outlet Identification & Location Details
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Shop ID / Code <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. FPS-BLR-109"
                    value={newShopCode}
                    onChange={(e) => setNewShopCode(e.target.value.toUpperCase())}
                    className={`${INPUT_3D} font-mono uppercase font-bold`}
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Must be unique across the state
                  </span>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Fair Price Shop Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Malleshwaram Consumer Welfare Co-op Society"
                    value={newShopName}
                    onChange={(e) => setNewShopName(e.target.value)}
                    className={INPUT_3D}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Daily Token Capacity <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    required
                    value={newDailyTokens}
                    onChange={(e) => setNewDailyTokens(Number(e.target.value))}
                    className={`${INPUT_3D} tabular-nums font-bold`}
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    10 to 500 tokens / day
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    District <span className="text-red-600">*</span>
                  </label>
                  <select
                    required
                    value={newDistrictId}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setNewDistrictId(val);
                      setNewTalukId('');
                      setNewVillageId('');
                    }}
                    className={SELECT_3D}
                  >
                    <option value="">Select District</option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Taluk (Optional)
                  </label>
                  <select
                    disabled={!newDistrictId}
                    value={newTalukId}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setNewTalukId(val);
                      setNewVillageId('');
                    }}
                    className={`${SELECT_3D} ${!newDistrictId ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <option value="">Select Taluk</option>
                    {availableTaluksForNew.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Village / Ward <span className="text-red-600">*</span>
                  </label>
                  <select
                    required
                    disabled={!newDistrictId}
                    value={newVillageId}
                    onChange={(e) => setNewVillageId(e.target.value === '' ? '' : Number(e.target.value))}
                    className={`${SELECT_3D} ${!newDistrictId ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <option value="">Select Village / Ward</option>
                    {availableVillagesForNew.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.pincode ? `(${v.pincode})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Complete Street Address <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. #45, 8th Cross, Temple Road, Near Post Office"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  className={INPUT_3D}
                />
              </div>
            </div>

            {/* Step 2: Shop Owner Assignment */}
            <div className="pt-4 border-t border-emerald-900/15">
              <div className="text-xs font-black uppercase tracking-wider text-emerald-900 mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-600" />
                2. Shop Owner Account Assignment
              </div>

              <div className="flex flex-wrap gap-3 mb-4">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-400/80 bg-white/70 text-xs font-bold cursor-pointer transition hover:bg-amber-50">
                  <input
                    type="radio"
                    name="ownerStrategy"
                    value="existing"
                    checked={ownerStrategy === 'existing'}
                    onChange={() => setOwnerStrategy('existing')}
                    className="accent-amber-500"
                  />
                  <span>Assign Registered Shop Owner</span>
                </label>

                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-400/80 bg-white/70 text-xs font-bold cursor-pointer transition hover:bg-amber-50">
                  <input
                    type="radio"
                    name="ownerStrategy"
                    value="new"
                    checked={ownerStrategy === 'new'}
                    onChange={() => setOwnerStrategy('new')}
                    className="accent-amber-500"
                  />
                  <span>Create New Shop Owner Account</span>
                </label>

                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-400/80 bg-white/70 text-xs font-bold cursor-pointer transition hover:bg-amber-50">
                  <input
                    type="radio"
                    name="ownerStrategy"
                    value="unassigned"
                    checked={ownerStrategy === 'unassigned'}
                    onChange={() => setOwnerStrategy('unassigned')}
                    className="accent-amber-500"
                  />
                  <span>Assign Later (Leave Unassigned)</span>
                </label>
              </div>

              {ownerStrategy === 'existing' && (
                <div className="max-w-md">
                  <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                    Select Registered Shop Owner
                  </label>
                  <select
                    value={selectedOwnerUserId}
                    onChange={(e) => setSelectedOwnerUserId(e.target.value === '' ? '' : Number(e.target.value))}
                    className={SELECT_3D}
                  >
                    <option value="">-- Choose registered owner --</option>
                    {registeredOwners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.full_name} ({o.email}) {o.shop_code ? `· Currently: ${o.shop_code}` : '· Available'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {ownerStrategy === 'new' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-2xl bg-amber-50/70 border border-amber-300">
                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                      Owner Full Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Suresh Kumar"
                      value={newOwnerName}
                      onChange={(e) => setNewOwnerName(e.target.value)}
                      className={INPUT_3D}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                      Owner Email <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. suresh.kumar@karnataka.fps.in"
                      value={newOwnerEmail}
                      onChange={(e) => setNewOwnerEmail(e.target.value)}
                      className={INPUT_3D}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={newOwnerPhone}
                      onChange={(e) => setNewOwnerPhone(e.target.value)}
                      className={INPUT_3D}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1.5">
                      Initial Password
                    </label>
                    <input
                      type="password"
                      placeholder="Min 6 characters"
                      value={newOwnerPassword}
                      onChange={(e) => setNewOwnerPassword(e.target.value)}
                      className={INPUT_3D}
                    />
                  </div>
                </div>
              )}

              {ownerStrategy === 'unassigned' && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs font-medium text-amber-900 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    Shop will be created in Operational status with <strong>Owner Pending</strong>. You can assign an authorized owner at any time.
                  </span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/15">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingNewShop}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs uppercase tracking-wider shadow-[0_8px_20px_rgba(245,158,11,0.35)] hover:brightness-105 active:scale-95 transition disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingNewShop ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-950" />
                    Registering Shop...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[3]" />
                    Register Fair Price Shop
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================================
          SHOP SEARCH AND FILTER SECTION
      ========================================================================= */}
      <div className={`${CREAM_3D} p-5 space-y-4`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search Box with Mode Selector */}
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="sm:w-44 shrink-0">
              <select
                value={searchMode}
                onChange={(e) => setSearchMode(e.target.value as SearchFieldMode)}
                className={SELECT_3D}
              >
                <option value="all">Search All Fields</option>
                <option value="id">Shop ID / Code</option>
                <option value="name">Shop Name</option>
                <option value="owner">Shop Owner</option>
              </select>
            </div>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-emerald-900/40 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchMode === 'id'
                    ? 'Search by Shop ID (e.g. FPS-BLR-101)...'
                    : searchMode === 'name'
                    ? 'Search by Shop Name...'
                    : searchMode === 'owner'
                    ? 'Search by Owner Name or Email...'
                    : 'Search by ID, name, owner, taluk, village...'
                }
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-white text-[#071b14] border border-emerald-900/20 shadow-[inset_0_2px_5px_rgba(7,27,20,0.05)] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Filtering Dropdowns */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:w-auto">
            {/* Filter by District */}
            <div>
              <select
                value={filterDistrictId}
                onChange={(e) => {
                  const val = e.target.value === '' ? '' : Number(e.target.value);
                  setFilterDistrictId(val);
                  setFilterTalukId('');
                }}
                className={SELECT_3D}
              >
                <option value="">All Districts</option>
                {districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter by Taluk */}
            <div>
              <select
                value={filterTalukId}
                onChange={(e) => setFilterTalukId(e.target.value === '' ? '' : Number(e.target.value))}
                className={SELECT_3D}
              >
                <option value="">All Taluks</option>
                {availableFilterTaluks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Filter by Shop Status */}
            <div className="col-span-2 sm:col-span-1">
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as 'all' | 'active' | 'inactive')}
                className={SELECT_3D}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>
        </div>

        {/* Results Counter & Active Filter Tags */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-emerald-900/10 text-xs">
          <div className="flex items-center gap-2 text-emerald-950 font-bold">
            <Layers className="w-4 h-4 text-amber-600" />
            <span>
              Showing <span className="text-amber-700 font-extrabold">{filteredShops.length}</span> of {shops.length} Fair Price Shops
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {searchQuery && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-200/70 text-[#071b14] font-bold">
                Search: &quot;{searchQuery}&quot;
                <button type="button" onClick={() => setSearchQuery('')} className="hover:text-red-700">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterDistrictId !== '' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-200/70 text-emerald-950 font-bold">
                District: {districts.find((d) => d.id === Number(filterDistrictId))?.name}
                <button type="button" onClick={() => setFilterDistrictId('')} className="hover:text-red-700">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterTalukId !== '' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-200/70 text-emerald-950 font-bold">
                Taluk: {taluks.find((t) => t.id === Number(filterTalukId))?.name}
                <button type="button" onClick={() => setFilterTalukId('')} className="hover:text-red-700">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterStatus !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-200/70 text-[#071b14] font-bold uppercase">
                Status: {filterStatus}
                <button type="button" onClick={() => setFilterStatus('all')} className="hover:text-red-700">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {(searchQuery || filterDistrictId !== '' || filterTalukId !== '' || filterStatus !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterDistrictId('');
                  setFilterTalukId('');
                  setFilterStatus('all');
                }}
                className="text-xs font-bold text-amber-800 hover:text-amber-950 underline ml-2 cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          SHOP DETAILS DIRECTORY - DESKTOP/TABLET TABLE + MOBILE 3D CARDS
      ========================================================================= */}
      <div className={`${CREAM_3D} overflow-hidden`}>
        {/* Table Top Toolbar */}
        <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between bg-gradient-to-r from-[#faf6ea] to-[#f4eedc]">
          <div className="flex items-center gap-2.5">
            <Store className="w-5 h-5 text-amber-700" />
            <h3 className="font-display font-black text-lg text-[#071b14]">
              Fair Price Shops Registry
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <span>Per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 rounded-lg border border-amber-300 bg-white text-[#071b14] font-bold"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>

        {/* Desktop / Tablet Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-emerald-950/10 border-b border-emerald-900/15 text-xs font-black uppercase tracking-wider text-emerald-950">
                <th className="py-3.5 px-5">Shop ID & Name</th>
                <th className="py-3.5 px-4">District · Taluk · Village / Location</th>
                <th className="py-3.5 px-4">Shop Owner</th>
                <th className="py-3.5 px-4 text-center">Daily Cap</th>
                <th className="py-3.5 px-4 text-center">Beneficiaries</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {paginatedShops.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 font-medium">
                    <Store className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-50" />
                    No Fair Price Shops match the selected search criteria.
                  </td>
                </tr>
              ) : (
                paginatedShops.map((s) => {
                  const isInactive = s.status === 'inactive';
                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-amber-100/50 transition-colors group"
                    >
                      {/* Shop ID & Name */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-amber-400/25 border border-amber-500/40 text-emerald-950">
                            {s.shop_code}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 font-mono">
                            #{s.id}
                          </span>
                        </div>
                        <div className="font-display font-extrabold text-sm text-[#071b14] mt-1 group-hover:text-emerald-900 transition-colors">
                          {s.name}
                        </div>
                      </td>

                      {/* District · Taluk · Village / Location */}
                      <td className="py-3.5 px-4 text-xs">
                        <div className="font-bold text-emerald-950">
                          {s.district_name} · {s.taluk_name || '-'}
                        </div>
                        <div className="text-slate-600 mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>
                            {s.village_name}
                            {s.pincode ? ` - ${s.pincode}` : ''}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-xs">
                          {s.address}
                        </div>
                      </td>

                      {/* Shop Owner */}
                      <td className="py-3.5 px-4">
                        {s.owner_name ? (
                          <div className="text-xs">
                            <div className="font-bold text-[#071b14] flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{s.owner_name}</span>
                            </div>
                            {s.owner_phone && (
                              <div className="text-slate-600 text-[11px] font-mono mt-0.5 flex items-center gap-1">
                                <Phone className="w-2.5 h-2.5 text-slate-400" />
                                {s.owner_phone}
                              </div>
                            )}
                            <div className="text-slate-500 text-[11px] font-mono truncate max-w-[180px]">
                              {s.owner_email}
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold border border-amber-300">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            Unassigned
                          </span>
                        )}
                      </td>

                      {/* Token Cap */}
                      <td className="py-3.5 px-4 text-center font-mono text-xs tabular-nums">
                        <span className="font-bold text-[#071b14]">{s.max_daily_tokens}</span>
                        <span className="text-slate-500 text-[11px] block">/day</span>
                      </td>

                      {/* Beneficiaries */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 font-mono font-black text-xs text-emerald-900 bg-emerald-100/70 px-2 py-0.5 rounded-lg border border-emerald-300/60 tabular-nums">
                          <Users className="w-3 h-3 text-emerald-700" />
                          {s.beneficiary_count ?? 0}
                        </span>
                      </td>

                      {/* Shop Status */}
                      <td className="py-3.5 px-4 text-center">
                        {isInactive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-200/90 text-slate-700 font-extrabold text-[11px] border border-slate-300">
                            <span className="w-2 h-2 rounded-full bg-slate-500" />
                            Inactive
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px] border border-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            Active
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {/* View Details */}
                          <button
                            type="button"
                            onClick={() => handleOpenDetails(s.id, 'overview')}
                            className="p-1.5 rounded-lg bg-amber-300/60 hover:bg-amber-300 text-[#071b14] transition cursor-pointer"
                            title="View Shop Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* View Stock */}
                          <button
                            type="button"
                            onClick={() => handleOpenQuickStock(s.id)}
                            className="p-1.5 rounded-lg bg-emerald-700/10 hover:bg-emerald-700/20 text-emerald-900 transition cursor-pointer"
                            title="View Commodity Stock"
                          >
                            <Package className="w-4 h-4" />
                          </button>

                          {/* Edit Shop */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditShop({ ...s });
                              setEditError(null);
                              setEditConfirmStep(false);
                            }}
                            className="p-1.5 rounded-lg bg-amber-400/40 hover:bg-amber-400 text-amber-950 transition cursor-pointer"
                            title="Edit Shop Information"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>

                          {/* Assign Owner */}
                          <button
                            type="button"
                            onClick={() => {
                              setAssignShop(s);
                              setAssignError(null);
                              setAssignMode('existing');
                              setAssignOwnerUserId(s.owner_id ? s.owner_id : '');
                              setAssignOwnerName('');
                              setAssignOwnerEmail('');
                              setAssignOwnerPhone('');
                              setAssignOwnerPassword('');
                            }}
                            className="p-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 transition cursor-pointer"
                            title="Assign Shop Owner"
                          >
                            <UserCog className="w-4 h-4" />
                          </button>

                          {/* Toggle Status */}
                          <button
                            type="button"
                            onClick={() => setStatusConfirmShop(s)}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              isInactive
                                ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                                : 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                            }`}
                            title={isInactive ? 'Activate Shop' : 'Deactivate Shop'}
                          >
                            <Power className="w-4 h-4" />
                          </button>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteConfirmShop(s);
                              setDeleteError(null);
                            }}
                            className="p-1.5 rounded-lg hover:bg-red-100 text-slate-400 hover:text-red-700 transition cursor-pointer"
                            title="Delete Shop"
                          >
                            <Trash2 className="w-4 h-4" />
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

        {/* Mobile View 3D Cards */}
        <div className="md:hidden divide-y divide-emerald-900/10 p-4 space-y-4">
          {paginatedShops.length === 0 ? (
            <div className="py-8 text-center text-slate-500 font-medium">
              No Fair Price Shops match the selected search criteria.
            </div>
          ) : (
            paginatedShops.map((s) => {
              const isInactive = s.status === 'inactive';
              return (
                <div
                  key={s.id}
                  className="p-4 rounded-2xl bg-white/80 border border-amber-300/60 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-amber-400/25 border border-amber-500/40 text-emerald-950">
                          {s.shop_code}
                        </span>
                        <span className="text-[11px] font-bold text-slate-400 font-mono">
                          #{s.id}
                        </span>
                      </div>
                      <h4 className="font-display font-extrabold text-base text-[#071b14] mt-1">
                        {s.name}
                      </h4>
                    </div>

                    {isInactive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-extrabold text-[11px] border border-slate-300 shrink-0">
                        Inactive
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px] border border-emerald-300 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Active
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-700 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-950">
                      <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        {s.district_name} · {s.taluk_name || '-'} · {s.village_name}
                      </span>
                    </div>
                    <div className="text-slate-500 pl-5 text-[11px]">{s.address}</div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-emerald-900/10">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Shop Owner</span>
                      <span className="font-bold text-[#071b14]">
                        {s.owner_name ? s.owner_name : 'Unassigned'}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-slate-500 block text-[11px]">Beneficiaries</span>
                      <span className="font-bold font-mono text-emerald-900">
                        {s.beneficiary_count ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Mobile Action Buttons */}
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-emerald-900/10">
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(s.id, 'overview')}
                      className="py-2 rounded-xl bg-amber-300/60 text-[#071b14] text-xs font-bold flex flex-col items-center justify-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Details</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenQuickStock(s.id)}
                      className="py-2 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold flex flex-col items-center justify-center gap-1"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Stock</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditShop({ ...s });
                        setEditError(null);
                        setEditConfirmStep(false);
                      }}
                      className="py-2 rounded-xl bg-amber-100 text-amber-950 text-xs font-bold flex flex-col items-center justify-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAssignShop(s);
                        setAssignError(null);
                        setAssignMode('existing');
                        setAssignOwnerUserId(s.owner_id ? s.owner_id : '');
                      }}
                      className="py-2 rounded-xl bg-indigo-100 text-indigo-900 text-xs font-bold flex flex-col items-center justify-center gap-1"
                    >
                      <UserCog className="w-3.5 h-3.5" />
                      <span>Owner</span>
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
            <div className="text-xs text-slate-600 font-bold">
              Page {page} of {totalPages}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-700 hover:bg-amber-50 disabled:opacity-40 transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold text-slate-700 hover:bg-amber-50 disabled:opacity-40 transition cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          MODAL 1: VIEW SHOP DETAILS (Tabs: Overview, Owner, Stock, History, Schedules)
      ========================================================================= */}
      {detailShopId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-fadeIn">
          <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            {/* Modal Header with 3D Banner */}
            <div className="relative bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] p-5 sm:p-6 border-b border-amber-400/30 flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl overflow-hidden border border-amber-400/80 shrink-0 bg-emerald-950">
                  <ResilientImage
                    src={fpsStoreImg}
                    alt="Store 3D"
                    className="w-full h-full object-cover"
                    fallbackTitle="Store"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
                      {detailData?.shop.shop_code || 'FPS'}
                    </span>
                    <span className="text-xs text-emerald-200/80">
                      ID #{detailShopId}
                    </span>
                  </div>
                  <h3 className="font-display font-black text-xl text-amber-300 mt-1">
                    {detailData?.shop.name || 'Fair Price Shop Details'}
                  </h3>
                  <div className="text-xs text-emerald-100/70 mt-0.5">
                    {detailData?.shop.district_name} · {detailData?.shop.taluk_name} · {detailData?.shop.village_name}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDetailShopId(null);
                  setDetailData(null);
                }}
                className="p-2 rounded-xl text-emerald-200/70 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tab Navigation */}
            <div className="flex items-center gap-2 px-6 pt-3 border-b border-emerald-900/10 bg-[#f4eedc] overflow-x-auto">
              <button
                type="button"
                onClick={() => setDetailTab('overview')}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-t-xl transition border-b-2 cursor-pointer ${
                  detailTab === 'overview'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                Overview & Location
              </button>

              <button
                type="button"
                onClick={() => setDetailTab('owner')}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-t-xl transition border-b-2 cursor-pointer ${
                  detailTab === 'owner'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                Shop Owner Profile
              </button>

              <button
                type="button"
                onClick={() => setDetailTab('stock')}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-t-xl transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
                  detailTab === 'stock'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                <Wheat className="w-3.5 h-3.5 text-amber-600" />
                Live Commodity Stock
              </button>

              <button
                type="button"
                onClick={() => setDetailTab('history')}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-t-xl transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
                  detailTab === 'history'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                <History className="w-3.5 h-3.5 text-amber-600" />
                Distribution History
              </button>

              <button
                type="button"
                onClick={() => setDetailTab('schedules')}
                className={`px-4 py-2 text-xs font-black uppercase tracking-wider rounded-t-xl transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
                  detailTab === 'schedules'
                    ? 'border-amber-500 text-emerald-950 bg-[#fbfdfa]'
                    : 'border-transparent text-slate-600 hover:text-emerald-950'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 text-amber-600" />
                Token Schedules
              </button>
            </div>

            {/* Modal Body Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {loadingDetails ? (
                <div className="py-16 text-center text-slate-500 space-y-3">
                  <RefreshCw className="w-8 h-8 text-amber-600 animate-spin mx-auto" />
                  <p className="text-sm font-bold">Querying official shop database records...</p>
                </div>
              ) : detailError ? (
                <div className="p-5 rounded-2xl bg-red-100 border border-red-300 text-red-900 text-sm font-bold flex items-center gap-3">
                  <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
                  <span>{detailError}</span>
                </div>
              ) : !detailData ? (
                <div className="py-12 text-center text-slate-500">No data found.</div>
              ) : (
                <>
                  {/* TAB: OVERVIEW & LOCATION */}
                  {detailTab === 'overview' && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 rounded-2xl bg-emerald-950/5 border border-emerald-900/10 space-y-1">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                            Shop Identifier
                          </span>
                          <div className="font-mono text-base font-black text-emerald-950">
                            {detailData.shop.shop_code}
                          </div>
                          <div className="text-xs text-slate-500">
                            DB Record ID #{detailData.shop.id}
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-emerald-950/5 border border-emerald-900/10 space-y-1">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                            Operational Status
                          </span>
                          <div>
                            {detailData.shop.status === 'inactive' ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-200 text-slate-700 font-bold text-xs border border-slate-300">
                                Inactive
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-300">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                Active & Operational
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-emerald-950/5 border border-emerald-900/10 space-y-1">
                          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                            Daily Token Capacity
                          </span>
                          <div className="font-mono text-base font-black text-amber-700">
                            {detailData.shop.max_daily_tokens} tokens/day
                          </div>
                          <div className="text-xs text-slate-500">
                            {detailData.shop.beneficiary_count} mapped active beneficiaries
                          </div>
                        </div>
                      </div>

                      {/* Geographic Hierarchy */}
                      <div className="p-5 rounded-2xl bg-white border border-amber-300/70 shadow-sm space-y-3">
                        <h4 className="font-display font-black text-sm uppercase tracking-wider text-emerald-950 flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-amber-600" />
                          Geographic Hierarchy & Address
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-slate-500 block">District</span>
                            <span className="font-bold text-[#071b14] text-sm">
                              {detailData.shop.district_name}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Taluk</span>
                            <span className="font-bold text-[#071b14] text-sm">
                              {detailData.shop.taluk_name || '-'}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Village / Ward</span>
                            <span className="font-bold text-[#071b14] text-sm">
                              {detailData.shop.village_name}
                              {detailData.shop.pincode ? ` (${detailData.shop.pincode})` : ''}
                            </span>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-emerald-900/10">
                          <span className="text-slate-500 block text-xs">Physical Street Address</span>
                          <div className="font-semibold text-slate-800 text-sm mt-0.5">
                            {detailData.shop.address}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: SHOP OWNER PROFILE */}
                  {detailTab === 'owner' && (
                    <div className="space-y-6">
                      {detailData.shop.owner_name ? (
                        <div className="p-6 rounded-3xl bg-white border border-amber-400 shadow-md space-y-4">
                          <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400 shrink-0 bg-emerald-950">
                              <ResilientImage
                                src={shopOwnerImg}
                                alt="Shop Owner"
                                className="w-full h-full object-cover"
                                fallbackTitle="Shop Owner"
                              />
                            </div>
                            <div>
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-300">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Authorized FPS Dealer
                              </div>
                              <h4 className="font-display font-black text-xl text-[#071b14] mt-1">
                                {detailData.shop.owner_name}
                              </h4>
                              <div className="text-xs text-slate-500">
                                Dealer User ID #{detailData.shop.owner_id}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-emerald-900/10 text-sm">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-800">
                                <Mail className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-xs text-slate-500 block">Registered Email</span>
                                <span className="font-mono font-bold text-slate-800">
                                  {detailData.shop.owner_email || 'Not provided'}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-800">
                                <Phone className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="text-xs text-slate-500 block">Contact Phone</span>
                                <span className="font-mono font-bold text-slate-800">
                                  {detailData.shop.owner_phone || 'Not provided'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-8 text-center rounded-3xl bg-amber-50 border-2 border-dashed border-amber-400/80 space-y-3">
                          <UserPlus className="w-10 h-10 text-amber-600 mx-auto" />
                          <h4 className="font-display font-bold text-base text-amber-950">
                            No Shop Owner Assigned to this Fair Price Shop
                          </h4>
                          <p className="text-xs text-slate-600 max-w-md mx-auto">
                            Beneficiaries will not be able to obtain OTP distribution validations until an authorized dealer is mapped to this shop.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              const target = detailData.shop;
                              setDetailShopId(null);
                              setAssignShop(target);
                              setAssignError(null);
                              setAssignMode('existing');
                            }}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs uppercase tracking-wider shadow-md hover:brightness-105 transition cursor-pointer"
                          >
                            <UserPlus className="w-4 h-4" />
                            Assign Shop Owner Now
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: LIVE COMMODITY STOCK OVERVIEW */}
                  {detailTab === 'stock' && (
                    <div className="space-y-6">
                      {/* Summary Cards */}
                      {detailData.stock ? (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300">
                              <span className="text-xs font-bold text-amber-900 block">Total Allocation</span>
                              <div className="text-2xl font-black font-display text-[#071b14] tabular-nums mt-1">
                                {detailData.stock.total_allocated_kg} <span className="text-sm font-sans font-bold text-slate-600">KG</span>
                              </div>
                              <span className="text-[11px] text-slate-500">Current cycle quota</span>
                            </div>

                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300">
                              <span className="text-xs font-bold text-emerald-900 block">Total Distributed</span>
                              <div className="text-2xl font-black font-display text-emerald-950 tabular-nums mt-1">
                                {detailData.stock.total_distributed_kg} <span className="text-sm font-sans font-bold text-slate-600">KG</span>
                              </div>
                              <span className="text-[11px] text-slate-500">Issued to cardholders</span>
                            </div>

                            <div className="p-4 rounded-2xl bg-white border border-amber-400 shadow-sm">
                              <span className="text-xs font-bold text-emerald-950 block">Available Balance</span>
                              <div className="text-2xl font-black font-display text-amber-700 tabular-nums mt-1">
                                {detailData.stock.total_remaining_kg} <span className="text-sm font-sans font-bold text-slate-600">KG</span>
                              </div>
                              <span className="text-[11px] text-slate-500">In physical store inventory</span>
                            </div>
                          </div>

                          {/* 5 Commodity Cards */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {/* Rice */}
                            <CommodityCard
                              title="Rice (ಅಕ್ಕಿ)"
                              image={riceImg}
                              allocated={detailData.stock.allocated_rice_kg}
                              distributed={detailData.stock.distributed_rice_kg}
                              remaining={detailData.stock.remaining_rice_kg}
                            />

                            {/* Wheat */}
                            <CommodityCard
                              title="Wheat (ಗೋಧಿ)"
                              image={wheatImg}
                              allocated={detailData.stock.allocated_wheat_kg}
                              distributed={detailData.stock.distributed_wheat_kg}
                              remaining={detailData.stock.remaining_wheat_kg}
                            />

                            {/* Jowar */}
                            <CommodityCard
                              title="Jowar (ಜೋಳ)"
                              image={jowarImg}
                              allocated={detailData.stock.allocated_jowar_kg}
                              distributed={detailData.stock.distributed_jowar_kg}
                              remaining={detailData.stock.remaining_jowar_kg}
                            />

                            {/* Ragi */}
                            <CommodityCard
                              title="Ragi (ರಾಗಿ)"
                              image={ragiImg}
                              allocated={detailData.stock.allocated_ragi_kg}
                              distributed={detailData.stock.distributed_ragi_kg}
                              remaining={detailData.stock.remaining_ragi_kg}
                            />

                            {/* Sugar */}
                            <CommodityCard
                              title="Sugar (ಸಕ್ಕರೆ)"
                              image={sugarImg}
                              allocated={detailData.stock.allocated_sugar_kg}
                              distributed={detailData.stock.distributed_sugar_kg}
                              remaining={detailData.stock.remaining_sugar_kg}
                            />
                          </div>
                        </>
                      ) : (
                        <div className="p-8 text-center rounded-3xl bg-amber-50 border border-amber-300 text-slate-600">
                          <Wheat className="w-10 h-10 text-amber-600 mx-auto mb-2 opacity-50" />
                          <p className="font-bold">No stock allocation record found for the current month cycle.</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: DISTRIBUTION HISTORY */}
                  {detailTab === 'history' && (
                    <div className="space-y-4">
                      {detailData.distributions.length === 0 ? (
                        <div className="p-8 text-center rounded-3xl bg-emerald-950/5 border border-emerald-900/10 text-slate-600">
                          <History className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-50" />
                          <p className="font-bold">No distribution transactions recorded for this shop yet.</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-2xl border border-emerald-900/15">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-emerald-950/10 border-b border-emerald-900/15 font-black uppercase tracking-wider text-emerald-950">
                                <th className="py-3 px-4">Date / Time</th>
                                <th className="py-3 px-4">Cardholder & Ration Card</th>
                                <th className="py-3 px-4 text-center">Category</th>
                                <th className="py-3 px-4 text-right">Rice</th>
                                <th className="py-3 px-4 text-right">Wheat</th>
                                <th className="py-3 px-4 text-right">Jowar</th>
                                <th className="py-3 px-4 text-right">Ragi</th>
                                <th className="py-3 px-4 text-right">Sugar</th>
                                <th className="py-3 px-4 text-center">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-900/10 bg-white">
                              {detailData.distributions.map((d) => (
                                <tr key={d.id} className="hover:bg-amber-50/60">
                                  <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                                    {d.distributed_at ? d.distributed_at.slice(0, 16) : '-'}
                                  </td>
                                  <td className="py-2.5 px-4 font-semibold text-[#071b14]">
                                    <div>{d.beneficiary_name}</div>
                                    <div className="font-mono text-slate-500 text-[11px]">
                                      {d.ration_card_no}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-4 text-center">
                                    <span className="px-2 py-0.5 rounded font-black text-[10px] bg-amber-100 text-amber-900 border border-amber-300">
                                      {d.card_type}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{d.rice_kg}kg</td>
                                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{d.wheat_kg}kg</td>
                                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{d.jowar_kg}kg</td>
                                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{d.ragi_kg}kg</td>
                                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{d.sugar_kg}kg</td>
                                  <td className="py-2.5 px-4 text-center">
                                    <span className="px-2 py-0.5 rounded-full font-extrabold text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-300">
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

                  {/* TAB: TOKEN SCHEDULES */}
                  {detailTab === 'schedules' && (
                    <div className="space-y-4">
                      {detailData.schedules.length === 0 ? (
                        <div className="p-8 text-center rounded-3xl bg-emerald-950/5 border border-emerald-900/10 text-slate-600">
                          <CalendarDays className="w-10 h-10 text-slate-400 mx-auto mb-2 opacity-50" />
                          <p className="font-bold">No active distribution token schedules configured.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {detailData.schedules.map((sch) => (
                            <div
                              key={sch.id}
                              className="p-4 rounded-2xl bg-white border border-amber-300/80 shadow-sm space-y-2"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                  {sch.time_slot}
                                </span>
                                <span className="text-xs font-extrabold text-slate-600">
                                  {sch.distribution_date}
                                </span>
                              </div>
                              <div className="font-semibold text-xs text-[#071b14]">
                                Time: {sch.start_time} - {sch.end_time}
                              </div>
                              {sch.announcement && (
                                <p className="text-xs text-slate-600 italic">
                                  &quot;{sch.announcement}&quot;
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-emerald-900/10 bg-[#f4eedc] flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  setDetailShopId(null);
                  setDetailData(null);
                }}
                className="px-5 py-2 rounded-xl text-xs font-extrabold text-[#071b14] bg-amber-400 hover:bg-amber-500 shadow-sm transition cursor-pointer"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: QUICK STOCK OVERVIEW MODAL
      ========================================================================= */}
      {quickStockShopId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-2xl rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] flex items-center justify-between border-b border-amber-400/30">
              <div className="flex items-center gap-3">
                <Wheat className="w-6 h-6 text-amber-400" />
                <div>
                  <h3 className="font-display font-black text-lg text-amber-300">
                    {quickStockData?.shop.name || 'Commodity Stock Overview'}
                  </h3>
                  <div className="text-xs text-emerald-200/80 font-mono">
                    {quickStockData?.shop.shop_code} · {quickStockData?.shop.district_name}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuickStockShopId(null);
                  setQuickStockData(null);
                }}
                className="p-1.5 rounded-lg text-emerald-200 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {loadingQuickStock ? (
                <div className="py-12 text-center text-slate-500">
                  <RefreshCw className="w-8 h-8 text-amber-600 animate-spin mx-auto mb-2" />
                  <p className="text-xs font-bold">Loading stock levels...</p>
                </div>
              ) : quickStockData?.stock ? (
                <>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-300">
                      <span className="text-[11px] font-bold text-amber-900 block">Total Quota</span>
                      <span className="text-lg font-black font-display text-[#071b14] tabular-nums">
                        {quickStockData.stock.total_allocated_kg} KG
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300">
                      <span className="text-[11px] font-bold text-emerald-900 block">Distributed</span>
                      <span className="text-lg font-black font-display text-emerald-950 tabular-nums">
                        {quickStockData.stock.total_distributed_kg} KG
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-white border border-amber-400 shadow-sm">
                      <span className="text-[11px] font-bold text-emerald-950 block">Remaining</span>
                      <span className="text-lg font-black font-display text-amber-700 tabular-nums">
                        {quickStockData.stock.total_remaining_kg} KG
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <CommodityRow
                      name="Rice (ಅಕ್ಕಿ)"
                      alloc={quickStockData.stock.allocated_rice_kg}
                      dist={quickStockData.stock.distributed_rice_kg}
                      rem={quickStockData.stock.remaining_rice_kg}
                      img={riceImg}
                    />
                    <CommodityRow
                      name="Wheat (ಗೋಧಿ)"
                      alloc={quickStockData.stock.allocated_wheat_kg}
                      dist={quickStockData.stock.distributed_wheat_kg}
                      rem={quickStockData.stock.remaining_wheat_kg}
                      img={wheatImg}
                    />
                    <CommodityRow
                      name="Jowar (ಜೋಳ)"
                      alloc={quickStockData.stock.allocated_jowar_kg}
                      dist={quickStockData.stock.distributed_jowar_kg}
                      rem={quickStockData.stock.remaining_jowar_kg}
                      img={jowarImg}
                    />
                    <CommodityRow
                      name="Ragi (ರಾಗಿ)"
                      alloc={quickStockData.stock.allocated_ragi_kg}
                      dist={quickStockData.stock.distributed_ragi_kg}
                      rem={quickStockData.stock.remaining_ragi_kg}
                      img={ragiImg}
                    />
                    <CommodityRow
                      name="Sugar (ಸಕ್ಕರೆ)"
                      alloc={quickStockData.stock.allocated_sugar_kg}
                      dist={quickStockData.stock.distributed_sugar_kg}
                      rem={quickStockData.stock.remaining_sugar_kg}
                      img={sugarImg}
                    />
                  </div>
                </>
              ) : (
                <div className="py-8 text-center text-slate-500 font-bold text-xs">
                  No stock data available for this shop.
                </div>
              )}
            </div>

            <div className="p-4 bg-[#f4eedc] border-t border-emerald-900/10 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setQuickStockShopId(null);
                  setQuickStockData(null);
                }}
                className="px-5 py-2 text-xs font-bold rounded-xl bg-amber-400 hover:bg-amber-500 text-[#071b14]"
              >
                Close Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 3: EDIT SHOP INFORMATION MODAL (With Review/Confirm Step)
      ========================================================================= */}
      {editShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-xl rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] flex items-center justify-between border-b border-amber-400/30">
              <div className="flex items-center gap-3">
                <Edit3 className="w-5 h-5 text-amber-400" />
                <h3 className="font-display font-black text-lg text-amber-300">
                  Edit Fair Price Shop · {editShop.shop_code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditShop(null)}
                className="p-1.5 rounded-lg text-emerald-200 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="m-5 p-3 rounded-xl bg-red-100 text-red-900 text-xs font-bold border border-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            {!editConfirmStep ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditConfirmStep(true);
                }}
                className="p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Shop Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editShop.name}
                    onChange={(e) => setEditShop({ ...editShop, name: e.target.value })}
                    className={INPUT_3D}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1">
                      Daily Token Cap
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={500}
                      required
                      value={editShop.max_daily_tokens}
                      onChange={(e) =>
                        setEditShop({ ...editShop, max_daily_tokens: Number(e.target.value) })
                      }
                      className={`${INPUT_3D} tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-emerald-950 mb-1">
                      Shop Status
                    </label>
                    <select
                      value={editShop.status}
                      onChange={(e) =>
                        setEditShop({
                          ...editShop,
                          status: e.target.value as 'active' | 'inactive',
                        })
                      }
                      className={SELECT_3D}
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    required
                    value={editShop.address}
                    onChange={(e) => setEditShop({ ...editShop, address: e.target.value })}
                    className={INPUT_3D}
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                  <button
                    type="button"
                    onClick={() => setEditShop(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs uppercase tracking-wider shadow-md hover:brightness-105"
                  >
                    Review Changes
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-2">
                  <div className="font-bold text-amber-950">Confirm Updates for {editShop.shop_code}:</div>
                  <div>• Name: <span className="font-bold">{editShop.name}</span></div>
                  <div>• Daily Cap: <span className="font-bold">{editShop.max_daily_tokens} tokens/day</span></div>
                  <div>• Status: <span className="font-bold uppercase">{editShop.status}</span></div>
                  <div>• Address: <span className="font-bold">{editShop.address}</span></div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                  <button
                    type="button"
                    disabled={isSubmittingEdit}
                    onClick={() => setEditConfirmStep(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200"
                  >
                    Back to Edit
                  </button>
                  <button
                    type="button"
                    disabled={isSubmittingEdit}
                    onClick={handleUpdateShop}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0e3427] text-amber-300 font-black text-xs uppercase tracking-wider hover:bg-[#144736] shadow-md disabled:opacity-50"
                  >
                    {isSubmittingEdit ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Confirm & Save Changes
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
          MODAL 4: ASSIGN SHOP OWNER MODAL
      ========================================================================= */}
      {assignShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-lg rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] overflow-hidden">
            <div className="p-5 bg-gradient-to-r from-[#0c261d] to-[#12382b] text-[#fffdf5] flex items-center justify-between border-b border-amber-400/30">
              <div className="flex items-center gap-3">
                <UserCog className="w-5 h-5 text-amber-400" />
                <h3 className="font-display font-black text-lg text-amber-300">
                  Assign Owner · {assignShop.shop_code}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignShop(null)}
                className="p-1.5 rounded-lg text-emerald-200 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {assignError && (
              <div className="m-5 p-3 rounded-xl bg-red-100 text-red-900 text-xs font-bold border border-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{assignError}</span>
              </div>
            )}

            <form onSubmit={handleSaveAssignOwner} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-950/5 border border-emerald-900/10 text-xs">
                <span className="text-slate-500 block">Current Assignment</span>
                <span className="font-bold text-emerald-950 text-sm">
                  {assignShop.owner_name
                    ? `${assignShop.owner_name} (${assignShop.owner_email})`
                    : 'Unassigned'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400 cursor-pointer bg-white">
                  <input
                    type="radio"
                    name="assignMode"
                    value="existing"
                    checked={assignMode === 'existing'}
                    onChange={() => setAssignMode('existing')}
                    className="accent-amber-500"
                  />
                  <span>Select Existing Owner</span>
                </label>

                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400 cursor-pointer bg-white">
                  <input
                    type="radio"
                    name="assignMode"
                    value="new"
                    checked={assignMode === 'new'}
                    onChange={() => setAssignMode('new')}
                    className="accent-amber-500"
                  />
                  <span>Create New Owner</span>
                </label>

                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400 cursor-pointer bg-white">
                  <input
                    type="radio"
                    name="assignMode"
                    value="unassign"
                    checked={assignMode === 'unassign'}
                    onChange={() => setAssignMode('unassign')}
                    className="accent-amber-500"
                  />
                  <span>Unassign Current Owner</span>
                </label>
              </div>

              {assignMode === 'existing' && (
                <div>
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Select Dealer
                  </label>
                  <select
                    value={assignOwnerUserId}
                    onChange={(e) =>
                      setAssignOwnerUserId(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className={SELECT_3D}
                  >
                    <option value="">-- Choose registered dealer --</option>
                    {registeredOwners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.full_name} ({o.email}) {o.shop_code ? `· Already in ${o.shop_code}` : '· Available'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {assignMode === 'new' && (
                <div className="space-y-3 p-3.5 rounded-xl bg-amber-50 border border-amber-300">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={assignOwnerName}
                    onChange={(e) => setAssignOwnerName(e.target.value)}
                    className={INPUT_3D}
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address"
                    value={assignOwnerEmail}
                    onChange={(e) => setAssignOwnerEmail(e.target.value)}
                    className={INPUT_3D}
                  />
                  <input
                    type="tel"
                    placeholder="Phone Number"
                    value={assignOwnerPhone}
                    onChange={(e) => setAssignOwnerPhone(e.target.value)}
                    className={INPUT_3D}
                  />
                  <input
                    type="password"
                    placeholder="Password (minimum 6 chars)"
                    value={assignOwnerPassword}
                    onChange={(e) => setAssignOwnerPassword(e.target.value)}
                    className={INPUT_3D}
                  />
                </div>
              )}

              {assignMode === 'unassign' && (
                <div className="p-3 rounded-xl bg-amber-100 text-xs font-semibold text-amber-900">
                  Warning: The current dealer will be dissociated from {assignShop.shop_code}.
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-emerald-900/10">
                <button
                  type="button"
                  onClick={() => setAssignShop(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAssign}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] font-black text-xs uppercase tracking-wider shadow-md hover:brightness-105 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingAssign ? 'Updating...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 5: CONFIRM TOGGLE STATUS MODAL
      ========================================================================= */}
      {statusConfirmShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-amber-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-400/25 border border-amber-400 flex items-center justify-center text-amber-800">
                <Power className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-black text-lg text-[#071b14]">
                  Update Shop Operational Status
                </h3>
                <span className="font-mono text-xs font-bold text-slate-500">
                  {statusConfirmShop.shop_code}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-700">
              Are you sure you want to change the status of{' '}
              <strong>{statusConfirmShop.name}</strong> from{' '}
              <span className="font-bold uppercase text-emerald-800">
                {statusConfirmShop.status}
              </span>{' '}
              to{' '}
              <span className="font-bold uppercase text-amber-700">
                {statusConfirmShop.status === 'inactive' ? 'Active' : 'Inactive'}
              </span>
              ?
            </p>

            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 font-medium">
              {statusConfirmShop.status === 'active'
                ? 'When inactive, beneficiaries cannot book tokens or claim monthly ration entitlements at this shop.'
                : 'Activating will resume token bookings and live ration disbursements immediately.'}
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-emerald-900/10">
              <button
                type="button"
                disabled={isTogglingStatus}
                onClick={() => setStatusConfirmShop(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isTogglingStatus}
                onClick={handleToggleStatus}
                className="px-5 py-2.5 rounded-xl bg-[#0e3427] text-amber-300 font-black text-xs uppercase tracking-wider hover:bg-[#144736] shadow-md disabled:opacity-50"
              >
                {isTogglingStatus ? 'Updating Status...' : 'Confirm Status Change'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 6: DELETE CONFIRMATION MODAL
      ========================================================================= */}
      {deleteConfirmShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-[#fbfdfa] text-[#071b14] border-2 border-red-400 shadow-[0_25px_60px_rgba(0,0,0,0.6)] p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-red-100 border border-red-300 flex items-center justify-center text-red-700">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-black text-lg text-red-950">
                  Delete Fair Price Shop
                </h3>
                <span className="font-mono text-xs font-bold text-slate-500">
                  {deleteConfirmShop.shop_code}
                </span>
              </div>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-red-100 text-red-900 text-xs font-bold border border-red-300">
                {deleteError}
              </div>
            )}

            <p className="text-sm text-slate-700">
              Are you sure you want to delete <strong>{deleteConfirmShop.name}</strong>?
              This action cannot be undone if the shop has no linked beneficiaries or stock logs.
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-emerald-900/10">
              <button
                type="button"
                disabled={isDeletingShop}
                onClick={() => setDeleteConfirmShop(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingShop}
                onClick={handleDeleteShop}
                className="px-5 py-2.5 rounded-xl bg-red-700 text-white font-black text-xs uppercase tracking-wider hover:bg-red-800 shadow-md disabled:opacity-50"
              >
                {isDeletingShop ? 'Deleting...' : 'Delete Shop'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SUBCOMPONENT: 3D COMMODITY CARD
// ---------------------------------------------------------------------------
function CommodityCard({
  title,
  image,
  allocated,
  distributed,
  remaining,
}: {
  title: string;
  image: string;
  allocated: number;
  distributed: number;
  remaining: number;
}) {
  const pct = allocated > 0 ? Math.min(100, Math.round((distributed / allocated) * 100)) : 0;

  return (
    <div className="p-4 rounded-2xl bg-white border border-amber-300/80 shadow-sm space-y-3 hover:shadow-md transition">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl overflow-hidden border border-amber-400 shrink-0 bg-emerald-950">
          <ResilientImage
            src={image}
            alt={title}
            className="w-full h-full object-cover"
            fallbackTitle={title}
          />
        </div>
        <div>
          <h5 className="font-display font-extrabold text-sm text-[#071b14]">{title}</h5>
          <span className="text-[11px] text-slate-500 font-bold">KG (Kilograms)</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-emerald-900/10 text-xs">
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">Allocated</span>
          <span className="font-bold font-mono text-[#071b14] tabular-nums">{allocated}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">Distributed</span>
          <span className="font-bold font-mono text-emerald-800 tabular-nums">{distributed}</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 uppercase block">Remaining</span>
          <span className="font-bold font-mono text-amber-700 tabular-nums">{remaining}</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
        <div
          className="bg-gradient-to-r from-amber-400 to-emerald-600 h-full rounded-full transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="text-[10px] text-slate-500 font-bold text-right">
        {pct}% distributed
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// SUBCOMPONENT: COMMODITY ROW FOR QUICK STOCK
// ---------------------------------------------------------------------------
function CommodityRow({
  name,
  alloc,
  dist,
  rem,
  img,
}: {
  name: string;
  alloc: number;
  dist: number;
  rem: number;
  img: string;
}) {
  return (
    <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-amber-200 text-xs shadow-xs">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg overflow-hidden border border-amber-300 shrink-0 bg-emerald-950">
          <ResilientImage
            src={img}
            alt={name}
            className="w-full h-full object-cover"
            fallbackTitle={name}
          />
        </div>
        <span className="font-bold text-[#071b14]">{name}</span>
      </div>

      <div className="flex items-center gap-4 text-right font-mono">
        <div>
          <span className="text-[10px] text-slate-400 block">Alloc</span>
          <span className="font-bold text-slate-700">{alloc}kg</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block">Dist</span>
          <span className="font-bold text-emerald-700">{dist}kg</span>
        </div>
        <div>
          <span className="text-[10px] text-slate-400 block">Rem</span>
          <span className="font-black text-amber-700">{rem}kg</span>
        </div>
      </div>
    </div>
  );
}
