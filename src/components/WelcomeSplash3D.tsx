import React from 'react';
import { ArrowRight, ShieldCheck, Sparkles, Store, Wheat } from 'lucide-react';
import { ResilientImage } from './ResilientImage';

const HERO_3D_IMG = '/src/assets/images/smart_ration_3d_hero_1796901052032.jpg';
const RICE_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';
const WHEAT_IMG = '/src/assets/images/commodity_wheat_1796812992599.jpg';

interface WelcomeSplash3DProps {
  onEnter: () => void;
}

export function WelcomeSplash3D({ onEnter }: WelcomeSplash3DProps) {
  return (
    <div className="relative min-h-screen bg-[#0a231b] text-white flex flex-col items-center justify-center overflow-hidden px-6 py-12">
      {/* Realistic 3D Background Lighting, Gradients & Floating Grain Particles */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0f2d24] via-[#091f17] to-[#040d0a] pointer-events-none" />
      <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-amber-500/15 rounded-full blur-[120px] pointer-events-none animate-pulse duration-1000" />
      <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-emerald-500/15 rounded-full blur-[100px] pointer-events-none" />

      {/* Floating 3D Commodity Badge Top-Left */}
      <div className="absolute top-8 left-8 hidden lg:flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1b4d3e]/90 border border-amber-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-md animate-bounce duration-1000">
        <div className="w-10 h-10 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={RICE_IMG} alt="Rice" className="w-full h-full object-cover" />
        </div>
        <div>
          <p className="text-xs font-bold text-amber-300">Grade-A Rice & Grains</p>
          <p className="text-[10px] text-amber-100/80">Monthly Quota Verified</p>
        </div>
      </div>

      {/* Floating 3D Commodity Badge Bottom-Right */}
      <div className="absolute bottom-12 right-12 hidden lg:flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1b4d3e]/90 border border-amber-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur-md">
        <div className="w-10 h-10 rounded-xl overflow-hidden border border-amber-400/40 shadow-inner">
          <ResilientImage src={WHEAT_IMG} alt="Wheat" className="w-full h-full object-cover" />
        </div>
        <div>
          <p className="text-xs font-bold text-amber-300">Whole Wheat & Millet</p>
          <p className="text-[10px] text-amber-100/80">Fair Price Depot Network</p>
        </div>
      </div>

      <div className="max-w-6xl w-full mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Content with Entrance Animation */}
        <div className="lg:col-span-7 space-y-6 text-center lg:text-left animate-fade-in">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-semibold tracking-wide shadow-lg">
            <Sparkles className="w-3.5 h-3.5 animate-spin duration-3000" />
            <span>Department of Food & Civil Supplies · Gov of Karnataka</span>
          </div>

          <h1
            className="text-3xl sm:text-5xl lg:text-6xl font-display font-black tracking-tight text-white leading-[1.1] drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]"
            style={{ textWrap: 'balance' }}
          >
            SMART RATION DISTRIBUTION MANAGEMENT SYSTEM
          </h1>

          <div className="space-y-3">
            <p className="text-xl sm:text-2xl font-display font-bold text-amber-300 tracking-wide drop-shadow">
              "Welcome to Smart Ration Distribution Management System"
            </p>
            <p className="text-base sm:text-lg text-amber-100/90 max-w-xl mx-auto lg:mx-0 leading-relaxed font-sans">
              "A smarter, transparent and convenient ration distribution system for everyone."
            </p>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
            <button
              type="button"
              onClick={onEnter}
              className="group relative inline-flex items-center gap-3 px-9 py-4.5 text-base font-display font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-2xl shadow-[0_15px_35px_rgba(251,191,36,0.45)] hover:shadow-[0_20px_45px_rgba(251,191,36,0.65)] hover:-translate-y-1 active:translate-y-0 transition-all duration-300 whitespace-nowrap"
            >
              <span>ENTER PORTAL & DASHBOARDS</span>
              <div className="w-8 h-8 rounded-xl bg-slate-950/10 flex items-center justify-center group-hover:translate-x-1.5 transition-transform">
                <ArrowRight className="w-4 h-4 text-slate-950" />
              </div>
            </button>
            <div className="text-xs text-amber-200/90 font-mono bg-[#1b4d3e]/60 px-3.5 py-2 rounded-xl border border-amber-500/20">
              Official PDS Portal · Secure 3D Version
            </div>
          </div>
        </div>

        {/* Right 3D Illustration Card with Layered Depth & Glow */}
        <div className="lg:col-span-5">
          <div className="relative group">
            <div className="absolute -inset-2 bg-gradient-to-r from-amber-500 via-emerald-500 to-amber-400 rounded-3xl blur-xl opacity-50 group-hover:opacity-80 transition duration-700" />
            <div className="relative bg-[#0f2d24] border border-amber-500/40 rounded-3xl overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.7)] p-4">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-inner border border-amber-500/20">
                <ResilientImage
                  src={HERO_3D_IMG}
                  alt="Smart Ration 3D Distribution System"
                  className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-[#1b4d3e]/90 border border-amber-500/30 shadow-sm">
                  <p className="text-amber-300 font-bold font-display">Rice & Wheat</p>
                  <p className="text-[10px] text-amber-100/80 mt-0.5">Staple Quota</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#1b4d3e]/90 border border-amber-500/30 shadow-sm">
                  <p className="text-amber-300 font-bold font-display">Smart Tokens</p>
                  <p className="text-[10px] text-amber-100/80 mt-0.5">Queue Free</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#1b4d3e]/90 border border-amber-500/30 shadow-sm">
                  <p className="text-amber-300 font-bold font-display">Gov Verified</p>
                  <p className="text-[10px] text-amber-100/80 mt-0.5">Audit Ready</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="absolute bottom-4 text-center text-xs text-amber-200/70 z-10 font-mono">
        Smart Ration Distribution Management System · Department of Food, Civil Supplies & Consumer Affairs, Government of Karnataka
      </footer>
    </div>
  );
}
