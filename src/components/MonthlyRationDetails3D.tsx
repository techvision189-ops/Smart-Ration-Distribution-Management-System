import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, Calendar, Download, FileText, Filter, MapPin, Package, Search, ShieldCheck, Sparkles, Store, TrendingUp } from 'lucide-react';
import type { District, GovConnectionStatus, Taluk } from '../types';
import { getCurrentMonthIST } from '../utils/dateIST';
import { ResilientImage } from './ResilientImage';

const RICE_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';
const WHEAT_IMG = '/src/assets/images/commodity_wheat_1796812992599.jpg';
const JOWAR_IMG = '/src/assets/images/commodity_jowar_1796812990349.jpg';
const HERO_3D_IMG = '/src/assets/images/smart_ration_3d_hero_1796901052032.jpg';

interface StockAggregateRow {
  id: number;
  name: string;
  code?: string;
  district_name?: string;
  taluk_name?: string;
  village_name?: string;
  shop_code?: string;
  shop_name?: string;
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
}

interface MonthlyRationDetails3DProps {
  currentMonth: string;
  govConnection: GovConnectionStatus | null;
  districts: District[];
  taluks: Taluk[];
  districtStocks: StockAggregateRow[];
  villageStocks: StockAggregateRow[];
  shopStocks: StockAggregateRow[];
  onBackToService: () => void;
}

export function MonthlyRationDetails3D({
  currentMonth,
  govConnection,
  districts,
  taluks,
  districtStocks,
  villageStocks,
  shopStocks,
  onBackToService,
}: MonthlyRationDetails3DProps) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState('2026');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedTaluk, setSelectedTaluk] = useState<string>('All');
  const [viewLevel, setViewLevel] = useState<'district' | 'village' | 'shop'>('district');
  const [searchQuery, setSearchQuery] = useState('');

  const yearsList = ['2026', '2025', '2024'];
  const monthsList = [
    'January 2026', 'February 2026', 'March 2026', 'April 2026',
    'May 2026', 'June 2026', 'July 2026', 'August 2026',
    'September 2026', 'October 2026', 'November 2026', 'December 2026'
  ];

  const filteredRows = useMemo(() => {
    let rows = viewLevel === 'village' ? villageStocks : viewLevel === 'shop' ? shopStocks : districtStocks;
    if (selectedDistrict !== 'All') {
      rows = rows.filter((r) => (r.district_name || r.name) === selectedDistrict);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          (r.district_name || '').toLowerCase().includes(q) ||
          (r.shop_code || '').toLowerCase().includes(q) ||
          (r.shop_name || '').toLowerCase().includes(q)
      );
    }
    return rows;
  }, [viewLevel, districtStocks, villageStocks, shopStocks, selectedDistrict, searchQuery]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        riceAlloc: acc.riceAlloc + (r.allocated_rice_kg || 0),
        riceDist: acc.riceDist + (r.distributed_rice_kg || 0),
        wheatAlloc: acc.wheatAlloc + (r.allocated_wheat_kg || 0),
        wheatDist: acc.wheatDist + (r.distributed_wheat_kg || 0),
        jowarAlloc: acc.jowarAlloc + (r.allocated_jowar_kg || 0),
        ragiAlloc: acc.ragiAlloc + (r.allocated_ragi_kg || 0),
        sugarAlloc: acc.sugarAlloc + (r.allocated_sugar_kg || 0),
      }),
      { riceAlloc: 0, riceDist: 0, wheatAlloc: 0, wheatDist: 0, jowarAlloc: 0, ragiAlloc: 0, sugarAlloc: 0 }
    );
  }, [filteredRows]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0a231b] via-[#0f2d24] to-[#040d0a] text-white flex flex-col relative overflow-hidden">
      {/* 3D Lighting & Glowing Orbs */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-amber-500/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Professional Header */}
      <header className="relative z-20 bg-[#0f2d24]/90 backdrop-blur-md border-b border-amber-500/30 px-6 py-4 flex items-center justify-between shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
        <button
          type="button"
          onClick={onBackToService}
          className="group inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-semibold transition-all shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>BACK TO SERVICE OPTIONS</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-[0_4px_15px_rgba(5,150,105,0.4)] transition-all"
          >
            <Download className="w-4 h-4" />
            <span>DOWNLOAD / PRINT</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 relative z-10 max-w-7xl w-full mx-auto px-6 py-10 space-y-10 animate-fade-in">
        {/* 3D Heading Banner */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-semibold tracking-widest shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>OFFICIAL GOVERNMENT PDS ALLOCATION PORTAL</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-display font-black tracking-tight text-white drop-shadow-[0_10px_20px_rgba(0,0,0,0.7)]">
            MONTHLY RATION DETAILS
          </h1>

          <p className="text-sm sm:text-base text-amber-100/90 max-w-2xl mx-auto">
            Explore verified district, village, and fair price shop monthly entitlements, remaining stock balances, and official commodity quotas.
          </p>
        </div>

        {/* 3D Selection Boxes */}
        <div className="bg-[#1b4d3e]/80 border border-amber-500/30 rounded-3xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Select Month</span>
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold bg-[#0f2d24] border border-amber-500/30 rounded-xl text-white focus:ring-2 focus:ring-amber-400 shadow-inner"
            >
              {monthsList.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              <span>Select Year</span>
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold bg-[#0f2d24] border border-amber-500/30 rounded-xl text-white focus:ring-2 focus:ring-amber-400 shadow-inner"
            >
              {yearsList.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>Select District</span>
            </label>
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold bg-[#0f2d24] border border-amber-500/30 rounded-xl text-white focus:ring-2 focus:ring-amber-400 shadow-inner"
            >
              <option value="All">All Districts (Karnataka)</option>
              {districts.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-amber-300 mb-1.5 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" />
              <span>Search Entity / Shop</span>
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-amber-400 absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shop or district..."
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#0f2d24] border border-amber-500/30 rounded-xl text-white placeholder-slate-400 focus:ring-2 focus:ring-amber-400 shadow-inner"
              />
            </div>
          </div>
        </div>

        {/* Realistic 3D Ration Item Cards (Rice, Wheat, Jowar, Ragi, Sugar, Ration Card) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1: Rice Bags */}
          <div className="group relative bg-gradient-to-br from-[#0f2d24] to-[#1b4d3e] border border-amber-500/30 rounded-3xl p-6 shadow-[0_15px_35px_rgba(0,0,0,0.5)] hover:shadow-[0_25px_50px_rgba(251,191,36,0.3)] hover:-translate-y-2 transition-all duration-300 flex flex-col justify-between overflow-hidden">
            <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-amber-500/10 rounded-full blur-xl group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-amber-400/30 shadow-inner">
                <ResilientImage src={RICE_IMG} alt="Rice Bags" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-display font-bold text-amber-300">Grade-A Rice (Akki)</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-mono font-bold">Staple</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Allocated across all priority and AAY households with real-time stock balance.
                </p>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-amber-500/20 flex items-center justify-between text-xs">
              <span className="text-slate-300">Total Allocated Pool:</span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">{totals.riceAlloc.toLocaleString()} KG</span>
            </div>
          </div>

          {/* Card 2: Wheat Grains */}
          <div className="group relative bg-gradient-to-br from-[#0f2d24] to-[#1b4d3e] border border-amber-500/30 rounded-3xl p-6 shadow-[0_15px_35px_rgba(0,0,0,0.5)] hover:shadow-[0_25px_50px_rgba(251,191,36,0.3)] hover:-translate-y-2 transition-all duration-300 flex flex-col justify-between overflow-hidden">
            <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-amber-500/10 rounded-full blur-xl group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-amber-400/30 shadow-inner">
                <ResilientImage src={WHEAT_IMG} alt="Wheat Grains" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-display font-bold text-amber-300">Whole Wheat (Godhi)</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-mono font-bold">Grain</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Monthly scheduled wheat distribution per beneficiary family member.
                </p>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-amber-500/20 flex items-center justify-between text-xs">
              <span className="text-slate-300">Total Allocated Pool:</span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">{totals.wheatAlloc.toLocaleString()} KG</span>
            </div>
          </div>

          {/* Card 3: Jowar, Ragi & Sugar */}
          <div className="group relative bg-gradient-to-br from-[#0f2d24] to-[#1b4d3e] border border-amber-500/30 rounded-3xl p-6 shadow-[0_15px_35px_rgba(0,0,0,0.5)] hover:shadow-[0_25px_50px_rgba(251,191,36,0.3)] hover:-translate-y-2 transition-all duration-300 flex flex-col justify-between overflow-hidden">
            <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-amber-500/10 rounded-full blur-xl group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-amber-400/30 shadow-inner">
                <ResilientImage src={JOWAR_IMG} alt="Jowar & Millets" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-display font-bold text-amber-300">Millets & Sugar</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-mono font-bold">Regional</span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Regional Jowar, Ragi millets, and essential sugar quota for Karnataka zones.
                </p>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-amber-500/20 flex items-center justify-between text-xs">
              <span className="text-slate-300">Total Millets Pool:</span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">{(totals.jowarAlloc + totals.ragiAlloc).toLocaleString()} KG</span>
            </div>
          </div>
        </div>

        {/* Professional 3D Table for Monthly Allocation & Stock Availability */}
        <div className="bg-[#0f2d24] border border-amber-500/30 rounded-3xl overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.6)]">
          <div className="px-6 py-5 border-b border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#1b4d3e]/50">
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                Monthly Allocation & Stock Availability Table ({selectedMonth})
              </h3>
              <p className="text-xs text-amber-200/80 mt-0.5">
                Real-time government distribution records across districts and fair price shops.
              </p>
            </div>

            <div className="flex items-center gap-2 bg-[#0a231b] p-1 rounded-xl border border-amber-500/30">
              {(['district', 'village', 'shop'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setViewLevel(lvl)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors capitalize ${
                    viewLevel === lvl ? 'bg-amber-400 text-slate-950 shadow' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  By {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#1b4d3e] text-xs font-semibold text-amber-200 border-b border-amber-500/20">
                  <th className="py-3.5 px-5">Entity Name</th>
                  <th className="py-3.5 px-5">Location Hierarchy</th>
                  <th className="py-3.5 px-5 text-right">Rice (Alloc/Dist)</th>
                  <th className="py-3.5 px-5 text-right">Wheat (Alloc/Dist)</th>
                  <th className="py-3.5 px-5 text-right">Jowar (Alloc)</th>
                  <th className="py-3.5 px-5 text-right">Ragi (Alloc)</th>
                  <th className="py-3.5 px-5 text-right">Sugar (Alloc)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-500/10 font-sans text-xs">
                {filteredRows.map((row) => (
                  <tr key={`${viewLevel}-${row.id}`} className="hover:bg-[#1b4d3e]/30 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-white">
                      {row.shop_code ? <span className="font-mono text-amber-300 mr-1.5">[{row.shop_code}]</span> : null}
                      {row.name || row.shop_name}
                    </td>
                    <td className="py-3.5 px-5 text-slate-300">
                      {row.district_name || row.name} {row.taluk_name ? `· ${row.taluk_name}` : ''}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-amber-200">
                      {row.allocated_rice_kg} kg <span className="text-slate-400">({row.distributed_rice_kg})</span>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-amber-200">
                      {row.allocated_wheat_kg} kg <span className="text-slate-400">({row.distributed_wheat_kg})</span>
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-200">
                      {row.allocated_jowar_kg} kg
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-200">
                      {row.allocated_ragi_kg} kg
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono tabular-nums text-slate-200">
                      {row.allocated_sugar_kg} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Professional Footer */}
      <footer className="relative z-10 py-5 text-center text-xs text-amber-200/70 border-t border-amber-500/20 bg-[#0f2d24]">
        Smart Ration Distribution Management System · Department of Food, Civil Supplies & Consumer Affairs, Government of Karnataka
      </footer>
    </div>
  );
}
