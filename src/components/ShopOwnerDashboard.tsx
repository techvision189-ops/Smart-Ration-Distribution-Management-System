import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  FileWarning,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Search,
  Send,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  TrendingUp,
  UserCheck,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type { AuthUser, GovConnectionStatus } from '../types';
import { getCurrentMonthIST, getCycleMonthsIST } from '../utils/dateIST';
import { GovStatusBanner } from './GovStatusBanner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';

const RICE_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';
const WHEAT_IMG = '/src/assets/images/commodity_wheat_1796812992599.jpg';
const JOWAR_IMG = '/src/assets/images/commodity_jowar_1796812990349.jpg';
const SHOP_HERO_IMG = '/src/assets/images/fair_price_shop_1796812991482.jpg';

type ShopTab =
  | 'overview'
  | 'receiveStock'
  | 'distribute'
  | 'queue'
  | 'history'
  | 'reports'
  | 'officialNotices'
  | 'corrections'
  | 'feedback';

interface ShopOwnerDashboardProps {
  token: string;
  user: AuthUser;
  onLogout: () => void;
}

interface ShopDashboardData {
  month: string;
  currentMonth?: string;
  today: string;
  availableMonths?: string[];
  govConnection: GovConnectionStatus;
  shop: {
    id: number;
    shop_code: string;
    name: string;
    district_name: string;
    taluk_name?: string;
    village_name: string;
    pincode?: string;
    address: string;
    max_daily_tokens: number;
  };
  stock: {
    month_year: string;
    is_gov_submitted: number;
    orig_allocated_rice_kg: number;
    orig_allocated_wheat_kg: number;
    orig_allocated_jowar_kg: number;
    orig_allocated_ragi_kg: number;
    orig_allocated_sugar_kg: number;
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
    submitted_by_name: string | null;
    submitted_at: string | null;
    updated_at: string | null;
  };
  shopEntry: {
    id: number;
    month_year: string;
    orig_rice_kg: number;
    orig_wheat_kg: number;
    orig_jowar_kg: number;
    orig_ragi_kg: number;
    orig_sugar_kg: number;
    rice_kg: number;
    wheat_kg: number;
    jowar_kg: number;
    ragi_kg: number;
    sugar_kg: number;
    remarks: string;
    submitted_by_name: string;
    submitted_at: string;
  } | null;
  correctionRequests: Array<{
    id: number;
    target_type: 'gov_allocation' | 'shop_stock_entry';
    month_year: string;
    orig_rice_kg: number;
    orig_wheat_kg: number;
    orig_jowar_kg: number;
    orig_ragi_kg: number;
    orig_sugar_kg: number;
    req_rice_kg: number;
    req_wheat_kg: number;
    req_jowar_kg: number;
    req_ragi_kg: number;
    req_sugar_kg: number;
    reason: string;
    requested_by_name: string;
    requested_by_role: string;
    requested_at: string;
    status: 'Pending Authority Review' | 'Approved' | 'Rejected';
    reviewed_by_authority: string;
    review_notes: string;
    reviewed_at: string | null;
  }>;
  beneficiaries: Array<{
    id: number;
    ration_card_no: string;
    card_type: 'AAY' | 'BPL' | 'APL';
    family_members: number;
    monthly_rice_kg: number;
    monthly_wheat_kg: number;
    monthly_jowar_kg: number;
    monthly_ragi_kg: number;
    monthly_sugar_kg: number;
    status: 'active' | 'suspended';
    full_name: string;
    phone: string;
    email?: string;
    distribution_id: number | null;
    distribution_status: 'Received' | 'Not Received' | null;
    issued_rice_kg: number | null;
    issued_wheat_kg: number | null;
    issued_jowar_kg: number | null;
    issued_ragi_kg: number | null;
    issued_sugar_kg: number | null;
    distribution_remarks: string | null;
    distributed_at: string | null;
  }>;
  queue: Array<{
    id: number;
    token_number: number;
    queue_date: string;
    status: 'Waiting' | 'Serving' | 'Completed' | 'Skipped';
    beneficiary_id: number;
    ration_card_no: string;
    card_type: string;
    full_name: string;
  }>;
  schedules: Array<{
    id: number;
    distribution_date: string;
    time_slot: string;
    start_time?: string;
    end_time?: string;
    status: string;
    notes: string;
    announcement?: string;
  }>;
  timeSlots: Array<{
    id: number;
    schedule_id: number;
    month_year: string;
    distribution_date: string;
    start_time: string;
    end_time: string;
    slot_label: string;
    max_tokens: number;
    booked_count: number;
    completed_count: number;
    cancelled_count: number;
    remaining_slots: number;
    status: 'Open' | 'Full' | 'Closed';
  }>;
  tokenBookings: Array<{
    id: number;
    token_code: string;
    token_number: number;
    slot_id: number;
    month_year: string;
    booking_date: string;
    distribution_date: string;
    slot_label: string;
    status: 'Booked' | 'Waiting' | 'Your Turn' | 'Completed' | 'Cancelled';
    ration_card_no: string;
    card_type: string;
    full_name: string;
    phone: string;
  }>;
  queueStatus: {
    current_serving_token: string;
    is_crowded: number;
    crowd_message: string;
    avg_service_mins: number;
    updated_at: string;
  };
  monthlyReport: {
    month: string;
    total_registered_customers: number;
    received_count: number;
    not_received_count: number;
    completed_tokens: number;
    pending_tokens: number;
    cancelled_tokens: number;
    distributed_rice_kg: number;
    distributed_wheat_kg: number;
    distributed_jowar_kg: number;
    distributed_ragi_kg: number;
    distributed_sugar_kg: number;
    customerRows: Array<{
      id: number;
      ration_card_no: string;
      card_type: string;
      full_name: string;
      phone: string;
      delivery_status: 'Received' | 'Not Received';
      rice_kg: number;
      wheat_kg: number;
      jowar_kg: number;
      ragi_kg: number;
      sugar_kg: number;
      token_code: string | null;
      token_status: string | null;
    }>;
  };
  recentDistributions: Array<{
    id: number;
    month_year: string;
    rice_kg: number;
    wheat_kg: number;
    jowar_kg: number;
    ragi_kg: number;
    sugar_kg: number;
    status: string;
    remarks: string;
    distributed_at: string;
    beneficiary_name: string;
    ration_card_no: string;
    card_type?: string;
  }>;
  stockHistory: Array<{
    id: number;
    month_year: string;
    action_type: 'Allocated' | 'Adjusted' | 'Issued' | 'Shop Verified' | 'Correction Approved';
    rice_delta_kg: number;
    wheat_delta_kg: number;
    jowar_delta_kg: number;
    ragi_delta_kg: number;
    sugar_delta_kg: number;
    rice_balance_kg: number;
    wheat_balance_kg: number;
    jowar_balance_kg: number;
    ragi_balance_kg: number;
    sugar_balance_kg: number;
    actor_name: string;
    actor_role: string;
    notes: string;
    created_at: string;
  }>;
  officialForwards: Array<{
    admin_forward_id: number;
    official_record_id: number;
    version_number: number;
    month_year: string;
    gov_source_ref: string;
    gov_source_name: string;
    admin_forwarded_at: string;
    admin_forwarded_by: string;
    distribution_date: string;
    start_time: string;
    end_time: string;
    rice_kg: number;
    wheat_kg: number;
    jowar_kg: number;
    ragi_kg: number;
    sugar_kg: number;
    announcement: string;
    verification_status: 'Verified' | 'Demonstration';
    retrieved_at: string;
    district_name: string;
    taluk_name: string;
    village_name: string;
    shop_code: string;
    shop_name: string;
    shop_forward_id: number | null;
    shop_forwarded_at: string | null;
    shop_forwarded_by: string | null;
    recipient_count: number;
    read_count: number;
  }>;
  customerDeliveries: Array<{
    id: number;
    delivered_at: string;
    official_record_id: number;
    month_year: string;
    version_number: number;
    gov_source_ref: string;
    customer_name: string;
    ration_card_no: string;
    card_type: string;
    is_read: number;
    notification_title: string;
  }>;
  shopNotifications: Array<{
    id: number;
    notif_type: string;
    title: string;
    message: string;
    is_read: number;
    created_at: string;
    official_record_id?: number | null;
  }>;
  customerFeedback?: Array<{
    id: number;
    feedback_type: 'Feedback' | 'Complaint';
    rating: number;
    service_rating: number;
    queue_rating: number;
    category: string;
    subject: string;
    message: string;
    status: 'Open' | 'In Review' | 'Resolved';
    admin_response: string;
    created_at: string;
    customer_name: string;
    ration_card_no: string;
    card_type: string;
  }>;
  ratingStats?: {
    total_reviews: number;
    avg_rating: number;
    avg_service_rating: number;
    avg_queue_rating: number;
  };
}

export function ShopOwnerDashboard({ token, user, onLogout }: ShopOwnerDashboardProps) {
  const { tr } = useLanguage();
  const [tab, setTab] = useState<ShopTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [month, setMonth] = useState(() => getCurrentMonthIST());
  const [data, setData] = useState<ShopDashboardData | null>(null);
  const [search, setSearch] = useState('');
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  // Immutable Shop Stock Verification Entry form
  const [entryRice, setEntryRice] = useState(0);
  const [entryWheat, setEntryWheat] = useState(0);
  const [entryJowar, setEntryJowar] = useState(0);
  const [entryRagi, setEntryRagi] = useState(0);
  const [entrySugar, setEntrySugar] = useState(0);
  const [entryRemarks, setEntryRemarks] = useState('');

  // Stock Correction Request form
  const [corrForm, setCorrForm] = useState<{
    targetType: 'gov_allocation' | 'shop_stock_entry';
    rice: number;
    wheat: number;
    jowar: number;
    ragi: number;
    sugar: number;
    reason: string;
  } | null>(null);

  // Smart Token slot & queue crowd state
  const [slotCaps, setSlotCaps] = useState<Record<number, number>>({});
  const [tokenFilter, setTokenFilter] = useState<string>('All');
  const [tokenSearch, setTokenSearch] = useState<string>('');
  const [crowdToggle, setCrowdToggle] = useState(false);
  const [crowdMsg, setCrowdMsg] = useState('');
  const [avgMins, setAvgMins] = useState(6);

  // Distribution drawer
  const [selectedBenId, setSelectedBenId] = useState<number | null>(null);
  const [distRice, setDistRice] = useState(0);
  const [distWheat, setDistWheat] = useState(0);
  const [distJowar, setDistJowar] = useState(0);
  const [distRagi, setDistRagi] = useState(0);
  const [distSugar, setDistSugar] = useState(0);
  const [distRemarks, setDistRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reports sub-view
  const [reportScope, setReportScope] = useState<'monthly' | 'daily' | 'stock'>('monthly');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiFetch<ShopDashboardData>(`/api/shop/dashboard?month=${encodeURIComponent(month)}`, {
        token,
      });
      setData(res);
      setCrowdToggle(res.queueStatus.is_crowded === 1);
      setCrowdMsg(res.queueStatus.crowd_message || '');
      setAvgMins(res.queueStatus.avg_service_mins || 6);
      if (res.stock.is_gov_submitted && !res.shopEntry) {
        setEntryRice(res.stock.allocated_rice_kg);
        setEntryWheat(res.stock.allocated_wheat_kg);
        setEntryJowar(res.stock.allocated_jowar_kg);
        setEntryRagi(res.stock.allocated_ragi_kg);
        setEntrySugar(res.stock.allocated_sugar_kg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load shop data.');
    }
  }, [token, month]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const remaining = useMemo(() => {
    if (!data) return { rice: 0, wheat: 0, jowar: 0, ragi: 0, sugar: 0 };
    return {
      rice: Math.max(0, data.stock.allocated_rice_kg - data.stock.distributed_rice_kg),
      wheat: Math.max(0, data.stock.allocated_wheat_kg - data.stock.distributed_wheat_kg),
      jowar: Math.max(0, data.stock.allocated_jowar_kg - data.stock.distributed_jowar_kg),
      ragi: Math.max(0, data.stock.allocated_ragi_kg - data.stock.distributed_ragi_kg),
      sugar: Math.max(0, data.stock.allocated_sugar_kg - data.stock.distributed_sugar_kg),
    };
  }, [data]);

  const commodityCards = useMemo(() => {
    if (!data) return [];
    return [
      {
        key: 'Rice',
        title: 'Rice (Akki)',
        allocated: data.stock.allocated_rice_kg,
        distributed: data.stock.distributed_rice_kg,
        available: remaining.rice,
        verified: data.shopEntry?.rice_kg ?? null,
        img: RICE_IMG,
      },
      {
        key: 'Wheat',
        title: 'Wheat (Godhi)',
        allocated: data.stock.allocated_wheat_kg,
        distributed: data.stock.distributed_wheat_kg,
        available: remaining.wheat,
        verified: data.shopEntry?.wheat_kg ?? null,
        img: WHEAT_IMG,
      },
      {
        key: 'Jowar',
        title: 'Jowar (Jola)',
        allocated: data.stock.allocated_jowar_kg,
        distributed: data.stock.distributed_jowar_kg,
        available: remaining.jowar,
        verified: data.shopEntry?.jowar_kg ?? null,
        img: JOWAR_IMG,
      },
      {
        key: 'Ragi',
        title: 'Ragi (Millet)',
        allocated: data.stock.allocated_ragi_kg,
        distributed: data.stock.distributed_ragi_kg,
        available: remaining.ragi,
        verified: data.shopEntry?.ragi_kg ?? null,
        img: null as string | null,
      },
      {
        key: 'Sugar',
        title: 'Sugar (Sakkare)',
        allocated: data.stock.allocated_sugar_kg,
        distributed: data.stock.distributed_sugar_kg,
        available: remaining.sugar,
        verified: data.shopEntry?.sugar_kg ?? null,
        img: null as string | null,
      },
    ];
  }, [data, remaining]);

  const filteredBeneficiaries = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.beneficiaries;
    return data.beneficiaries.filter(
      (b) =>
        b.full_name.toLowerCase().includes(q) ||
        b.ration_card_no.toLowerCase().includes(q) ||
        (b.phone || '').toLowerCase().includes(q)
    );
  }, [data, search]);

  const selectedBen = useMemo(() => {
    if (!data || selectedBenId === null) return null;
    return data.beneficiaries.find((b) => b.id === selectedBenId) || null;
  }, [data, selectedBenId]);

  const quotaExceeded = useMemo(() => {
    if (!selectedBen) return false;
    return (
      distRice < 0 ||
      distWheat < 0 ||
      distJowar < 0 ||
      distRagi < 0 ||
      distSugar < 0 ||
      distRice > selectedBen.monthly_rice_kg ||
      distWheat > selectedBen.monthly_wheat_kg ||
      distJowar > selectedBen.monthly_jowar_kg ||
      distRagi > selectedBen.monthly_ragi_kg ||
      distSugar > selectedBen.monthly_sugar_kg
    );
  }, [selectedBen, distRice, distWheat, distJowar, distRagi, distSugar]);

  const stockExceeded = useMemo(() => {
    if (!selectedBen) return false;
    const prevRice = selectedBen.distribution_status === 'Received' ? selectedBen.issued_rice_kg || 0 : 0;
    const prevWheat = selectedBen.distribution_status === 'Received' ? selectedBen.issued_wheat_kg || 0 : 0;
    const prevJowar = selectedBen.distribution_status === 'Received' ? selectedBen.issued_jowar_kg || 0 : 0;
    const prevRagi = selectedBen.distribution_status === 'Received' ? selectedBen.issued_ragi_kg || 0 : 0;
    const prevSugar = selectedBen.distribution_status === 'Received' ? selectedBen.issued_sugar_kg || 0 : 0;
    return (
      distRice - prevRice > remaining.rice ||
      distWheat - prevWheat > remaining.wheat ||
      distJowar - prevJowar > remaining.jowar ||
      distRagi - prevRagi > remaining.ragi ||
      distSugar - prevSugar > remaining.sugar
    );
  }, [selectedBen, distRice, distWheat, distJowar, distRagi, distSugar, remaining]);

  const filteredTokens = useMemo(() => {
    if (!data) return [];
    const q = tokenSearch.trim().toLowerCase();
    return data.tokenBookings.filter((bk) => {
      const matchesStatus = tokenFilter === 'All' || bk.status === tokenFilter;
      const matchesSearch =
        !q ||
        bk.token_code.toLowerCase().includes(q) ||
        bk.full_name.toLowerCase().includes(q) ||
        bk.ration_card_no.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data, tokenFilter, tokenSearch]);

  const dailyReportSummary = useMemo(() => {
    if (!data) {
      return {
        date: '',
        distributions: [],
        rice: 0,
        wheat: 0,
        jowar: 0,
        ragi: 0,
        sugar: 0,
        tokensForToday: 0,
        completedTokensToday: 0,
      };
    }
    const todayPrefix = data.today;
    const todaysDistributions = data.recentDistributions.filter((d) =>
      (d.distributed_at || '').startsWith(todayPrefix)
    );
    const todaysTokens = data.tokenBookings.filter((tb) => tb.distribution_date === todayPrefix);
    return {
      date: todayPrefix,
      distributions: todaysDistributions,
      rice: todaysDistributions.reduce((acc, r) => acc + (r.status === 'Received' ? r.rice_kg || 0 : 0), 0),
      wheat: todaysDistributions.reduce((acc, r) => acc + (r.status === 'Received' ? r.wheat_kg || 0 : 0), 0),
      jowar: todaysDistributions.reduce((acc, r) => acc + (r.status === 'Received' ? r.jowar_kg || 0 : 0), 0),
      ragi: todaysDistributions.reduce((acc, r) => acc + (r.status === 'Received' ? r.ragi_kg || 0 : 0), 0),
      sugar: todaysDistributions.reduce((acc, r) => acc + (r.status === 'Received' ? r.sugar_kg || 0 : 0), 0),
      tokensForToday: todaysTokens.length,
      completedTokensToday: todaysTokens.filter((t) => t.status === 'Completed').length,
    };
  }, [data]);

  function openDistributePanel(ben: ShopDashboardData['beneficiaries'][number]) {
    setSelectedBenId(ben.id);
    if (ben.distribution_status === 'Received') {
      setDistRice(ben.issued_rice_kg ?? ben.monthly_rice_kg);
      setDistWheat(ben.issued_wheat_kg ?? ben.monthly_wheat_kg);
      setDistJowar(ben.issued_jowar_kg ?? ben.monthly_jowar_kg);
      setDistRagi(ben.issued_ragi_kg ?? ben.monthly_ragi_kg);
      setDistSugar(ben.issued_sugar_kg ?? ben.monthly_sugar_kg);
      setDistRemarks(ben.distribution_remarks || '');
    } else {
      setDistRice(ben.monthly_rice_kg);
      setDistWheat(ben.monthly_wheat_kg);
      setDistJowar(ben.monthly_jowar_kg);
      setDistRagi(ben.monthly_ragi_kg);
      setDistSugar(ben.monthly_sugar_kg);
      setDistRemarks('');
    }
    setError('');
  }

  async function handleSubmitShopStockEntry(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBanner('');
    setSubmitting(true);
    try {
      await apiFetch('/api/shop/stock-entry', {
        method: 'POST',
        token,
        body: {
          monthYear: month,
          riceKg: entryRice,
          wheatKg: entryWheat,
          jowarKg: entryJowar,
          ragiKg: entryRagi,
          sugarKg: entrySugar,
          remarks: entryRemarks,
        },
      });
      setEntryRemarks('');
      setBanner(`Shop stock entry for ${month} saved and permanently locked as read-only.`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit shop stock entry.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitCorrectionRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!corrForm) return;
    setError('');
    setBanner('');
    setSubmitting(true);
    try {
      await apiFetch('/api/shop/stock-corrections', {
        method: 'POST',
        token,
        body: {
          targetType: corrForm.targetType,
          monthYear: month,
          reqRiceKg: corrForm.rice,
          reqWheatKg: corrForm.wheat,
          reqJowarKg: corrForm.jowar,
          reqRagiKg: corrForm.ragi,
          reqSugarKg: corrForm.sugar,
          reason: corrForm.reason,
        },
      });
      setCorrForm(null);
      setBanner('Stock Correction Request submitted for Authorized Government Authority review.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit correction request.');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitDistribution(status: 'Received' | 'Not Received') {
    if (!selectedBen) return;
    if (status === 'Received' && (quotaExceeded || stockExceeded)) {
      setError('Cannot proceed: requested quantities exceed eligible allocation or available shop stock.');
      return;
    }
    setError('');
    setBanner('');
    setSubmitting(true);
    try {
      await apiFetch('/api/shop/distribute', {
        method: 'POST',
        token,
        body: {
          beneficiaryId: selectedBen.id,
          monthYear: month,
          status,
          riceKg: status === 'Received' ? distRice : 0,
          wheatKg: status === 'Received' ? distWheat : 0,
          jowarKg: status === 'Received' ? distJowar : 0,
          ragiKg: status === 'Received' ? distRagi : 0,
          sugarKg: status === 'Received' ? distSugar : 0,
          remarks: distRemarks,
        },
      });
      setSelectedBenId(null);
      setBanner(
        status === 'Received'
          ? `Distribution confirmed: Ration issued to ${selectedBen.full_name} (${selectedBen.ration_card_no}) and shop stock updated.`
          : `${selectedBen.full_name} marked Not Received for ${month}.`
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Distribution failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function updateQueueStatus(tokenId: number, status: 'Waiting' | 'Serving' | 'Completed' | 'Skipped') {
    setError('');
    try {
      await apiFetch(`/api/shop/queue/${tokenId}`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update queue token.');
    }
  }

  async function handleForwardToCustomers(adminForwardId: number) {
    setError('');
    setBanner('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{ shopForwardId: number; recipientCount: number }>('/api/shop/official-forward', {
        method: 'POST',
        token,
        body: { adminForwardId },
      });
      setBanner(
        `Unmodified official ration details forwarded to ${res.recipientCount} mapped customer(s) at your shop.`
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to forward official details to customers.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMarkShopNotificationsRead() {
    try {
      await apiFetch('/api/shop/notifications/read', { method: 'PATCH', token });
      await loadDashboard();
    } catch {
      // ignore non-fatal read error
    }
  }

  async function handleUpdateSlot(slotId: number, status?: 'Open' | 'Closed') {
    setError('');
    try {
      const maxTokens = slotCaps[slotId];
      await apiFetch(`/api/shop/slots/${slotId}`, {
        method: 'PATCH',
        token,
        body: { maxTokens, status },
      });
      setBanner('Time slot capacity / status updated.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update slot.');
    }
  }

  async function handleUpdateTokenBooking(
    bookingId: number,
    status: 'Booked' | 'Waiting' | 'Your Turn' | 'Completed' | 'Cancelled'
  ) {
    setError('');
    try {
      await apiFetch(`/api/shop/tokens/${bookingId}`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      setBanner(`Token booking updated to "${status}".`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update token booking.');
    }
  }

  async function handleSaveCrowdAlert(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/shop/queue-announcement', {
        method: 'POST',
        token,
        body: {
          isCrowded: crowdToggle,
          crowdMessage: crowdMsg,
          avgServiceMins: avgMins,
          broadcast: true,
        },
      });
      setBanner('Queue crowd condition & notification broadcasted to shop customers.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to broadcast queue announcement.');
    }
  }

  function exportShopReportCsv() {
    if (!data) return;
    const headers = [
      'Month',
      'Card No',
      'Name',
      'Type',
      'Phone',
      'Delivery Status',
      'Token',
      'Rice kg',
      'Wheat kg',
      'Jowar kg',
      'Ragi kg',
      'Sugar kg',
    ];
    const lines = [
      headers.join(','),
      ...data.monthlyReport.customerRows.map((r) =>
        [
          data.monthlyReport.month,
          r.ration_card_no,
          `"${r.full_name.replace(/"/g, '""')}"`,
          r.card_type,
          r.phone,
          r.delivery_status,
          r.token_code || '',
          r.rice_kg,
          r.wheat_kg,
          r.jowar_kg,
          r.ragi_kg,
          r.sugar_kg,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data.shop.shop_code}-report-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const pendingShopForwardsCount = useMemo(
    () => (data ? data.officialForwards.filter((f) => !f.shop_forward_id).length : 0),
    [data]
  );

  const unreadShopNotificationsCount = useMemo(
    () => (data ? data.shopNotifications.filter((n) => n.is_read === 0).length : 0),
    [data]
  );

  const navItems: Array<{
    id: ShopTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: tr('tabAssignedStock'), icon: LayoutDashboard },
    { id: 'receiveStock', label: 'Receive Monthly Stock', icon: Package },
    { id: 'distribute', label: tr('tabDistribute'), icon: ClipboardCheck },
    { id: 'queue', label: tr('tabShopScheduleQueue'), icon: Ticket },
    { id: 'history', label: 'Distribution History', icon: History },
    { id: 'reports', label: tr('tabMonthlyReport'), icon: BarChart3 },
    {
      id: 'officialNotices',
      label: tr('tabShopOfficialNotices'),
      icon: Send,
      badge: pendingShopForwardsCount + unreadShopNotificationsCount,
    },
    { id: 'corrections', label: tr('tabCorrections'), icon: FileWarning },
    { id: 'feedback', label: tr('tabFeedback'), icon: MessageSquare },
  ];

  const shopOverviewVoice = useMemo(() => {
    if (!data) return '';
    return `Welcome ${user.full_name} to ${data.shop.name}, Shop ID ${data.shop.shop_code}. Available balance for ${month}: Rice ${remaining.rice} kg, Wheat ${remaining.wheat} kg, Jowar ${remaining.jowar} kg, Ragi ${remaining.ragi} kg, and Sugar ${remaining.sugar} kg.`;
  }, [data, month, remaining, user.full_name]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071b14] via-[#0c261d] to-[#04100b] text-[#fffdf5] flex flex-col relative overflow-x-hidden">
      {/* Ambient 3D Lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 right-1/4 w-[520px] h-[520px] rounded-full bg-amber-500/10 blur-[140px]" />
        <div className="absolute bottom-0 left-1/4 w-[480px] h-[480px] rounded-full bg-emerald-500/10 blur-[140px]" />
      </div>

      {/* Golden Top Accent Bar */}
      <div className="relative z-30 h-1.5 w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_2px_12px_rgba(251,191,36,0.45)]" />

      <div className="relative z-10 flex-1 flex">
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* 3D Dark Forest Green Navigation Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-[275px] bg-gradient-to-b from-[#081d16] via-[#0c261d] to-[#061510] text-[#fffdf5] flex flex-col border-r border-amber-400/20 shadow-[12px_0_40px_rgba(0,0,0,0.45)] transform transition-transform duration-300 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Header */}
          <div className="p-5 border-b border-amber-400/20 flex items-center justify-between bg-[#061812]/60">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-[#071b14] flex items-center justify-center shadow-[0_6px_18px_rgba(251,191,36,0.35)] shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-[#fffdf5] text-sm tracking-tight truncate">
                  {tr('brandShort')}
                </p>
                <p className="text-[11px] font-semibold text-amber-300 mt-0.5 truncate">
                  {tr('shopOwnerConsole')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden text-amber-200/80 hover:text-white p-1.5 rounded-lg bg-white/5"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3D Shop Card Summary in Sidebar */}
          {data && (
            <div className="mx-3 mt-4 p-3.5 rounded-2xl bg-gradient-to-br from-[#143c2f] to-[#0b251d] border border-amber-400/30 shadow-[0_12px_25px_rgba(0,0,0,0.35)] space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-amber-300 tracking-wide">
                  {data.shop.shop_code}
                </span>
                <span className="font-mono text-[11px] text-emerald-200/80">ID #{data.shop.id}</span>
              </div>
              <p className="font-semibold text-[#fffdf5] truncate">{data.shop.name}</p>
              <p className="text-emerald-100/75 text-[11px] truncate">
                {data.shop.district_name} · {data.shop.taluk_name || '-'} · {data.shop.village_name}
              </p>
            </div>
          )}

          {/* Sidebar Nav Items */}
          <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto mt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 text-left ${
                    active
                      ? 'bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 text-[#071b14] shadow-[0_10px_24px_rgba(251,191,36,0.3)] translate-x-0.5'
                      : 'text-emerald-100/85 hover:bg-[#143a2e]/80 hover:text-amber-200 border border-transparent hover:border-amber-400/20'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#071b14]' : 'text-amber-300'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums ${
                        active ? 'bg-[#071b14] text-amber-300' : 'bg-amber-400 text-[#071b14]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Owner Identity & Logout */}
          <div className="p-4 border-t border-amber-400/20 bg-[#061711]/80 text-xs space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/35 flex items-center justify-center text-amber-300 font-bold shrink-0">
                {(user.full_name || 'S').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[#fffdf5] truncate">{user.full_name}</p>
                <p className="text-emerald-200/70 truncate text-[11px]">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#1a4939] to-[#13382b] hover:from-red-700 hover:to-red-800 border border-amber-400/30 hover:border-red-400/50 text-[#fffdf5] font-semibold transition-all duration-200 shadow-[0_8px_20px_rgba(0,0,0,0.35)]"
            >
              <LogOut className="w-3.5 h-3.5 text-amber-300" />
              <span>{tr('signOut')}</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* 3D Top Bar */}
          <header className="sticky top-0 z-20 bg-[#0a231b]/90 backdrop-blur-xl border-b border-amber-400/25 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_12px_30px_rgba(0,0,0,0.35)]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-xl border border-amber-400/30 bg-[#12372b] text-amber-300 hover:bg-[#1a4939]"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 hidden sm:block" />
                  <h1 className="font-display font-black tracking-wide text-base sm:text-xl text-[#fffdf5] truncate">
                    SHOP OWNER DASHBOARD
                  </h1>
                </div>
                <div className="text-[11px] sm:text-xs text-emerald-200/80 flex items-center gap-1.5">
                  <span>{data?.shop.shop_code || 'Fair Price Shop'}</span>
                  <span className="text-amber-400/70">/</span>
                  <span className="font-semibold text-amber-300">
                    {navItems.find((n) => n.id === tab)?.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
              {data && <SpeakButton text={shopOverviewVoice} compact />}
              <LanguageSwitcher authToken={token} dark />
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Select ration distribution month"
                className="px-3 py-1.5 text-xs font-mono font-bold border border-amber-400/35 rounded-xl bg-[#12372b] text-amber-200 focus:ring-2 focus:ring-amber-400"
              >
                {(data?.availableMonths || getCycleMonthsIST()).map((m) => (
                  <option key={m} value={m}>
                    {m}
                    {m === (data?.currentMonth || getCurrentMonthIST()) ? ' (Current)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6 animate-fade-in">
            {/* 3D WELCOME SECTION */}
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#12382b] via-[#0e2d22] to-[#081d16] border border-amber-400/35 p-5 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
              <div className="absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <p className="text-xs font-bold tracking-wider text-amber-300">
                    Welcome to Smart Ration Shop Management
                  </p>

                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
                    <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#fffdf5] tracking-tight">
                      {user.full_name}
                    </h2>
                    {data && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#fffdf5]/10 border border-amber-300/40 font-mono text-xs sm:text-sm font-bold text-amber-300">
                        <Store className="w-3.5 h-3.5 text-amber-300" />
                        {data.shop.shop_code} · Shop ID #{data.shop.id}
                      </span>
                    )}
                  </div>

                  {data && (
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-emerald-100/90">
                      <span className="font-semibold text-[#fffdf5]">{data.shop.name}</span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                        {data.shop.district_name} · {data.shop.taluk_name || '-'} · {data.shop.village_name}
                      </span>
                      <span className="text-emerald-200/80">{data.shop.address}</span>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-4 flex items-center gap-4 bg-[#071b14]/70 border border-amber-400/25 rounded-2xl p-3.5 shadow-inner backdrop-blur-md">
                  <div className="w-20 h-20 rounded-xl overflow-hidden border border-amber-300/35 shrink-0 shadow-lg">
                    <ResilientImage
                      src={SHOP_HERO_IMG}
                      alt="Fair Price Ration Shop"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs font-bold text-amber-300">Quick Operations</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('distribute')}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] text-xs font-extrabold shadow hover:brightness-105 transition"
                      >
                        Issue Ration
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('queue')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#fffdf5] text-xs font-semibold border border-amber-400/30 transition"
                      >
                        Tokens ({data?.tokenBookings.length ?? 0})
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {data && (
              <div className="rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.3)]">
                <GovStatusBanner govConnection={data.govConnection} />
              </div>
            )}

            {banner && (
              <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-400/40 text-xs sm:text-sm font-medium text-emerald-100 flex items-center gap-3 shadow-lg">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{banner}</span>
              </div>
            )}
            {error && (
              <div className="p-4 rounded-2xl bg-red-950/90 border border-red-400/40 text-xs sm:text-sm font-medium text-red-100 flex items-center gap-3 shadow-lg">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {data &&
              (pendingShopForwardsCount > 0 || unreadShopNotificationsCount > 0) &&
              tab !== 'officialNotices' && (
                <div className="bg-gradient-to-r from-amber-400/20 to-amber-500/10 border border-amber-400/45 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                  <div className="flex items-start gap-2.5 text-xs text-amber-100">
                    <Bell className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-[#fffdf5]">
                        Official Admin Dispatch Pending Customer Forwarding ({pendingShopForwardsCount} forward(s) ·{' '}
                        {unreadShopNotificationsCount} unread notice(s))
                      </p>
                      <p className="mt-0.5 text-amber-100/85">
                        Review unmodified official government quantities & timings forwarded by Admin and dispatch them
                        to mapped shop customers.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('officialNotices')}
                    className="px-4 py-2 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl hover:brightness-105 whitespace-nowrap shrink-0 shadow"
                  >
                    Open {tr('tabShopOfficialNotices')}
                  </button>
                </div>
              )}

            {!data && !error && (
              <div className="rounded-3xl bg-[#0e2d22]/80 border border-amber-400/25 p-12 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                <p className="text-sm font-semibold text-amber-200">Loading Fair Price Shop dashboard...</p>
              </div>
            )}

            {/* ==================== TAB: OVERVIEW ==================== */}
            {tab === 'overview' && data && (
              <div className="space-y-6">
                {/* SHOP INFORMATION + FULFILLMENT KPI 3D CARDS */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* SHOP INFORMATION CARD */}
                  <div className="lg:col-span-7 bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#f1efe2] text-[#071b14] border border-amber-300/70 rounded-3xl p-6 shadow-[0_22px_50px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-900/15">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0e3427] to-[#1b4d3e] text-amber-300 flex items-center justify-center shadow-lg">
                          <Store className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">
                            Shop Information
                          </p>
                          <h3 className="text-lg font-display font-extrabold text-[#071b14]">{data.shop.name}</h3>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-xl bg-[#0e3427] text-amber-300 font-mono text-xs font-bold shadow">
                        {data.shop.shop_code} · ID #{data.shop.id}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                        <p className="text-slate-500">Shop Owner</p>
                        <p className="font-bold text-[#071b14] mt-0.5 truncate">{user.full_name}</p>
                        <p className="text-slate-500 text-[11px] truncate">{user.email}</p>
                      </div>
                      <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm">
                        <p className="text-slate-500">District & Taluk</p>
                        <p className="font-bold text-[#071b14] mt-0.5">{data.shop.district_name}</p>
                        <p className="text-slate-600 text-[11px]">
                          Taluk: {data.shop.taluk_name || '-'} · {data.shop.village_name}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-white border border-emerald-900/10 shadow-sm col-span-2 sm:col-span-1">
                        <p className="text-slate-500">Daily Token Limit</p>
                        <p className="font-mono font-extrabold text-emerald-800 text-base mt-0.5 tabular-nums">
                          {data.shop.max_daily_tokens} / day
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#0e3427]/5 border border-emerald-900/15 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-emerald-900">Shop Address: </span>
                        <span className="text-slate-700">{data.shop.address}</span>
                      </div>
                      <span className="font-mono text-slate-600 shrink-0">Cycle: {month}</span>
                    </div>
                  </div>

                  {/* FULFILLMENT & QUICK ACTIONS 3D CARD */}
                  <div className="lg:col-span-5 bg-gradient-to-br from-[#143c2f] to-[#0b261d] border border-amber-400/35 rounded-3xl p-6 shadow-[0_22px_50px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                          Shop Operations Summary
                        </p>
                        <h3 className="font-display font-bold text-[#fffdf5] text-base">
                          Customer & Token Status ({month})
                        </h3>
                      </div>
                      <Users className="w-5 h-5 text-amber-300" />
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-2xl bg-[#071b14]/70 border border-amber-400/20">
                        <p className="text-emerald-200/75">Assigned Customers</p>
                        <p className="font-mono font-extrabold text-[#fffdf5] text-xl mt-0.5 tabular-nums">
                          {data.beneficiaries.length}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#071b14]/70 border border-amber-400/20">
                        <p className="text-emerald-200/75">Received ({month})</p>
                        <p className="font-mono font-extrabold text-emerald-300 text-xl mt-0.5 tabular-nums">
                          {data.beneficiaries.filter((b) => b.distribution_status === 'Received').length}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#071b14]/70 border border-amber-400/20">
                        <p className="text-emerald-200/75">Pending Customers</p>
                        <p className="font-mono font-extrabold text-amber-300 text-xl mt-0.5 tabular-nums">
                          {data.beneficiaries.filter((b) => b.distribution_status !== 'Received').length}
                        </p>
                      </div>
                      <div className="p-3 rounded-2xl bg-[#071b14]/70 border border-amber-400/20">
                        <p className="text-emerald-200/75">Active Smart Tokens</p>
                        <p className="font-mono font-extrabold text-amber-200 text-xl mt-0.5 tabular-nums">
                          {
                            data.tokenBookings.filter(
                              (t) => t.status === 'Booked' || t.status === 'Waiting' || t.status === 'Your Turn'
                            ).length
                          }
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setTab('distribute')}
                        className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] text-xs font-extrabold shadow hover:brightness-105 transition"
                      >
                        Distribution Desk
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('receiveStock')}
                        className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-amber-400/30 text-[#fffdf5] text-xs font-bold transition"
                      >
                        Receive Stock
                      </button>
                    </div>
                  </div>
                </div>

                {/* STOCK MANAGEMENT: 5 3D COMMODITY CARDS WITH PROGRESS INDICATORS */}
                <section className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">Stock Management</p>
                      <h3 className="text-xl font-display font-extrabold text-[#fffdf5]">
                        Rice, Wheat, Jowar, Ragi & Sugar Inventory ({month})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('reports')}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200"
                    >
                      <span>View Stock & Distribution Reports</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {commodityCards.map((c) => {
                      const pctRemaining =
                        c.allocated > 0 ? Math.min(100, Math.round((c.available / c.allocated) * 100)) : 0;
                      return (
                        <div
                          key={c.key}
                          className="group bg-gradient-to-br from-[#fffdf5] to-[#f2f5ed] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_18px_40px_rgba(0,0,0,0.4)] hover:-translate-y-1.5 hover:shadow-[0_24px_50px_rgba(251,191,36,0.28)] transition-all duration-300 flex flex-col"
                        >
                          {c.img ? (
                            <div className="h-28 overflow-hidden border-b border-emerald-900/10">
                              <ResilientImage
                                src={c.img}
                                alt={c.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            </div>
                          ) : (
                            <div className="h-28 bg-gradient-to-br from-[#143c2f] via-[#1b4d3e] to-[#0c261d] p-4 flex items-center justify-between border-b border-amber-400/30">
                              <Wheat className="w-8 h-8 text-amber-300" />
                              <div className="text-right">
                                <p className="text-[10px] text-amber-200 font-bold uppercase">Available</p>
                                <p className="font-mono font-black text-xl text-[#fffdf5] tabular-nums">
                                  {c.available} kg
                                </p>
                              </div>
                            </div>
                          )}

                          <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                            <div>
                              <h4 className="font-display font-extrabold text-[#071b14] text-sm">{c.title}</h4>
                              <div className="mt-2 space-y-1 text-xs">
                                <div className="flex justify-between">
                                  <span className="text-slate-600">Available</span>
                                  <span className="font-mono font-extrabold text-emerald-700 tabular-nums">
                                    {c.available} kg
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-600">Distributed</span>
                                  <span className="font-mono font-bold text-amber-700 tabular-nums">
                                    {c.distributed} kg
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-600">Allocated</span>
                                  <span className="font-mono font-semibold text-[#071b14] tabular-nums">
                                    {c.allocated} kg
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1 pt-2 border-t border-emerald-900/10">
                              <div className="flex justify-between text-[11px] font-mono text-slate-600">
                                <span>Stock Remaining</span>
                                <span className="font-bold text-[#071b14]">{pctRemaining}%</span>
                              </div>
                              <div className="h-2 rounded-full bg-emerald-950/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#0e3427] via-emerald-600 to-amber-500 transition-all duration-500"
                                  style={{ width: `${pctRemaining}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Read-Only Government Stock Comparison Table */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0e3427]/5">
                    <div>
                      <h2 className="font-display font-extrabold text-[#071b14] text-base">
                        Government Allocation vs Shop Stock Comparison ({month})
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {data.stock.is_gov_submitted
                          ? `Submitted by ${data.stock.submitted_by_name} on ${data.stock.submitted_at} · Permanently Read-Only`
                          : `No government stock allocation submitted for ${month} yet.`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-emerald-800 font-semibold">
                        <Lock className="w-3.5 h-3.5" />
                        No Edit / No Delete
                      </span>
                      {data.stock.is_gov_submitted === 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setCorrForm({
                              targetType: 'gov_allocation',
                              rice: data.stock.allocated_rice_kg,
                              wheat: data.stock.allocated_wheat_kg,
                              jowar: data.stock.allocated_jowar_kg,
                              ragi: data.stock.allocated_ragi_kg,
                              sugar: data.stock.allocated_sugar_kg,
                              reason: '',
                            });
                            setTab('corrections');
                          }}
                          className="px-3 py-1.5 text-xs font-bold text-[#071b14] bg-amber-300 rounded-xl hover:bg-amber-400 whitespace-nowrap shadow-sm"
                        >
                          Request Stock Correction
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Commodity</th>
                          <th className="py-3 px-4 text-right">Gov Allocated</th>
                          <th className="py-3 px-4 text-right">Shop Verified Receipt</th>
                          <th className="py-3 px-4 text-right">Distributed</th>
                          <th className="py-3 px-4 text-right">Available Balance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {commodityCards.map((row) => (
                          <tr key={row.key} className="hover:bg-amber-50/70 transition-colors">
                            <td className="py-3 px-4 font-bold text-[#071b14]">{row.title}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                              {row.allocated} kg
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {row.verified !== null ? `${row.verified} kg` : 'Pending Entry'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-amber-700">
                              {row.distributed} kg
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-extrabold text-emerald-700">
                              {row.available} kg
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Distributions Snapshot on Overview */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex items-center justify-between bg-[#0e3427]/5">
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">
                      Recent Distributions at This Shop
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('history')}
                      className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline"
                    >
                      Full History
                    </button>
                  </div>
                  <div className="divide-y divide-emerald-900/10 max-h-[300px] overflow-y-auto">
                    {data.recentDistributions.slice(0, 6).map((dist) => (
                      <div key={dist.id} className="px-5 py-3 flex items-center justify-between text-xs sm:text-sm">
                        <div>
                          <p className="font-bold text-[#071b14]">{dist.beneficiary_name}</p>
                          <p className="text-xs font-mono text-slate-600">
                            {dist.ration_card_no} · {dist.month_year} · {dist.distributed_at}
                          </p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-block text-xs font-bold ${
                              dist.status === 'Received' ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {dist.status}
                          </span>
                          <p className="text-xs font-mono text-slate-700 tabular-nums">
                            {dist.rice_kg}R · {dist.wheat_kg}W · {dist.jowar_kg}J · {dist.ragi_kg || 0}Rg ·{' '}
                            {dist.sugar_kg || 0}S kg
                          </p>
                        </div>
                      </div>
                    ))}
                    {data.recentDistributions.length === 0 && (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No distributions recorded yet for this shop.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: RECEIVE MONTHLY STOCK ==================== */}
            {tab === 'receiveStock' && data && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/35 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                        Receive Monthly Stock ({month})
                      </p>
                      <h2 className="text-xl font-display font-extrabold text-[#fffdf5] mt-0.5">
                        Monthly Government Allocation & Physical Stock Arrival
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-amber-200 px-3 py-1 rounded-xl bg-[#071b14] border border-amber-400/30">
                      {data.stock.is_gov_submitted ? 'Allocation Active' : 'Pending Allocation'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {commodityCards.map((c) => (
                      <div
                        key={c.key}
                        className="p-3.5 rounded-2xl bg-[#071b14]/75 border border-amber-400/25 space-y-1 text-xs"
                      >
                        <p className="text-emerald-200/80 font-semibold">{c.title}</p>
                        <p className="font-mono font-extrabold text-amber-300 text-lg tabular-nums">
                          {c.allocated} kg
                        </p>
                        <p className="text-[11px] text-emerald-100/75 font-mono">
                          Verified: {c.verified !== null ? `${c.verified} kg` : 'Not Logged'}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-emerald-100/85 bg-[#071b14]/60 border border-amber-400/20 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Allocation Source:{' '}
                      <strong className="text-[#fffdf5]">
                        {data.stock.submitted_by_name || 'Civil Supplies Department'}
                      </strong>
                    </span>
                    <span className="font-mono text-amber-200">
                      Arrived / Updated: {data.stock.submitted_at || data.stock.updated_at || 'Awaiting Dispatch'}
                    </span>
                  </div>
                </div>

                {data.shopEntry ? (
                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-base font-display font-extrabold text-[#071b14]">
                        <Lock className="w-4 h-4 text-emerald-700" />
                        <span>Shop Stock Receipt Verified & Locked ({month})</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Submitted by <span className="font-bold text-[#071b14]">{data.shopEntry.submitted_by_name}</span>{' '}
                        on <span className="font-mono">{data.shopEntry.submitted_at}</span>
                        {data.shopEntry.remarks ? ` · ${data.shopEntry.remarks}` : ''}
                      </p>
                      <p className="text-xs sm:text-sm font-mono font-bold text-emerald-900 tabular-nums pt-1">
                        {data.shopEntry.rice_kg}kg Rice · {data.shopEntry.wheat_kg}kg Wheat ·{' '}
                        {data.shopEntry.jowar_kg}kg Jowar · {data.shopEntry.ragi_kg}kg Ragi ·{' '}
                        {data.shopEntry.sugar_kg}kg Sugar
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCorrForm({
                          targetType: 'shop_stock_entry',
                          rice: data.shopEntry!.rice_kg,
                          wheat: data.shopEntry!.wheat_kg,
                          jowar: data.shopEntry!.jowar_kg,
                          ragi: data.shopEntry!.ragi_kg,
                          sugar: data.shopEntry!.sugar_kg,
                          reason: '',
                        });
                        setTab('corrections');
                      }}
                      className="px-4 py-2.5 text-xs font-extrabold text-[#071b14] bg-amber-300 rounded-xl hover:bg-amber-400 whitespace-nowrap shrink-0 shadow"
                    >
                      Request Stock Correction
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmitShopStockEntry}
                    className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.4)] space-y-4"
                  >
                    <div>
                      <h3 className="font-display font-extrabold text-[#071b14] text-base">
                        Verify & Record Physical Stock Arrival ({month})
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Confirm actual Rice, Wheat, Jowar, Ragi, and Sugar received at your shop. Once submitted, this
                        arrival receipt becomes permanently read-only and duplicates are blocked.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Rice (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={entryRice}
                          onChange={(e) => setEntryRice(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Wheat (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={entryWheat}
                          onChange={(e) => setEntryWheat(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Jowar (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={entryJowar}
                          onChange={(e) => setEntryJowar(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Ragi (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={entryRagi}
                          onChange={(e) => setEntryRagi(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Sugar (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={entrySugar}
                          onChange={(e) => setEntrySugar(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Arrival Remarks</label>
                        <input
                          type="text"
                          value={entryRemarks}
                          onChange={(e) => setEntryRemarks(e.target.value)}
                          placeholder="Truck / challan ref"
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 text-xs font-extrabold text-amber-300 bg-gradient-to-r from-[#0e3427] to-[#1b4d3e] rounded-xl hover:brightness-110 disabled:opacity-60 shadow-lg"
                    >
                      {submitting ? 'Submitting...' : 'Submit & Lock Shop Stock Receipt'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* ==================== TAB: CUSTOMER MANAGEMENT & RATION DISTRIBUTION ==================== */}
            {tab === 'distribute' && data && (
              <div className="space-y-6">
                {/* Live Shop Stock Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {commodityCards.map((c) => (
                    <div
                      key={c.key}
                      className="p-3.5 rounded-2xl bg-[#12382b] border border-amber-400/30 text-xs shadow-md"
                    >
                      <p className="text-emerald-200/80">{c.title} Stock</p>
                      <p className="font-mono font-extrabold text-amber-300 text-base mt-0.5 tabular-nums">
                        {c.available} kg avail
                      </p>
                    </div>
                  ))}
                </div>

                {/* Selected Beneficiary Verification & Distribution Desk */}
                {selectedBen && (
                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#faf4df] text-[#071b14] border-2 border-amber-400 rounded-3xl p-6 shadow-[0_24px_55px_rgba(0,0,0,0.5)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-emerald-900/15">
                      <div>
                        <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                          Verify Card & Record Ration Distribution
                        </p>
                        <h3 className="font-display font-extrabold text-[#071b14] text-lg">
                          {selectedBen.full_name} — {selectedBen.ration_card_no}
                        </h3>
                        <p className="text-xs font-mono text-slate-700 mt-0.5">
                          Category: {selectedBen.card_type} · {selectedBen.family_members} Members · Max Eligible Quota:{' '}
                          {selectedBen.monthly_rice_kg}R · {selectedBen.monthly_wheat_kg}W ·{' '}
                          {selectedBen.monthly_jowar_kg}J · {selectedBen.monthly_ragi_kg}Rg ·{' '}
                          {selectedBen.monthly_sugar_kg}S kg
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedBenId(null)}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-bold text-slate-800"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">
                          Rice (Max {selectedBen.monthly_rice_kg} kg)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedBen.monthly_rice_kg}
                          step={0.5}
                          value={distRice}
                          onChange={(e) => setDistRice(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">
                          Wheat (Max {selectedBen.monthly_wheat_kg} kg)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedBen.monthly_wheat_kg}
                          step={0.5}
                          value={distWheat}
                          onChange={(e) => setDistWheat(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">
                          Jowar (Max {selectedBen.monthly_jowar_kg} kg)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedBen.monthly_jowar_kg}
                          step={0.5}
                          value={distJowar}
                          onChange={(e) => setDistJowar(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">
                          Ragi (Max {selectedBen.monthly_ragi_kg} kg)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedBen.monthly_ragi_kg}
                          step={0.5}
                          value={distRagi}
                          onChange={(e) => setDistRagi(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">
                          Sugar (Max {selectedBen.monthly_sugar_kg} kg)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={selectedBen.monthly_sugar_kg}
                          step={0.5}
                          value={distSugar}
                          onChange={(e) => setDistSugar(Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#071b14] mb-1">Remarks</label>
                        <input
                          type="text"
                          value={distRemarks}
                          onChange={(e) => setDistRemarks(e.target.value)}
                          placeholder="Optional note"
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white"
                        />
                      </div>
                    </div>

                    {quotaExceeded && (
                      <div className="p-3 rounded-2xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
                        Eligibility Guard: Entered quantity exceeds this customer&apos;s monthly eligible card allocation.
                      </div>
                    )}

                    {stockExceeded && (
                      <div className="p-3 rounded-2xl bg-red-50 border border-red-300 text-xs font-bold text-red-800">
                        Stock Guard Warning: Requested quantity exceeds available shop balance (Available:{' '}
                        {remaining.rice}R, {remaining.wheat}W, {remaining.jowar}J, {remaining.ragi}Rg, {remaining.sugar}S kg).
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={submitting || stockExceeded || quotaExceeded}
                        onClick={() => submitDistribution('Received')}
                        className="px-5 py-2.5 text-xs font-extrabold text-amber-300 bg-gradient-to-r from-[#0e3427] to-[#1b4d3e] rounded-xl hover:brightness-110 disabled:opacity-50 shadow-md transition"
                      >
                        {submitting ? 'Recording...' : 'Confirm & Mark Received'}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => submitDistribution('Not Received')}
                        className="px-4 py-2.5 text-xs font-bold text-red-900 bg-red-100 border border-red-300 rounded-xl hover:bg-red-200 disabled:opacity-50 transition"
                      >
                        Mark Not Received
                      </button>
                    </div>
                  </div>
                )}

                {/* Registered Shop Customers Table */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0e3427]/5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Customer Management & Ration Distribution
                      </p>
                      <h3 className="font-display font-extrabold text-[#071b14] text-base">
                        Registered Customers Assigned to {data.shop.shop_code} ({filteredBeneficiaries.length})
                      </h3>
                    </div>
                    <div className="relative w-full sm:w-80">
                      <Search className="w-4 h-4 text-emerald-700 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by ration card number or name..."
                        className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-emerald-900/20 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Customer Details</th>
                          <th className="py-3 px-4">Ration Card · Category</th>
                          <th className="py-3 px-4 text-right">Eligible Monthly Quota (R/W/J/Rg/S)</th>
                          <th className="py-3 px-4">Status ({month})</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {filteredBeneficiaries.map((b) => (
                          <tr key={b.id} className="hover:bg-amber-50/70 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">{b.full_name}</div>
                              <div className="text-xs text-slate-600">
                                {b.phone} · {b.family_members} members
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-mono text-xs font-bold text-[#071b14]">{b.ration_card_no}</div>
                              <div className="text-xs text-emerald-800 font-semibold">
                                {b.card_type} · {b.status}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold">
                              {b.monthly_rice_kg} / {b.monthly_wheat_kg} / {b.monthly_jowar_kg} / {b.monthly_ragi_kg} /{' '}
                              {b.monthly_sugar_kg} kg
                            </td>
                            <td className="py-3 px-4">
                              {b.distribution_status === 'Received' ? (
                                <span className="text-xs font-bold text-emerald-700">
                                  Received ({b.issued_rice_kg}R · {b.issued_wheat_kg}W · {b.issued_jowar_kg}J ·{' '}
                                  {b.issued_ragi_kg || 0}Rg · {b.issued_sugar_kg || 0}S)
                                </span>
                              ) : b.distribution_status === 'Not Received' ? (
                                <span className="text-xs font-bold text-red-700">Not Received</span>
                              ) : (
                                <span className="text-xs font-bold text-amber-700">Pending</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openDistributePanel(b)}
                                className={`px-3.5 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap shadow-sm transition ${
                                  b.distribution_status === 'Received'
                                    ? 'text-[#071b14] bg-amber-200 hover:bg-amber-300'
                                    : 'text-amber-300 bg-[#0e3427] hover:brightness-110'
                                }`}
                              >
                                {b.distribution_status === 'Received' ? 'Update Delivery' : 'Verify & Distribute'}
                              </button>
                            </td>
                          </tr>
                        ))}
                        {filteredBeneficiaries.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                              No matching customers found for your ration shop.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: TOKEN MANAGEMENT & LIVE QUEUE ==================== */}
            {tab === 'queue' && data && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Read-Only Official Schedule */}
                  <div className="lg:col-span-7 bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-5 space-y-4 shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-extrabold text-[#071b14] flex items-center gap-2 text-base">
                          <Lock className="w-4 h-4 text-emerald-800" />
                          <span>Official Distribution Schedule (Read-Only)</span>
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">{tr('officialScheduleReadOnlyNotice')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('officialNotices')}
                        className="px-3 py-1.5 text-xs font-bold text-amber-300 bg-[#0e3427] rounded-xl hover:brightness-110 whitespace-nowrap"
                      >
                        Open {tr('tabShopOfficialNotices')}
                      </button>
                    </div>
                    <div className="divide-y divide-emerald-900/10 border border-emerald-900/15 rounded-2xl max-h-[220px] overflow-y-auto bg-white">
                      {data.schedules.map((sc) => (
                        <div key={sc.id} className="p-3.5 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#071b14]">{sc.distribution_date}</span>
                            <span className="font-bold text-emerald-700">{sc.status}</span>
                          </div>
                          <p className="font-mono text-slate-700">
                            {sc.start_time && sc.end_time ? `${sc.start_time}–${sc.end_time}` : sc.time_slot}
                          </p>
                          {sc.announcement && <p className="text-slate-700">{sc.announcement}</p>}
                          {sc.notes && <p className="text-slate-500">{sc.notes}</p>}
                        </div>
                      ))}
                      {data.schedules.length === 0 && (
                        <div className="p-4 text-center text-xs text-slate-500">
                          No official distribution schedule synced for this shop yet.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Crowd Advisory Form */}
                  <form
                    onSubmit={handleSaveCrowdAlert}
                    className="lg:col-span-5 bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/35 rounded-3xl p-5 space-y-4 shadow-[0_20px_45px_rgba(0,0,0,0.4)]"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-[#fffdf5] flex items-center gap-2 text-sm">
                        <Bell className="w-4 h-4 text-amber-300" />
                        <span>Crowd Condition & Queue Alert</span>
                      </h3>
                      <span className="font-mono text-xs text-amber-300">
                        Serving: {data.queueStatus.current_serving_token || 'None'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-2xl bg-[#071b14]/75 border border-amber-400/25">
                      <label htmlFor="crowd-toggle" className="text-xs font-bold text-[#fffdf5]">
                        Mark Shop Currently Crowded
                      </label>
                      <input
                        id="crowd-toggle"
                        type="checkbox"
                        checked={crowdToggle}
                        onChange={(e) => setCrowdToggle(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-amber-200 mb-1">Broadcast Message</label>
                        <input
                          type="text"
                          value={crowdMsg}
                          onChange={(e) => setCrowdMsg(e.target.value)}
                          placeholder="Please follow your token timing..."
                          className="w-full px-3 py-2 text-xs border border-amber-400/30 rounded-xl bg-[#071b14] text-[#fffdf5]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-amber-200 mb-1">Avg Mins / Token</label>
                        <input
                          type="number"
                          min={2}
                          max={30}
                          value={avgMins}
                          onChange={(e) => setAvgMins(Number(e.target.value))}
                          className="w-full px-3 py-2 text-xs border border-amber-400/30 rounded-xl bg-[#071b14] text-[#fffdf5] tabular-nums"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl hover:brightness-105 shadow"
                    >
                      Update Crowd Status & Notify Customers
                    </button>
                  </form>
                </div>

                {/* Available Collection Slots & Capacities */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">
                      Available Collection Slots & Capacities ({data.timeSlots.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Date & Slot</th>
                          <th className="py-3 px-4 text-right">Booked</th>
                          <th className="py-3 px-4 text-right">Completed</th>
                          <th className="py-3 px-4 text-right">Remaining</th>
                          <th className="py-3 px-4 text-right">Max Tokens</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {data.timeSlots.map((sl) => (
                          <tr key={sl.id} className="hover:bg-amber-50/70">
                            <td className="py-3 px-4">
                              <span className="font-mono text-xs font-bold text-[#071b14]">{sl.distribution_date}</span>
                              <span className="ml-2 text-xs text-slate-600">{sl.slot_label}</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">{sl.booked_count}</td>
                            <td className="py-3 px-4 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums">
                              {sl.completed_count}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs font-bold tabular-nums">
                              {sl.remaining_slots}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <input
                                type="number"
                                min={Math.max(1, sl.booked_count)}
                                max={300}
                                value={slotCaps[sl.id] ?? sl.max_tokens}
                                onChange={(e) => setSlotCaps({ ...slotCaps, [sl.id]: Number(e.target.value) })}
                                className="w-20 px-2 py-1 text-xs font-mono border border-emerald-900/20 rounded-lg text-right tabular-nums bg-white"
                              />
                            </td>
                            <td className="py-3 px-4 text-xs font-bold">
                              <span className={sl.status === 'Open' ? 'text-emerald-700' : 'text-red-700'}>
                                {sl.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right space-x-2">
                              <button
                                type="button"
                                onClick={() => handleUpdateSlot(sl.id)}
                                className="px-2.5 py-1 text-xs font-bold bg-[#0e3427] text-amber-300 hover:brightness-110 rounded-lg"
                              >
                                Save Cap
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateSlot(sl.id, sl.status === 'Closed' ? 'Open' : 'Closed')}
                                className="px-2.5 py-1 text-xs font-bold bg-amber-200 text-[#071b14] hover:bg-amber-300 rounded-lg"
                              >
                                {sl.status === 'Closed' ? 'Re-Open' : 'Close'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Smart Token Bookings Desk */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex flex-wrap items-center justify-between gap-3 bg-[#0e3427]/5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Token Management
                      </p>
                      <h3 className="font-display font-extrabold text-[#071b14] text-base">
                        Customer Booking Tokens ({filteredTokens.length})
                      </h3>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-emerald-800 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          value={tokenSearch}
                          onChange={(e) => setTokenSearch(e.target.value)}
                          placeholder="Verify token or card..."
                          className="pl-8 pr-3 py-1.5 text-xs border border-emerald-900/20 rounded-xl bg-white"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1 p-1 bg-emerald-950/10 rounded-xl">
                        {['All', 'Booked', 'Waiting', 'Your Turn', 'Completed', 'Cancelled'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setTokenFilter(st)}
                            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                              tokenFilter === st ? 'bg-[#0e3427] text-amber-300 shadow-sm' : 'text-slate-700'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="divide-y divide-emerald-900/10">
                    {filteredTokens.map((bk) => (
                      <div key={bk.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="px-3 py-1.5 rounded-xl bg-[#0e3427] text-amber-300 font-mono text-xs font-extrabold tabular-nums shadow-sm">
                            {bk.token_code}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-[#071b14]">{bk.full_name}</p>
                            <p className="text-xs font-mono text-slate-600">
                              {bk.ration_card_no} · {bk.card_type} · {bk.distribution_date} ({bk.slot_label})
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-xs font-bold mr-2 ${
                              bk.status === 'Your Turn'
                                ? 'text-amber-700'
                                : bk.status === 'Completed'
                                  ? 'text-emerald-700'
                                  : bk.status === 'Cancelled'
                                    ? 'text-red-700'
                                    : 'text-slate-700'
                            }`}
                          >
                            {bk.status}
                          </span>
                          {(bk.status === 'Booked' || bk.status === 'Waiting') && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleUpdateTokenBooking(bk.id, 'Your Turn')}
                                className="px-3 py-1.5 text-xs font-bold text-[#071b14] bg-amber-300 rounded-xl hover:bg-amber-400"
                              >
                                Call Turn
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateTokenBooking(bk.id, 'Cancelled')}
                                className="px-3 py-1.5 text-xs font-bold text-red-800 bg-red-100 border border-red-200 rounded-xl hover:bg-red-200"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          {bk.status === 'Your Turn' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateTokenBooking(bk.id, 'Completed')}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800"
                            >
                              Mark Completed
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {filteredTokens.length === 0 && (
                      <div className="p-8 text-center text-sm text-slate-500">No matching token bookings found.</div>
                    )}
                  </div>
                </div>

                {/* Today's Walk-in Counter Queue (if any walk-in queue tokens exist) */}
                {data.queue.length > 0 && (
                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                    <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                      <h3 className="font-display font-extrabold text-[#071b14] text-base">
                        Today&apos;s Walk-In Queue Tokens ({data.today})
                      </h3>
                    </div>
                    <div className="divide-y divide-emerald-900/10">
                      {data.queue.map((q) => (
                        <div key={q.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="font-mono font-bold text-[#071b14]">Token #{q.token_number}</span> ·{' '}
                            <span className="font-semibold">{q.full_name}</span> ({q.ration_card_no} · {q.card_type})
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-emerald-800">{q.status}</span>
                            {q.status === 'Waiting' && (
                              <button
                                type="button"
                                onClick={() => updateQueueStatus(q.id, 'Serving')}
                                className="px-2.5 py-1 rounded-lg bg-amber-300 text-[#071b14] font-bold"
                              >
                                Call
                              </button>
                            )}
                            {q.status === 'Serving' && (
                              <button
                                type="button"
                                onClick={() => updateQueueStatus(q.id, 'Completed')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold"
                              >
                                Complete
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB: DISTRIBUTION HISTORY ==================== */}
            {tab === 'history' && data && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                      Distribution History
                    </p>
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">
                      Previous Customer Ration Distributions ({data.recentDistributions.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Customer & Ration Card</th>
                          <th className="py-3 px-4">Distribution Date & Cycle</th>
                          <th className="py-3 px-4 text-right">Distributed Items & Quantities</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {data.recentDistributions.map((dist) => (
                          <tr key={dist.id} className="hover:bg-amber-50/70">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">{dist.beneficiary_name}</div>
                              <div className="font-mono text-xs text-slate-600">{dist.ration_card_no}</div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700">
                              <div className="font-bold text-[#071b14]">{dist.distributed_at || '—'}</div>
                              <div>Cycle: {dist.month_year}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-semibold">
                              {dist.rice_kg}kg Rice · {dist.wheat_kg}kg Wheat · {dist.jowar_kg}kg Jowar ·{' '}
                              {dist.ragi_kg || 0}kg Ragi · {dist.sugar_kg || 0}kg Sugar
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  dist.status === 'Received'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {dist.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">{dist.remarks || '—'}</td>
                          </tr>
                        ))}
                        {data.recentDistributions.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                              No distribution records found yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Immutable Shop Stock Ledger */}
                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex items-center justify-between bg-[#0e3427]/5">
                    <h3 className="font-display font-extrabold text-[#071b14] text-base">
                      Immutable Shop Stock Audit Ledger
                    </h3>
                    <span className="text-xs text-slate-600">Append-only ledger · No edit or delete</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Action · Cycle</th>
                          <th className="py-3 px-4">Actor & Notes</th>
                          <th className="py-3 px-4 text-right">Delta (R/W/J/Rg/S)</th>
                          <th className="py-3 px-4 text-right">Balance Snapshot</th>
                          <th className="py-3 px-4">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {data.stockHistory.map((h) => (
                          <tr key={h.id} className="hover:bg-amber-50/70">
                            <td className="py-2.5 px-4">
                              <span
                                className={`text-xs font-bold ${
                                  h.action_type === 'Issued' ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                              >
                                {h.action_type}
                              </span>
                              <span className="ml-2 font-mono text-xs text-slate-500">{h.month_year}</span>
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700">
                              <div className="font-bold text-[#071b14]">{h.actor_name}</div>
                              <div className="text-slate-600">{h.notes}</div>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                              {h.rice_delta_kg >= 0 ? `+${h.rice_delta_kg}` : h.rice_delta_kg} /{' '}
                              {h.wheat_delta_kg >= 0 ? `+${h.wheat_delta_kg}` : h.wheat_delta_kg} /{' '}
                              {h.jowar_delta_kg >= 0 ? `+${h.jowar_delta_kg}` : h.jowar_delta_kg} /{' '}
                              {h.ragi_delta_kg >= 0 ? `+${h.ragi_delta_kg}` : h.ragi_delta_kg} /{' '}
                              {h.sugar_delta_kg >= 0 ? `+${h.sugar_delta_kg}` : h.sugar_delta_kg} kg
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-[#071b14] font-bold">
                              {h.rice_balance_kg}R · {h.wheat_balance_kg}W · {h.jowar_balance_kg}J ·{' '}
                              {h.ragi_balance_kg}Rg · {h.sugar_balance_kg}S
                            </td>
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{h.created_at}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: REPORTS (DAILY, MONTHLY & AVAILABLE STOCK) ==================== */}
            {tab === 'reports' && data && (
              <div className="space-y-6">
                <div className="bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/35 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div>
                    <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">Reports Center</p>
                    <h3 className="font-display font-extrabold text-[#fffdf5] text-lg">
                      {tr('reportTitle')} — {data.shop.shop_code} ({month})
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-3 p-1 bg-[#071b14] rounded-xl w-fit border border-amber-400/25">
                      {(
                        [
                          { id: 'monthly', label: 'Monthly Distribution Report' },
                          { id: 'daily', label: `Daily Report (${data.today})` },
                          { id: 'stock', label: 'Available Stock Report' },
                        ] as const
                      ).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setReportScope(sc.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                            reportScope === sc.id
                              ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14]'
                              : 'text-emerald-100/80 hover:text-white'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={exportShopReportCsv}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl hover:brightness-105 whitespace-nowrap shadow"
                  >
                    <Download className="w-4 h-4" />
                    Export Monthly CSV
                  </button>
                </div>

                {reportScope === 'daily' && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                      {[
                        { label: 'Today Date', val: dailyReportSummary.date },
                        { label: 'Transactions Today', val: dailyReportSummary.distributions.length },
                        { label: 'Tokens Today', val: dailyReportSummary.tokensForToday },
                        { label: 'Rice Issued (kg)', val: dailyReportSummary.rice },
                        { label: 'Wheat Issued (kg)', val: dailyReportSummary.wheat },
                        { label: 'Jowar Issued (kg)', val: dailyReportSummary.jowar },
                        { label: 'Ragi + Sugar (kg)', val: `${dailyReportSummary.ragi} / ${dailyReportSummary.sugar}` },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-2xl p-4 shadow-lg"
                        >
                          <p className="text-[11px] text-slate-600">{kpi.label}</p>
                          <p className="text-lg font-mono font-extrabold text-[#071b14] mt-1 tabular-nums">{kpi.val}</p>
                        </div>
                      ))}
                    </div>

                    <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                      <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                        <h4 className="font-display font-extrabold text-[#071b14]">
                          Daily Distribution Log ({dailyReportSummary.date})
                        </h4>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase">
                              <th className="py-3 px-4">Beneficiary</th>
                              <th className="py-3 px-4">Card No</th>
                              <th className="py-3 px-4">Timestamp</th>
                              <th className="py-3 px-4 text-right">Quantities (R/W/J/Rg/S)</th>
                              <th className="py-3 px-4">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-900/10">
                            {dailyReportSummary.distributions.map((d) => (
                              <tr key={d.id}>
                                <td className="py-3 px-4 font-bold">{d.beneficiary_name}</td>
                                <td className="py-3 px-4 font-mono">{d.ration_card_no}</td>
                                <td className="py-3 px-4 font-mono text-xs">{d.distributed_at}</td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums">
                                  {d.rice_kg} / {d.wheat_kg} / {d.jowar_kg} / {d.ragi_kg || 0} / {d.sugar_kg || 0} kg
                                </td>
                                <td className="py-3 px-4 font-bold text-emerald-700">{d.status}</td>
                              </tr>
                            ))}
                            {dailyReportSummary.distributions.length === 0 && (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-slate-500">
                                  No distributions recorded for {dailyReportSummary.date} yet.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {reportScope === 'stock' && (
                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                    <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                      <h4 className="font-display font-extrabold text-[#071b14]">
                        Available Stock Report — {data.shop.shop_code} ({month})
                      </h4>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase">
                            <th className="py-3 px-4">Commodity</th>
                            <th className="py-3 px-4 text-right">Monthly Allocation</th>
                            <th className="py-3 px-4 text-right">Distributed</th>
                            <th className="py-3 px-4 text-right">Available Balance</th>
                            <th className="py-3 px-4 text-right">Remaining %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-900/10">
                          {commodityCards.map((c) => {
                            const pct = c.allocated > 0 ? Math.round((c.available / c.allocated) * 100) : 0;
                            return (
                              <tr key={c.key} className="hover:bg-amber-50/60">
                                <td className="py-3 px-4 font-bold">{c.title}</td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums">{c.allocated} kg</td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 font-semibold">
                                  {c.distributed} kg
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-extrabold">
                                  {c.available} kg
                                </td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">{pct}%</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {reportScope === 'monthly' && (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                      {[
                        {
                          label: tr('totalRegisteredCustomers'),
                          val: data.monthlyReport.total_registered_customers,
                          tone: 'text-[#071b14]',
                        },
                        {
                          label: tr('receivedCustomers'),
                          val: data.monthlyReport.received_count,
                          tone: 'text-emerald-700',
                        },
                        {
                          label: tr('notReceivedCustomers'),
                          val: data.monthlyReport.not_received_count,
                          tone: 'text-red-700',
                        },
                        {
                          label: tr('completedTokensLabel'),
                          val: data.monthlyReport.completed_tokens,
                          tone: 'text-emerald-700',
                        },
                        {
                          label: tr('waitingQueueLabel'),
                          val: data.monthlyReport.pending_tokens,
                          tone: 'text-amber-700',
                        },
                        {
                          label: tr('cancelledTokensLabel'),
                          val: data.monthlyReport.cancelled_tokens,
                          tone: 'text-slate-600',
                        },
                      ].map((card) => (
                        <div
                          key={card.label}
                          className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] border border-amber-300/70 rounded-2xl p-4 shadow-lg"
                        >
                          <p className="text-xs text-slate-600">{card.label}</p>
                          <p className={`text-2xl font-display font-extrabold mt-1 tabular-nums ${card.tone}`}>
                            {card.val}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-5 space-y-4 shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                        <h4 className="font-display font-extrabold text-[#071b14]">
                          Customer Delivery Status Breakdown ({month})
                        </h4>
                        {(() => {
                          const total = Math.max(1, data.monthlyReport.total_registered_customers);
                          const recPct = Math.round((data.monthlyReport.received_count / total) * 100);
                          const notRecPct = 100 - recPct;
                          return (
                            <div className="space-y-3">
                              <div className="w-full h-5 rounded-xl overflow-hidden bg-slate-200 flex">
                                <div
                                  className="bg-emerald-600 h-full transition-all"
                                  style={{ width: `${recPct}%` }}
                                  title={`Received: ${recPct}%`}
                                />
                                <div
                                  className="bg-red-600 h-full transition-all"
                                  style={{ width: `${notRecPct}%` }}
                                  title={`Not Received / Pending: ${notRecPct}%`}
                                />
                              </div>
                              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                                <span className="text-emerald-700 font-bold">
                                  Received: {data.monthlyReport.received_count} ({recPct}%)
                                </span>
                                <span className="text-red-700 font-bold">
                                  Not Received: {data.monthlyReport.not_received_count} ({notRecPct}%)
                                </span>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="bg-gradient-to-br from-[#12382b] to-[#0a231b] border border-amber-400/35 rounded-3xl p-5 space-y-3 shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                        <h4 className="font-display font-bold text-[#fffdf5]">Total Distributed Quantity (kg)</h4>
                        {[
                          {
                            name: 'Rice',
                            val: data.monthlyReport.distributed_rice_kg,
                            max: data.stock.allocated_rice_kg || 1,
                          },
                          {
                            name: 'Wheat',
                            val: data.monthlyReport.distributed_wheat_kg,
                            max: data.stock.allocated_wheat_kg || 1,
                          },
                          {
                            name: 'Jowar',
                            val: data.monthlyReport.distributed_jowar_kg,
                            max: data.stock.allocated_jowar_kg || 1,
                          },
                          {
                            name: 'Ragi',
                            val: data.monthlyReport.distributed_ragi_kg,
                            max: data.stock.allocated_ragi_kg || 1,
                          },
                          {
                            name: 'Sugar',
                            val: data.monthlyReport.distributed_sugar_kg,
                            max: data.stock.allocated_sugar_kg || 1,
                          },
                        ].map((c) => {
                          const pct = Math.min(100, Math.round((c.val / Math.max(1, c.max)) * 100));
                          return (
                            <div key={c.name} className="space-y-1">
                              <div className="flex justify-between text-xs font-mono tabular-nums">
                                <span className="font-sans font-semibold text-[#fffdf5]">{c.name}</span>
                                <span className="text-amber-300 font-bold">{c.val} kg</span>
                              </div>
                              <div className="w-full h-2.5 bg-[#071b14] rounded-full overflow-hidden border border-amber-400/20">
                                <div
                                  className="h-full bg-gradient-to-r from-amber-400 to-emerald-400"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                      <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                        <h4 className="font-display font-extrabold text-[#071b14]">
                          Beneficiary Received / Not Received Status ({month})
                        </h4>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs sm:text-sm">
                          <thead>
                            <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                              <th className="py-3 px-4">Beneficiary</th>
                              <th className="py-3 px-4">Ration Card</th>
                              <th className="py-3 px-4">Smart Token</th>
                              <th className="py-3 px-4">Delivery Status</th>
                              <th className="py-3 px-4 text-right">Issued (R/W/J/Rg/S kg)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-emerald-900/10">
                            {data.monthlyReport.customerRows.map((row) => (
                              <tr key={row.id} className="hover:bg-amber-50/70">
                                <td className="py-3 px-4 font-bold text-[#071b14]">{row.full_name}</td>
                                <td className="py-3 px-4 font-mono text-xs text-slate-700">
                                  {row.ration_card_no} ({row.card_type})
                                </td>
                                <td className="py-3 px-4 font-mono text-xs text-slate-700">
                                  {row.token_code ? `${row.token_code} (${row.token_status})` : 'No token'}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`text-xs font-bold ${
                                      row.delivery_status === 'Received' ? 'text-emerald-700' : 'text-red-700'
                                    }`}
                                  >
                                    {row.delivery_status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                                  {row.rice_kg} / {row.wheat_kg} / {row.jowar_kg} / {row.ragi_kg} / {row.sugar_kg}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ==================== TAB: OFFICIAL NOTICES & FORWARDING ==================== */}
            {tab === 'officialNotices' && data && (
              <div className="space-y-6">
                <div className="bg-[#12382b] text-[#fffdf5] border border-amber-400/35 rounded-3xl p-4 flex items-start gap-3 shadow-lg">
                  <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-[#fffdf5]">
                      Read-Only Official Dispatch Chain (Gov API → Admin → Shop Owner → Customer)
                    </p>
                    <p className="text-emerald-100/80 mt-0.5">{tr('officialScheduleReadOnlyNotice')}</p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 flex items-center justify-between gap-2 bg-[#0e3427]/5">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-800" />
                      <h3 className="font-display font-extrabold text-[#071b14]">
                        Admin Dispatch Notifications ({data.shopNotifications.length})
                      </h3>
                    </div>
                    {unreadShopNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkShopNotificationsRead}
                        className="text-xs font-bold text-emerald-800 hover:text-emerald-950 underline"
                      >
                        {tr('markAllRead')} ({unreadShopNotificationsCount})
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-emerald-900/10 max-h-[260px] overflow-y-auto">
                    {data.shopNotifications.map((n) => (
                      <div key={n.id} className={`px-5 py-3.5 ${n.is_read === 0 ? 'bg-amber-50/70' : ''}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#071b14]">{n.title}</span>
                          <span className="text-[11px] font-mono text-slate-500">{n.created_at}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1">{n.message}</p>
                      </div>
                    ))}
                    {data.shopNotifications.length === 0 && (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No dispatch notifications received from Admin yet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <h3 className="font-display font-extrabold text-[#071b14]">
                      Official Distribution Records Forwarded by Admin ({data.officialForwards.length})
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Forward unmodified official schedules, timings, and shop allocations directly to mapped active
                      customers.
                    </p>
                  </div>
                  <div className="divide-y divide-emerald-900/10">
                    {data.officialForwards.map((fwd) => (
                      <div key={fwd.admin_forward_id} className="p-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#071b14]">
                                {fwd.month_year} · v{fwd.version_number}
                              </span>
                              <span className="font-mono text-slate-700">{fwd.gov_source_ref}</span>
                              <span
                                className={`font-bold ${
                                  fwd.verification_status === 'Verified' ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {fwd.verification_status === 'Verified' ? 'Verified Gov Feed' : 'Demonstration Baseline'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              {fwd.district_name} · {fwd.taluk_name} · {fwd.village_name} · {fwd.shop_code}
                            </p>
                          </div>

                          <div className="shrink-0">
                            {!fwd.shop_forward_id ? (
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleForwardToCustomers(fwd.admin_forward_id)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-amber-300 bg-[#0e3427] rounded-xl hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
                              >
                                <Send className="w-3.5 h-3.5" />
                                {tr('forwardToCustomersBtn')}
                              </button>
                            ) : (
                              <div className="text-right text-xs">
                                <p className="font-bold text-emerald-700">
                                  Forwarded to {fwd.recipient_count} customer(s) ({fwd.read_count} read)
                                </p>
                                <p className="font-mono text-[11px] text-slate-500">{fwd.shop_forwarded_at}</p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-white border border-emerald-900/10 rounded-2xl p-3">
                          <div>
                            <p className="text-slate-500">Official Date & Timing</p>
                            <p className="font-mono font-bold text-[#071b14] mt-0.5">
                              {fwd.distribution_date} · {fwd.start_time}–{fwd.end_time}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Shop Quantities (R / W / J / Rg / S)</p>
                            <p className="font-mono font-bold text-[#071b14] mt-0.5 tabular-nums">
                              {fwd.rice_kg} / {fwd.wheat_kg} / {fwd.jowar_kg} / {fwd.ragi_kg} / {fwd.sugar_kg} kg
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Admin Dispatch</p>
                            <p className="text-slate-700 mt-0.5">
                              {fwd.admin_forwarded_by} · <span className="font-mono">{fwd.admin_forwarded_at}</span>
                            </p>
                          </div>
                        </div>

                        {fwd.announcement && (
                          <p className="text-xs text-slate-700">
                            <span className="font-bold text-[#071b14]">Official Announcement:</span> {fwd.announcement}
                          </p>
                        )}
                      </div>
                    ))}
                    {data.officialForwards.length === 0 && (
                      <div className="p-8 text-center text-sm text-slate-500">
                        No official distribution records have been forwarded by Admin to this shop yet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <h3 className="font-display font-extrabold text-[#071b14]">
                      Customer Delivery & Read Tracking ({data.customerDeliveries.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="bg-[#0e3427] text-amber-200 text-[11px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Customer & {tr('maskedCardLabel')}</th>
                          <th className="py-3 px-4">Official Ref · Version</th>
                          <th className="py-3 px-4">Delivered At</th>
                          <th className="py-3 px-4">{tr('deliveryStatusLabel')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {data.customerDeliveries.map((cd) => (
                          <tr key={cd.id} className="hover:bg-amber-50/70">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">{cd.customer_name}</div>
                              <div className="text-xs font-mono text-slate-500">
                                {cd.ration_card_no} · {cd.card_type}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700">
                              {cd.month_year} · v{cd.version_number} ({cd.gov_source_ref})
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-500">{cd.delivered_at}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`text-xs font-bold ${
                                  cd.is_read ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {cd.is_read ? 'Delivered · Read' : 'Delivered · Unread'}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {data.customerDeliveries.length === 0 && (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                              No customer dispatch deliveries recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: STOCK CORRECTION REQUESTS ==================== */}
            {tab === 'corrections' && data && (
              <div className="space-y-6">
                {corrForm ? (
                  <form
                    onSubmit={handleSubmitCorrectionRequest}
                    className="bg-gradient-to-br from-[#fffdf5] to-[#faf4df] text-[#071b14] border-2 border-amber-400 rounded-3xl p-6 shadow-[0_20px_45px_rgba(0,0,0,0.45)] space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-display font-extrabold text-[#071b14]">
                          Request Stock Correction ({month}) —{' '}
                          {corrForm.targetType === 'gov_allocation'
                            ? 'Government Monthly Allocation'
                            : 'Shop Physical Stock Receipt'}
                        </h3>
                        <p className="text-xs text-slate-700 mt-0.5">
                          Submitted stock records remain permanently locked. Your request will be reviewed by an
                          Authorized Government Authority before any amendment is applied.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCorrForm(null)}
                        className="text-xs font-bold text-slate-700 hover:text-slate-900"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div>
                        <label className="block text-xs font-bold mb-1">Requested Rice (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={corrForm.rice}
                          onChange={(e) => setCorrForm({ ...corrForm, rice: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Requested Wheat (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={corrForm.wheat}
                          onChange={(e) => setCorrForm({ ...corrForm, wheat: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Requested Jowar (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={corrForm.jowar}
                          onChange={(e) => setCorrForm({ ...corrForm, jowar: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Requested Ragi (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={corrForm.ragi}
                          onChange={(e) => setCorrForm({ ...corrForm, ragi: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-1">Requested Sugar (kg)</label>
                        <input
                          type="number"
                          min={0}
                          step={0.5}
                          required
                          value={corrForm.sugar}
                          onChange={(e) => setCorrForm({ ...corrForm, sugar: Number(e.target.value) })}
                          className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">Justification / Discrepancy Details</label>
                      <textarea
                        required
                        minLength={5}
                        rows={2}
                        value={corrForm.reason}
                        onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })}
                        placeholder="Explain why a stock correction is requested..."
                        className="w-full px-3 py-2 text-sm border border-emerald-900/20 rounded-xl bg-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-5 py-2.5 text-xs font-extrabold text-amber-300 bg-[#0e3427] rounded-xl hover:brightness-110 disabled:opacity-60"
                    >
                      {submitting ? 'Submitting Request...' : 'Submit Correction Request to Authority'}
                    </button>
                  </form>
                ) : (
                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                    <div>
                      <h3 className="font-display font-extrabold text-[#071b14]">
                        Immutable Stock Correction Requests
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Direct editing or deletion of submitted stock is strictly blocked. Request a correction below
                        for Government Authority approval.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {data.shopEntry && (
                        <button
                          type="button"
                          onClick={() =>
                            setCorrForm({
                              targetType: 'shop_stock_entry',
                              rice: data.shopEntry!.rice_kg,
                              wheat: data.shopEntry!.wheat_kg,
                              jowar: data.shopEntry!.jowar_kg,
                              ragi: data.shopEntry!.ragi_kg,
                              sugar: data.shopEntry!.sugar_kg,
                              reason: '',
                            })
                          }
                          className="px-3.5 py-2 text-xs font-extrabold text-amber-300 bg-[#0e3427] rounded-xl hover:brightness-110 whitespace-nowrap"
                        >
                          Request Shop Stock Correction
                        </button>
                      )}
                      {data.stock.is_gov_submitted === 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCorrForm({
                              targetType: 'gov_allocation',
                              rice: data.stock.allocated_rice_kg,
                              wheat: data.stock.allocated_wheat_kg,
                              jowar: data.stock.allocated_jowar_kg,
                              ragi: data.stock.allocated_ragi_kg,
                              sugar: data.stock.allocated_sugar_kg,
                              reason: '',
                            })
                          }
                          className="px-3.5 py-2 text-xs font-extrabold text-[#071b14] bg-amber-300 rounded-xl hover:bg-amber-400 whitespace-nowrap"
                        >
                          Report Allocation Discrepancy
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="px-5 py-4 border-b border-emerald-900/15 bg-[#0e3427]/5">
                    <h4 className="font-display font-extrabold text-[#071b14]">
                      Correction Request History ({data.correctionRequests.length})
                    </h4>
                  </div>
                  <div className="divide-y divide-emerald-900/10">
                    {data.correctionRequests.map((cr) => (
                      <div key={cr.id} className="p-5 space-y-2 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#071b14]">
                            Request #{cr.id} · {cr.month_year} ·{' '}
                            {cr.target_type === 'gov_allocation' ? 'Government Allocation' : 'Shop Stock Receipt'}
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              cr.status === 'Approved'
                                ? 'text-emerald-700'
                                : cr.status === 'Rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {cr.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                            <span className="text-slate-500 font-sans font-semibold">Original Submitted: </span>
                            {cr.orig_rice_kg}R · {cr.orig_wheat_kg}W · {cr.orig_jowar_kg}J · {cr.orig_ragi_kg}Rg ·{' '}
                            {cr.orig_sugar_kg}S kg
                          </div>
                          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                            <span className="text-amber-900 font-sans font-semibold">Requested Revision: </span>
                            {cr.req_rice_kg}R · {cr.req_wheat_kg}W · {cr.req_jowar_kg}J · {cr.req_ragi_kg}Rg ·{' '}
                            {cr.req_sugar_kg}S kg
                          </div>
                        </div>
                        <p className="text-xs text-slate-700">{cr.reason}</p>
                        <p className="text-xs text-slate-500">
                          Requested by {cr.requested_by_name} on {cr.requested_at}
                          {cr.reviewed_by_authority
                            ? ` · Reviewed by ${cr.reviewed_by_authority} (${cr.reviewed_at})${
                                cr.review_notes ? `: ${cr.review_notes}` : ''
                              }`
                            : ''}
                        </p>
                      </div>
                    ))}
                    {data.correctionRequests.length === 0 && (
                      <div className="p-8 text-center text-sm text-slate-500">
                        No stock correction requests submitted for this shop yet.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: CUSTOMER RATINGS & FEEDBACK ==================== */}
            {tab === 'feedback' && data && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-display font-extrabold text-[#fffdf5]">
                      Customer Ratings & Feedback ({data.shop.shop_code})
                    </h2>
                    <p className="text-xs text-emerald-100/80 mt-0.5">
                      View ratings, service feedback, and complaints submitted by registered beneficiaries of your Fair
                      Price Shop.
                    </p>
                  </div>
                  <SpeakButton
                    text={`Customer Ratings and Feedback for shop ${data.shop.name}. Total reviews: ${
                      data.ratingStats?.total_reviews || 0
                    }. Average shop rating: ${data.ratingStats?.avg_rating || 5} out of 5.`}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-2xl p-4 shadow-lg">
                    <p className="text-xs text-slate-600">Overall Rating</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-2xl font-extrabold font-display text-amber-600">
                        {data.ratingStats?.avg_rating?.toFixed(1) || '5.0'}
                      </span>
                      <div className="flex text-amber-400">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= Math.round(data.ratingStats?.avg_rating || 5)
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Based on {data.ratingStats?.total_reviews || 0} reviews
                    </p>
                  </div>

                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-2xl p-4 shadow-lg">
                    <p className="text-xs text-slate-600">Service Rating</p>
                    <p className="text-2xl font-extrabold font-display text-emerald-700 mt-1">
                      {data.ratingStats?.avg_service_rating?.toFixed(1) || '5.0'}{' '}
                      <span className="text-sm font-normal text-slate-500">/ 5</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Distribution & weighing courtesy</p>
                  </div>

                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-2xl p-4 shadow-lg">
                    <p className="text-xs text-slate-600">Queue & Speed Rating</p>
                    <p className="text-2xl font-extrabold font-display text-emerald-800 mt-1">
                      {data.ratingStats?.avg_queue_rating?.toFixed(1) || '5.0'}{' '}
                      <span className="text-sm font-normal text-slate-500">/ 5</span>
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Token queue adherence</p>
                  </div>

                  <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-2xl p-4 shadow-lg">
                    <p className="text-xs text-slate-600">Total Customer Reviews</p>
                    <p className="text-2xl font-extrabold font-display text-[#071b14] mt-1">
                      {data.ratingStats?.total_reviews || 0}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">Feedback & complaints</p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-[#fffdf5] to-[#f4f7f1] text-[#071b14] border border-amber-300/70 rounded-3xl overflow-hidden shadow-[0_20px_45px_rgba(0,0,0,0.4)]">
                  <div className="p-4 border-b border-emerald-900/15 flex items-center justify-between bg-[#0e3427]/5">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-emerald-800" />
                      <h3 className="font-extrabold text-[#071b14] text-sm">Customer Feedback Entries</h3>
                    </div>
                    <span className="text-xs text-slate-600 font-mono">
                      {data.customerFeedback?.length || 0} records
                    </span>
                  </div>

                  <div className="divide-y divide-emerald-900/10">
                    {(data.customerFeedback || []).map((fb) => (
                      <div key={fb.id} className="p-5 space-y-3 hover:bg-amber-50/50 transition-colors">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className={`font-bold ${
                                fb.feedback_type === 'Complaint' ? 'text-red-700' : 'text-emerald-700'
                              }`}
                            >
                              {fb.feedback_type}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="font-medium text-slate-700">{fb.category}</span>
                            <span className="text-slate-400">·</span>
                            <span className="font-mono text-slate-500">{fb.created_at}</span>
                          </div>
                          <span
                            className={`text-xs font-bold ${
                              fb.status === 'Resolved'
                                ? 'text-emerald-700'
                                : fb.status === 'In Review'
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                            }`}
                          >
                            {fb.status}
                          </span>
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-bold text-[#071b14] text-sm">{fb.subject}</h4>
                            <div className="flex items-center gap-1 text-xs font-bold text-amber-700 font-mono">
                              <span>{fb.rating} ★</span>
                              <span className="text-slate-500 font-normal">
                                (Service: {fb.service_rating}★ · Queue: {fb.queue_rating}★)
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-slate-700 mt-1 leading-relaxed">{fb.message}</p>
                        </div>

                        <div className="text-[11px] text-slate-600 pt-2 border-t border-emerald-900/10 flex flex-wrap gap-3">
                          <span>
                            Beneficiary: <strong className="text-[#071b14]">{fb.customer_name}</strong>
                          </span>
                          <span>
                            Card: <span className="font-mono">{fb.ration_card_no}</span> ({fb.card_type})
                          </span>
                        </div>

                        {fb.admin_response && (
                          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                            <p className="font-bold text-[11px]">Civil Supplies Admin Official Response:</p>
                            <p className="leading-relaxed">{fb.admin_response}</p>
                          </div>
                        )}
                      </div>
                    ))}

                    {(!data.customerFeedback || data.customerFeedback.length === 0) && (
                      <div className="p-10 text-center text-slate-500 text-sm">
                        <MessageSquare className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                        <p className="font-bold text-[#071b14]">No customer feedback submitted yet</p>
                        <p className="text-xs text-slate-500 mt-1">
                          When beneficiaries rate their monthly distribution or file complaints, they will appear here.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
