import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Lock,
  MapPin,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  TrendingUp,
  Wheat,
  X,
} from 'lucide-react';
import riceImg from '../assets/images/commodity_rice_1796812990052.jpg';
import wheatImg from '../assets/images/commodity_wheat_1796812992599.jpg';
import jowarImg from '../assets/images/commodity_jowar_1796812990349.jpg';
import ragiImg from '../assets/images/commodity_ragi_1796957655155.jpg';
import sugarImg from '../assets/images/commodity_sugar_1796957653074.jpg';
import { apiFetch } from '../api';
import type {
  AuthorityStatus,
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
} from '../types';
import { ResilientImage } from './ResilientImage';

interface MonthlyRationAllocation3DProps {
  token: string;
  month: string;
  onChangeMonth: (nextMonth: string) => void;
  cycleOptions: string[];
  districts: District[];
  taluks: Taluk[];
  shops: Shop[];
  stockRows: StockRow[];
  stockHistory: StockHistoryRow[];
  corrections: StockCorrectionRow[];
  authorityStatus: AuthorityStatus;
  govConnection?: GovConnectionStatus | null;
  officialRecords: OfficialDistributionRecord[];
  officialForwards: OfficialForwardHistoryRow[];
  syncLogs: GovSyncLog[];
  reportRows: ReportRow[];
  reportSummary: ReportSummary | null;
  districtReport: DistrictReportRow[];
  syncingGovApi: boolean;
  forwardingId: number | null;
  versionHistory: {
    shopLabel: string;
    versions: OfficialDistributionRecord[];
  } | null;
  onSyncGovApi: () => Promise<void>;
  onForwardToShop: (officialRecordId: number) => Promise<void>;
  onViewVersions: (shopId: number, shopLabel: string) => Promise<void>;
  onCloseVersionHistory: () => void;
  onRefreshAll: () => Promise<void>;
}

type ManagementPanel = 'shopwise' | 'districtwise' | 'history' | 'add' | 'update';
type ReportViewMode = 'monthly' | 'district' | 'shop';

const MONTH_NAMES = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const CREAM_3D =
  'bg-gradient-to-br from-[#fffdf5] via-[#faf6ea] to-[#efe9d5] text-[#071b14] border border-amber-300/75 rounded-3xl shadow-[0_18px_40px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.9)]';

const EMERALD_3D =
  'bg-gradient-to-br from-[#12382b] via-[#0c261d] to-[#071912] text-[#fffdf5] border border-amber-400/35 rounded-3xl shadow-[0_22px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]';

const SELECT_3D =
  'w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-b from-[#fffdf7] to-[#f4eedc] text-[#071b14] border border-amber-400/60 shadow-[0_6px_16px_rgba(0,0,0,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition cursor-pointer';

const INPUT_3D =
  'w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-white text-[#071b14] border border-emerald-900/20 shadow-[inset_0_2px_5px_rgba(7,27,20,0.06)] focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-500 transition tabular-nums';

export function MonthlyRationAllocation3D({
  token,
  month,
  onChangeMonth,
  cycleOptions,
  districts,
  taluks,
  shops,
  stockRows,
  stockHistory,
  corrections,
  authorityStatus,
  govConnection,
  officialRecords,
  officialForwards,
  syncLogs,
  reportRows,
  reportSummary,
  districtReport,
  syncingGovApi,
  forwardingId,
  versionHistory,
  onSyncGovApi,
  onForwardToShop,
  onViewVersions,
  onCloseVersionHistory,
  onRefreshAll,
}: MonthlyRationAllocation3DProps) {
  // Hierarchy filters (District -> Taluk -> Fair Price Shop)
  const [selectedDistrictId, setSelectedDistrictId] = useState<number | ''>('');
  const [selectedTalukId, setSelectedTalukId] = useState<number | ''>('');
  const [selectedShopId, setSelectedShopId] = useState<number | ''>('');
  const [tableSearch, setTableSearch] = useState('');

  // Workspace tabs
  const [activePanel, setActivePanel] = useState<ManagementPanel>('shopwise');
  const [reportMode, setReportMode] = useState<ReportViewMode>('monthly');
  const [showGovLedger, setShowGovLedger] = useState(false);

  // Feedback alerts
  const [localSuccess, setLocalSuccess] = useState('');
  const [localError, setLocalError] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Add Monthly Allocation state
  const [addShopId, setAddShopId] = useState<number | ''>('');
  const [addRice, setAddRice] = useState('0');
  const [addWheat, setAddWheat] = useState('0');
  const [addJowar, setAddJowar] = useState('0');
  const [addRagi, setAddRagi] = useState('0');
  const [addSugar, setAddSugar] = useState('0');
  const [addNotes, setAddNotes] = useState('');

  // Update Allocation state
  const [updShopId, setUpdShopId] = useState<number | ''>('');
  const [updRice, setUpdRice] = useState('0');
  const [updWheat, setUpdWheat] = useState('0');
  const [updJowar, setUpdJowar] = useState('0');
  const [updRagi, setUpdRagi] = useState('0');
  const [updSugar, setUpdSugar] = useState('0');
  const [updReason, setUpdReason] = useState('');
  const [approveWithAuthority, setApproveWithAuthority] = useState(false);
  const [authorityOfficerName, setAuthorityOfficerName] = useState('');
  const [authorityPasscode, setAuthorityPasscode] = useState('');

  // Decompose YYYY-MM into Year & Month
  const [selectedYear, selectedMonthNum] = useMemo(() => {
    const match = /^(\d{4})-(\d{2})$/.exec(month);
    if (match) return [match[1], match[2]];
    const now = new Date();
    return [String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, '0')];
  }, [month]);

  const yearOptions = useMemo(() => {
    const yrs = new Set<number>();
    const currentYearNum = Number(selectedYear) || new Date().getFullYear();
    yrs.add(currentYearNum - 1);
    yrs.add(currentYearNum);
    yrs.add(currentYearNum + 1);
    for (const m of cycleOptions) {
      const y = Number(m.slice(0, 4));
      if (Number.isInteger(y) && y > 2000) yrs.add(y);
    }
    return Array.from(yrs).sort((a, b) => b - a).map(String);
  }, [cycleOptions, selectedYear]);

  const selectedMonthLabel = useMemo(() => {
    const m = MONTH_NAMES.find((item) => item.value === selectedMonthNum);
    return m ? `${m.label} ${selectedYear}` : month;
  }, [month, selectedMonthNum, selectedYear]);

  const filteredTaluks = useMemo(() => {
    if (selectedDistrictId === '') return taluks;
    return taluks.filter((t) => t.district_id === Number(selectedDistrictId));
  }, [taluks, selectedDistrictId]);

  const filteredShopOptions = useMemo(() => {
    return shops.filter((s) => {
      if (selectedDistrictId !== '' && s.district_id !== Number(selectedDistrictId)) return false;
      if (selectedTalukId !== '' && (s.taluk_id ?? null) !== Number(selectedTalukId)) return false;
      return true;
    });
  }, [shops, selectedDistrictId, selectedTalukId]);

  // Filter real stock rows using hierarchy + search
  const scopedStockRows = useMemo(() => {
    const shopLookup = new Map(shops.map((s) => [s.id, s]));
    return stockRows.filter((row) => {
      const shopMeta = shopLookup.get(row.shop_id);
      const dId = row.district_id ?? shopMeta?.district_id;
      const tId = row.taluk_id ?? shopMeta?.taluk_id ?? null;
      if (selectedDistrictId !== '' && dId !== Number(selectedDistrictId)) return false;
      if (selectedTalukId !== '' && tId !== Number(selectedTalukId)) return false;
      if (selectedShopId !== '' && row.shop_id !== Number(selectedShopId)) return false;
      return true;
    });
  }, [stockRows, shops, selectedDistrictId, selectedTalukId, selectedShopId]);

  const searchedStockRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return scopedStockRows;
    return scopedStockRows.filter(
      (r) =>
        r.shop_code.toLowerCase().includes(q) ||
        r.shop_name.toLowerCase().includes(q) ||
        r.district_name.toLowerCase().includes(q) ||
        (r.taluk_name || '').toLowerCase().includes(q) ||
        r.village_name.toLowerCase().includes(q)
    );
  }, [scopedStockRows, tableSearch]);

  // Aggregate real 5-commodity & overview stats from scopedStockRows
  const scopedTotals = useMemo(() => {
    const totals = {
      rice: { allocated: 0, distributed: 0, remaining: 0 },
      wheat: { allocated: 0, distributed: 0, remaining: 0 },
      jowar: { allocated: 0, distributed: 0, remaining: 0 },
      ragi: { allocated: 0, distributed: 0, remaining: 0 },
      sugar: { allocated: 0, distributed: 0, remaining: 0 },
      totalAllocated: 0,
      totalDistributed: 0,
      totalRemaining: 0,
      activeShopCount: scopedStockRows.length,
      allocatedShopCount: 0,
    };

    for (const r of scopedStockRows) {
      if (r.is_submitted === 1) totals.allocatedShopCount += 1;
      totals.rice.allocated += Number(r.allocated_rice_kg || 0);
      totals.rice.distributed += Number(r.distributed_rice_kg || 0);
      totals.wheat.allocated += Number(r.allocated_wheat_kg || 0);
      totals.wheat.distributed += Number(r.distributed_wheat_kg || 0);
      totals.jowar.allocated += Number(r.allocated_jowar_kg || 0);
      totals.jowar.distributed += Number(r.distributed_jowar_kg || 0);
      totals.ragi.allocated += Number(r.allocated_ragi_kg || 0);
      totals.ragi.distributed += Number(r.distributed_ragi_kg || 0);
      totals.sugar.allocated += Number(r.allocated_sugar_kg || 0);
      totals.sugar.distributed += Number(r.distributed_sugar_kg || 0);
    }

    totals.rice.remaining = Math.max(0, totals.rice.allocated - totals.rice.distributed);
    totals.wheat.remaining = Math.max(0, totals.wheat.allocated - totals.wheat.distributed);
    totals.jowar.remaining = Math.max(0, totals.jowar.allocated - totals.jowar.distributed);
    totals.ragi.remaining = Math.max(0, totals.ragi.allocated - totals.ragi.distributed);
    totals.sugar.remaining = Math.max(0, totals.sugar.allocated - totals.sugar.distributed);

    totals.totalAllocated =
      totals.rice.allocated +
      totals.wheat.allocated +
      totals.jowar.allocated +
      totals.ragi.allocated +
      totals.sugar.allocated;
    totals.totalDistributed =
      totals.rice.distributed +
      totals.wheat.distributed +
      totals.jowar.distributed +
      totals.ragi.distributed +
      totals.sugar.distributed;
    totals.totalRemaining = Math.max(0, totals.totalAllocated - totals.totalDistributed);

    return totals;
  }, [scopedStockRows]);

  // 5 Ration item card definitions
  const commodityCards = useMemo(
    () => [
      {
        key: 'rice',
        name: 'Rice',
        image: riceImg,
        unit: 'KG',
        accent: 'from-amber-500 to-yellow-400',
        ...scopedTotals.rice,
      },
      {
        key: 'wheat',
        name: 'Wheat',
        image: wheatImg,
        unit: 'KG',
        accent: 'from-yellow-600 to-amber-400',
        ...scopedTotals.wheat,
      },
      {
        key: 'jowar',
        name: 'Jowar',
        image: jowarImg,
        unit: 'KG',
        accent: 'from-emerald-700 to-emerald-500',
        ...scopedTotals.jowar,
      },
      {
        key: 'ragi',
        name: 'Ragi',
        image: ragiImg,
        unit: 'KG',
        accent: 'from-orange-700 to-amber-500',
        ...scopedTotals.ragi,
      },
      {
        key: 'sugar',
        name: 'Sugar',
        image: sugarImg,
        unit: 'KG',
        accent: 'from-teal-700 to-emerald-500',
        ...scopedTotals.sugar,
      },
    ],
    [scopedTotals]
  );

  // District-wise aggregation from scopedStockRows
  const districtBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        districtName: string;
        shopCount: number;
        allocatedShopCount: number;
        riceAlloc: number;
        wheatAlloc: number;
        jowarAlloc: number;
        ragiAlloc: number;
        sugarAlloc: number;
        totalAllocated: number;
        totalDistributed: number;
        totalRemaining: number;
      }
    >();

    for (const r of scopedStockRows) {
      const key = r.district_name;
      const existing = map.get(key) || {
        districtName: key,
        shopCount: 0,
        allocatedShopCount: 0,
        riceAlloc: 0,
        wheatAlloc: 0,
        jowarAlloc: 0,
        ragiAlloc: 0,
        sugarAlloc: 0,
        totalAllocated: 0,
        totalDistributed: 0,
        totalRemaining: 0,
      };
      existing.shopCount += 1;
      if (r.is_submitted === 1) existing.allocatedShopCount += 1;
      existing.riceAlloc += Number(r.allocated_rice_kg || 0);
      existing.wheatAlloc += Number(r.allocated_wheat_kg || 0);
      existing.jowarAlloc += Number(r.allocated_jowar_kg || 0);
      existing.ragiAlloc += Number(r.allocated_ragi_kg || 0);
      existing.sugarAlloc += Number(r.allocated_sugar_kg || 0);

      const alloc =
        Number(r.allocated_rice_kg || 0) +
        Number(r.allocated_wheat_kg || 0) +
        Number(r.allocated_jowar_kg || 0) +
        Number(r.allocated_ragi_kg || 0) +
        Number(r.allocated_sugar_kg || 0);
      const dist =
        Number(r.distributed_rice_kg || 0) +
        Number(r.distributed_wheat_kg || 0) +
        Number(r.distributed_jowar_kg || 0) +
        Number(r.distributed_ragi_kg || 0) +
        Number(r.distributed_sugar_kg || 0);

      existing.totalAllocated += alloc;
      existing.totalDistributed += dist;
      existing.totalRemaining = Math.max(0, existing.totalAllocated - existing.totalDistributed);
      map.set(key, existing);
    }

    return Array.from(map.values()).sort((a, b) => a.districtName.localeCompare(b.districtName));
  }, [scopedStockRows]);

  // Scoped Stock History & Official Records
  const scopedHistory = useMemo(() => {
    const shopLookup = new Map(shops.map((s) => [s.id, s]));
    return stockHistory.filter((h) => {
      const shopMeta = shopLookup.get(h.shop_id);
      const dId = h.district_id ?? shopMeta?.district_id;
      const tId = h.taluk_id ?? shopMeta?.taluk_id ?? null;
      if (selectedDistrictId !== '' && dId !== Number(selectedDistrictId)) return false;
      if (selectedTalukId !== '' && tId !== Number(selectedTalukId)) return false;
      if (selectedShopId !== '' && h.shop_id !== Number(selectedShopId)) return false;
      return true;
    });
  }, [stockHistory, shops, selectedDistrictId, selectedTalukId, selectedShopId]);

  const scopedOfficialRecords = useMemo(() => {
    return officialRecords.filter((rec) => {
      if (rec.month_year !== month) return false;
      if (selectedDistrictId !== '' && rec.district_id !== Number(selectedDistrictId)) return false;
      if (selectedTalukId !== '' && rec.taluk_id !== Number(selectedTalukId)) return false;
      if (selectedShopId !== '' && rec.shop_id !== Number(selectedShopId)) return false;
      return true;
    });
  }, [officialRecords, month, selectedDistrictId, selectedTalukId, selectedShopId]);

  // Scoped Report Rows (aligned with selected filters)
  const scopedReportRows = useMemo(() => {
    const shopLookup = new Map(shops.map((s) => [s.id, s]));
    return reportRows.filter((r) => {
      const shopMeta = shopLookup.get(r.shop_id);
      const tId = r.taluk_id ?? shopMeta?.taluk_id ?? null;
      if (selectedDistrictId !== '' && r.district_id !== Number(selectedDistrictId)) return false;
      if (selectedTalukId !== '' && tId !== Number(selectedTalukId)) return false;
      if (selectedShopId !== '' && r.shop_id !== Number(selectedShopId)) return false;
      return true;
    });
  }, [reportRows, shops, selectedDistrictId, selectedTalukId, selectedShopId]);

  const scopedDistrictReports = useMemo(() => {
    if (selectedDistrictId === '' && selectedTalukId === '' && selectedShopId === '') {
      return districtReport;
    }
    const map = new Map<number, DistrictReportRow>();
    for (const r of scopedReportRows) {
      const curr = map.get(r.district_id) || {
        district_id: r.district_id,
        district_name: r.district_name,
        total_beneficiaries: 0,
        received_count: 0,
        not_received_count: 0,
        completed_tokens: 0,
        pending_tokens: 0,
        cancelled_tokens: 0,
        total_distributed_kg: 0,
      };
      curr.total_beneficiaries += r.total_beneficiaries;
      curr.received_count += r.received_count;
      curr.not_received_count += r.not_received_count;
      curr.completed_tokens += r.completed_tokens;
      curr.pending_tokens += r.pending_tokens;
      curr.cancelled_tokens += r.cancelled_tokens;
      curr.total_distributed_kg +=
        r.distributed_rice_kg + r.distributed_wheat_kg + r.distributed_jowar_kg + r.distributed_ragi_kg + r.distributed_sugar_kg;
      map.set(r.district_id, curr);
    }
    return Array.from(map.values());
  }, [districtReport, scopedReportRows, selectedDistrictId, selectedTalukId, selectedShopId]);

  const unallocatedShops = useMemo(() => scopedStockRows.filter((r) => r.is_submitted === 0), [scopedStockRows]);
  const allocatedShops = useMemo(() => scopedStockRows.filter((r) => r.is_submitted === 1), [scopedStockRows]);

  const selectedUpdateShopRow = useMemo(() => {
    if (updShopId === '') return null;
    return allocatedShops.find((r) => r.shop_id === Number(updShopId)) || null;
  }, [allocatedShops, updShopId]);

  // Validation checks (zero negative stock!)
  const addValidation = useMemo(() => {
    const r = Number(addRice);
    const w = Number(addWheat);
    const j = Number(addJowar);
    const rg = Number(addRagi);
    const s = Number(addSugar);
    const allFinite = [r, w, j, rg, s].every((n) => Number.isFinite(n) && n >= 0);
    const total = allFinite ? r + w + j + rg + s : 0;
    let error = '';
    if (addShopId === '') error = 'Select an unallocated Fair Price Shop.';
    else if (!allFinite) error = 'All grain quantities must be zero or positive numbers (negative stock is not permitted).';
    else if (total <= 0) error = 'Total monthly allocation must be greater than 0 KG.';
    return { valid: !error, total, error, values: { r, w, j, rg, s } };
  }, [addShopId, addRice, addWheat, addJowar, addRagi, addSugar]);

  const updateValidation = useMemo(() => {
    const r = Number(updRice);
    const w = Number(updWheat);
    const j = Number(updJowar);
    const rg = Number(updRagi);
    const s = Number(updSugar);
    const allNonNeg = [r, w, j, rg, s].every((n) => Number.isFinite(n) && n >= 0);
    if (!selectedUpdateShopRow) {
      return { valid: false, error: 'Select an allocated Fair Price Shop to update.', totalNew: 0, totalDist: 0 };
    }
    if (!allNonNeg) {
      return { valid: false, error: 'Quantities cannot be negative.', totalNew: 0, totalDist: 0 };
    }
    const minViolations: string[] = [];
    if (r < selectedUpdateShopRow.distributed_rice_kg) minViolations.push(`Rice >= ${selectedUpdateShopRow.distributed_rice_kg} KG`);
    if (w < selectedUpdateShopRow.distributed_wheat_kg) minViolations.push(`Wheat >= ${selectedUpdateShopRow.distributed_wheat_kg} KG`);
    if (j < selectedUpdateShopRow.distributed_jowar_kg) minViolations.push(`Jowar >= ${selectedUpdateShopRow.distributed_jowar_kg} KG`);
    if (rg < selectedUpdateShopRow.distributed_ragi_kg) minViolations.push(`Ragi >= ${selectedUpdateShopRow.distributed_ragi_kg} KG`);
    if (s < selectedUpdateShopRow.distributed_sugar_kg) minViolations.push(`Sugar >= ${selectedUpdateShopRow.distributed_sugar_kg} KG`);

    if (minViolations.length > 0) {
      return {
        valid: false,
        error: `Cannot cause negative remaining stock. Minimum required: ${minViolations.join(', ')}.`,
        totalNew: r + w + j + rg + s,
        totalDist:
          selectedUpdateShopRow.distributed_rice_kg +
          selectedUpdateShopRow.distributed_wheat_kg +
          selectedUpdateShopRow.distributed_jowar_kg +
          selectedUpdateShopRow.distributed_ragi_kg +
          selectedUpdateShopRow.distributed_sugar_kg,
      };
    }

    if (updReason.trim().length < 5) {
      return {
        valid: false,
        error: 'Enter an official reason (minimum 5 characters) for the audit trail.',
        totalNew: r + w + j + rg + s,
        totalDist:
          selectedUpdateShopRow.distributed_rice_kg +
          selectedUpdateShopRow.distributed_wheat_kg +
          selectedUpdateShopRow.distributed_jowar_kg +
          selectedUpdateShopRow.distributed_ragi_kg +
          selectedUpdateShopRow.distributed_sugar_kg,
      };
    }

    if (approveWithAuthority && (!authorityOfficerName.trim() || !authorityPasscode)) {
      return {
        valid: false,
        error: 'Enter Government Authority Officer Name and Passcode to apply immediately.',
        totalNew: r + w + j + rg + s,
        totalDist:
          selectedUpdateShopRow.distributed_rice_kg +
          selectedUpdateShopRow.distributed_wheat_kg +
          selectedUpdateShopRow.distributed_jowar_kg +
          selectedUpdateShopRow.distributed_ragi_kg +
          selectedUpdateShopRow.distributed_sugar_kg,
      };
    }

    return {
      valid: true,
      error: '',
      totalNew: r + w + j + rg + s,
      totalDist:
        selectedUpdateShopRow.distributed_rice_kg +
        selectedUpdateShopRow.distributed_wheat_kg +
        selectedUpdateShopRow.distributed_jowar_kg +
        selectedUpdateShopRow.distributed_ragi_kg +
        selectedUpdateShopRow.distributed_sugar_kg,
    };
  }, [
    selectedUpdateShopRow,
    updRice,
    updWheat,
    updJowar,
    updRagi,
    updSugar,
    updReason,
    approveWithAuthority,
    authorityOfficerName,
    authorityPasscode,
  ]);

  function openAddPanel(preselectShopId?: number) {
    setLocalError('');
    setLocalSuccess('');
    const targetShop = preselectShopId ?? unallocatedShops[0]?.shop_id ?? '';
    setAddShopId(targetShop);
    setAddRice('0');
    setAddWheat('0');
    setAddJowar('0');
    setAddRagi('0');
    setAddSugar('0');
    setAddNotes('');
    setActivePanel('add');
  }

  function populateUpdateFields(row: StockRow) {
    setUpdShopId(row.shop_id);
    setUpdRice(String(row.allocated_rice_kg));
    setUpdWheat(String(row.allocated_wheat_kg));
    setUpdJowar(String(row.allocated_jowar_kg));
    setUpdRagi(String(row.allocated_ragi_kg));
    setUpdSugar(String(row.allocated_sugar_kg));
    setUpdReason('');
  }

  function openUpdatePanel(row?: StockRow) {
    setLocalError('');
    setLocalSuccess('');
    const chosen =
      row ||
      (selectedShopId !== '' ? allocatedShops.find((r) => r.shop_id === Number(selectedShopId)) : undefined) ||
      allocatedShops[0];
    if (chosen) {
      populateUpdateFields(chosen);
    } else {
      setUpdShopId('');
    }
    setActivePanel('update');
  }

  async function handleSaveAddAllocation(e: React.FormEvent) {
    e.preventDefault();
    setLocalError('');
    setLocalSuccess('');
    if (!addValidation.valid || addShopId === '') {
      setLocalError(addValidation.error);
      return;
    }

    setSavingAdd(true);
    try {
      const res = await apiFetch<{ id: number; shopCode: string; monthYear: string }>(
        '/api/admin/stock-allocations',
        {
          method: 'POST',
          token,
          body: {
            shopId: Number(addShopId),
            monthYear: month,
            riceKg: addValidation.values.r,
            wheatKg: addValidation.values.w,
            jowarKg: addValidation.values.j,
            ragiKg: addValidation.values.rg,
            sugarKg: addValidation.values.s,
            notes: addNotes.trim(),
          },
        }
      );
      setLocalSuccess(`Monthly allocation created for ${res.shopCode} (${res.monthYear}) and recorded in audit history.`);
      setAddNotes('');
      await onRefreshAll();
      setActivePanel('shopwise');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not save monthly allocation.');
    } finally {
      setSavingAdd(false);
    }
  }

  async function handleSaveUpdateAllocation(e: React.FormEvent) {
    e.preventDefault();
    setLocalError('');
    setLocalSuccess('');
    if (!updateValidation.valid || !selectedUpdateShopRow) {
      setLocalError(updateValidation.error);
      return;
    }

    setSavingUpdate(true);
    try {
      const created = await apiFetch<{ id: number }>('/api/admin/stock-corrections', {
        method: 'POST',
        token,
        body: {
          shopId: selectedUpdateShopRow.shop_id,
          monthYear: month,
          reqRiceKg: Number(updRice),
          reqWheatKg: Number(updWheat),
          reqJowarKg: Number(updJowar),
          reqRagiKg: Number(updRagi),
          reqSugarKg: Number(updSugar),
          reason: updReason.trim(),
        },
      });

      if (approveWithAuthority) {
        await apiFetch(`/api/admin/stock-corrections/${created.id}/review`, {
          method: 'POST',
          token,
          body: {
            decision: 'Approved',
            authorityOfficerName: authorityOfficerName.trim(),
            authorityPasscode,
            reviewNotes: `Approved inline during Monthly Ration Allocation update for ${selectedUpdateShopRow.shop_code}`,
          },
        });
        setAuthorityPasscode('');
        setLocalSuccess(
          `Allocation updated and immediately approved for ${selectedUpdateShopRow.shop_code} (${month}). Stock ledger refreshed.`
        );
      } else {
        setLocalSuccess(
          `Allocation revision request #${created.id} submitted for ${selectedUpdateShopRow.shop_code} (${month}) and awaiting Government Authority verification.`
        );
      }

      setUpdReason('');
      await onRefreshAll();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to update allocation.');
    } finally {
      setSavingUpdate(false);
    }
  }

  function handleDownloadCsv() {
    let headers: string[] = [];
    let rows: Array<Array<string | number>> = [];

    if (reportMode === 'monthly') {
      headers = [
        'Cycle',
        'Commodity',
        'Unit',
        'Allocated Quantity (KG)',
        'Distributed Quantity (KG)',
        'Remaining Quantity (KG)',
        'Utilization (%)',
      ];
      rows = commodityCards.map((c) => [
        month,
        c.name,
        c.unit,
        c.allocated,
        c.distributed,
        c.remaining,
        c.allocated > 0 ? Math.round((c.distributed / c.allocated) * 100) : 0,
      ]);
      rows.push([
        month,
        'TOTAL',
        'KG',
        scopedTotals.totalAllocated,
        scopedTotals.totalDistributed,
        scopedTotals.totalRemaining,
        scopedTotals.totalAllocated > 0
          ? Math.round((scopedTotals.totalDistributed / scopedTotals.totalAllocated) * 100)
          : 0,
      ]);
    } else if (reportMode === 'district') {
      headers = [
        'Cycle',
        'District',
        'Active Shops',
        'Allocated Shops',
        'Rice (KG)',
        'Wheat (KG)',
        'Jowar (KG)',
        'Ragi (KG)',
        'Sugar (KG)',
        'Total Allocated (KG)',
        'Total Distributed (KG)',
        'Remaining Stock (KG)',
      ];
      rows = districtBreakdown.map((d) => [
        month,
        `"${d.districtName.replace(/"/g, '""')}"`,
        d.shopCount,
        d.allocatedShopCount,
        d.riceAlloc,
        d.wheatAlloc,
        d.jowarAlloc,
        d.ragiAlloc,
        d.sugarAlloc,
        d.totalAllocated,
        d.totalDistributed,
        d.totalRemaining,
      ]);
    } else {
      headers = [
        'Cycle',
        'Shop Code',
        'Shop Name',
        'District',
        'Taluk',
        'Rice Alloc (KG)',
        'Rice Dist (KG)',
        'Wheat Alloc (KG)',
        'Wheat Dist (KG)',
        'Jowar Alloc (KG)',
        'Jowar Dist (KG)',
        'Ragi Alloc (KG)',
        'Ragi Dist (KG)',
        'Sugar Alloc (KG)',
        'Sugar Dist (KG)',
        'Total Allocated (KG)',
        'Total Distributed (KG)',
        'Remaining Stock (KG)',
      ];
      rows = scopedStockRows.map((r) => {
        const tAlloc =
          r.allocated_rice_kg +
          r.allocated_wheat_kg +
          r.allocated_jowar_kg +
          r.allocated_ragi_kg +
          r.allocated_sugar_kg;
        const tDist =
          r.distributed_rice_kg +
          r.distributed_wheat_kg +
          r.distributed_jowar_kg +
          r.distributed_ragi_kg +
          r.distributed_sugar_kg;
        return [
          month,
          r.shop_code,
          `"${r.shop_name.replace(/"/g, '""')}"`,
          `"${r.district_name.replace(/"/g, '""')}"`,
          `"${(r.taluk_name || '-').replace(/"/g, '""')}"`,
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
          tAlloc,
          tDist,
          Math.max(0, tAlloc - tDist),
        ];
      });
    }

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ration-${reportMode}-allocation-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const maxDistrictAlloc = Math.max(1, ...districtBreakdown.map((d) => d.totalAllocated));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ==================== 3D GOVERNMENT HEADER BANNER ==================== */}
      <section className={`${EMERALD_3D} relative overflow-hidden p-6 sm:p-8`}>
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-400/15 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 left-1/3 w-64 h-64 rounded-full bg-emerald-400/10 blur-3xl"
        />

        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold tracking-[0.2em] uppercase text-amber-300">
              <Wheat className="w-4 h-4 text-amber-300" />
              Public Distribution Supply Directorate · {selectedMonthLabel}
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-[#fffdf5]">
              MONTHLY RATION ALLOCATION MANAGEMENT
            </h2>
            <p className="text-sm text-emerald-100/80 leading-relaxed">
              Manage authorized monthly food grain allocations across districts, taluks, and Fair Price Shops with
              live remaining balance protection and immutable audit records.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-emerald-100/75">
              <span>
                Gov Feed:{' '}
                <strong className={govConnection?.connected ? 'text-emerald-300' : 'text-amber-300'}>
                  {govConnection?.connected ? govConnection.sourceName : 'Manual & Authority Mode'}
                </strong>
              </span>
              <span>·</span>
              <span>
                Authority Control:{' '}
                <strong className={authorityStatus.authorityConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                  {authorityStatus.authorityConfigured ? 'Configured' : 'Setup Pending'}
                </strong>
              </span>
              <span>·</span>
              <span className="font-mono text-amber-300/90 tabular-nums">Cycle: {month}</span>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openAddPanel()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold text-[#071b14] bg-gradient-to-b from-amber-300 via-amber-400 to-yellow-500 rounded-xl shadow-[0_8px_20px_rgba(245,158,11,0.35),inset_0_1px_0_rgba(255,255,255,0.6)] hover:brightness-105 active:translate-y-0.5 transition whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Add Monthly Allocation
            </button>

            <button
              type="button"
              onClick={() => openUpdatePanel()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold text-[#fffdf5] bg-[#164233] border border-amber-400/45 rounded-xl shadow-[0_8px_18px_rgba(0,0,0,0.3)] hover:bg-[#1b503e] transition whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-300" /> Update Allocation
            </button>

            <button
              type="button"
              disabled={syncingGovApi}
              onClick={() => void onSyncGovApi()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-amber-200 bg-black/30 border border-amber-400/30 rounded-xl hover:bg-black/45 disabled:opacity-60 transition whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${syncingGovApi ? 'animate-spin' : ''}`} />
              {syncingGovApi ? 'Syncing...' : 'Gov API Sync'}
            </button>
          </div>
        </div>
      </section>

      {/* Inline Validation / Operation Alerts */}
      {localSuccess && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-2xl bg-emerald-900/95 border border-emerald-400/50 text-emerald-50 px-5 py-3.5 text-sm shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
            <span>{localSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setLocalSuccess('')}
            className="text-emerald-200 hover:text-white"
            aria-label="Dismiss success notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {localError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl bg-red-950/95 border border-red-400/50 text-red-100 px-5 py-3.5 text-sm shadow-lg"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-300 shrink-0" />
            <span>{localError}</span>
          </div>
          <button
            type="button"
            onClick={() => setLocalError('')}
            className="text-red-200 hover:text-white"
            aria-label="Dismiss error alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== MONTH, YEAR & HIERARCHY 3D SELECTORS ==================== */}
      <section className={`${CREAM_3D} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-extrabold text-base text-[#071b14] flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-emerald-800" />
              MONTH AND YEAR SELECTION & HIERARCHY FILTER
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Filter official ration stock, allocation edits, history, and reports across Month, Year, District, Taluk,
              and Fair Price Shop.
            </p>
          </div>
          {(selectedDistrictId !== '' || selectedTalukId !== '' || selectedShopId !== '') && (
            <button
              type="button"
              onClick={() => {
                setSelectedDistrictId('');
                setSelectedTalukId('');
                setSelectedShopId('');
              }}
              className="no-print text-xs font-extrabold text-emerald-900 hover:text-amber-700 underline underline-offset-4 self-start sm:self-auto"
            >
              Clear Location Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label htmlFor="alloc-month" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Select Month
            </label>
            <select
              id="alloc-month"
              value={selectedMonthNum}
              onChange={(e) => onChangeMonth(`${selectedYear}-${e.target.value}`)}
              className={SELECT_3D}
            >
              {MONTH_NAMES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label} ({m.value})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="alloc-year" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Select Year
            </label>
            <select
              id="alloc-year"
              value={selectedYear}
              onChange={(e) => onChangeMonth(`${e.target.value}-${selectedMonthNum}`)}
              className={`${SELECT_3D} font-mono`}
            >
              {yearOptions.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="alloc-district" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Select District
            </label>
            <select
              id="alloc-district"
              value={selectedDistrictId}
              onChange={(e) => {
                setSelectedDistrictId(e.target.value === '' ? '' : Number(e.target.value));
                setSelectedTalukId('');
                setSelectedShopId('');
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

          <div>
            <label htmlFor="alloc-taluk" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Select Taluk
            </label>
            <select
              id="alloc-taluk"
              value={selectedTalukId}
              onChange={(e) => {
                setSelectedTalukId(e.target.value === '' ? '' : Number(e.target.value));
                setSelectedShopId('');
              }}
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

          <div>
            <label htmlFor="alloc-shop" className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-900 mb-1.5">
              Select Fair Price Shop
            </label>
            <select
              id="alloc-shop"
              value={selectedShopId}
              onChange={(e) => setSelectedShopId(e.target.value === '' ? '' : Number(e.target.value))}
              className={SELECT_3D}
            >
              <option value="">All Fair Price Shops ({filteredShopOptions.length})</option>
              {filteredShopOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shop_code} · {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* ==================== STOCK OVERVIEW (4 3D SUMMARY CARDS) ==================== */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-extrabold text-sm uppercase tracking-wider text-amber-300">
            STOCK OVERVIEW — {selectedMonthLabel}
          </h3>
          <span className="text-xs text-emerald-100/70 tabular-nums">
            Showing {scopedTotals.allocatedShopCount} allocated of {scopedTotals.activeShopCount} Fair Price Shops
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className={`${EMERALD_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-amber-300 uppercase tracking-wider">
              <span>Total Monthly Allocation</span>
              <Package className="w-4 h-4 text-amber-300" />
            </div>
            <p className="font-mono font-black text-3xl text-[#fffdf5] mt-3 tabular-nums">
              {scopedTotals.totalAllocated.toLocaleString()} <span className="text-base font-bold text-amber-300">KG</span>
            </p>
            <p className="text-xs text-emerald-100/75 mt-2">
              Combined Rice, Wheat, Jowar, Ragi & Sugar quota
            </p>
          </div>

          <div className={`${CREAM_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <span>Total Distributed Stock</span>
              <TrendingUp className="w-4 h-4 text-emerald-800" />
            </div>
            <p className="font-mono font-black text-3xl text-[#071b14] mt-3 tabular-nums">
              {scopedTotals.totalDistributed.toLocaleString()} <span className="text-base font-bold text-emerald-800">KG</span>
            </p>
            <p className="text-xs text-slate-600 mt-2 tabular-nums">
              {scopedTotals.totalAllocated > 0
                ? `${Math.min(100, Math.round((scopedTotals.totalDistributed / scopedTotals.totalAllocated) * 100))}% of monthly pool issued`
                : 'No ration stock distributed yet'}
            </p>
          </div>

          <div className={`${CREAM_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <span>Remaining Stock</span>
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="font-mono font-black text-3xl text-emerald-900 mt-3 tabular-nums">
              {scopedTotals.totalRemaining.toLocaleString()} <span className="text-base font-bold text-emerald-700">KG</span>
            </p>
            <p className="text-xs text-slate-600 mt-2">
              Verified available stock · Zero negative balance
            </p>
          </div>

          <div className={`${CREAM_3D} p-5 hover:-translate-y-1 transition-transform duration-300`}>
            <div className="flex items-center justify-between text-xs font-bold text-emerald-900 uppercase tracking-wider">
              <span>Active Ration Shops</span>
              <Store className="w-4 h-4 text-amber-700" />
            </div>
            <p className="font-mono font-black text-3xl text-[#071b14] mt-3 tabular-nums">
              {scopedTotals.activeShopCount}
            </p>
            <p className="text-xs text-slate-600 mt-2 tabular-nums">
              {scopedTotals.allocatedShopCount} submitted ·{' '}
              {Math.max(0, scopedTotals.activeShopCount - scopedTotals.allocatedShopCount)} pending cycle allocation
            </p>
          </div>
        </div>
      </section>

      {/* ==================== RATION ITEMS (5 SEPARATE 3D COMMODITY CARDS) ==================== */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display font-extrabold text-sm uppercase tracking-wider text-amber-300">
            RATION ITEMS — 5 ESSENTIAL COMMODITIES (KG)
          </h3>
          <span className="text-xs text-emerald-100/70">Allocated · Distributed · Remaining</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {commodityCards.map((item) => {
            const pctIssued =
              item.allocated > 0 ? Math.min(100, Math.round((item.distributed / item.allocated) * 100)) : 0;
            return (
              <div
                key={item.key}
                className={`${CREAM_3D} overflow-hidden flex flex-col hover:-translate-y-1.5 transition-all duration-300 group`}
              >
                <div className="relative h-36 overflow-hidden bg-[#0a231a]">
                  <ResilientImage
                    src={item.image}
                    alt={`${item.name} 3D Ration Supply`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071b14]/90 via-[#071b14]/25 to-transparent" />
                  <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
                        Unit · {item.unit}
                      </span>
                      <h4 className="font-display font-black text-xl text-[#fffdf5] leading-tight">
                        {item.name}
                      </h4>
                    </div>
                    <span className="font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                      {pctIssued}% Issued
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-semibold">Allocated</span>
                      <span className="font-mono font-extrabold text-[#071b14] tabular-nums">
                        {item.allocated.toLocaleString()} {item.unit}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-semibold">Distributed</span>
                      <span className="font-mono font-bold text-amber-800 tabular-nums">
                        {item.distributed.toLocaleString()} {item.unit}
                      </span>
                    </div>
                    <div className="pt-1.5 border-t border-emerald-900/10 flex items-center justify-between">
                      <span className="text-emerald-950 font-extrabold">Remaining</span>
                      <span className="font-mono font-black text-sm text-emerald-800 tabular-nums">
                        {item.remaining.toLocaleString()} {item.unit}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-2 rounded-full bg-emerald-950/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${item.accent} transition-all duration-500`}
                        style={{ width: `${pctIssued}%` }}
                      />
                    </div>
                    {allocatedShops.length > 0 && (
                      <button
                        type="button"
                        onClick={() => openUpdatePanel()}
                        className="no-print w-full py-1.5 text-[11px] font-extrabold text-emerald-900 hover:text-[#071b14] bg-emerald-950/5 hover:bg-amber-300/45 rounded-lg transition"
                      >
                        Adjust {item.name} Allocation
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ==================== ALLOCATION MANAGEMENT WORKSPACE ==================== */}
      <section className={`${CREAM_3D} overflow-hidden`}>
        <div className="px-6 py-4 bg-gradient-to-r from-[#0d2d22] to-[#081f17] text-[#fffdf5] flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-amber-400/30">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#fffdf5]">ALLOCATION MANAGEMENT</h3>
            <p className="text-xs text-emerald-100/75 mt-0.5">
              Switch between shop-wise records, district comparisons, audit history, and authorized stock updates.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {[
              { id: 'shopwise' as ManagementPanel, label: 'Shop-Wise Allocation', icon: Store },
              { id: 'districtwise' as ManagementPanel, label: 'District-Wise Allocation', icon: Building2 },
              { id: 'history' as ManagementPanel, label: 'Allocation History', icon: History },
              { id: 'add' as ManagementPanel, label: 'Add Monthly Allocation', icon: Plus },
              { id: 'update' as ManagementPanel, label: 'Update Allocation', icon: SlidersHorizontal },
            ].map((item) => {
              const Icon = item.icon;
              const active = activePanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'add') openAddPanel();
                    else if (item.id === 'update') openUpdatePanel();
                    else setActivePanel(item.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl transition whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 to-amber-500 text-[#071b14] shadow-[0_4px_14px_rgba(245,158,11,0.35)]'
                      : 'bg-white/10 text-emerald-100 hover:bg-white/15 border border-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* PANEL 1: SHOP-WISE ALLOCATION */}
        {activePanel === 'shopwise' && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-display font-extrabold text-base text-[#071b14]">
                  Shop-Wise Monthly Allocation ({searchedStockRows.length} Shops)
                </h4>
                <p className="text-xs text-slate-600">
                  Live allocated, distributed, and remaining stock balances for {selectedMonthLabel}.
                </p>
              </div>
              <div className="no-print relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search shop code, name, taluk..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-emerald-900/20 rounded-xl bg-white text-[#071b14] focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/85">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                    <th className="py-3 px-4">Fair Price Shop</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Rice (KG)</th>
                    <th className="py-3 px-3 text-right">Wheat (KG)</th>
                    <th className="py-3 px-3 text-right">Jowar (KG)</th>
                    <th className="py-3 px-3 text-right">Ragi (KG)</th>
                    <th className="py-3 px-3 text-right">Sugar (KG)</th>
                    <th className="py-3 px-3 text-right">Allocated</th>
                    <th className="py-3 px-3 text-right">Remaining</th>
                    <th className="no-print py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10">
                  {searchedStockRows.map((row) => {
                    const totAlloc =
                      row.allocated_rice_kg +
                      row.allocated_wheat_kg +
                      row.allocated_jowar_kg +
                      row.allocated_ragi_kg +
                      row.allocated_sugar_kg;
                    const totDist =
                      row.distributed_rice_kg +
                      row.distributed_wheat_kg +
                      row.distributed_jowar_kg +
                      row.distributed_ragi_kg +
                      row.distributed_sugar_kg;
                    const totRem = Math.max(0, totAlloc - totDist);
                    return (
                      <tr key={row.shop_id} className="hover:bg-amber-50/70 transition">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#071b14]">
                            <span className="font-mono text-emerald-900">{row.shop_code}</span> · {row.shop_name}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {row.district_name} · {row.taluk_name || '-'} · {row.village_name}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {row.is_submitted === 1 ? (
                            <span className="font-bold text-emerald-700">Allocated</span>
                          ) : (
                            <span className="font-bold text-amber-700">Not Allocated</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-[#071b14]">{row.allocated_rice_kg}</div>
                          <div className="text-[10px] text-slate-500">
                            Rem {Math.max(0, row.allocated_rice_kg - row.distributed_rice_kg)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-[#071b14]">{row.allocated_wheat_kg}</div>
                          <div className="text-[10px] text-slate-500">
                            Rem {Math.max(0, row.allocated_wheat_kg - row.distributed_wheat_kg)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-[#071b14]">{row.allocated_jowar_kg}</div>
                          <div className="text-[10px] text-slate-500">
                            Rem {Math.max(0, row.allocated_jowar_kg - row.distributed_jowar_kg)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-[#071b14]">{row.allocated_ragi_kg}</div>
                          <div className="text-[10px] text-slate-500">
                            Rem {Math.max(0, row.allocated_ragi_kg - row.distributed_ragi_kg)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="font-bold text-[#071b14]">{row.allocated_sugar_kg}</div>
                          <div className="text-[10px] text-slate-500">
                            Rem {Math.max(0, row.allocated_sugar_kg - row.distributed_sugar_kg)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-extrabold text-[#071b14] tabular-nums">
                          {totAlloc.toLocaleString()} KG
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-800 tabular-nums">
                          {totRem.toLocaleString()} KG
                        </td>
                        <td className="no-print py-3 px-4 text-right">
                          {row.is_submitted === 1 ? (
                            <button
                              type="button"
                              onClick={() => openUpdatePanel(row)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] hover:bg-[#154b38] rounded-lg shadow-sm whitespace-nowrap"
                            >
                              <SlidersHorizontal className="w-3 h-3 text-amber-300" /> Update
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAddPanel(row.shop_id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold text-[#071b14] bg-amber-300 hover:bg-amber-400 rounded-lg shadow-sm whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" /> Add Quota
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {searchedStockRows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        No Fair Price Shops match the current location or search filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PANEL 2: DISTRICT-WISE ALLOCATION */}
        {activePanel === 'districtwise' && (
          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-extrabold text-base text-[#071b14]">
                  District-Wise Monthly Ration Allocation ({districtBreakdown.length} Districts)
                </h4>
                <p className="text-xs text-slate-600">
                  Visual comparison of allocated, distributed, and remaining grain stock across districts for{' '}
                  {selectedMonthLabel}.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-emerald-900 tabular-nums">
                Total: {scopedTotals.totalAllocated.toLocaleString()} KG
              </span>
            </div>

            {/* Visual 3D Chart Bars */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {districtBreakdown.map((d) => {
                const barWidth = Math.round((d.totalAllocated / maxDistrictAlloc) * 100);
                const distRatio = d.totalAllocated > 0 ? Math.min(100, Math.round((d.totalDistributed / d.totalAllocated) * 100)) : 0;
                return (
                  <div
                    key={d.districtName}
                    className="p-4 rounded-2xl bg-white/90 border border-emerald-900/15 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h5 className="font-display font-extrabold text-sm text-[#071b14]">{d.districtName}</h5>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {d.allocatedShopCount} / {d.shopCount} Active Shops Allocated
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-black text-[#071b14]">{d.totalAllocated.toLocaleString()} KG</div>
                        <div className="text-[11px] font-bold text-emerald-800">
                          Rem: {d.totalRemaining.toLocaleString()} KG ({distRatio}% issued)
                        </div>
                      </div>
                    </div>
                    <div className="h-3 rounded-full bg-emerald-950/10 overflow-hidden shadow-inner">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0e3427] via-emerald-700 to-amber-500 transition-all duration-500"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 pt-1 text-[11px] font-mono tabular-nums text-center">
                      <div className="rounded-lg bg-emerald-950/5 py-1">
                        <span className="text-slate-500 block text-[10px]">Rice</span>
                        <strong className="text-[#071b14]">{d.riceAlloc}</strong>
                      </div>
                      <div className="rounded-lg bg-emerald-950/5 py-1">
                        <span className="text-slate-500 block text-[10px]">Wheat</span>
                        <strong className="text-[#071b14]">{d.wheatAlloc}</strong>
                      </div>
                      <div className="rounded-lg bg-emerald-950/5 py-1">
                        <span className="text-slate-500 block text-[10px]">Jowar</span>
                        <strong className="text-[#071b14]">{d.jowarAlloc}</strong>
                      </div>
                      <div className="rounded-lg bg-emerald-950/5 py-1">
                        <span className="text-slate-500 block text-[10px]">Ragi</span>
                        <strong className="text-[#071b14]">{d.ragiAlloc}</strong>
                      </div>
                      <div className="rounded-lg bg-emerald-950/5 py-1">
                        <span className="text-slate-500 block text-[10px]">Sugar</span>
                        <strong className="text-[#071b14]">{d.sugarAlloc}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
              {districtBreakdown.length === 0 && (
                <div className="col-span-full py-8 text-center text-xs text-slate-500">
                  No district allocation records match the selected filters.
                </div>
              )}
            </div>
          </div>
        )}

        {/* PANEL 3: ALLOCATION HISTORY */}
        {activePanel === 'history' && (
          <div className="p-6 space-y-6">
            <div>
              <h4 className="font-display font-extrabold text-base text-[#071b14]">
                Immutable Allocation Audit Ledger ({scopedHistory.length} Events)
              </h4>
              <p className="text-xs text-slate-600">
                Append-only history of monthly allocations, approved revisions, and distributions for {selectedMonthLabel}.
              </p>
            </div>

            <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/90 max-h-96 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold sticky top-0">
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-3">Shop & District</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3 text-right">Delta (R/W/J/Rg/S KG)</th>
                    <th className="py-2.5 px-3 text-right">Balance (R/W/J/Rg/S KG)</th>
                    <th className="py-2.5 px-4">Actor & Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10">
                  {scopedHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-amber-50/60">
                      <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">{h.created_at}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#071b14]">
                          {h.shop_code} · {h.shop_name}
                        </div>
                        <div className="text-[11px] text-slate-500">{h.district_name}</div>
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-emerald-900">{h.action_type}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#071b14]">
                        {h.rice_delta_kg}/{h.wheat_delta_kg}/{h.jowar_delta_kg}/{h.ragi_delta_kg}/{h.sugar_delta_kg}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-emerald-900">
                        {h.rice_balance_kg}/{h.wheat_balance_kg}/{h.jowar_balance_kg}/{h.ragi_balance_kg}/
                        {h.sugar_balance_kg}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">
                        <div className="font-bold text-[#071b14]">
                          {h.actor_name} <span className="text-[10px] font-mono text-slate-500">({h.actor_role})</span>
                        </div>
                        <div className="text-[11px] text-slate-600">{h.notes}</div>
                      </td>
                    </tr>
                  ))}
                  {scopedHistory.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No allocation history events recorded for {selectedMonthLabel} under this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {corrections.length > 0 && (
              <div className="space-y-2">
                <h5 className="font-display font-extrabold text-sm text-[#071b14]">
                  Revision & Authority Review Queue ({corrections.length})
                </h5>
                <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/90">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                        <th className="py-2.5 px-4">Shop & Cycle</th>
                        <th className="py-2.5 px-3 text-right">Previous (R/W/J/Rg/S)</th>
                        <th className="py-2.5 px-3 text-right">Requested (R/W/J/Rg/S)</th>
                        <th className="py-2.5 px-3">Reason</th>
                        <th className="py-2.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-emerald-900/10">
                      {corrections
                        .filter((c) => selectedShopId === '' || c.shop_id === Number(selectedShopId))
                        .map((c) => (
                          <tr key={c.id} className="hover:bg-amber-50/60">
                            <td className="py-2.5 px-4">
                              <span className="font-mono font-bold text-[#071b14]">{c.shop_code}</span> · {c.shop_name}
                              <div className="text-[11px] text-slate-500">{c.requested_at}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                              {c.orig_rice_kg}/{c.orig_wheat_kg}/{c.orig_jowar_kg}/{c.orig_ragi_kg}/{c.orig_sugar_kg}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-[#071b14]">
                              {c.req_rice_kg}/{c.req_wheat_kg}/{c.req_jowar_kg}/{c.req_ragi_kg}/{c.req_sugar_kg}
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 max-w-xs">{c.reason}</td>
                            <td className="py-2.5 px-4 font-bold">
                              <span
                                className={
                                  c.status === 'Approved'
                                    ? 'text-emerald-700'
                                    : c.status === 'Rejected'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                }
                              >
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* PANEL 4: ADD MONTHLY ALLOCATION */}
        {activePanel === 'add' && (
          <form onSubmit={handleSaveAddAllocation} className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-extrabold text-base text-[#071b14]">
                  Add Monthly Allocation — {selectedMonthLabel}
                </h4>
                <p className="text-xs text-slate-600">
                  Initialize an official monthly allocation for any Fair Price Shop that does not yet have a cycle
                  quota in {month}.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-800">
                {unallocatedShops.length} Unallocated Shops Available
              </span>
            </div>

            {unallocatedShops.length === 0 ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-[#071b14] space-y-3">
                <p className="font-bold">
                  All Fair Price Shops in the current filter already have allocations submitted for {selectedMonthLabel}.
                </p>
                <p className="text-xs text-slate-700">
                  To revise an existing shop allocation safely without violating stock immutability, use Update Allocation.
                  Or select an upcoming Month & Year at the top to initialize a new cycle.
                </p>
                <button
                  type="button"
                  onClick={() => openUpdatePanel()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] rounded-xl hover:bg-[#154b38]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" /> Go to Update Allocation
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="add-shop-select" className="block text-xs font-extrabold text-emerald-950 mb-1.5">
                      Fair Price Shop (Unallocated in {month})
                    </label>
                    <select
                      id="add-shop-select"
                      value={addShopId}
                      onChange={(e) => setAddShopId(e.target.value === '' ? '' : Number(e.target.value))}
                      className={SELECT_3D}
                      required
                    >
                      <option value="">Choose Fair Price Shop...</option>
                      {unallocatedShops.map((s) => (
                        <option key={s.shop_id} value={s.shop_id}>
                          {s.shop_code} · {s.shop_name} ({s.district_name})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="add-notes" className="block text-xs font-extrabold text-emerald-950 mb-1.5">
                      Allocation Order Reference / Notes
                    </label>
                    <input
                      id="add-notes"
                      type="text"
                      value={addNotes}
                      onChange={(e) => setAddNotes(e.target.value)}
                      placeholder="e.g., Monthly District Supply Order #2026-12"
                      className={INPUT_3D}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
                  {[
                    { id: 'add-rice', label: 'Rice (KG)', val: addRice, set: setAddRice },
                    { id: 'add-wheat', label: 'Wheat (KG)', val: addWheat, set: setAddWheat },
                    { id: 'add-jowar', label: 'Jowar (KG)', val: addJowar, set: setAddJowar },
                    { id: 'add-ragi', label: 'Ragi (KG)', val: addRagi, set: setAddRagi },
                    { id: 'add-sugar', label: 'Sugar (KG)', val: addSugar, set: setAddSugar },
                  ].map((field) => (
                    <div key={field.id} className="p-3 rounded-2xl bg-white/80 border border-emerald-900/15 space-y-1.5">
                      <label htmlFor={field.id} className="block text-xs font-extrabold text-[#071b14]">
                        {field.label}
                      </label>
                      <input
                        id={field.id}
                        type="number"
                        min={0}
                        step="0.5"
                        value={field.val}
                        onChange={(e) => field.set(e.target.value)}
                        className={INPUT_3D}
                        required
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-emerald-900/10">
                  <div className="text-xs">
                    <span className="font-bold text-slate-600">Total New Monthly Allocation: </span>
                    <strong className="font-mono text-base text-[#071b14] tabular-nums">
                      {addValidation.total.toLocaleString()} KG
                    </strong>
                    {!addValidation.valid && (
                      <p className="text-red-700 font-semibold mt-1">{addValidation.error}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={savingAdd || !addValidation.valid}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-extrabold text-[#071b14] bg-gradient-to-b from-amber-300 to-amber-500 rounded-xl shadow hover:brightness-105 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    {savingAdd ? 'Saving Allocation...' : 'Confirm & Save Allocation'}
                  </button>
                </div>
              </>
            )}
          </form>
        )}

        {/* PANEL 5: UPDATE ALLOCATION */}
        {activePanel === 'update' && (
          <form onSubmit={handleSaveUpdateAllocation} className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-display font-extrabold text-base text-[#071b14]">
                  Update Monthly Allocation — {selectedMonthLabel}
                </h4>
                <p className="text-xs text-slate-600">
                  Submit an authorized allocation adjustment. Quantities cannot go below already distributed stock.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900">
                <Lock className="w-3.5 h-3.5" /> Zero-Negative-Stock Guard Active
              </span>
            </div>

            {allocatedShops.length === 0 ? (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-[#071b14] space-y-3">
                <p className="font-bold">No shops have submitted allocations for {selectedMonthLabel} yet.</p>
                <button
                  type="button"
                  onClick={() => openAddPanel()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-[#071b14] bg-amber-300 rounded-xl hover:bg-amber-400"
                >
                  <Plus className="w-3.5 h-3.5" /> Add First Monthly Allocation
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="upd-shop-select" className="block text-xs font-extrabold text-emerald-950 mb-1.5">
                      Select Fair Price Shop
                    </label>
                    <select
                      id="upd-shop-select"
                      value={updShopId}
                      onChange={(e) => {
                        const nextId = e.target.value === '' ? '' : Number(e.target.value);
                        if (nextId !== '') {
                          const found = allocatedShops.find((r) => r.shop_id === nextId);
                          if (found) populateUpdateFields(found);
                        } else {
                          setUpdShopId('');
                        }
                      }}
                      className={SELECT_3D}
                    >
                      {allocatedShops.map((r) => (
                        <option key={r.shop_id} value={r.shop_id}>
                          {r.shop_code} · {r.shop_name} ({r.district_name})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="upd-reason" className="block text-xs font-extrabold text-emerald-950 mb-1.5">
                      Official Revision Reason (Required, min 5 chars)
                    </label>
                    <input
                      id="upd-reason"
                      type="text"
                      value={updReason}
                      onChange={(e) => setUpdReason(e.target.value)}
                      placeholder="e.g., Additional festive rice quota sanctioned for ward"
                      className={INPUT_3D}
                      required
                    />
                  </div>
                </div>

                {selectedUpdateShopRow && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                      {[
                        {
                          id: 'upd-rice',
                          label: 'Rice (KG)',
                          val: updRice,
                          set: setUpdRice,
                          cur: selectedUpdateShopRow.allocated_rice_kg,
                          dist: selectedUpdateShopRow.distributed_rice_kg,
                        },
                        {
                          id: 'upd-wheat',
                          label: 'Wheat (KG)',
                          val: updWheat,
                          set: setUpdWheat,
                          cur: selectedUpdateShopRow.allocated_wheat_kg,
                          dist: selectedUpdateShopRow.distributed_wheat_kg,
                        },
                        {
                          id: 'upd-jowar',
                          label: 'Jowar (KG)',
                          val: updJowar,
                          set: setUpdJowar,
                          cur: selectedUpdateShopRow.allocated_jowar_kg,
                          dist: selectedUpdateShopRow.distributed_jowar_kg,
                        },
                        {
                          id: 'upd-ragi',
                          label: 'Ragi (KG)',
                          val: updRagi,
                          set: setUpdRagi,
                          cur: selectedUpdateShopRow.allocated_ragi_kg,
                          dist: selectedUpdateShopRow.distributed_ragi_kg,
                        },
                        {
                          id: 'upd-sugar',
                          label: 'Sugar (KG)',
                          val: updSugar,
                          set: setUpdSugar,
                          cur: selectedUpdateShopRow.allocated_sugar_kg,
                          dist: selectedUpdateShopRow.distributed_sugar_kg,
                        },
                      ].map((f) => {
                        const parsed = Number(f.val);
                        const rem = Number.isFinite(parsed) ? parsed - f.dist : -1;
                        const invalidField = !Number.isFinite(parsed) || parsed < 0 || rem < 0;
                        return (
                          <div
                            key={f.id}
                            className={`p-3.5 rounded-2xl border space-y-2 ${
                              invalidField ? 'bg-red-50 border-red-300' : 'bg-white/85 border-emerald-900/15'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs">
                              <label htmlFor={f.id} className="font-extrabold text-[#071b14]">
                                {f.label}
                              </label>
                              <span className="font-mono text-[11px] text-slate-500">Cur: {f.cur}</span>
                            </div>
                            <input
                              id={f.id}
                              type="number"
                              min={f.dist}
                              step="0.5"
                              value={f.val}
                              onChange={(e) => f.set(e.target.value)}
                              className={INPUT_3D}
                              required
                            />
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                              <span className="text-slate-600">Min: {f.dist}</span>
                              <span className={rem < 0 ? 'font-bold text-red-700' : 'font-bold text-emerald-800'}>
                                Rem: {Number.isFinite(parsed) ? rem : '—'} KG
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {authorityStatus.authorityConfigured && (
                      <div className="rounded-2xl border border-emerald-900/15 bg-emerald-950/5 p-4 space-y-3">
                        <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#071b14] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={approveWithAuthority}
                            onChange={(e) => setApproveWithAuthority(e.target.checked)}
                            className="rounded border-emerald-800 text-emerald-900 focus:ring-amber-400"
                          />
                          Apply immediately using Authorized Government Authority verification
                        </label>
                        {approveWithAuthority && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <input
                              type="text"
                              value={authorityOfficerName}
                              onChange={(e) => setAuthorityOfficerName(e.target.value)}
                              placeholder="Authority Officer Name"
                              className="px-3.5 py-2 text-xs border border-emerald-900/20 rounded-xl bg-white text-[#071b14]"
                            />
                            <input
                              type="password"
                              value={authorityPasscode}
                              onChange={(e) => setAuthorityPasscode(e.target.value)}
                              placeholder="Government Authority Passcode"
                              className="px-3.5 py-2 text-xs border border-emerald-900/20 rounded-xl bg-white text-[#071b14]"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-emerald-900/10">
                      <div className="text-xs">
                        <span className="text-slate-600 font-semibold">Projected Shop Total: </span>
                        <strong className="font-mono text-base text-[#071b14] tabular-nums">
                          {updateValidation.totalNew.toLocaleString()} KG
                        </strong>{' '}
                        <span className="font-mono text-emerald-800 tabular-nums">
                          (Remaining: {Math.max(0, updateValidation.totalNew - updateValidation.totalDist).toLocaleString()}{' '}
                          KG)
                        </span>
                        {updateValidation.error && (
                          <p className="text-red-700 font-semibold mt-1">{updateValidation.error}</p>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={savingUpdate || !updateValidation.valid}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] hover:bg-[#154b38] rounded-xl shadow disabled:opacity-50 whitespace-nowrap"
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-300" />
                        {savingUpdate
                          ? 'Submitting...'
                          : approveWithAuthority
                            ? 'Save & Apply Immediately'
                            : 'Submit Allocation Update'}
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </form>
        )}
      </section>

      {/* ==================== REPORTS SECTION (MONTHLY / DISTRICT / SHOP + CSV + PRINT) ==================== */}
      <section className={`${CREAM_3D} overflow-hidden`}>
        <div className="px-6 py-4 border-b border-emerald-900/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#071b14] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-emerald-800" />
              RATION ALLOCATION REPORTS — {selectedMonthLabel}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Official Monthly, District-Wise, and Shop-Wise reports generated from live database records.
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {[
              { id: 'monthly' as ReportViewMode, label: 'Monthly Allocation Report' },
              { id: 'district' as ReportViewMode, label: 'District-Wise Report' },
              { id: 'shop' as ReportViewMode, label: 'Shop-Wise Report' },
            ].map((rm) => (
              <button
                key={rm.id}
                type="button"
                onClick={() => setReportMode(rm.id)}
                className={`px-3 py-1.5 text-xs font-extrabold rounded-xl transition whitespace-nowrap ${
                  reportMode === rm.id
                    ? 'bg-[#0e3427] text-amber-300 shadow'
                    : 'bg-emerald-950/5 text-[#071b14] hover:bg-emerald-950/10'
                }`}
              >
                {rm.label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-[#071b14] bg-gradient-to-b from-amber-300 to-amber-400 rounded-xl shadow hover:brightness-105 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-[#fffdf5] bg-[#143c2f] rounded-xl shadow hover:bg-[#1a4e3d] whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 text-amber-300" /> Print
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {reportMode === 'monthly' && (
            <div className="space-y-4">
              {reportSummary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-emerald-900/10">
                    <span className="text-slate-500">Registered Ration Cards</span>
                    <div className="font-mono font-black text-lg text-[#071b14] tabular-nums mt-0.5">
                      {reportSummary.total_registered_customers.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-emerald-900/10">
                    <span className="text-slate-500">Cards Collected</span>
                    <div className="font-mono font-black text-lg text-emerald-800 tabular-nums mt-0.5">
                      {reportSummary.received_count.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-emerald-900/10">
                    <span className="text-slate-500">Completed Tokens</span>
                    <div className="font-mono font-black text-lg text-[#071b14] tabular-nums mt-0.5">
                      {reportSummary.completed_tokens.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-emerald-900/10">
                    <span className="text-slate-500">Pending / Queued Tokens</span>
                    <div className="font-mono font-black text-lg text-amber-700 tabular-nums mt-0.5">
                      {reportSummary.pending_tokens.toLocaleString()}
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/90">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                      <th className="py-3 px-4">Ration Commodity</th>
                      <th className="py-3 px-3">Unit</th>
                      <th className="py-3 px-3 text-right">Allocated Quantity</th>
                      <th className="py-3 px-3 text-right">Distributed Quantity</th>
                      <th className="py-3 px-3 text-right">Remaining Quantity</th>
                      <th className="py-3 px-4 text-right">Distribution %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-900/10">
                    {commodityCards.map((c) => {
                      const pct = c.allocated > 0 ? Math.min(100, Math.round((c.distributed / c.allocated) * 100)) : 0;
                      return (
                        <tr key={c.key} className="hover:bg-amber-50/60">
                          <td className="py-3 px-4 font-extrabold text-[#071b14]">{c.name}</td>
                          <td className="py-3 px-3 font-mono">{c.unit}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                            {c.allocated.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-amber-800 font-bold tabular-nums">
                            {c.distributed.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-emerald-800 font-extrabold tabular-nums">
                            {c.remaining.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">{pct}%</td>
                        </tr>
                      );
                    })}
                    <tr className="bg-emerald-950/5 font-extrabold text-[#071b14]">
                      <td className="py-3 px-4">TOTAL CYCLE STOCK</td>
                      <td className="py-3 px-3 font-mono">KG</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {scopedTotals.totalAllocated.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-800">
                        {scopedTotals.totalDistributed.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-900">
                        {scopedTotals.totalRemaining.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {scopedTotals.totalAllocated > 0
                          ? Math.min(100, Math.round((scopedTotals.totalDistributed / scopedTotals.totalAllocated) * 100))
                          : 0}
                        %
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {reportMode === 'district' && (
            <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/90">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                    <th className="py-3 px-4">District</th>
                    <th className="py-3 px-3 text-right">Shops (Alloc/Total)</th>
                    <th className="py-3 px-3 text-right">Rice / Wheat / Jowar / Ragi / Sugar (KG)</th>
                    <th className="py-3 px-3 text-right">Total Allocated</th>
                    <th className="py-3 px-3 text-right">Distributed</th>
                    <th className="py-3 px-3 text-right">Remaining</th>
                    <th className="py-3 px-4 text-right">Cards Served</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10">
                  {districtBreakdown.map((d) => {
                    const repD = scopedDistrictReports.find((x) => x.district_name === d.districtName);
                    return (
                      <tr key={d.districtName} className="hover:bg-amber-50/60">
                        <td className="py-3 px-4 font-extrabold text-[#071b14]">{d.districtName}</td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {d.allocatedShopCount} / {d.shopCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {d.riceAlloc}/{d.wheatAlloc}/{d.jowarAlloc}/{d.ragiAlloc}/{d.sugarAlloc}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                          {d.totalAllocated.toLocaleString()} KG
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-amber-800 font-bold tabular-nums">
                          {d.totalDistributed.toLocaleString()} KG
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-emerald-800 font-extrabold tabular-nums">
                          {d.totalRemaining.toLocaleString()} KG
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {repD ? `${repD.received_count} / ${repD.total_beneficiaries}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {reportMode === 'shop' && (
            <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/90">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                    <th className="py-3 px-4">Shop & Hierarchy</th>
                    <th className="py-3 px-3 text-right">Allocated (R/W/J/Rg/S KG)</th>
                    <th className="py-3 px-3 text-right">Total Allocated</th>
                    <th className="py-3 px-3 text-right">Total Distributed</th>
                    <th className="py-3 px-3 text-right">Remaining Stock</th>
                    <th className="py-3 px-4 text-right">Cards Served</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10">
                  {scopedStockRows.map((row) => {
                    const totAlloc =
                      row.allocated_rice_kg +
                      row.allocated_wheat_kg +
                      row.allocated_jowar_kg +
                      row.allocated_ragi_kg +
                      row.allocated_sugar_kg;
                    const totDist =
                      row.distributed_rice_kg +
                      row.distributed_wheat_kg +
                      row.distributed_jowar_kg +
                      row.distributed_ragi_kg +
                      row.distributed_sugar_kg;
                    const repShop = scopedReportRows.find((r) => r.shop_id === row.shop_id);
                    return (
                      <tr key={row.shop_id} className="hover:bg-amber-50/60">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#071b14]">
                            {row.shop_code} · {row.shop_name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {row.district_name} · {row.taluk_name || '-'}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {row.allocated_rice_kg}/{row.allocated_wheat_kg}/{row.allocated_jowar_kg}/
                          {row.allocated_ragi_kg}/{row.allocated_sugar_kg}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold tabular-nums">
                          {totAlloc.toLocaleString()} KG
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-amber-800 tabular-nums">
                          {totDist.toLocaleString()} KG
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-800 tabular-nums">
                          {Math.max(0, totAlloc - totDist).toLocaleString()} KG
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {repShop ? `${repShop.received_count} / ${repShop.total_beneficiaries}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* ==================== OFFICIAL GOV LEDGER & DISPATCH PIPELINE ==================== */}
      <section className={`${CREAM_3D} overflow-hidden no-print`}>
        <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-900/15">
          <div>
            <h4 className="font-display font-extrabold text-base text-[#071b14] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-emerald-800" />
              Official Government Records & Shop Dispatch Pipeline ({scopedOfficialRecords.length} Records)
            </h4>
            <p className="text-xs text-slate-600">
              Immutable versioned feed from Government API · Forward verified cycle orders to Fair Price Shop Owners.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGovLedger((prev) => !prev)}
            className="px-4 py-2 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] hover:bg-[#154b38] rounded-xl transition whitespace-nowrap self-start sm:self-auto"
          >
            {showGovLedger ? 'Hide Gov Dispatch Ledger' : 'Open Gov Dispatch Ledger'}
          </button>
        </div>

        {showGovLedger && (
          <div className="p-6 space-y-6">
            {versionHistory && (
              <div className="rounded-2xl bg-amber-50 border-2 border-amber-400 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h5 className="font-display font-extrabold text-[#071b14] flex items-center gap-2">
                    <History className="w-4 h-4 text-amber-800" />
                    Immutable Version History — {versionHistory.shopLabel}
                  </h5>
                  <button
                    type="button"
                    onClick={onCloseVersionHistory}
                    className="text-xs font-bold text-slate-600 hover:text-[#071b14]"
                  >
                    Close
                  </button>
                </div>
                <div className="overflow-x-auto bg-white border border-amber-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-amber-50 border-b border-amber-200 text-slate-700 font-bold">
                        <th className="py-2 px-3">Cycle · Ver</th>
                        <th className="py-2 px-3">Gov Ref · Status</th>
                        <th className="py-2 px-3">Date & Timings</th>
                        <th className="py-2 px-3 text-right">Stock (R/W/J/Rg/S KG)</th>
                        <th className="py-2 px-3">Synced & Forwarded</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {versionHistory.versions.map((v) => (
                        <tr key={v.id}>
                          <td className="py-2 px-3 font-mono font-bold text-[#071b14]">
                            {v.month_year} · v{v.version_number}
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-mono">{v.gov_source_ref}</span> ·{' '}
                            <span className="font-bold text-emerald-700">{v.verification_status}</span>
                          </td>
                          <td className="py-2 px-3 font-mono">
                            {v.distribution_date} ({v.start_time}–{v.end_time})
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {v.rice_kg}/{v.wheat_kg}/{v.jowar_kg}/{v.ragi_kg}/{v.sugar_kg}
                          </td>
                          <td className="py-2 px-3 text-slate-600">
                            <div>Sync: {v.retrieved_at}</div>
                            {v.admin_forwarded_at && (
                              <div className="text-emerald-700 font-semibold">Forwarded: {v.admin_forwarded_at}</div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="overflow-x-auto border border-emerald-900/15 rounded-2xl bg-white/90">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-950/5 border-b border-emerald-900/15 text-emerald-950 font-extrabold">
                    <th className="py-3 px-4">Shop & Hierarchy</th>
                    <th className="py-3 px-3">Version · Gov Ref</th>
                    <th className="py-3 px-3">Date & Window</th>
                    <th className="py-3 px-3 text-right">Official Stock (R/W/J/Rg/S KG)</th>
                    <th className="py-3 px-4 text-right">Dispatch Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10">
                  {scopedOfficialRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-amber-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#071b14]">
                          {rec.shop_code} · {rec.shop_name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {rec.district_name} · {rec.taluk_name} · {rec.village_name}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono font-bold text-[#071b14]">
                          {rec.month_year} · v{rec.version_number}
                        </div>
                        <div className="font-mono text-slate-600">{rec.gov_source_ref}</div>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <div className="font-bold text-[#071b14]">{rec.distribution_date}</div>
                        <div className="text-slate-600">
                          {rec.start_time} – {rec.end_time}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-[#071b14]">
                        {rec.rice_kg}/{rec.wheat_kg}/{rec.jowar_kg}/{rec.ragi_kg}/{rec.sugar_kg}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void onViewVersions(rec.shop_id, `${rec.shop_code} · ${rec.shop_name}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-[#071b14] bg-emerald-950/10 rounded-lg hover:bg-emerald-950/20"
                          >
                            <History className="w-3 h-3" /> Versions
                          </button>
                          {rec.admin_forward_id ? (
                            <span className="text-xs font-bold text-emerald-700">Forwarded</span>
                          ) : (
                            <button
                              type="button"
                              disabled={forwardingId === rec.id}
                              onClick={() => void onForwardToShop(rec.id)}
                              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-extrabold text-[#fffdf5] bg-[#0e3427] rounded-lg hover:bg-[#144736] disabled:opacity-60"
                            >
                              <Send className="w-3 h-3" />
                              {forwardingId === rec.id ? 'Forwarding...' : 'Forward to Shop'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {scopedOfficialRecords.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        No official records found for {selectedMonthLabel}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-emerald-900/15 rounded-2xl bg-white/90 overflow-hidden">
                <div className="px-4 py-3 bg-emerald-950/5 border-b border-emerald-900/15 flex items-center justify-between text-xs font-extrabold text-[#071b14]">
                  <span>Official Dispatch Chain (Admin → Shop → Customers)</span>
                  <span className="font-mono text-emerald-800">{officialForwards.length}</span>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-emerald-900/10 text-xs">
                  {officialForwards.slice(0, 20).map((fw) => (
                    <div key={fw.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#071b14]">
                          {fw.shop_code} · v{fw.version_number}
                        </span>
                        <span className="text-slate-500 ml-2">{fw.month_year}</span>
                      </div>
                      <div className="text-right">
                        {fw.shop_forward_id ? (
                          <span className="font-bold text-emerald-700">Delivered ({fw.recipient_count} cards)</span>
                        ) : (
                          <span className="font-semibold text-amber-700">Pending Shop Forward</span>
                        )}
                      </div>
                    </div>
                  ))}
                  {officialForwards.length === 0 && (
                    <div className="py-6 text-center text-slate-500">No dispatches logged yet.</div>
                  )}
                </div>
              </div>

              <div className="border border-emerald-900/15 rounded-2xl bg-white/90 overflow-hidden">
                <div className="px-4 py-3 bg-emerald-950/5 border-b border-emerald-900/15 flex items-center justify-between text-xs font-extrabold text-[#071b14]">
                  <span>Government API Sync Attempts</span>
                  <span className="font-mono text-emerald-800">{syncLogs.length}</span>
                </div>
                <div className="max-h-56 overflow-y-auto divide-y divide-emerald-900/10 text-xs">
                  {syncLogs.slice(0, 20).map((lg) => (
                    <div key={lg.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#071b14]">{lg.actor_name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{lg.synced_at}</div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`font-bold ${
                            lg.sync_status === 'Connected'
                              ? 'text-emerald-700'
                              : lg.sync_status === 'Unavailable'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {lg.sync_status}
                        </span>
                        <div className="font-mono text-[11px] text-slate-500">{lg.records_processed} records</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
