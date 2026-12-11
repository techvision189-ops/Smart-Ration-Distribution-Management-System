import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  Download,
  FileWarning,
  History,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Store,
  Ticket,
  Trash2,
  TrendingUp,
  UserCheck,
  UserCog,
  Users,
  Wheat,
  X,
} from 'lucide-react';
import adminShieldImg from '../assets/images/admin_login_3d_shield_1796908665989.jpg';
import riceImg from '../assets/images/commodity_rice_1796812990052.jpg';
import wheatImg from '../assets/images/commodity_wheat_1796812992599.jpg';
import jowarImg from '../assets/images/commodity_jowar_1796812990349.jpg';
import { apiFetch } from '../api';
import { useLanguage } from '../context/LanguageContext';
import type {
  AuditLogEntry,
  AuthorityStatus,
  AuthUser,
  BeneficiaryRow,
  District,
  DistrictReportRow,
  GovConnectionStatus,
  GovSyncLog,
  OfficialDistributionRecord,
  OfficialForwardHistoryRow,
  ReportRow,
  ReportSummary,
  Shop,
  StockCorrectionRow,
  StockHistoryRow,
  StockRow,
  Taluk,
  Village,
} from '../types';
import { getCurrentMonthIST, getCycleMonthsIST } from '../utils/dateIST';
import { CustomerManagement3D } from './CustomerManagement3D';
import { FairPriceShopManagement3D } from './FairPriceShopManagement3D';
import { GovStatusBanner } from './GovStatusBanner';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MonthlyRationAllocation3D } from './MonthlyRationAllocation3D';
import { ResilientImage } from './ResilientImage';
import { ShopOwnerManagement3D } from './ShopOwnerManagement3D';
import { SpeakButton } from './SpeakButton';

type AdminTab =
  | 'overview'
  | 'beneficiaries'
  | 'owners'
  | 'shops'
  | 'official'
  | 'stock'
  | 'tokens'
  | 'monitoring'
  | 'reports'
  | 'locations'
  | 'corrections'
  | 'schedules'
  | 'feedback'
  | 'auditLogs';

const VALID_ADMIN_TABS: ReadonlySet<AdminTab> = new Set<AdminTab>([
  'overview',
  'beneficiaries',
  'owners',
  'shops',
  'official',
  'stock',
  'tokens',
  'monitoring',
  'reports',
  'locations',
  'corrections',
  'schedules',
  'feedback',
  'auditLogs',
]);

function resolveAdminTabFromLocation(): AdminTab {
  if (typeof window === 'undefined') return 'overview';
  const stateTab = window.history.state?.adminTab;
  if (typeof stateTab === 'string' && VALID_ADMIN_TABS.has(stateTab as AdminTab)) {
    return stateTab as AdminTab;
  }
  const match = window.location.hash.match(/^#admin\/([a-zA-Z0-9_-]+)$/);
  if (match && VALID_ADMIN_TABS.has(match[1] as AdminTab)) {
    return match[1] as AdminTab;
  }
  return 'overview';
}

interface AdminDashboardProps {
  token: string;
  user: AuthUser;
  onLogout: () => void;
  onBackToHome: () => void;
}

interface AdminDashboardData {
  month: string;
  currentMonth?: string;
  availableMonths?: string[];
  govConnection: GovConnectionStatus;
  counts: {
    districts: number;
    taluks?: number;
    villages: number;
    shops: number;
    beneficiaries: number;
    ration_cards?: number;
    open_feedback: number;
    avg_rating: number;
    pending_corrections: number;
    pending_notifications?: number;
    latest_official_update?: string | null;
    unforwarded_official_records?: number;
  };
  stockTotals: {
    allocated_rice: number;
    allocated_wheat: number;
    allocated_jowar: number;
    allocated_ragi: number;
    allocated_sugar: number;
    distributed_rice: number;
    distributed_wheat: number;
    distributed_jowar: number;
    distributed_ragi: number;
    distributed_sugar: number;
  };
  districtUtilization: Array<{
    id: number;
    name: string;
    code: string;
    shop_count: number;
    beneficiary_count: number;
    total_allocated_kg: number;
    total_distributed_kg: number;
  }>;
  recentDistributions: Array<{
    id: number;
    month_year: string;
    rice_kg: number;
    wheat_kg: number;
    jowar_kg: number;
    ragi_kg: number;
    sugar_kg: number;
    status: string;
    distributed_at: string;
    beneficiary_name: string;
    ration_card_no: string;
    shop_code: string;
    shop_name: string;
  }>;
}

interface ScheduleRow {
  id: number;
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_name: string;
  taluk_name?: string;
  village_name?: string;
  month_year: string;
  distribution_date: string;
  time_slot: string;
  status: 'Scheduled' | 'Active' | 'Completed';
  notes: string;
}

interface FeedbackRow {
  id: number;
  beneficiary_name: string;
  ration_card_no: string;
  shop_code: string;
  shop_name: string;
  district_name: string;
  feedback_type: 'Feedback' | 'Complaint';
  rating: number;
  service_rating?: number;
  queue_rating?: number;
  category: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Review' | 'Resolved';
  admin_response: string;
  created_at: string;
}

interface ShopAverageRating {
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_name: string;
  total_reviews: number;
  avg_overall: number;
  avg_service: number;
  avg_queue: number;
}

interface AdminTokenBookingRow {
  id: number;
  token_code: string;
  token_number: number;
  month_year: string;
  status: string;
  distribution_date: string;
  slot_label: string;
  ration_card_no: string;
  card_type: string;
  beneficiary_name: string;
  phone: string;
  shop_code: string;
  shop_name: string;
  district_name: string;
  village_name: string;
  booked_at: string;
}

interface AdminSlotStatRow {
  slot_id: number;
  distribution_date: string;
  slot_label: string;
  max_tokens: number;
  slot_status: string;
  shop_code: string;
  shop_name: string;
  district_name: string;
  total_bookings: number;
  active_count: number;
  completed_count: number;
  cancelled_count: number;
}

interface AdminShopQueueRow {
  shop_id: number;
  shop_code: string;
  shop_name: string;
  district_name: string;
  current_serving_token: string;
  is_crowded: number;
  crowd_message: string;
  avg_service_mins: number;
  waiting_count: number;
  completed_count: number;
  cancelled_count: number;
}

const CREAM_CARD =
  'bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#f1efe2] text-[#071b14] border border-amber-300/70 rounded-3xl shadow-[0_20px_48px_rgba(0,0,0,0.42)]';
const EMERALD_CARD =
  'bg-gradient-to-br from-[#143c2f] to-[#0b261d] text-[#fffdf5] border border-amber-400/35 rounded-3xl shadow-[0_20px_48px_rgba(0,0,0,0.45)]';
const INPUT_LIGHT =
  'w-full px-3.5 py-2.5 text-sm border border-emerald-900/20 rounded-xl bg-white text-[#071b14] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition';

export function AdminDashboard({ token, user, onLogout, onBackToHome }: AdminDashboardProps) {
  const { lang, tr } = useLanguage();
  const [tab, setTab] = useState<AdminTab>(() => resolveAdminTabFromLocation());
  const tabRef = useRef<AdminTab>(tab);
  tabRef.current = tab;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const navigateToTab = useCallback((nextTab: AdminTab) => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    setSettingsOpen(false);

    if (nextTab !== tabRef.current) {
      tabRef.current = nextTab;
      setTab(nextTab);
      try {
        window.history.pushState({ adminTab: nextTab }, '', `#admin/${nextTab}`);
      } catch {
        // Ignore history restrictions in sandboxed frames
      }
    }

    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  }, []);

  const handleBackToDashboard = useCallback(() => {
    navigateToTab('overview');
  }, [navigateToTab]);

  useEffect(() => {
    const initialTab = tabRef.current;
    try {
      window.history.replaceState({ adminTab: initialTab }, '', `#admin/${initialTab}`);
    } catch {
      // Ignore history restrictions in sandboxed frames
    }

    const handlePopState = (event: PopStateEvent) => {
      const stateTab = event.state?.adminTab;
      let targetTab: AdminTab = 'overview';
      if (typeof stateTab === 'string' && VALID_ADMIN_TABS.has(stateTab as AdminTab)) {
        targetTab = stateTab as AdminTab;
      } else {
        const match = window.location.hash.match(/^#admin\/([a-zA-Z0-9_-]+)$/);
        if (match && VALID_ADMIN_TABS.has(match[1] as AdminTab)) {
          targetTab = match[1] as AdminTab;
        }
      }

      tabRef.current = targetTab;
      setTab(targetTab);
      setMobileMenuOpen(false);
      setNotifOpen(false);
      setSettingsOpen(false);
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        window.scrollTo(0, 0);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      try {
        if (window.location.hash.startsWith('#admin/')) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
      } catch {
        // Ignore history cleanup errors on sign out
      }
    };
  }, []);

  const [month, setMonth] = useState(() => getCurrentMonthIST());
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [checkingGovApi, setCheckingGovApi] = useState(false);
  const [syncingGovApi, setSyncingGovApi] = useState(false);
  const [forwardingId, setForwardingId] = useState<number | null>(null);

  // Data stores
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [taluks, setTaluks] = useState<Taluk[]>([]);
  const [villages, setVillages] = useState<Village[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryRow[]>([]);
  const [stockRows, setStockRows] = useState<StockRow[]>([]);
  const [stockHistory, setStockHistory] = useState<StockHistoryRow[]>([]);
  const [officialRecords, setOfficialRecords] = useState<OfficialDistributionRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<GovSyncLog[]>([]);
  const [officialForwards, setOfficialForwards] = useState<OfficialForwardHistoryRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [versionHistory, setVersionHistory] = useState<{
    shopLabel: string;
    versions: OfficialDistributionRecord[];
  } | null>(null);
  const [corrections, setCorrections] = useState<StockCorrectionRow[]>([]);
  const [authorityStatus, setAuthorityStatus] = useState<AuthorityStatus>({
    authorityConfigured: false,
    envManaged: false,
  });
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [reportRows, setReportRows] = useState<ReportRow[]>([]);
  const [reportSummary, setReportSummary] = useState<ReportSummary | null>(null);
  const [districtReport, setDistrictReport] = useState<DistrictReportRow[]>([]);
  const [repDistrictId, setRepDistrictId] = useState<number | ''>('');
  const [repVillageId, setRepVillageId] = useState<number | ''>('');
  const [repShopId, setRepShopId] = useState<number | ''>('');
  const [feedbackRows, setFeedbackRows] = useState<FeedbackRow[]>([]);
  const [shopAverages, setShopAverages] = useState<ShopAverageRating[]>([]);
  const [tokenBookings, setTokenBookings] = useState<AdminTokenBookingRow[]>([]);
  const [slotStats, setSlotStats] = useState<AdminSlotStatRow[]>([]);
  const [shopQueueConditions, setShopQueueConditions] = useState<AdminShopQueueRow[]>([]);
  const [tokenShopFilter, setTokenShopFilter] = useState<number | ''>('');
  const [tokenStatusFilter, setTokenStatusFilter] = useState<string>('All');
  const [monitorSearch, setMonitorSearch] = useState('');
  const [monitorStatus, setMonitorStatus] = useState<'All' | 'Received' | 'Not Received'>('All');

  // Audit filter
  const [auditFilter, setAuditFilter] = useState<'All' | 'Blocked' | 'RBAC' | 'Forward' | 'Sync'>('All');

  // Form states
  const [dName, setDName] = useState('');
  const [dCode, setDCode] = useState('');
  const [dRegion, setDRegion] = useState('Bengaluru Division');

  const [tDistrictId, setTDistrictId] = useState<number | ''>('');
  const [tName, setTName] = useState('');
  const [tCode, setTCode] = useState('');

  const [vDistrictId, setVDistrictId] = useState<number | ''>('');
  const [vTalukId, setVTalukId] = useState<number | ''>('');
  const [vName, setVName] = useState('');
  const [vPincode, setVPincode] = useState('');

  // Request Stock Correction form state
  const [corrTarget, setCorrTarget] = useState<{
    shopId: number;
    shopLabel: string;
    rice: number;
    wheat: number;
    jowar: number;
    ragi: number;
    sugar: number;
    minRice: number;
    minWheat: number;
    minJowar: number;
    minRagi: number;
    minSugar: number;
    reason: string;
  } | null>(null);

  // Authority setup & review state
  const [bootstrapAuthCode, setBootstrapAuthCode] = useState('');
  const [reviewForm, setReviewForm] = useState<{
    id: number;
    officerName: string;
    passcode: string;
    notes: string;
  } | null>(null);

  const [fbFilter, setFbFilter] = useState<'All' | 'Open' | 'In Review' | 'Resolved'>('All');
  const [fbResponses, setFbResponses] = useState<Record<number, string>>({});

  const flash = (msg: string) => {
    setErrorMsg('');
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(''), 4500);
  };

  const fail = (err: unknown) => {
    setBannerMsg('');
    setErrorMsg(err instanceof Error ? err.message : 'Operation failed');
  };

  const loadReports = useCallback(async () => {
    try {
      const params = new URLSearchParams({ month });
      if (repDistrictId !== '') params.set('districtId', String(repDistrictId));
      if (repVillageId !== '') params.set('villageId', String(repVillageId));
      if (repShopId !== '') params.set('shopId', String(repShopId));
      const rep = await apiFetch<{
        summary: ReportSummary;
        districtReport: DistrictReportRow[];
        shopReport: ReportRow[];
      }>(`/api/admin/reports?${params.toString()}`, { token });
      setReportSummary(rep.summary);
      setDistrictReport(rep.districtReport);
      setReportRows(rep.shopReport);
    } catch (err) {
      fail(err);
    }
  }, [token, month, repDistrictId, repVillageId, repShopId]);

  const loadTokens = useCallback(async () => {
    try {
      const params = new URLSearchParams({ month });
      if (tokenShopFilter !== '') params.set('shopId', String(tokenShopFilter));
      if (tokenStatusFilter !== 'All') params.set('status', tokenStatusFilter);
      const res = await apiFetch<{
        bookings: AdminTokenBookingRow[];
        slotStats: AdminSlotStatRow[];
        shopQueueConditions: AdminShopQueueRow[];
      }>(`/api/admin/tokens?${params.toString()}`, { token });
      setTokenBookings(res.bookings);
      setSlotStats(res.slotStats);
      setShopQueueConditions(res.shopQueueConditions);
    } catch (err) {
      fail(err);
    }
  }, [token, month, tokenShopFilter, tokenStatusFilter]);

  const loadOfficialRecords = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (month) params.set('month', month);
      const res = await apiFetch<{
        records: OfficialDistributionRecord[];
        syncLogs: GovSyncLog[];
      }>(`/api/admin/official-records?${params.toString()}`, { token });
      setOfficialRecords(res.records);
      setSyncLogs(res.syncLogs);
    } catch (err) {
      fail(err);
    }
  }, [token, month]);

  const loadAll = useCallback(async () => {
    try {
      const [dash, dist, tlk, vil, shp, ben, stk, stkHist, corr, sch, fb, fwd, aud] = await Promise.all([
        apiFetch<AdminDashboardData>(`/api/admin/dashboard?month=${encodeURIComponent(month)}`, { token }),
        apiFetch<{ districts: District[] }>('/api/admin/districts', { token }),
        apiFetch<{ taluks: Taluk[] }>('/api/admin/taluks', { token }),
        apiFetch<{ villages: Village[] }>('/api/admin/villages', { token }),
        apiFetch<{ shops: Shop[] }>('/api/admin/shops', { token }),
        apiFetch<{ beneficiaries: BeneficiaryRow[] }>('/api/admin/beneficiaries', { token }),
        apiFetch<{ stock: StockRow[] }>(`/api/admin/stock?month=${encodeURIComponent(month)}`, { token }),
        apiFetch<{ history: StockHistoryRow[] }>(`/api/admin/stock-history?month=${encodeURIComponent(month)}`, { token }),
        apiFetch<{ corrections: StockCorrectionRow[]; authorityStatus: AuthorityStatus }>(
          `/api/admin/stock-corrections?month=${encodeURIComponent(month)}`,
          { token }
        ),
        apiFetch<{ schedules: ScheduleRow[] }>('/api/admin/schedules', { token }),
        apiFetch<{ feedback: FeedbackRow[]; shopAverages?: ShopAverageRating[] }>('/api/admin/feedback', { token }),
        apiFetch<{ forwards: OfficialForwardHistoryRow[] }>('/api/admin/official-forwards', { token }),
        apiFetch<{ logs: AuditLogEntry[] }>('/api/admin/audit-logs', { token }),
      ]);
      setDashboard(dash);
      setDistricts(dist.districts);
      setTaluks(tlk.taluks);
      setVillages(vil.villages);
      setShops(shp.shops);
      setBeneficiaries(ben.beneficiaries);
      setStockRows(stk.stock);
      setStockHistory(stkHist.history);
      setCorrections(corr.corrections);
      setAuthorityStatus(corr.authorityStatus);
      setSchedules(sch.schedules);
      setFeedbackRows(fb.feedback);
      setShopAverages(fb.shopAverages || []);
      setOfficialForwards(fwd.forwards);
      setAuditLogs(aud.logs);

      if (dist.districts.length > 0) {
        if (tDistrictId === '') setTDistrictId(dist.districts[0].id);
        if (vDistrictId === '') setVDistrictId(dist.districts[0].id);
      }
    } catch (err) {
      fail(err);
    }
  }, [token, month, tDistrictId, vDistrictId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    void loadOfficialRecords();
  }, [loadOfficialRecords]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  useEffect(() => {
    if (vDistrictId !== '') {
      const matchingTaluks = taluks.filter((t) => t.district_id === Number(vDistrictId));
      setVTalukId(matchingTaluks[0]?.id ?? '');
    }
  }, [vDistrictId, taluks]);

  // Derived real metrics (zero fake data)
  const stockSummary = useMemo(() => {
    if (!dashboard) {
      return { totalAllocated: 0, totalDistributed: 0, totalAvailable: 0, pctUsed: 0 };
    }
    const st = dashboard.stockTotals;
    const totalAllocated =
      st.allocated_rice + st.allocated_wheat + st.allocated_jowar + st.allocated_ragi + st.allocated_sugar;
    const totalDistributed =
      st.distributed_rice + st.distributed_wheat + st.distributed_jowar + st.distributed_ragi + st.distributed_sugar;
    const totalAvailable = Math.max(0, totalAllocated - totalDistributed);
    const pctUsed = totalAllocated > 0 ? Math.min(100, Math.round((totalDistributed / totalAllocated) * 100)) : 0;
    return { totalAllocated, totalDistributed, totalAvailable, pctUsed };
  }, [dashboard]);

  const registeredOwners = useMemo(
    () => shops.filter((s) => Boolean(s.owner_name && s.owner_name.trim()) || Boolean(s.owner_email && s.owner_email.trim())),
    [shops]
  );




  const lowStockAlerts = useMemo(() => {
    return stockRows
      .filter((row) => row.is_submitted === 1)
      .map((row) => {
        const allocTotal =
          row.allocated_rice_kg +
          row.allocated_wheat_kg +
          row.allocated_jowar_kg +
          row.allocated_ragi_kg +
          row.allocated_sugar_kg;
        const distTotal =
          row.distributed_rice_kg +
          row.distributed_wheat_kg +
          row.distributed_jowar_kg +
          row.distributed_ragi_kg +
          row.distributed_sugar_kg;
        const remR = Math.max(0, row.allocated_rice_kg - row.distributed_rice_kg);
        const remW = Math.max(0, row.allocated_wheat_kg - row.distributed_wheat_kg);
        const remJ = Math.max(0, row.allocated_jowar_kg - row.distributed_jowar_kg);
        const remRg = Math.max(0, row.allocated_ragi_kg - row.distributed_ragi_kg);
        const remS = Math.max(0, row.allocated_sugar_kg - row.distributed_sugar_kg);
        const remTotal = remR + remW + remJ + remRg + remS;
        const lowItems: string[] = [];
        if (row.allocated_rice_kg > 0 && remR / row.allocated_rice_kg <= 0.2) lowItems.push(`Rice ${remR}kg`);
        if (row.allocated_wheat_kg > 0 && remW / row.allocated_wheat_kg <= 0.2) lowItems.push(`Wheat ${remW}kg`);
        if (row.allocated_jowar_kg > 0 && remJ / row.allocated_jowar_kg <= 0.2) lowItems.push(`Jowar ${remJ}kg`);
        if (row.allocated_ragi_kg > 0 && remRg / row.allocated_ragi_kg <= 0.2) lowItems.push(`Ragi ${remRg}kg`);
        if (row.allocated_sugar_kg > 0 && remS / row.allocated_sugar_kg <= 0.2) lowItems.push(`Sugar ${remS}kg`);
        const ratio = allocTotal > 0 ? remTotal / allocTotal : 1;
        return { row, allocTotal, distTotal, remTotal, ratio, lowItems };
      })
      .filter((item) => item.allocTotal > 0 && (item.ratio <= 0.2 || item.lowItems.length > 0));
  }, [stockRows]);

  const filteredMonitoringRows = useMemo(() => {
    const rows = dashboard?.recentDistributions || [];
    const q = monitorSearch.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesStatus = monitorStatus === 'All' || r.status === monitorStatus;
      const matchesQ =
        !q ||
        r.beneficiary_name.toLowerCase().includes(q) ||
        r.ration_card_no.toLowerCase().includes(q) ||
        r.shop_code.toLowerCase().includes(q) ||
        r.shop_name.toLowerCase().includes(q);
      return matchesStatus && matchesQ;
    });
  }, [dashboard, monitorSearch, monitorStatus]);

  const dailyMonitoringBreakdown = useMemo(() => {
    const map = new Map<string, { date: string; txCount: number; receivedCount: number; totalKg: number }>();
    for (const r of dashboard?.recentDistributions || []) {
      const day = (r.distributed_at || '').slice(0, 10) || 'Unknown';
      const entry = map.get(day) || { date: day, txCount: 0, receivedCount: 0, totalKg: 0 };
      entry.txCount += 1;
      if (r.status === 'Received') {
        entry.receivedCount += 1;
        entry.totalKg += (r.rice_kg || 0) + (r.wheat_kg || 0) + (r.jowar_kg || 0) + (r.ragi_kg || 0) + (r.sugar_kg || 0);
      }
      map.set(day, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [dashboard]);

  const tokenStatsSummary = useMemo(() => {
    const total = tokenBookings.length;
    const waiting = tokenBookings.filter((t) => ['Booked', 'Waiting', 'Your Turn'].includes(t.status)).length;
    const completed = tokenBookings.filter((t) => t.status === 'Completed').length;
    const cancelled = tokenBookings.filter((t) => t.status === 'Cancelled').length;
    const crowded = shopQueueConditions.filter((q) => q.is_crowded === 1).length;
    return { total, waiting, completed, cancelled, crowded };
  }, [tokenBookings, shopQueueConditions]);

  const filteredFeedback = useMemo(() => {
    if (fbFilter === 'All') return feedbackRows;
    return feedbackRows.filter((f) => f.status === fbFilter);
  }, [feedbackRows, fbFilter]);

  const filteredAuditLogs = useMemo(() => {
    if (auditFilter === 'All') return auditLogs;
    if (auditFilter === 'Blocked') return auditLogs.filter((l) => l.action.startsWith('BLOCKED_'));
    if (auditFilter === 'RBAC') return auditLogs.filter((l) => l.action.includes('RBAC') || l.action.includes('AUTH'));
    if (auditFilter === 'Forward') return auditLogs.filter((l) => l.action.includes('FORWARD'));
    return auditLogs.filter((l) => l.action.includes('SYNC'));
  }, [auditLogs, auditFilter]);

  const totalActionAlerts =
    (dashboard?.counts.pending_corrections || 0) +
    (dashboard?.counts.unforwarded_official_records || 0) +
    (dashboard?.counts.open_feedback || 0) +
    lowStockAlerts.length;

  async function handleCheckGovApi() {
    setCheckingGovApi(true);
    try {
      const res = await apiFetch<{ govConnection: GovConnectionStatus }>('/api/admin/gov-sync/check', {
        method: 'POST',
        token,
      });
      setDashboard((prev) => (prev ? { ...prev, govConnection: res.govConnection } : prev));
      flash(`Government API status verified: ${res.govConnection.statusMessage}`);
    } catch (err) {
      fail(err);
    } finally {
      setCheckingGovApi(false);
    }
  }

  async function handleSyncOfficialGovApi() {
    setSyncingGovApi(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        syncStatus: string;
        govConnection: GovConnectionStatus;
        message: string;
        syncLogs: GovSyncLog[];
      }>('/api/admin/gov-sync/sync', {
        method: 'POST',
        token,
      });
      setDashboard((prev) => (prev ? { ...prev, govConnection: res.govConnection } : prev));
      setSyncLogs(res.syncLogs || []);
      if (res.ok) {
        flash(res.message);
      } else {
        setBannerMsg('');
        setErrorMsg(res.message);
      }
      await Promise.all([loadAll(), loadOfficialRecords()]);
    } catch (err) {
      fail(err);
    } finally {
      setSyncingGovApi(false);
    }
  }

  async function handleForwardToShop(officialRecordId: number) {
    setForwardingId(officialRecordId);
    try {
      const res = await apiFetch<{ forwardId: number; officialRecordId: number; shopCode: string }>(
        '/api/admin/official-forward',
        {
          method: 'POST',
          token,
          body: { officialRecordId },
        }
      );
      flash(`Official record #${res.officialRecordId} forwarded unmodified to Shop ${res.shopCode} owner.`);
      await Promise.all([loadAll(), loadOfficialRecords()]);
    } catch (err) {
      fail(err);
    } finally {
      setForwardingId(null);
    }
  }

  async function handleViewVersions(shopId: number, shopLabel: string) {
    try {
      const params = month ? `?month=${encodeURIComponent(month)}` : '';
      const res = await apiFetch<{ versions: OfficialDistributionRecord[] }>(
        `/api/admin/official-records/${shopId}/versions${params}`,
        { token }
      );
      setVersionHistory({ shopLabel, versions: res.versions });
    } catch (err) {
      fail(err);
    }
  }

  async function handleAddDistrict(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/districts', {
        method: 'POST',
        token,
        body: { name: dName, code: dCode, region: dRegion },
      });
      setDName('');
      setDCode('');
      flash('District created.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteDistrict(id: number) {
    try {
      await apiFetch(`/api/admin/districts/${id}`, { method: 'DELETE', token });
      flash('District removed.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleAddTaluk(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/taluks', {
        method: 'POST',
        token,
        body: { districtId: Number(tDistrictId), name: tName, code: tCode },
      });
      setTName('');
      setTCode('');
      flash('Taluk created.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteTaluk(id: number) {
    try {
      await apiFetch(`/api/admin/taluks/${id}`, { method: 'DELETE', token });
      flash('Taluk removed.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleAddVillage(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/villages', {
        method: 'POST',
        token,
        body: {
          districtId: Number(vDistrictId),
          talukId: vTalukId === '' ? undefined : Number(vTalukId),
          name: vName,
          pincode: vPincode,
        },
      });
      setVName('');
      setVPincode('');
      flash('Village / Ward added.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleDeleteVillage(id: number) {
    try {
      await apiFetch(`/api/admin/villages/${id}`, { method: 'DELETE', token });
      flash('Village removed.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }



  async function handleSubmitCorrectionRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!corrTarget) return;
    try {
      await apiFetch('/api/admin/stock-corrections', {
        method: 'POST',
        token,
        body: {
          shopId: corrTarget.shopId,
          monthYear: month,
          reqRiceKg: corrTarget.rice,
          reqWheatKg: corrTarget.wheat,
          reqJowarKg: corrTarget.jowar,
          reqRagiKg: corrTarget.ragi,
          reqSugarKg: corrTarget.sugar,
          reason: corrTarget.reason,
        },
      });
      setCorrTarget(null);
      flash('Stock correction request submitted for Authorized Government Authority review.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleBootstrapAuthority(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/authority/bootstrap', {
        method: 'POST',
        token,
        body: { authorityPasscode: bootstrapAuthCode },
      });
      setBootstrapAuthCode('');
      flash('Government Authority review passcode configured.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleAuthorityDecision(decision: 'Approved' | 'Rejected') {
    if (!reviewForm) return;
    try {
      await apiFetch(`/api/admin/stock-corrections/${reviewForm.id}/review`, {
        method: 'POST',
        token,
        body: {
          decision,
          authorityOfficerName: reviewForm.officerName,
          authorityPasscode: reviewForm.passcode,
          reviewNotes: reviewForm.notes,
        },
      });
      setReviewForm(null);
      flash(`Correction request #${reviewForm.id} marked ${decision} by Government Authority.`);
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  async function handleFeedbackUpdate(id: number, status: 'Open' | 'In Review' | 'Resolved') {
    try {
      const existing = feedbackRows.find((f) => f.id === id);
      const responseText = fbResponses[id] ?? existing?.admin_response ?? '';
      await apiFetch(`/api/admin/feedback/${id}`, {
        method: 'PATCH',
        token,
        body: { status, adminResponse: responseText },
      });
      flash('Feedback status and response saved.');
      await loadAll();
    } catch (err) {
      fail(err);
    }
  }

  function exportReportCsv() {
    const headers = [
      'Month',
      'Shop Code',
      'Shop Name',
      'District',
      'Village',
      'Allocated Rice (kg)',
      'Distributed Rice (kg)',
      'Allocated Wheat (kg)',
      'Distributed Wheat (kg)',
      'Allocated Jowar (kg)',
      'Distributed Jowar (kg)',
      'Allocated Ragi (kg)',
      'Distributed Ragi (kg)',
      'Allocated Sugar (kg)',
      'Distributed Sugar (kg)',
      'Active Beneficiaries',
      'Received Count',
      'Not Received Count',
      'Completed Tokens',
      'Pending Tokens',
      'Cancelled Tokens',
    ];
    const lines = [
      headers.join(','),
      ...reportRows.map((r) =>
        [
          month,
          r.shop_code,
          `"${r.shop_name.replace(/"/g, '""')}"`,
          `"${r.district_name}"`,
          `"${r.village_name}"`,
          r.allocated_rice_kg,
          r.distributed_rice_kg,
          r.allocated_wheat_kg,
          r.distributed_wheat_kg,
          r.allocated_jowar_kg,
          r.distributed_jowar_kg,
          r.allocated_ragi_kg,
          r.distributed_ragi_kg,
          r.allocated_sugar_kg,
          r.distributed_sugar_kg,
          r.total_beneficiaries,
          r.received_count,
          r.not_received_count,
          r.completed_tokens,
          r.pending_tokens,
          r.cancelled_tokens,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smart-ration-report-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: tr('tabAdminOverview'), icon: LayoutDashboard },
    { id: 'beneficiaries', label: 'Customer Management', icon: Users },
    { id: 'owners', label: 'Shop Owners', icon: UserCog },
    { id: 'shops', label: tr('tabAdminShops'), icon: Store },
    {
      id: 'official',
      label: 'Monthly Ration Allocation',
      icon: Send,
      badge: dashboard?.counts.unforwarded_official_records || 0,
    },
    { id: 'stock', label: tr('tabAdminStock'), icon: Package, badge: lowStockAlerts.length },
    { id: 'tokens', label: tr('tabAdminTokens'), icon: Ticket },
    { id: 'monitoring', label: 'Distribution Monitoring', icon: Activity },
    { id: 'reports', label: tr('tabAdminReports'), icon: BarChart3 },
    { id: 'locations', label: tr('tabAdminLocations'), icon: MapPin },
    {
      id: 'corrections',
      label: tr('tabAdminCorrections'),
      icon: ShieldCheck,
      badge: dashboard?.counts.pending_corrections || 0,
    },
    { id: 'schedules', label: tr('tabAdminSchedules'), icon: CalendarDays },
    {
      id: 'feedback',
      label: tr('tabAdminFeedback'),
      icon: MessageSquare,
      badge: dashboard?.counts.open_feedback || 0,
    },
    { id: 'auditLogs', label: tr('tabAdminAuditLogs'), icon: ScrollText },
  ];

  const activeLabel = navItems.find((n) => n.id === tab)?.label || tr('tabAdminOverview');
  const activeCurrentMonth = dashboard?.currentMonth || getCurrentMonthIST();
  const cycleOptions = dashboard?.availableMonths || getCycleMonthsIST();

  const adminOverviewVoice = useMemo(() => {
    if (!dashboard) return '';
    return `Welcome ${user.full_name} to Smart Ration Administration. For ${month}: ${dashboard.counts.beneficiaries} active beneficiaries, ${dashboard.counts.shops} fair price shops, ${stockSummary.totalAllocated} kg total allocated ration, ${stockSummary.totalDistributed} kg distributed, and ${stockSummary.totalAvailable} kg available stock.`;
  }, [dashboard, month, stockSummary, user.full_name]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071b14] via-[#0c261d] to-[#04100b] text-[#fffdf5] flex flex-col relative overflow-x-hidden">
      {/* 3D Ambient Lighting */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 right-1/4 w-[540px] h-[540px] rounded-full bg-amber-500/10 blur-[140px]" />
        <div className="absolute bottom-0 left-1/4 w-[500px] h-[500px] rounded-full bg-emerald-500/10 blur-[140px]" />
      </div>

      {/* Golden Top Accent Bar */}
      <div className="relative z-30 h-1.5 w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_2px_12px_rgba(251,191,36,0.45)]" />

      <div className="relative z-10 flex-1 flex">
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* 3D Dark Forest Green Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 w-[275px] bg-gradient-to-b from-[#081d16] via-[#0c261d] to-[#061510] text-[#fffdf5] flex flex-col border-r border-amber-400/20 shadow-[12px_0_40px_rgba(0,0,0,0.45)] transform transition-transform duration-300 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Header */}
          <div className="p-4 sm:p-5 border-b border-amber-400/20 bg-[#061812]/70 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-[#071b14] flex items-center justify-center shadow-[0_6px_18px_rgba(251,191,36,0.35)] shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display font-bold text-[#fffdf5] text-sm tracking-tight truncate">
                    {tr('brandShort')}
                  </p>
                  <p className="text-[11px] font-semibold text-amber-300 mt-0.5 truncate">
                    {tr('adminConsole')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden text-amber-200/80 hover:text-white p-1.5 rounded-lg bg-white/5"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 3D Back to Home Button (Top-Left near Smart Ration Logo, persistent across all Admin pages) */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onBackToHome();
              }}
              data-testid="back-to-home-btn"
              aria-label="Back to Home Page"
              className="group w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-[#164234] via-[#1d5443] to-[#12382b] hover:from-amber-400 hover:via-amber-300 hover:to-yellow-300 text-amber-200 hover:text-[#071b14] border border-amber-400/55 hover:border-amber-300 text-xs sm:text-sm font-display font-bold tracking-wide shadow-[0_10px_22px_rgba(0,0,0,0.42),0_3px_0_rgba(180,83,9,0.5)] hover:shadow-[0_14px_28px_rgba(245,158,11,0.45),0_3px_0_#b45309] hover:-translate-y-0.5 active:translate-y-0.5 transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#061812]"
            >
              <ArrowLeft className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" />
              <Home className="w-4 h-4 shrink-0" />
              <span>Back to Home</span>
            </button>
          </div>

          {/* 3D Sidebar Admin Snapshot */}
          <div className="mx-3 mt-4 p-3.5 rounded-2xl bg-gradient-to-br from-[#143c2f] to-[#0b251d] border border-amber-400/30 shadow-[0_12px_25px_rgba(0,0,0,0.35)] space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-amber-300 tracking-wide">
                {tr('roleAdmin')}
              </span>
              <span className="font-mono text-[11px] text-emerald-200/80">Cycle {month}</span>
            </div>
            <p className="font-semibold text-[#fffdf5] truncate">{user.full_name}</p>
            <p className="text-emerald-100/75 text-[11px] truncate">{user.email}</p>
          </div>

          {/* Sidebar Nav Items */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto mt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigateToTab(item.id);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-400 via-amber-400 to-yellow-300 text-[#071b14] shadow-[0_10px_24px_rgba(251,191,36,0.3)] translate-x-0.5'
                      : 'text-emerald-100/85 hover:bg-[#143a2e]/80 hover:text-amber-200 border border-transparent hover:border-amber-400/20'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#071b14]' : 'text-amber-300'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-full font-bold tabular-nums ${
                        isActive ? 'bg-[#071b14] text-amber-300' : 'bg-amber-400 text-[#071b14]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Admin Identity & Logout */}
          <div className="p-4 border-t border-amber-400/20 bg-[#061711]/80 text-xs space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/35 flex items-center justify-center text-amber-300 font-bold shrink-0">
                {(user.full_name || 'A').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-[#fffdf5] truncate">{user.full_name}</p>
                <p className="text-emerald-200/70 truncate text-[11px]">{user.phone || user.email}</p>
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
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-amber-400/30 bg-[#12372b] text-amber-300 hover:bg-[#1a4939] shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onBackToHome}
                data-testid="back-to-home-header-btn"
                aria-label="Back to Home Page"
                className="lg:hidden group inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-gradient-to-r from-[#164234] via-[#1d5443] to-[#12382b] hover:from-amber-400 hover:via-amber-300 hover:to-yellow-300 text-amber-200 hover:text-[#071b14] border border-amber-400/55 hover:border-amber-300 text-xs font-display font-bold tracking-wide shadow-[0_8px_18px_rgba(0,0,0,0.4),0_2px_0_rgba(180,83,9,0.5)] hover:-translate-y-0.5 active:translate-y-0.5 transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
                <Home className="w-3.5 h-3.5 shrink-0" />
                <span>Back to Home</span>
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 hidden sm:block" />
                  <h1 className="font-display font-black tracking-wide text-base sm:text-xl text-[#fffdf5] truncate">
                    ADMIN CONTROL PANEL
                  </h1>
                </div>
                <div className="text-[11px] sm:text-xs text-emerald-200/80 flex items-center gap-1.5 truncate">
                  {tab !== 'overview' ? (
                    <button
                      type="button"
                      onClick={handleBackToDashboard}
                      className="inline-flex items-center gap-1 text-emerald-200 hover:text-amber-300 underline-offset-2 hover:underline transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
                    >
                      <Home className="w-3 h-3 shrink-0" />
                      <span>Admin Dashboard</span>
                    </button>
                  ) : (
                    <span className="truncate">SMART RATION DISTRIBUTION MANAGEMENT SYSTEM</span>
                  )}
                  <span className="text-amber-400/70" aria-hidden="true">/</span>
                  <span className="font-semibold text-amber-300 truncate">{activeLabel}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0 relative">
              {dashboard && <SpeakButton text={adminOverviewVoice} compact />}
              <LanguageSwitcher authToken={token} dark />

              {/* Notifications Button & Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setSettingsOpen(false);
                  }}
                  aria-label="Open administrative notifications"
                  className="relative p-2 rounded-xl border border-amber-400/35 bg-[#12372b] text-amber-200 hover:bg-[#1a4939] transition"
                >
                  <Bell className="w-4 h-4" />
                  {totalActionAlerts > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-[#071b14] text-[10px] font-mono font-extrabold flex items-center justify-center tabular-nums shadow">
                      {totalActionAlerts}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-[#0b261d] border border-amber-400/40 shadow-[0_24px_50px_rgba(0,0,0,0.6)] p-4 z-50 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-amber-400/20">
                      <span className="font-display font-bold text-amber-300">System Alerts & Queues</span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-emerald-200/70 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToTab('official');
                      }}
                      className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-left flex items-center justify-between"
                    >
                      <span>Unforwarded Official Records</span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        {dashboard?.counts.unforwarded_official_records ?? 0}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToTab('corrections');
                      }}
                      className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-left flex items-center justify-between"
                    >
                      <span>Pending Stock Corrections</span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        {dashboard?.counts.pending_corrections ?? 0}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToTab('stock');
                      }}
                      className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-left flex items-center justify-between"
                    >
                      <span>Low-Stock Shop Alerts</span>
                      <span className="font-mono font-bold text-red-300 tabular-nums">{lowStockAlerts.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigateToTab('feedback');
                      }}
                      className="w-full p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-left flex items-center justify-between"
                    >
                      <span>Open Citizen Grievances</span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        {dashboard?.counts.open_feedback ?? 0}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Quick Settings Button & Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  aria-label="Admin settings and authority status"
                  className="p-2 rounded-xl border border-amber-400/35 bg-[#12372b] text-amber-200 hover:bg-[#1a4939] transition"
                >
                  <Settings className="w-4 h-4" />
                </button>

                {settingsOpen && (
                  <div className="absolute right-0 mt-2 w-72 max-w-[90vw] rounded-2xl bg-[#0b261d] border border-amber-400/40 shadow-[0_24px_50px_rgba(0,0,0,0.6)] p-4 z-50 space-y-3 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-amber-400/20">
                      <span className="font-display font-bold text-amber-300">Administration Settings</span>
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        className="text-emerald-200/70 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-1">
                      <p className="text-emerald-200/75">Signed In Officer</p>
                      <p className="font-semibold text-[#fffdf5]">{user.full_name}</p>
                      <p className="font-mono text-[11px] text-amber-200/90">{user.email}</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white/5 space-y-1">
                      <p className="text-emerald-200/75">Gov Authority Review Key</p>
                      <p className="font-semibold text-[#fffdf5]">
                        {authorityStatus.envManaged
                          ? 'Managed via Server Env'
                          : authorityStatus.authorityConfigured
                            ? 'Configured & Active'
                            : 'Setup Pending'}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('corrections');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-amber-400 text-[#071b14] font-bold hover:brightness-105 text-center"
                      >
                        Open Authority Review Panel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('auditLogs');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white/10 text-[#fffdf5] font-semibold hover:bg-white/15 text-center"
                      >
                        View Security Audit Trail
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Cycle / Month Selector */}
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Select ration distribution month"
                className="px-3 py-1.5 text-xs font-mono font-bold border border-amber-400/35 rounded-xl bg-[#12372b] text-amber-200 focus:ring-2 focus:ring-amber-400"
              >
                {cycleOptions.map((m) => (
                  <option key={m} value={m}>
                    {m} {m === activeCurrentMonth ? '(Current)' : ''}
                  </option>
                ))}
              </select>

              {/* Header Logout */}
              <button
                type="button"
                onClick={onLogout}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-red-700/80 border border-amber-400/30 hover:border-red-400/50 text-xs font-semibold text-[#fffdf5] transition whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 text-amber-300" />
                <span>{tr('signOut')}</span>
              </button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6 animate-fade-in">
            {/* TOP-LEFT 3D BACK TO DASHBOARD BAR (Visible on every Admin subpage) */}
            {tab !== 'overview' && (
              <nav
                aria-label="Admin section navigation"
                className="flex flex-wrap items-center justify-between gap-3 pb-1"
              >
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={handleBackToDashboard}
                    data-testid="back-to-dashboard-btn"
                    className="group inline-flex items-center gap-2.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-[#143d30] via-[#1b4d3e] to-[#12372b] hover:from-amber-400 hover:via-amber-300 hover:to-yellow-300 text-amber-200 hover:text-[#071b14] border border-amber-400/55 hover:border-amber-300 text-xs sm:text-sm font-display font-bold tracking-wide shadow-[0_12px_26px_rgba(0,0,0,0.42),0_3px_0_rgba(180,83,9,0.5)] hover:shadow-[0_14px_28px_rgba(245,158,11,0.42),0_3px_0_#b45309] hover:-translate-y-0.5 active:translate-y-0.5 transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#071b14]"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" />
                    <span>Back to Dashboard</span>
                  </button>

                  <div className="hidden sm:flex items-center gap-2 text-xs text-emerald-100/80 min-w-0">
                    <button
                      type="button"
                      onClick={handleBackToDashboard}
                      className="inline-flex items-center gap-1.5 text-emerald-200/90 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded"
                    >
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      <span>Admin Dashboard</span>
                    </button>
                    <span className="text-amber-400/60" aria-hidden="true">/</span>
                    <span className="font-semibold text-amber-300 truncate">{activeLabel}</span>
                  </div>
                </div>

                <span className="text-xs font-mono text-emerald-200/75 whitespace-nowrap shrink-0">
                  Cycle {month}
                </span>
              </nav>
            )}

            {/* 3D WELCOME SECTION (Main Admin Dashboard Overview) */}
            {tab === 'overview' && (
              <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#12382b] via-[#0e2d22] to-[#081d16] border border-amber-400/35 p-5 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
                <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
                <div className="absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold tracking-wider text-amber-300">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>SMART RATION DISTRIBUTION MANAGEMENT SYSTEM</span>
                    </div>
                    <p className="text-sm sm:text-base font-semibold text-emerald-100">
                      Welcome to Smart Ration Administration
                    </p>

                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
                      <h2 className="text-2xl sm:text-3xl font-display font-extrabold text-[#fffdf5] tracking-tight">
                        {user.full_name}
                      </h2>
                      <span className="font-mono text-xs sm:text-sm font-bold text-amber-300">
                        {tr('roleAdmin')} · {user.email}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-emerald-100/85">
                      <span>Active Cycle: {month}</span>
                      {user.phone && <span>Contact: {user.phone}</span>}
                      <span>
                        {dashboard
                          ? `${dashboard.counts.districts} Districts · ${dashboard.counts.shops} Shops · ${dashboard.counts.beneficiaries} Active Cards`
                          : 'Loading statewide records...'}
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-4 flex items-center gap-4 bg-[#071b14]/75 border border-amber-400/25 rounded-2xl p-3.5 shadow-inner backdrop-blur-md">
                    <div className="w-20 h-20 rounded-xl overflow-hidden border border-amber-300/35 shrink-0 shadow-lg">
                      <ResilientImage
                        src={adminShieldImg}
                        alt="Smart Ration Administration Emblem"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 space-y-2">
                      <p className="text-xs font-bold text-amber-300">Control Actions</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => navigateToTab('official')}
                          className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 text-[#071b14] text-xs font-extrabold shadow hover:brightness-105 transition whitespace-nowrap"
                        >
                          Gov Allocation Sync
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateToTab('reports')}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#fffdf5] text-xs font-semibold border border-amber-400/30 transition whitespace-nowrap"
                        >
                          Reports
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Gov Status Banner */}
            <div className="rounded-2xl overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.3)]">
              <GovStatusBanner
                govConnection={dashboard?.govConnection || null}
                onRefresh={handleCheckGovApi}
                refreshing={checkingGovApi}
              />
            </div>

            {bannerMsg && (
              <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-400/40 text-xs sm:text-sm font-medium text-emerald-100 flex items-center gap-3 shadow-lg">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{bannerMsg}</span>
              </div>
            )}
            {errorMsg && (
              <div className="p-4 rounded-2xl bg-red-950/90 border border-red-400/40 text-xs sm:text-sm font-medium text-red-100 flex items-center gap-3 shadow-lg">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Loading State */}
            {!dashboard && !errorMsg && (
              <div className="rounded-3xl bg-[#0e2d22]/80 border border-amber-400/25 p-12 text-center space-y-3">
                <div className="w-10 h-10 mx-auto rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                <p className="text-sm font-semibold text-amber-200">Loading Admin Control Panel...</p>
              </div>
            )}

            {/* ==================== TAB: DASHBOARD OVERVIEW ==================== */}
            {tab === 'overview' && dashboard && (
              <div className="space-y-6">
                {/* Primary 6 Overview 3D Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => navigateToTab('beneficiaries')}
                    className={`${CREAM_CARD} p-5 text-left hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900">Total Registered Customers</span>
                      <Users className="w-5 h-5 text-emerald-800" />
                    </div>
                    <p className="text-3xl font-display font-extrabold text-[#071b14] mt-2 tabular-nums">
                      {dashboard.counts.beneficiaries}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      {dashboard.counts.ration_cards ?? dashboard.counts.beneficiaries} total ration cards registered
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('shops')}
                    className={`${CREAM_CARD} p-5 text-left hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900">Total Ration Shops</span>
                      <Store className="w-5 h-5 text-emerald-800" />
                    </div>
                    <p className="text-3xl font-display font-extrabold text-[#071b14] mt-2 tabular-nums">
                      {dashboard.counts.shops}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      Across {dashboard.counts.districts} districts · {dashboard.counts.taluks ?? taluks.length} taluks ·{' '}
                      {dashboard.counts.villages} villages
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('owners')}
                    className={`${CREAM_CARD} p-5 text-left hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900">Total Shop Owners</span>
                      <UserCog className="w-5 h-5 text-emerald-800" />
                    </div>
                    <p className="text-3xl font-display font-extrabold text-[#071b14] mt-2 tabular-nums">
                      {registeredOwners.length}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 tabular-nums">
                      {shops.length - registeredOwners.length} shop(s) awaiting owner assignment
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('official')}
                    className={`${EMERALD_CARD} p-5 text-left hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Monthly Ration Allocation ({month})</span>
                      <Package className="w-5 h-5 text-amber-300" />
                    </div>
                    <p className="text-3xl font-display font-extrabold text-[#fffdf5] mt-2 tabular-nums">
                      {stockSummary.totalAllocated.toLocaleString()} kg
                    </p>
                    <p className="text-xs text-emerald-100/80 mt-1">
                      Official 5-commodity pool across mapped shops
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('monitoring')}
                    className={`${EMERALD_CARD} p-5 text-left hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Total Distributed Ration</span>
                      <TrendingUp className="w-5 h-5 text-amber-300" />
                    </div>
                    <p className="text-3xl font-display font-extrabold text-[#fffdf5] mt-2 tabular-nums">
                      {stockSummary.totalDistributed.toLocaleString()} kg
                    </p>
                    <p className="text-xs text-emerald-100/80 mt-1 tabular-nums">
                      {stockSummary.pctUsed}% of monthly allocated pool distributed
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToTab('stock')}
                    className={`${EMERALD_CARD} p-5 text-left hover:-translate-y-1 transition-all duration-200`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">Available Stock Balance</span>
                      <Wheat className="w-5 h-5 text-amber-300" />
                    </div>
                    <p className="text-3xl font-display font-extrabold text-amber-300 mt-2 tabular-nums">
                      {stockSummary.totalAvailable.toLocaleString()} kg
                    </p>
                    <p className="text-xs text-emerald-100/80 mt-1 tabular-nums">
                      {lowStockAlerts.length > 0
                        ? `${lowStockAlerts.length} shop(s) below 20% threshold`
                        : 'Stock levels monitored across all shops'}
                    </p>
                  </button>
                </div>

                {/* 5-Commodity Pool Progress Cards */}
                <div className={`${CREAM_CARD} p-6 space-y-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display font-extrabold text-lg text-[#071b14]">
                        Monthly 5-Commodity Allocation & Availability ({month})
                      </h3>
                      <p className="text-xs text-slate-600">
                        Rice, Wheat, Jowar, Ragi, and Sugar distribution totals computed directly from shop stock ledgers.
                      </p>
                    </div>
                    <span className="font-mono text-xs font-bold text-emerald-900">
                      {dashboard.counts.latest_official_update
                        ? `Last Sync: ${dashboard.counts.latest_official_update}`
                        : 'Sync pending'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                      {
                        label: 'Rice (Akki)',
                        img: riceImg,
                        alloc: dashboard.stockTotals.allocated_rice,
                        dist: dashboard.stockTotals.distributed_rice,
                      },
                      {
                        label: 'Wheat (Godhi)',
                        img: wheatImg,
                        alloc: dashboard.stockTotals.allocated_wheat,
                        dist: dashboard.stockTotals.distributed_wheat,
                      },
                      {
                        label: 'Jowar (Jola)',
                        img: jowarImg,
                        alloc: dashboard.stockTotals.allocated_jowar,
                        dist: dashboard.stockTotals.distributed_jowar,
                      },
                      {
                        label: 'Ragi (Finger Millet)',
                        img: null,
                        alloc: dashboard.stockTotals.allocated_ragi,
                        dist: dashboard.stockTotals.distributed_ragi,
                      },
                      {
                        label: 'Sugar (Sakkare)',
                        img: null,
                        alloc: dashboard.stockTotals.allocated_sugar,
                        dist: dashboard.stockTotals.distributed_sugar,
                      },
                    ].map((item) => {
                      const pct = item.alloc > 0 ? Math.min(100, Math.round((item.dist / item.alloc) * 100)) : 0;
                      const rem = Math.max(0, item.alloc - item.dist);
                      return (
                        <div
                          key={item.label}
                          className="rounded-2xl bg-white border border-emerald-900/15 p-4 shadow-sm hover:shadow-md transition"
                        >
                          <div className="flex items-center gap-2.5">
                            {item.img ? (
                              <div className="w-9 h-9 rounded-xl overflow-hidden border border-amber-300/60 shrink-0">
                                <ResilientImage src={item.img} alt={item.label} className="w-full h-full object-cover" />
                              </div>
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0e3427] to-[#1b4d3e] text-amber-300 flex items-center justify-center shrink-0">
                                <Wheat className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#071b14] truncate">{item.label}</p>
                              <p className="font-mono text-[11px] font-semibold text-emerald-800 tabular-nums">
                                {pct}% Issued
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 h-2.5 bg-emerald-950/10 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#0e3427] via-emerald-700 to-amber-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-2.5 space-y-0.5 text-[11px] text-slate-600 font-mono tabular-nums">
                            <div className="flex justify-between">
                              <span>Allocated:</span>
                              <span className="font-bold text-[#071b14]">{item.alloc} kg</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Issued:</span>
                              <span className="font-bold text-amber-700">{item.dist} kg</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Available:</span>
                              <span className="font-bold text-emerald-700">{rem} kg</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Real-Data Low Stock Notification Strip (Only Shown if Real Low-Stock Exists) */}
                {lowStockAlerts.length > 0 && (
                  <div className="rounded-3xl bg-gradient-to-r from-red-950/85 via-[#1c1917] to-amber-950/85 border border-amber-400/45 p-5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-amber-300 font-display font-bold text-sm">
                        <AlertTriangle className="w-5 h-5 shrink-0" />
                        <span>Low-Stock Notifications ({lowStockAlerts.length} Shop(s) Below 20% Remaining)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateToTab('stock')}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 text-[#071b14] text-xs font-extrabold hover:brightness-105"
                      >
                        Inspect Stock Ledger
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {lowStockAlerts.slice(0, 6).map(({ row, remTotal, allocTotal, lowItems }) => (
                        <div
                          key={row.shop_id}
                          className="p-3 rounded-2xl bg-black/35 border border-amber-400/25 text-xs space-y-1"
                        >
                          <div className="font-bold text-[#fffdf5] flex items-center justify-between">
                            <span>
                              {row.shop_code} · {row.shop_name}
                            </span>
                            <span className="font-mono text-amber-300 tabular-nums">
                              {remTotal}/{allocTotal} kg
                            </span>
                          </div>
                          <p className="text-emerald-100/75">{row.district_name}</p>
                          {lowItems.length > 0 && (
                            <p className="text-red-300 font-mono text-[11px]">Low: {lowItems.join(' · ')}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* District Utilization Table & Recent Distributions */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className={`lg:col-span-7 ${CREAM_CARD} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                      <h3 className="font-display font-extrabold text-[#071b14]">
                        District Stock & Beneficiary Summary
                      </h3>
                      <span className="text-xs font-mono font-bold text-emerald-800">{month}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                            <th className="py-3 px-4">District</th>
                            <th className="py-3 px-4 text-right">Shops</th>
                            <th className="py-3 px-4 text-right">Customers</th>
                            <th className="py-3 px-4 text-right">Allocated</th>
                            <th className="py-3 px-4 text-right">Distributed</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-900/10">
                          {dashboard.districtUtilization.map((d) => (
                            <tr key={d.id} className="hover:bg-amber-50/70">
                              <td className="py-3 px-4 font-semibold text-[#071b14]">
                                {d.name} <span className="text-xs font-mono text-slate-500">· {d.code}</span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">{d.shop_count}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">{d.beneficiary_count}</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">{d.total_allocated_kg} kg</td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-800 font-bold">
                                {d.total_distributed_kg} kg
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className={`lg:col-span-5 ${CREAM_CARD} overflow-hidden flex flex-col`}>
                    <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                      <h3 className="font-display font-extrabold text-[#071b14]">Recent Distributions</h3>
                      <button
                        type="button"
                        onClick={() => navigateToTab('monitoring')}
                        className="text-xs font-bold text-emerald-800 hover:text-amber-700"
                      >
                        Monitor All →
                      </button>
                    </div>
                    <div className="divide-y divide-emerald-900/10 flex-1 overflow-y-auto max-h-[380px]">
                      {dashboard.recentDistributions.map((row) => (
                        <div key={row.id} className="px-5 py-3.5 text-xs space-y-1 hover:bg-amber-50/60">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#071b14] truncate">{row.beneficiary_name}</span>
                            <span
                              className={`font-bold ${
                                row.status === 'Received' ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {row.status}
                            </span>
                          </div>
                          <div className="text-slate-600 font-mono flex items-center justify-between gap-2">
                            <span>{row.ration_card_no}</span>
                            <span>{row.shop_code}</span>
                          </div>
                          <div className="font-mono text-[11px] text-slate-700 tabular-nums">
                            R {row.rice_kg} · W {row.wheat_kg} · J {row.jowar_kg} · Rg {row.ragi_kg} · S {row.sugar_kg} kg
                          </div>
                        </div>
                      ))}
                      {dashboard.recentDistributions.length === 0 && (
                        <div className="p-8 text-center text-xs text-slate-500">
                          No ration distribution records logged yet.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: CUSTOMER MANAGEMENT ==================== */}
            {tab === 'beneficiaries' && (
              <CustomerManagement3D
                token={token}
                month={month}
                beneficiaries={beneficiaries}
                districts={districts}
                taluks={taluks}
                shops={shops}
                onRefreshAll={async () => {
                  await Promise.all([loadAll(), loadReports()]);
                }}
              />
            )}

            {/* ==================== TAB: SHOP OWNER MANAGEMENT (3D) ==================== */}
            {tab === 'owners' && (
              <ShopOwnerManagement3D
                token={token}
                shops={shops}
                districts={districts}
                onRefreshAll={loadAll}
              />
            )}

            {/* ==================== TAB: FAIR PRICE SHOP MANAGEMENT (3D) ==================== */}
            {tab === 'shops' && (
              <FairPriceShopManagement3D
                token={token}
                shops={shops}
                districts={districts}
                taluks={taluks}
                villages={villages}
                onReloadShops={loadAll}
              />
            )}

            {/* ==================== TAB: MONTHLY RATION ALLOCATION MANAGEMENT ==================== */}
            {tab === 'official' && (
              <MonthlyRationAllocation3D
                token={token}
                month={month}
                onChangeMonth={(nextMonth) => setMonth(nextMonth)}
                cycleOptions={cycleOptions}
                districts={districts}
                taluks={taluks}
                shops={shops}
                stockRows={stockRows}
                stockHistory={stockHistory}
                corrections={corrections}
                authorityStatus={authorityStatus}
                govConnection={dashboard?.govConnection ?? null}
                officialRecords={officialRecords}
                officialForwards={officialForwards}
                syncLogs={syncLogs}
                reportRows={reportRows}
                reportSummary={reportSummary}
                districtReport={districtReport}
                syncingGovApi={syncingGovApi}
                forwardingId={forwardingId}
                versionHistory={versionHistory}
                onSyncGovApi={handleSyncOfficialGovApi}
                onForwardToShop={handleForwardToShop}
                onViewVersions={handleViewVersions}
                onCloseVersionHistory={() => setVersionHistory(null)}
                onRefreshAll={async () => {
                  await Promise.all([loadAll(), loadReports(), loadOfficialRecords()]);
                }}
              />
            )}

            {/* ==================== TAB: STOCK MANAGEMENT ==================== */}
            {tab === 'stock' && (
              <div className="space-y-6">
                {/* Stock Summary KPI Row */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className={`${CREAM_CARD} p-5`}>
                    <p className="text-xs font-bold text-emerald-900">Total Stock Allocated</p>
                    <p className="text-2xl font-display font-extrabold text-[#071b14] mt-1 tabular-nums">
                      {stockSummary.totalAllocated.toLocaleString()} kg
                    </p>
                  </div>
                  <div className={`${CREAM_CARD} p-5`}>
                    <p className="text-xs font-bold text-emerald-900">Available Stock Balance</p>
                    <p className="text-2xl font-display font-extrabold text-emerald-800 mt-1 tabular-nums">
                      {stockSummary.totalAvailable.toLocaleString()} kg
                    </p>
                  </div>
                  <div className={`${EMERALD_CARD} p-5`}>
                    <p className="text-xs font-bold text-amber-300">Distributed Stock</p>
                    <p className="text-2xl font-display font-extrabold text-[#fffdf5] mt-1 tabular-nums">
                      {stockSummary.totalDistributed.toLocaleString()} kg
                    </p>
                  </div>
                  <div className={`${EMERALD_CARD} p-5`}>
                    <p className="text-xs font-bold text-amber-300">Low-Stock Shop Alerts</p>
                    <p className="text-2xl font-display font-extrabold text-amber-300 mt-1 tabular-nums">
                      {lowStockAlerts.length}
                    </p>
                  </div>
                </div>

                {/* Read-Only Security Notice */}
                <div className="rounded-3xl bg-[#0b261d] border border-amber-400/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                  <div className="flex items-start gap-3">
                    <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-bold text-[#fffdf5]">
                        Strict Government-Sourced Read-Only Stock Policy Active
                      </p>
                      <p className="text-xs text-emerald-100/80 mt-0.5">
                        Manual editing or deletion of government monthly ration quantities is permanently blocked. Official
                        allocations populate via Official Government API Sync or Authorized Authority Stock Corrections.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigateToTab('official')}
                      className="px-3.5 py-2 text-xs font-extrabold bg-amber-400 text-[#071b14] rounded-xl hover:brightness-105 whitespace-nowrap"
                    >
                      Monthly Ration Allocation
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToTab('corrections')}
                      className="px-3.5 py-2 text-xs font-bold bg-white/10 text-[#fffdf5] rounded-xl hover:bg-white/20 whitespace-nowrap"
                    >
                      Correction Queue
                    </button>
                  </div>
                </div>

                {/* Low Stock Shop Alerts (Strictly Real Data) */}
                {lowStockAlerts.length > 0 && (
                  <div className="rounded-3xl bg-red-950/75 border border-red-400/40 p-5 space-y-3">
                    <div className="flex items-center gap-2 text-amber-300 font-display font-bold text-sm">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Shops Requiring Restock Attention ({lowStockAlerts.length})</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      {lowStockAlerts.map(({ row, remTotal, allocTotal, lowItems }) => (
                        <div key={row.shop_id} className="p-3 rounded-2xl bg-black/30 border border-red-300/30 space-y-1">
                          <div className="font-bold text-[#fffdf5] flex justify-between gap-2">
                            <span>
                              {row.shop_code} · {row.shop_name}
                            </span>
                            <span className="font-mono text-amber-300 tabular-nums">
                              {remTotal}/{allocTotal} kg
                            </span>
                          </div>
                          <p className="text-red-200 font-mono text-[11px]">
                            Low commodities: {lowItems.join(' · ') || 'Overall <= 20%'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Request Stock Correction Inline Form */}
                {corrTarget && (
                  <form
                    onSubmit={handleSubmitCorrectionRequest}
                    className="rounded-3xl bg-amber-50 text-[#071b14] border-2 border-amber-400 p-6 space-y-4 shadow-xl"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-extrabold flex items-center gap-2">
                          <FileWarning className="w-4 h-4 text-amber-700" />
                          Request Stock Correction ({month}) — {corrTarget.shopLabel}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Original submitted record remains intact. Requested values take effect only if approved by an
                          Authorized Government Authority officer.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCorrTarget(null)}
                        className="text-xs font-bold text-slate-600 hover:text-[#071b14]"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {[
                        { key: 'rice', label: `Rice (min ${corrTarget.minRice} kg)`, min: corrTarget.minRice, val: corrTarget.rice },
                        { key: 'wheat', label: `Wheat (min ${corrTarget.minWheat} kg)`, min: corrTarget.minWheat, val: corrTarget.wheat },
                        { key: 'jowar', label: `Jowar (min ${corrTarget.minJowar} kg)`, min: corrTarget.minJowar, val: corrTarget.jowar },
                        { key: 'ragi', label: `Ragi (min ${corrTarget.minRagi} kg)`, min: corrTarget.minRagi, val: corrTarget.ragi },
                        { key: 'sugar', label: `Sugar (min ${corrTarget.minSugar} kg)`, min: corrTarget.minSugar, val: corrTarget.sugar },
                      ].map((f) => (
                        <div key={f.key}>
                          <label className="block text-xs font-bold text-emerald-900 mb-1">{f.label}</label>
                          <input
                            type="number"
                            min={f.min}
                            step={0.5}
                            required
                            value={f.val}
                            onChange={(e) => setCorrTarget({ ...corrTarget, [f.key]: Number(e.target.value) })}
                            className={`${INPUT_LIGHT} tabular-nums`}
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        required
                        minLength={5}
                        placeholder="Mandatory justification for Government Authority audit..."
                        value={corrTarget.reason}
                        onChange={(e) => setCorrTarget({ ...corrTarget, reason: e.target.value })}
                        className={`${INPUT_LIGHT} flex-1`}
                      />
                      <button
                        type="submit"
                        className="px-5 py-2.5 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] rounded-xl hover:bg-[#144736] whitespace-nowrap"
                      >
                        Submit Correction Request
                      </button>
                    </div>
                  </form>
                )}

                {/* Shop-Wise Stock Table */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15">
                    <h3 className="font-display font-extrabold text-[#071b14]">
                      Shop-Wise Stock Monitor: Allocated vs Shop Verified vs Available ({month})
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Quantities ordered: Rice / Wheat / Jowar / Ragi / Sugar (kg).
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-3 px-4">Shop & Sync Log</th>
                          <th className="py-3 px-4 text-right">Gov Allocated</th>
                          <th className="py-3 px-4 text-right">Shop Verified</th>
                          <th className="py-3 px-4 text-right">Distributed</th>
                          <th className="py-3 px-4 text-right">Available</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {stockRows.map((row) => {
                          const remR = Math.max(0, row.allocated_rice_kg - row.distributed_rice_kg);
                          const remW = Math.max(0, row.allocated_wheat_kg - row.distributed_wheat_kg);
                          const remJ = Math.max(0, row.allocated_jowar_kg - row.distributed_jowar_kg);
                          const remRg = Math.max(0, row.allocated_ragi_kg - row.distributed_ragi_kg);
                          const remS = Math.max(0, row.allocated_sugar_kg - row.distributed_sugar_kg);
                          const allocSum =
                            row.allocated_rice_kg +
                            row.allocated_wheat_kg +
                            row.allocated_jowar_kg +
                            row.allocated_ragi_kg +
                            row.allocated_sugar_kg;
                          const remSum = remR + remW + remJ + remRg + remS;
                          const isLow = row.is_submitted === 1 && allocSum > 0 && remSum / allocSum <= 0.2;

                          return (
                            <tr key={row.shop_id} className="hover:bg-amber-50/70">
                              <td className="py-3 px-4">
                                <div className="font-bold text-[#071b14]">
                                  <span className="font-mono text-xs">{row.shop_code}</span> · {row.shop_name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {row.district_name} · {row.taluk_name || '-'} · {row.village_name}
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {row.is_submitted ? (
                                    <span>
                                      By {row.submitted_by_name || 'Authority'} · {row.submitted_at || row.updated_at}
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 font-semibold">Awaiting Official Gov API sync</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-bold text-[#071b14]">
                                {row.allocated_rice_kg} / {row.allocated_wheat_kg} / {row.allocated_jowar_kg} /{' '}
                                {row.allocated_ragi_kg} / {row.allocated_sugar_kg}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                                {row.shop_entry_submitted ? (
                                  <div>
                                    <div className="text-[#071b14] font-semibold">
                                      {row.shop_verified_rice_kg} / {row.shop_verified_wheat_kg} /{' '}
                                      {row.shop_verified_jowar_kg} / {row.shop_verified_ragi_kg} /{' '}
                                      {row.shop_verified_sugar_kg}
                                    </div>
                                    <div className="text-slate-500 mt-0.5">{row.shop_entry_by_name}</div>
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Pending shop entry</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-amber-700 font-semibold">
                                {row.distributed_rice_kg} / {row.distributed_wheat_kg} / {row.distributed_jowar_kg} /{' '}
                                {row.distributed_ragi_kg} / {row.distributed_sugar_kg}
                              </td>
                              <td
                                className={`py-3 px-4 text-right font-mono text-xs tabular-nums font-bold ${
                                  isLow ? 'text-red-700' : 'text-emerald-700'
                                }`}
                              >
                                {remR} / {remW} / {remJ} / {remRg} / {remS}
                                {isLow && <div className="text-[10px] text-red-600">LOW STOCK</div>}
                              </td>
                              <td className="py-3 px-4 text-right">
                                {row.is_submitted ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCorrTarget({
                                        shopId: row.shop_id,
                                        shopLabel: `${row.shop_code} · ${row.shop_name}`,
                                        rice: row.allocated_rice_kg,
                                        wheat: row.allocated_wheat_kg,
                                        jowar: row.allocated_jowar_kg,
                                        ragi: row.allocated_ragi_kg,
                                        sugar: row.allocated_sugar_kg,
                                        minRice: row.distributed_rice_kg,
                                        minWheat: row.distributed_wheat_kg,
                                        minJowar: row.distributed_jowar_kg,
                                        minRagi: row.distributed_ragi_kg,
                                        minSugar: row.distributed_sugar_kg,
                                        reason: '',
                                      })
                                    }
                                    className="px-2.5 py-1.5 text-xs font-bold text-[#071b14] bg-amber-300/70 hover:bg-amber-300 rounded-lg whitespace-nowrap"
                                  >
                                    Request Correction
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-400">Awaiting Sync</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Stock History Ledger */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15">
                    <h3 className="font-display font-extrabold text-[#071b14]">
                      Immutable Stock History & Audit Ledger ({month})
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-2.5 px-4">Shop · Action</th>
                          <th className="py-2.5 px-4">Actor & Notes</th>
                          <th className="py-2.5 px-4 text-right">Delta (R/W/J/Rg/S)</th>
                          <th className="py-2.5 px-4 text-right">Remaining Balance</th>
                          <th className="py-2.5 px-4">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {stockHistory.map((h) => (
                          <tr key={h.id} className="hover:bg-amber-50/70">
                            <td className="py-2.5 px-4">
                              <div className="font-bold text-[#071b14]">
                                <span className="font-mono text-xs">{h.shop_code}</span> · {h.district_name}
                              </div>
                              <span
                                className={`text-xs font-bold ${
                                  h.action_type === 'Issued'
                                    ? 'text-amber-700'
                                    : h.action_type === 'Correction Approved'
                                      ? 'text-red-700'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {h.action_type}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700">
                              <div className="font-semibold text-[#071b14]">
                                {h.actor_name}{' '}
                                {h.actor_role && <span className="font-mono text-slate-500">({h.actor_role})</span>}
                              </div>
                              <div className="text-slate-500">{h.notes}</div>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                              {h.rice_delta_kg >= 0 ? `+${h.rice_delta_kg}` : h.rice_delta_kg} /{' '}
                              {h.wheat_delta_kg >= 0 ? `+${h.wheat_delta_kg}` : h.wheat_delta_kg} /{' '}
                              {h.jowar_delta_kg >= 0 ? `+${h.jowar_delta_kg}` : h.jowar_delta_kg} /{' '}
                              {h.ragi_delta_kg >= 0 ? `+${h.ragi_delta_kg}` : h.ragi_delta_kg} /{' '}
                              {h.sugar_delta_kg >= 0 ? `+${h.sugar_delta_kg}` : h.sugar_delta_kg}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-bold text-[#071b14]">
                              {h.rice_balance_kg}R · {h.wheat_balance_kg}W · {h.jowar_balance_kg}J ·{' '}
                              {h.ragi_balance_kg}Rg · {h.sugar_balance_kg}S
                            </td>
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-500">{h.created_at}</td>
                          </tr>
                        ))}
                        {stockHistory.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                              No stock history entries recorded for {month}.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: TOKEN MANAGEMENT ==================== */}
            {tab === 'tokens' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className={`${CREAM_CARD} p-4`}>
                    <p className="text-xs font-bold text-emerald-900">Filtered Tokens</p>
                    <p className="text-2xl font-display font-extrabold text-[#071b14] mt-1 tabular-nums">
                      {tokenStatsSummary.total}
                    </p>
                  </div>
                  <div className={`${CREAM_CARD} p-4`}>
                    <p className="text-xs font-bold text-emerald-900">Active / Waiting</p>
                    <p className="text-2xl font-display font-extrabold text-amber-700 mt-1 tabular-nums">
                      {tokenStatsSummary.waiting}
                    </p>
                  </div>
                  <div className={`${CREAM_CARD} p-4`}>
                    <p className="text-xs font-bold text-emerald-900">Completed</p>
                    <p className="text-2xl font-display font-extrabold text-emerald-700 mt-1 tabular-nums">
                      {tokenStatsSummary.completed}
                    </p>
                  </div>
                  <div className={`${EMERALD_CARD} p-4`}>
                    <p className="text-xs font-bold text-amber-300">Cancelled</p>
                    <p className="text-2xl font-display font-extrabold text-[#fffdf5] mt-1 tabular-nums">
                      {tokenStatsSummary.cancelled}
                    </p>
                  </div>
                  <div className={`${EMERALD_CARD} p-4 col-span-2 lg:col-span-1`}>
                    <p className="text-xs font-bold text-amber-300">Crowded Shops</p>
                    <p className="text-2xl font-display font-extrabold text-amber-300 mt-1 tabular-nums">
                      {tokenStatsSummary.crowded}
                    </p>
                  </div>
                </div>

                <div className={`${CREAM_CARD} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                  <div>
                    <h3 className="font-display font-extrabold text-lg text-[#071b14]">
                      {tr('tabAdminTokens')} ({month})
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Monitor customer token bookings, live shop queue status, and time-slot utilization across all outlets.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={tokenShopFilter}
                      onChange={(e) => setTokenShopFilter(e.target.value === '' ? '' : Number(e.target.value))}
                      className="px-3 py-2 text-xs border border-emerald-900/20 rounded-xl bg-white font-medium"
                    >
                      <option value="">All Ration Shops</option>
                      {shops.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.shop_code} · {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={tokenStatusFilter}
                      onChange={(e) => setTokenStatusFilter(e.target.value)}
                      className="px-3 py-2 text-xs border border-emerald-900/20 rounded-xl bg-white font-medium"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Booked">Booked</option>
                      <option value="Waiting">Waiting</option>
                      <option value="Your Turn">Your Turn</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>

                {/* Live Shop Queue Conditions */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                    <h4 className="font-display font-extrabold text-[#071b14]">Shop Queue Conditions</h4>
                    <span className="text-xs font-mono font-bold text-emerald-800">{shopQueueConditions.length} Shops</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-2.5 px-4">Shop & District</th>
                          <th className="py-2.5 px-4">Serving Token</th>
                          <th className="py-2.5 px-4 text-right">Waiting</th>
                          <th className="py-2.5 px-4 text-right">Completed</th>
                          <th className="py-2.5 px-4 text-right">Cancelled</th>
                          <th className="py-2.5 px-4">Crowd Advisory</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {shopQueueConditions.map((q) => (
                          <tr key={q.shop_id} className="hover:bg-amber-50/70">
                            <td className="py-2.5 px-4">
                              <div className="font-bold text-[#071b14]">
                                <span className="font-mono text-xs">{q.shop_code}</span> · {q.shop_name}
                              </div>
                              <div className="text-xs text-slate-500">{q.district_name}</div>
                            </td>
                            <td className="py-2.5 px-4 font-mono text-xs font-bold text-[#071b14]">
                              {q.current_serving_token || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-amber-700 font-bold">
                              {q.waiting_count}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-emerald-700 font-bold">
                              {q.completed_count}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500">
                              {q.cancelled_count}
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <span className={`font-bold ${q.is_crowded ? 'text-red-700' : 'text-emerald-700'}`}>
                                {q.is_crowded ? 'Crowded' : 'Normal'}
                              </span>
                              {q.crowd_message && <p className="text-slate-500 mt-0.5">{q.crowd_message}</p>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Time-Slot Statistics & Token Bookings */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                    <h4 className="font-display font-extrabold text-[#071b14]">Date & Time-Slot Utilization</h4>
                    <span className="text-xs font-mono font-bold text-emerald-800">{slotStats.length} Slots</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-2.5 px-4">Shop & District</th>
                          <th className="py-2.5 px-4">Date & Slot</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Booked / Max</th>
                          <th className="py-2.5 px-4 text-right">Active</th>
                          <th className="py-2.5 px-4 text-right">Completed</th>
                          <th className="py-2.5 px-4 text-right">Cancelled</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {slotStats.map((sl) => (
                          <tr key={sl.slot_id} className="hover:bg-amber-50/70">
                            <td className="py-2.5 px-4">
                              <div className="font-bold text-[#071b14]">
                                <span className="font-mono text-xs">{sl.shop_code}</span> · {sl.shop_name}
                              </div>
                              <div className="text-xs text-slate-500">{sl.district_name}</div>
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <span className="font-mono font-bold text-[#071b14]">{sl.distribution_date}</span>
                              <span className="text-slate-600 ml-2">{sl.slot_label}</span>
                            </td>
                            <td className="py-2.5 px-4 text-xs font-bold">
                              <span className={sl.slot_status === 'Open' ? 'text-emerald-700' : 'text-red-700'}>
                                {sl.slot_status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-bold">
                              {sl.active_count + sl.completed_count} / {sl.max_tokens}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-amber-700">
                              {sl.active_count}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-emerald-700">
                              {sl.completed_count}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-500">
                              {sl.cancelled_count}
                            </td>
                          </tr>
                        ))}
                        {slotStats.length === 0 && (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-xs text-slate-500">
                              No time slots configured for {month}.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                    <h4 className="font-display font-extrabold text-[#071b14]">Customer Token Bookings</h4>
                    <span className="text-xs font-mono font-bold text-emerald-800">{tokenBookings.length} Tokens</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-2.5 px-4">Token #</th>
                          <th className="py-2.5 px-4">Customer & Ration Card</th>
                          <th className="py-2.5 px-4">Shop & District</th>
                          <th className="py-2.5 px-4">Date & Time Slot</th>
                          <th className="py-2.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {tokenBookings.map((tb) => (
                          <tr key={tb.id} className="hover:bg-amber-50/70">
                            <td className="py-2.5 px-4 font-mono text-xs font-bold text-[#071b14]">
                              {tb.token_code}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="font-bold text-[#071b14]">{tb.beneficiary_name}</div>
                              <div className="text-xs font-mono text-slate-500">
                                {tb.ration_card_no} · {tb.card_type}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <div className="font-semibold text-[#071b14]">
                                <span className="font-mono">{tb.shop_code}</span> · {tb.shop_name}
                              </div>
                              <div className="text-slate-500">{tb.district_name} · {tb.village_name}</div>
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <div className="font-mono font-semibold text-[#071b14]">{tb.distribution_date}</div>
                              <div className="text-slate-500">{tb.slot_label}</div>
                            </td>
                            <td className="py-2.5 px-4 text-xs font-bold">
                              <span
                                className={
                                  tb.status === 'Completed'
                                    ? 'text-emerald-700'
                                    : tb.status === 'Your Turn'
                                      ? 'text-red-700'
                                      : tb.status === 'Cancelled'
                                        ? 'text-slate-400'
                                        : 'text-amber-700'
                                }
                              >
                                {tb.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {tokenBookings.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-6 text-center text-xs text-slate-500">
                              No token bookings match the selected filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: DISTRIBUTION MONITORING ==================== */}
            {tab === 'monitoring' && dashboard && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className={`${CREAM_CARD} p-5`}>
                    <p className="text-xs font-bold text-emerald-900">Cycle Total Distributed ({month})</p>
                    <p className="text-2xl font-display font-extrabold text-[#071b14] mt-1 tabular-nums">
                      {stockSummary.totalDistributed.toLocaleString()} kg
                    </p>
                  </div>
                  <div className={`${CREAM_CARD} p-5`}>
                    <p className="text-xs font-bold text-emerald-900">Customers Received</p>
                    <p className="text-2xl font-display font-extrabold text-emerald-700 mt-1 tabular-nums">
                      {reportSummary?.received_count ?? 0}
                    </p>
                  </div>
                  <div className={`${EMERALD_CARD} p-5`}>
                    <p className="text-xs font-bold text-amber-300">Customers Pending / Not Recv</p>
                    <p className="text-2xl font-display font-extrabold text-[#fffdf5] mt-1 tabular-nums">
                      {reportSummary?.not_received_count ?? 0}
                    </p>
                  </div>
                  <div className={`${EMERALD_CARD} p-5`}>
                    <p className="text-xs font-bold text-amber-300">Stock Utilization Rate</p>
                    <p className="text-2xl font-display font-extrabold text-amber-300 mt-1 tabular-nums">
                      {stockSummary.pctUsed}%
                    </p>
                  </div>
                </div>

                {/* Customer-Wise Distribution Monitor */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-extrabold text-[#071b14]">
                        Customer-Wise Ration Distribution Transactions
                      </h3>
                      <p className="text-xs text-slate-600">
                        Live feed of verified shop dispatches to registered cardholders.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={monitorSearch}
                          onChange={(e) => setMonitorSearch(e.target.value)}
                          placeholder="Filter customer / shop..."
                          className="pl-8 pr-3 py-1.5 text-xs border border-emerald-900/20 rounded-xl bg-white"
                        />
                      </div>
                      <select
                        value={monitorStatus}
                        onChange={(e) => setMonitorStatus(e.target.value as 'All' | 'Received' | 'Not Received')}
                        className="px-3 py-1.5 text-xs border border-emerald-900/20 rounded-xl bg-white font-semibold"
                      >
                        <option value="All">All Statuses</option>
                        <option value="Received">Received</option>
                        <option value="Not Received">Not Received</option>
                      </select>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-3 px-4">Customer & Ration Card</th>
                          <th className="py-3 px-4">Shop</th>
                          <th className="py-3 px-4 text-right">Issued (R · W · J · Rg · S kg)</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Timestamp & Cycle</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {filteredMonitoringRows.map((row) => (
                          <tr key={row.id} className="hover:bg-amber-50/70">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">{row.beneficiary_name}</div>
                              <div className="text-xs font-mono text-slate-500">{row.ration_card_no}</div>
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <span className="font-mono font-bold text-emerald-900">{row.shop_code}</span> · {row.shop_name}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-bold">
                              {row.rice_kg} · {row.wheat_kg} · {row.jowar_kg} · {row.ragi_kg} · {row.sugar_kg}
                            </td>
                            <td className="py-3 px-4 text-xs font-bold">
                              <span className={row.status === 'Received' ? 'text-emerald-700' : 'text-red-700'}>
                                {row.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-600">
                              <div>{row.distributed_at}</div>
                              <div className="text-[11px] text-slate-400">{row.month_year}</div>
                            </td>
                          </tr>
                        ))}
                        {filteredMonitoringRows.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                              No distribution transactions match the selected filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Shop-Wise Distribution Monitor */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                    <h3 className="font-display font-extrabold text-[#071b14]">
                      Shop-Wise Distribution & Fulfillment Monitor ({month})
                    </h3>
                    <span className="text-xs font-mono font-bold text-emerald-800">{reportRows.length} Shops</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-3 px-4">Fair Price Shop</th>
                          <th className="py-3 px-4 text-right">Distributed Total</th>
                          <th className="py-3 px-4 text-right">Allocated Total</th>
                          <th className="py-3 px-4 text-right">Cards Served</th>
                          <th className="py-3 px-4 text-right">Fulfillment %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {reportRows.map((r) => {
                          const distSum =
                            r.distributed_rice_kg +
                            r.distributed_wheat_kg +
                            r.distributed_jowar_kg +
                            r.distributed_ragi_kg +
                            r.distributed_sugar_kg;
                          const allocSum =
                            r.allocated_rice_kg +
                            r.allocated_wheat_kg +
                            r.allocated_jowar_kg +
                            r.allocated_ragi_kg +
                            r.allocated_sugar_kg;
                          const pct =
                            r.total_beneficiaries > 0
                              ? Math.round((r.received_count / r.total_beneficiaries) * 100)
                              : 0;
                          return (
                            <tr key={r.shop_id} className="hover:bg-amber-50/70">
                              <td className="py-3 px-4">
                                <div className="font-bold text-[#071b14]">
                                  <span className="font-mono text-xs">{r.shop_code}</span> · {r.shop_name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {r.district_name} · {r.village_name}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-bold text-emerald-800">
                                {distSum} kg
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                                {allocSum} kg
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                                {r.received_count} / {r.total_beneficiaries}
                              </td>
                              <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-bold">
                                {pct}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: REPORTS AND ANALYTICS ==================== */}
            {tab === 'reports' && (
              <div className="space-y-6">
                <div className={`${CREAM_CARD} p-6 space-y-4`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display font-extrabold text-lg text-[#071b14]">
                        {tr('reportTitle')} ({month})
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Real-time backend analytics across all 5 commodities, district fulfillment, shop stocks, and customer cards.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {reportSummary && (
                        <SpeakButton
                          text={
                            lang === 'kn'
                              ? `${month} ತಿಂಗಳ ವರದಿ: ಒಟ್ಟು ${reportSummary.total_registered_customers} ಕಾರ್ಡ್‌ಗಳಲ್ಲಿ ${reportSummary.received_count} ಜನರು ರೇಷನ್ ಪಡೆದಿದ್ದಾರೆ ಮತ್ತು ${reportSummary.not_received_count} ಬಾಕಿ ಇದ್ದಾರೆ.`
                              : lang === 'hi'
                                ? `${month} की रिपोर्ट: कुल ${reportSummary.total_registered_customers} कार्डों में से ${reportSummary.received_count} ने राशन प्राप्त किया और ${reportSummary.not_received_count} शेष हैं।`
                                : `${month} monthly report: ${reportSummary.received_count} out of ${reportSummary.total_registered_customers} registered beneficiaries received ration, with ${reportSummary.not_received_count} pending and ${reportSummary.completed_tokens} completed tokens.`
                          }
                        />
                      )}
                      <button
                        type="button"
                        onClick={exportReportCsv}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl shadow hover:brightness-105 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export CSV
                      </button>
                    </div>
                  </div>

                  {/* Report Filters */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-emerald-900/10">
                    <select
                      value={repDistrictId}
                      onChange={(e) => {
                        setRepDistrictId(e.target.value === '' ? '' : Number(e.target.value));
                        setRepVillageId('');
                        setRepShopId('');
                      }}
                      className={INPUT_LIGHT}
                    >
                      <option value="">All Districts</option>
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                    <select
                      value={repVillageId}
                      onChange={(e) => {
                        setRepVillageId(e.target.value === '' ? '' : Number(e.target.value));
                        setRepShopId('');
                      }}
                      className={INPUT_LIGHT}
                    >
                      <option value="">All Villages / Wards</option>
                      {villages
                        .filter((v) => repDistrictId === '' || v.district_id === Number(repDistrictId))
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({v.district_name})
                          </option>
                        ))}
                    </select>
                    <select
                      value={repShopId}
                      onChange={(e) => setRepShopId(e.target.value === '' ? '' : Number(e.target.value))}
                      className={INPUT_LIGHT}
                    >
                      <option value="">All Ration Shops</option>
                      {shops
                        .filter(
                          (s) =>
                            (repDistrictId === '' || s.district_id === Number(repDistrictId)) &&
                            (repVillageId === '' || s.village_id === Number(repVillageId))
                        )
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.shop_code} · {s.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* 6 KPI Summary Cards */}
                {reportSummary && (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                    <div className={`${CREAM_CARD} p-4`}>
                      <p className="text-xs font-bold text-emerald-900">{tr('totalRegisteredCustomers')}</p>
                      <p className="text-2xl font-display font-extrabold text-[#071b14] mt-1 tabular-nums">
                        {reportSummary.total_registered_customers}
                      </p>
                    </div>
                    <div className={`${CREAM_CARD} p-4`}>
                      <p className="text-xs font-bold text-emerald-900">{tr('receivedCustomers')}</p>
                      <p className="text-2xl font-display font-extrabold text-emerald-700 mt-1 tabular-nums">
                        {reportSummary.received_count}
                      </p>
                    </div>
                    <div className={`${CREAM_CARD} p-4`}>
                      <p className="text-xs font-bold text-emerald-900">{tr('notReceivedCustomers')}</p>
                      <p className="text-2xl font-display font-extrabold text-red-700 mt-1 tabular-nums">
                        {reportSummary.not_received_count}
                      </p>
                    </div>
                    <div className={`${EMERALD_CARD} p-4`}>
                      <p className="text-xs font-bold text-amber-300">{tr('completedTokensLabel')}</p>
                      <p className="text-2xl font-display font-extrabold text-[#fffdf5] mt-1 tabular-nums">
                        {reportSummary.completed_tokens}
                      </p>
                    </div>
                    <div className={`${EMERALD_CARD} p-4`}>
                      <p className="text-xs font-bold text-amber-300">{tr('waitingQueueLabel')}</p>
                      <p className="text-2xl font-display font-extrabold text-amber-300 mt-1 tabular-nums">
                        {reportSummary.pending_tokens}
                      </p>
                    </div>
                    <div className={`${EMERALD_CARD} p-4`}>
                      <p className="text-xs font-bold text-amber-300">{tr('cancelledTokensLabel')}</p>
                      <p className="text-2xl font-display font-extrabold text-emerald-100 mt-1 tabular-nums">
                        {reportSummary.cancelled_tokens}
                      </p>
                    </div>
                  </div>
                )}

                {/* Visual Real-Data Charts */}
                {reportSummary && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Customer Delivery Ratio Donut + Bar */}
                    <div className={`${CREAM_CARD} p-6 space-y-4`}>
                      <div className="flex items-center justify-between">
                        <h4 className="font-display font-extrabold text-[#071b14]">
                          Customer Delivery Fulfillment ({month})
                        </h4>
                        <span className="font-mono text-sm font-extrabold text-emerald-800 tabular-nums">
                          {reportSummary.total_registered_customers > 0
                            ? `${Math.round(
                                (reportSummary.received_count / reportSummary.total_registered_customers) * 100
                              )}%`
                            : '0%'}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row items-center gap-6">
                        {(() => {
                          const pct =
                            reportSummary.total_registered_customers > 0
                              ? Math.round(
                                  (reportSummary.received_count / reportSummary.total_registered_customers) * 100
                                )
                              : 0;
                          const circ = 2 * Math.PI * 42;
                          const dash = (pct / 100) * circ;
                          return (
                            <svg width="110" height="110" viewBox="0 0 110 110" className="shrink-0">
                              <circle cx="55" cy="55" r="42" fill="none" stroke="#e2e8f0" strokeWidth="12" />
                              <circle
                                cx="55"
                                cy="55"
                                r="42"
                                fill="none"
                                stroke="#0e3427"
                                strokeWidth="12"
                                strokeDasharray={`${dash} ${circ}`}
                                strokeLinecap="round"
                                transform="rotate(-90 55 55)"
                              />
                              <text
                                x="55"
                                y="60"
                                textAnchor="middle"
                                className="fill-[#071b14] font-mono text-lg font-extrabold"
                              >
                                {pct}%
                              </text>
                            </svg>
                          );
                        })()}
                        <div className="flex-1 w-full space-y-3 text-xs">
                          <div className="h-3.5 w-full bg-red-100 rounded-full overflow-hidden flex">
                            <div
                              className="h-full bg-gradient-to-r from-[#0e3427] to-emerald-600"
                              style={{
                                width: `${
                                  reportSummary.total_registered_customers > 0
                                    ? Math.round(
                                        (reportSummary.received_count / reportSummary.total_registered_customers) * 100
                                      )
                                    : 0
                                }%`,
                              }}
                            />
                          </div>
                          <div className="flex justify-between font-mono font-bold tabular-nums">
                            <span className="text-emerald-800">Received: {reportSummary.received_count}</span>
                            <span className="text-red-700">Pending: {reportSummary.not_received_count}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 5-Commodity Distributed Bar Chart */}
                    <div className={`${CREAM_CARD} p-6 space-y-3`}>
                      <h4 className="font-display font-extrabold text-[#071b14]">
                        Total Quantity Distributed by Commodity (kg)
                      </h4>
                      {(() => {
                        const bars = [
                          { label: tr('riceLabel'), val: reportSummary.distributed_rice_kg, color: 'bg-[#0e3427]' },
                          { label: tr('wheatLabel'), val: reportSummary.distributed_wheat_kg, color: 'bg-amber-500' },
                          { label: tr('jowarLabel'), val: reportSummary.distributed_jowar_kg, color: 'bg-emerald-700' },
                          { label: tr('ragiLabel'), val: reportSummary.distributed_ragi_kg, color: 'bg-amber-700' },
                          { label: tr('sugarLabel'), val: reportSummary.distributed_sugar_kg, color: 'bg-teal-700' },
                        ];
                        const maxVal = Math.max(1, ...bars.map((b) => b.val));
                        return bars.map((b) => (
                          <div key={b.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#071b14] font-semibold">{b.label}</span>
                              <span className="font-mono font-bold text-[#071b14] tabular-nums">{b.val} kg</span>
                            </div>
                            <div className="h-2.5 bg-emerald-950/10 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${b.color} rounded-full`}
                                style={{ width: `${Math.round((b.val / maxVal) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {/* Daily Distribution Activity (from Backend Timestamps) */}
                {dailyMonitoringBreakdown.length > 0 && (
                  <div className={`${CREAM_CARD} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-emerald-900/15 flex items-center justify-between">
                      <h4 className="font-display font-extrabold text-[#071b14]">
                        Daily Distribution Log Breakdown (Recorded Transactions)
                      </h4>
                      <span className="text-xs font-mono font-bold text-emerald-800">
                        {dailyMonitoringBreakdown.length} Active Day(s)
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                            <th className="py-2.5 px-4">Distribution Date</th>
                            <th className="py-2.5 px-4 text-right">Transactions</th>
                            <th className="py-2.5 px-4 text-right">Received Cards</th>
                            <th className="py-2.5 px-4 text-right">Total Quantity Issued (kg)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-900/10">
                          {dailyMonitoringBreakdown.map((day) => (
                            <tr key={day.date} className="hover:bg-amber-50/70">
                              <td className="py-2.5 px-4 font-mono font-bold text-[#071b14]">{day.date}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">{day.txCount}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-bold">
                                {day.receivedCount}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#071b14]">
                                {day.totalKg} kg
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* District-Wise Report Table */}
                {districtReport.length > 0 && (
                  <div className={`${CREAM_CARD} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-emerald-900/15">
                      <h4 className="font-display font-extrabold text-[#071b14]">
                        District-Wise Delivery & Token Fulfillment
                      </h4>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                            <th className="py-2.5 px-4">District</th>
                            <th className="py-2.5 px-4 text-right">Registered Cards</th>
                            <th className="py-2.5 px-4 text-right">Received</th>
                            <th className="py-2.5 px-4 text-right">Not Received</th>
                            <th className="py-2.5 px-4 text-right">Tokens (Done / Pend / Canc)</th>
                            <th className="py-2.5 px-4 text-right">Total Distributed (kg)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-900/10">
                          {districtReport.map((dr) => (
                            <tr key={dr.district_id} className="hover:bg-amber-50/70">
                              <td className="py-2.5 px-4 font-bold text-[#071b14]">{dr.district_name}</td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                                {dr.total_beneficiaries}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-emerald-700 font-bold">
                                {dr.received_count}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-red-700 font-bold">
                                {dr.not_received_count}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                                {dr.completed_tokens} / {dr.pending_tokens} / {dr.cancelled_tokens}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-bold text-[#071b14]">
                                {dr.total_distributed_kg} kg
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Shop-Wise Report Table */}
                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="px-6 py-4 border-b border-emerald-900/15">
                    <h4 className="font-display font-extrabold text-[#071b14]">
                      Shop-Wise Commodity & Delivery Breakdown
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-3 px-4">Shop & District</th>
                          <th className="py-3 px-4 text-right">Rice (D/A)</th>
                          <th className="py-3 px-4 text-right">Wheat (D/A)</th>
                          <th className="py-3 px-4 text-right">Jowar (D/A)</th>
                          <th className="py-3 px-4 text-right">Ragi (D/A)</th>
                          <th className="py-3 px-4 text-right">Sugar (D/A)</th>
                          <th className="py-3 px-4 text-right">Tokens (C/P)</th>
                          <th className="py-3 px-4 text-right">Received / Cards</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {reportRows.map((r) => (
                          <tr key={r.shop_code} className="hover:bg-amber-50/70">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">
                                <span className="font-mono text-xs">{r.shop_code}</span> · {r.shop_name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {r.district_name} · {r.village_name}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {r.distributed_rice_kg} / {r.allocated_rice_kg}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {r.distributed_wheat_kg} / {r.allocated_wheat_kg}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {r.distributed_jowar_kg} / {r.allocated_jowar_kg}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {r.distributed_ragi_kg} / {r.allocated_ragi_kg}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {r.distributed_sugar_kg} / {r.allocated_sugar_kg}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {r.completed_tokens} / {r.pending_tokens}
                            </td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              <span className="text-emerald-700 font-bold">{r.received_count}</span>
                              <span className="text-slate-400"> / </span>
                              <span>{r.total_beneficiaries}</span>
                              {r.not_received_count > 0 && (
                                <span className="ml-1.5 text-red-700">({r.not_received_count} Pend)</span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {reportRows.length === 0 && (
                          <tr>
                            <td colSpan={8} className="py-6 text-center text-xs text-slate-500">
                              No shops match the selected report filters.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: LOCATIONS (DISTRICTS, TALUKS & VILLAGES) ==================== */}
            {tab === 'locations' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Districts */}
                <div className="space-y-4">
                  <form onSubmit={handleAddDistrict} className={`${CREAM_CARD} p-5 space-y-3`}>
                    <h3 className="font-display font-extrabold text-[#071b14] flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-emerald-800" />
                      1. Add District
                    </h3>
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        required
                        placeholder="District Name"
                        value={dName}
                        onChange={(e) => setDName(e.target.value)}
                        className={INPUT_LIGHT}
                      />
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Code (e.g. KA-UDP)"
                          value={dCode}
                          onChange={(e) => setDCode(e.target.value)}
                          className={`${INPUT_LIGHT} font-mono`}
                        />
                        <input
                          type="text"
                          required
                          placeholder="Division"
                          value={dRegion}
                          onChange={(e) => setDRegion(e.target.value)}
                          className={INPUT_LIGHT}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl shadow hover:brightness-105"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add District
                    </button>
                  </form>

                  <div className={`${CREAM_CARD} overflow-hidden`}>
                    <div className="px-5 py-3.5 border-b border-emerald-900/15 font-extrabold text-sm text-[#071b14]">
                      Registered Districts ({districts.length})
                    </div>
                    <div className="divide-y divide-emerald-900/10 max-h-[420px] overflow-y-auto">
                      {districts.map((d) => (
                        <div key={d.id} className="px-4 py-3 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-bold text-[#071b14]">
                              {d.name} <span className="font-mono text-xs text-slate-500">· {d.code}</span>
                            </p>
                            <p className="text-xs text-slate-600 tabular-nums">
                              {d.region} · {d.taluk_count ?? 0} taluks · {d.village_count ?? 0} villages ·{' '}
                              {d.shop_count ?? 0} shops
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteDistrict(d.id)}
                            className="text-slate-400 hover:text-red-700 p-1.5"
                            title="Delete district"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Taluks */}
                <div className="space-y-4">
                  <form onSubmit={handleAddTaluk} className={`${CREAM_CARD} p-5 space-y-3`}>
                    <h3 className="font-display font-extrabold text-[#071b14]">2. Add {tr('talukLabel')}</h3>
                    <div className="space-y-2.5">
                      <select
                        value={tDistrictId}
                        onChange={(e) => setTDistrictId(Number(e.target.value))}
                        className={INPUT_LIGHT}
                      >
                        {districts.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Taluk Name"
                          value={tName}
                          onChange={(e) => setTName(e.target.value)}
                          className={INPUT_LIGHT}
                        />
                        <input
                          type="text"
                          placeholder="Code (optional)"
                          value={tCode}
                          onChange={(e) => setTCode(e.target.value)}
                          className={`${INPUT_LIGHT} font-mono`}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl shadow hover:brightness-105"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add {tr('talukLabel')}
                    </button>
                  </form>

                  <div className={`${CREAM_CARD} overflow-hidden`}>
                    <div className="px-5 py-3.5 border-b border-emerald-900/15 font-extrabold text-sm text-[#071b14]">
                      Registered Taluks ({taluks.length})
                    </div>
                    <div className="divide-y divide-emerald-900/10 max-h-[420px] overflow-y-auto">
                      {taluks.map((t) => (
                        <div key={t.id} className="px-4 py-3 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-bold text-[#071b14]">
                              {t.name} <span className="font-mono text-xs text-slate-500">· {t.code}</span>
                            </p>
                            <p className="text-xs text-slate-600 tabular-nums">
                              {t.district_name} · {t.village_count ?? 0} villages · {t.shop_count ?? 0} shops
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteTaluk(t.id)}
                            className="text-slate-400 hover:text-red-700 p-1.5"
                            title="Delete taluk"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Villages */}
                <div className="space-y-4">
                  <form onSubmit={handleAddVillage} className={`${CREAM_CARD} p-5 space-y-3`}>
                    <h3 className="font-display font-extrabold text-[#071b14]">3. Add Village / Ward</h3>
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <select
                          value={vDistrictId}
                          onChange={(e) => setVDistrictId(Number(e.target.value))}
                          className={INPUT_LIGHT}
                        >
                          {districts.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={vTalukId}
                          onChange={(e) => setVTalukId(e.target.value === '' ? '' : Number(e.target.value))}
                          className={INPUT_LIGHT}
                        >
                          <option value="">Default Taluk</option>
                          {taluks
                            .filter((t) => t.district_id === Number(vDistrictId))
                            .map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          placeholder="Village / Ward Name"
                          value={vName}
                          onChange={(e) => setVName(e.target.value)}
                          className={INPUT_LIGHT}
                        />
                        <input
                          type="text"
                          required
                          placeholder="Pincode"
                          value={vPincode}
                          onChange={(e) => setVPincode(e.target.value)}
                          className={`${INPUT_LIGHT} font-mono`}
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#071b14] bg-gradient-to-r from-amber-400 to-yellow-300 rounded-xl shadow hover:brightness-105"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Village / Ward
                    </button>
                  </form>

                  <div className={`${CREAM_CARD} overflow-hidden`}>
                    <div className="px-5 py-3.5 border-b border-emerald-900/15 font-extrabold text-sm text-[#071b14]">
                      Registered Villages & Wards ({villages.length})
                    </div>
                    <div className="divide-y divide-emerald-900/10 max-h-[420px] overflow-y-auto">
                      {villages.map((v) => (
                        <div key={v.id} className="px-4 py-3 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-bold text-[#071b14]">
                              {v.name} <span className="font-mono text-xs text-slate-500">· {v.pincode}</span>
                            </p>
                            <p className="text-xs text-slate-600 tabular-nums">
                              {v.district_name} · {v.taluk_name || '-'} · {v.shop_count ?? 0} shops
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteVillage(v.id)}
                            className="text-slate-400 hover:text-red-700 p-1.5"
                            title="Delete village"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: STOCK CORRECTIONS & AUTHORITY REVIEW ==================== */}
            {tab === 'corrections' && (
              <div className="space-y-6">
                <div className={`${CREAM_CARD} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                  <div>
                    <h3 className="font-display font-extrabold text-lg text-[#071b14]">
                      Stock Correction Requests & Government Authority Review ({month})
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Original submitted stock records are never overwritten. Approved corrections record a transparent
                      amendment verified by an Authorized Government Authority officer.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToTab('stock')}
                    className="px-4 py-2 text-xs font-extrabold text-[#071b14] bg-amber-300/70 hover:bg-amber-300 rounded-xl whitespace-nowrap"
                  >
                    Go to Stock Ledger
                  </button>
                </div>

                {!authorityStatus.authorityConfigured && !authorityStatus.envManaged && (
                  <form
                    onSubmit={handleBootstrapAuthority}
                    className="rounded-3xl bg-amber-50 text-[#071b14] border-2 border-amber-400 p-6 space-y-3 shadow-xl"
                  >
                    <h4 className="font-display font-extrabold flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-amber-700" />
                      First-Run Setup: Configure Government Authority Review Passcode
                    </h4>
                    <p className="text-xs text-slate-700">
                      Set the Authorized Government Authority officer passcode now so pending stock corrections can be
                      reviewed securely (this can be claimed once).
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="Enter Government Authority Officer Passcode (min 6 chars)"
                        value={bootstrapAuthCode}
                        onChange={(e) => setBootstrapAuthCode(e.target.value)}
                        className={`${INPUT_LIGHT} flex-1`}
                      />
                      <button
                        type="submit"
                        className="px-5 py-2.5 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] rounded-xl hover:bg-[#144736] whitespace-nowrap"
                      >
                        Claim Authority Passcode
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-4">
                  {corrections.map((c) => {
                    const isReviewingThis = reviewForm?.id === c.id;
                    return (
                      <div key={c.id} className={`${CREAM_CARD} p-6 space-y-3`}>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="text-xs text-slate-600">
                              <span className="font-mono font-bold text-[#071b14]">Correction #{c.id}</span> ·{' '}
                              {c.target_type === 'gov_allocation'
                                ? 'Government Allocation Amendment'
                                : 'Shop Physical Receipt Amendment'}{' '}
                              · <span className="font-mono">{c.shop_code}</span> · {c.district_name}
                            </div>
                            <h4 className="font-display font-extrabold text-[#071b14] mt-0.5">
                              {c.shop_name} ({c.month_year})
                            </h4>
                          </div>
                          <span
                            className={`text-xs font-bold ${
                              c.status === 'Approved'
                                ? 'text-emerald-700'
                                : c.status === 'Rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                          <div className="p-3.5 rounded-2xl bg-white border border-emerald-900/15">
                            <p className="font-bold text-slate-700">Original Submitted Record (Preserved)</p>
                            <p className="font-mono text-[#071b14] mt-1 tabular-nums">
                              Rice {c.orig_rice_kg} · Wheat {c.orig_wheat_kg} · Jowar {c.orig_jowar_kg} · Ragi{' '}
                              {c.orig_ragi_kg} · Sugar {c.orig_sugar_kg} kg
                            </p>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300">
                            <p className="font-bold text-[#071b14]">Requested Revision</p>
                            <p className="font-mono text-[#071b14] mt-1 tabular-nums">
                              Rice {c.req_rice_kg} · Wheat {c.req_wheat_kg} · Jowar {c.req_jowar_kg} · Ragi{' '}
                              {c.req_ragi_kg} · Sugar {c.req_sugar_kg} kg
                            </p>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600 space-y-1">
                          <p>
                            <span className="font-bold text-[#071b14]">Reason:</span> {c.reason}
                          </p>
                          <p>
                            Requested by <span className="font-semibold text-[#071b14]">{c.requested_by_name}</span> (
                            <span className="font-mono">{c.requested_by_role}</span>) on {c.requested_at}
                          </p>
                          {c.reviewed_at && (
                            <p className="text-emerald-800 font-medium">
                              Reviewed by <span className="font-bold">{c.reviewed_by_authority}</span> on {c.reviewed_at}
                              {c.review_notes ? ` — "${c.review_notes}"` : ''}
                            </p>
                          )}
                        </div>

                        {c.status === 'Pending Authority Review' && (
                          <div className="pt-3 border-t border-emerald-900/10">
                            {!isReviewingThis ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setReviewForm({
                                    id: c.id,
                                    officerName: '',
                                    passcode: '',
                                    notes: '',
                                  })
                                }
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] rounded-xl hover:bg-[#144736]"
                              >
                                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" /> Review as Government Authority
                              </button>
                            ) : (
                              <div className="bg-white border border-emerald-900/20 rounded-2xl p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-bold text-[#071b14]">
                                    Authorized Government Authority Verification
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setReviewForm(null)}
                                    className="text-xs text-slate-500 hover:text-[#071b14]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <input
                                    type="text"
                                    placeholder="Authority Officer Name"
                                    value={reviewForm.officerName}
                                    onChange={(e) =>
                                      setReviewForm({ ...reviewForm, officerName: e.target.value })
                                    }
                                    className={INPUT_LIGHT}
                                  />
                                  <input
                                    type="password"
                                    placeholder="Government Authority Passcode"
                                    value={reviewForm.passcode}
                                    onChange={(e) => setReviewForm({ ...reviewForm, passcode: e.target.value })}
                                    className={INPUT_LIGHT}
                                  />
                                  <input
                                    type="text"
                                    placeholder="Official Review Remarks"
                                    value={reviewForm.notes}
                                    onChange={(e) => setReviewForm({ ...reviewForm, notes: e.target.value })}
                                    className={INPUT_LIGHT}
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleAuthorityDecision('Approved')}
                                    className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800"
                                  >
                                    Approve Correction
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAuthorityDecision('Rejected')}
                                    className="px-4 py-2 text-xs font-bold text-white bg-red-700 rounded-xl hover:bg-red-800"
                                  >
                                    Reject Request
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {corrections.length === 0 && (
                    <div className={`${CREAM_CARD} p-8 text-center text-sm text-slate-500`}>
                      No stock correction requests submitted for {month}.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB: SCHEDULES (READ-ONLY) ==================== */}
            {tab === 'schedules' && (
              <div className="space-y-6">
                <div className="rounded-3xl bg-[#0b261d] border border-amber-400/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                  <div className="flex items-start gap-3">
                    <Lock className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display font-extrabold text-[#fffdf5]">
                        Read-Only Official Distribution Schedules
                      </h3>
                      <p className="text-xs text-emerald-100/80 mt-1">{tr('officialScheduleReadOnlyNotice')}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToTab('official')}
                    className="px-4 py-2 text-xs font-extrabold bg-amber-400 text-[#071b14] rounded-xl hover:brightness-105 whitespace-nowrap shrink-0"
                  >
                    {tr('tabAdminOfficialForward')}
                  </button>
                </div>

                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                          <th className="py-3 px-4">Shop & Hierarchy</th>
                          <th className="py-3 px-4">Official Date & Timings</th>
                          <th className="py-3 px-4">Announcement / Notes</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Protection</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {schedules.map((sc) => (
                          <tr key={sc.id} className="hover:bg-amber-50/70">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#071b14]">
                                <span className="font-mono text-xs">{sc.shop_code}</span> · {sc.shop_name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {sc.district_name} · {sc.taluk_name || '-'} · {sc.village_name || '-'}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-mono text-xs font-bold text-[#071b14]">
                                {sc.distribution_date}
                              </div>
                              <div className="text-xs text-slate-600">{sc.time_slot}</div>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">{sc.notes || '—'}</td>
                            <td className="py-3 px-4 text-xs font-bold">
                              <span
                                className={
                                  sc.status === 'Active'
                                    ? 'text-emerald-700'
                                    : sc.status === 'Completed'
                                      ? 'text-slate-600'
                                      : 'text-amber-700'
                                }
                              >
                                {sc.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
                                <Lock className="w-3 h-3" /> Read-Only
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== TAB: FEEDBACK & GRIEVANCES ==================== */}
            {tab === 'feedback' && (
              <div className="space-y-6">
                {shopAverages.length > 0 && (
                  <div className={`${CREAM_CARD} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-emerald-900/15">
                      <h4 className="font-display font-extrabold text-[#071b14]">
                        Shop Average Ratings (Overall · Service · Queue Management)
                      </h4>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-xs font-bold text-emerald-900">
                            <th className="py-2.5 px-4">Shop & District</th>
                            <th className="py-2.5 px-4 text-right">Reviews</th>
                            <th className="py-2.5 px-4 text-right">Avg Overall</th>
                            <th className="py-2.5 px-4 text-right">Avg Service</th>
                            <th className="py-2.5 px-4 text-right">Avg Queue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-900/10">
                          {shopAverages.map((sa) => (
                            <tr key={sa.shop_id} className="hover:bg-amber-50/70">
                              <td className="py-2.5 px-4">
                                <span className="font-mono text-xs font-bold">{sa.shop_code}</span> ·{' '}
                                <span className="font-bold text-[#071b14]">{sa.shop_name}</span>
                                <span className="text-xs text-slate-500 ml-2">({sa.district_name})</span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                                {sa.total_reviews}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums font-bold text-amber-700">
                                {sa.total_reviews > 0 ? `${sa.avg_overall}/5` : '—'}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                                {sa.total_reviews > 0 ? `${sa.avg_service}/5` : '—'}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                                {sa.total_reviews > 0 ? `${sa.avg_queue}/5` : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h3 className="font-display font-extrabold text-lg text-[#fffdf5]">
                    Citizen Complaints & Feedback
                  </h3>
                  <div className="flex items-center gap-1 p-1 bg-[#0b261d] border border-amber-400/25 rounded-xl">
                    {(['All', 'Open', 'In Review', 'Resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFbFilter(st)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                          fbFilter === st
                            ? 'bg-amber-400 text-[#071b14]'
                            : 'text-emerald-100/80 hover:text-amber-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {filteredFeedback.map((fb) => (
                    <div key={fb.id} className={`${CREAM_CARD} p-6 space-y-3`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-600">
                            <span className="font-bold text-emerald-900">{fb.feedback_type || 'Feedback'}</span> ·{' '}
                            <span>{fb.category}</span> · <span className="font-mono">{fb.shop_code}</span> ·{' '}
                            <span>{fb.district_name}</span>
                          </div>
                          <h4 className="font-display font-extrabold text-[#071b14] mt-0.5">{fb.subject}</h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <div className="flex items-center gap-0.5" aria-label={`Rated ${fb.rating || 5} out of 5`}>
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`w-3.5 h-3.5 ${
                                  s <= (fb.rating || 5) ? 'fill-amber-400 text-amber-500' : 'text-slate-200'
                                }`}
                              />
                            ))}
                            <span className="ml-1 text-xs font-mono text-slate-700 tabular-nums">
                              {fb.rating || 5}/5
                            </span>
                          </div>
                          {typeof fb.service_rating === 'number' && (
                            <span className="text-xs font-mono text-slate-600 tabular-nums">
                              Service {fb.service_rating}/5
                            </span>
                          )}
                          {typeof fb.queue_rating === 'number' && (
                            <span className="text-xs font-mono text-slate-600 tabular-nums">
                              Queue {fb.queue_rating}/5
                            </span>
                          )}
                          <span
                            className={`text-xs font-bold ${
                              fb.status === 'Resolved'
                                ? 'text-emerald-700'
                                : fb.status === 'In Review'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }`}
                          >
                            {fb.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-sm text-slate-700">{fb.message}</p>
                      <p className="text-xs text-slate-500">
                        Submitted by <span className="font-semibold text-[#071b14]">{fb.beneficiary_name}</span> (
                        <span className="font-mono">{fb.ration_card_no}</span>) · {fb.created_at}
                      </p>

                      <div className="pt-3 border-t border-emerald-900/10 flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          value={fbResponses[fb.id] ?? fb.admin_response}
                          onChange={(e) => setFbResponses({ ...fbResponses, [fb.id]: e.target.value })}
                          placeholder="Write official response or resolution notes..."
                          className={`${INPUT_LIGHT} flex-1`}
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleFeedbackUpdate(fb.id, 'In Review')}
                            className="px-3.5 py-2 text-xs font-bold text-amber-900 bg-amber-200 rounded-xl hover:bg-amber-300 whitespace-nowrap"
                          >
                            Mark In Review
                          </button>
                          <button
                            type="button"
                            onClick={() => handleFeedbackUpdate(fb.id, 'Resolved')}
                            className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 rounded-xl hover:bg-emerald-800 whitespace-nowrap"
                          >
                            Resolve
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {filteredFeedback.length === 0 && (
                    <div className={`${CREAM_CARD} p-8 text-center text-sm text-slate-500`}>
                      No feedback records match the selected status filter.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB: SECURITY & AUDIT LOGS ==================== */}
            {tab === 'auditLogs' && (
              <div className="space-y-6">
                <div className={`${CREAM_CARD} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                  <div>
                    <h3 className="font-display font-extrabold text-lg text-[#071b14]">{tr('tabAdminAuditLogs')}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Append-only security trail protected by SQLite no-update / no-delete triggers covering RBAC denials,
                      blocked official mutations, API syncs, and dispatches.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-emerald-950/10 rounded-xl shrink-0">
                    {(['All', 'Blocked', 'RBAC', 'Forward', 'Sync'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setAuditFilter(f)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                          auditFilter === f ? 'bg-[#0e3427] text-amber-300 shadow' : 'text-slate-700 hover:text-[#071b14]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`${CREAM_CARD} overflow-hidden`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-900 font-bold">
                          <th className="py-3 px-4">Timestamp</th>
                          <th className="py-3 px-4">Action</th>
                          <th className="py-3 px-4">Actor & Role</th>
                          <th className="py-3 px-4">Target</th>
                          <th className="py-3 px-4">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-900/10">
                        {filteredAuditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-amber-50/70">
                            <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">{log.created_at}</td>
                            <td className="py-2.5 px-4 font-mono font-bold">
                              <span
                                className={
                                  log.action.startsWith('BLOCKED_') || log.action.includes('DENIED')
                                    ? 'text-red-700'
                                    : log.action.includes('FORWARD')
                                      ? 'text-emerald-700'
                                      : 'text-[#071b14]'
                                }
                              >
                                {log.action}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-[#071b14]">
                              {log.actor_name} <span className="font-mono text-slate-500">({log.actor_role})</span>
                            </td>
                            <td className="py-2.5 px-4 font-mono text-slate-600">
                              {log.target_type}
                              {log.target_id ? ` #${log.target_id}` : ''}
                            </td>
                            <td className="py-2.5 px-4 text-slate-700">{log.details}</td>
                          </tr>
                        ))}
                        {filteredAuditLogs.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-500">
                              No security audit log entries match the selected filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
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
