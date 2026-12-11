import React from 'react';
import { ArrowLeft, Package, ShieldCheck, Store, Users } from 'lucide-react';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ResilientImage } from './ResilientImage';
import { SpeakButton } from './SpeakButton';

const RICE_BAG_IMG = '/src/assets/images/commodity_rice_1796812990052.jpg';

interface SecondPortalScreenProps {
  onSelectService: (role: 'admin' | 'shop_owner' | 'customer' | 'token_booking') => void;
  onBackToHome: () => void;
  authToken?: string;
}

export function SecondPortalScreen({ onSelectService, onBackToHome, authToken }: SecondPortalScreenProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f2d24] via-[#1b4d3e] to-[#0a231b] text-white flex flex-col relative overflow-hidden">
      {/* Background 3D Lighting Gradients */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Professional Header Bar */}
      <header className="relative z-10 bg-[#0f2d24]/90 backdrop-blur-md border-b border-amber-500/30 px-6 py-4 flex items-center justify-between shadow-[0_10px_30px_rgba(0,0,0,0.3)]">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-semibold transition-all shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>

        <div className="flex items-center gap-3">
          <LanguageSwitcher authToken={authToken} />
          <SpeakButton text="Choose your service to continue. Monthly Ration Details, Admin Login, Shop Owner Login, or Customer Login." compact />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 max-w-5xl w-full mx-auto px-6 py-12 flex flex-col justify-center items-center text-center space-y-8 animate-fade-in">
        <div className="space-y-3 max-w-3xl">
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-display font-black tracking-tight text-white drop-shadow-md">
            SMART RATION DISTRIBUTION MANAGEMENT SYSTEM
          </h1>

          <p className="text-base sm:text-lg font-display font-semibold text-amber-300 tracking-wide">
            "Choose your service to continue"
          </p>
        </div>

        {/* Four Separate Equally-Sized 3D Cards in 2x2 Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7 w-full max-w-4xl pt-2">
          {/* CARD 1: MONTHLY RATION DETAILS (Golden Yellow) */}
          <button
            type="button"
            onClick={() => onSelectService('token_booking')}
            className="group relative bg-gradient-to-br from-amber-500 via-amber-600 to-amber-700 text-white rounded-3xl p-7 text-left shadow-[0_20px_50px_rgba(245,158,11,0.4)] hover:shadow-[0_25px_60px_rgba(245,158,11,0.6)] hover:-translate-y-2 hover:scale-[1.02] transition-all duration-300 flex flex-col justify-between overflow-hidden border border-amber-400/50"
          >
            <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/15 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-inner group-hover:rotate-6 transition-transform">
                <Package className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-display font-bold text-white tracking-wide drop-shadow">
                  MONTHLY RATION DETAILS
                </h3>
                <p className="text-sm text-amber-100/90 mt-1.5 leading-relaxed font-sans">
                  View monthly ration availability, quantities and distribution details.
                </p>
              </div>
            </div>
            <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-amber-100">
              <span>View Ration Details</span>
              <span className="transform group-hover:translate-x-1.5 transition-transform font-bold text-base">→</span>
            </div>
          </button>

          {/* CARD 2: ADMIN LOGIN (Blue) */}
          <button
            type="button"
            onClick={() => onSelectService('admin')}
            className="group relative bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 text-white rounded-3xl p-7 text-left shadow-[0_20px_50px_rgba(37,99,235,0.4)] hover:shadow-[0_25px_60px_rgba(37,99,235,0.6)] hover:-translate-y-2 hover:scale-[1.02] transition-all duration-300 flex flex-col justify-between overflow-hidden border border-blue-400/50"
          >
            <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/15 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-inner group-hover:rotate-6 transition-transform">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-display font-bold text-white tracking-wide drop-shadow">
                  ADMIN LOGIN
                </h3>
                <p className="text-sm text-blue-100/90 mt-1.5 leading-relaxed font-sans">
                  System management and administration.
                </p>
              </div>
            </div>
            <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-blue-100">
              <span>Admin Access</span>
              <span className="transform group-hover:translate-x-1.5 transition-transform font-bold text-base">→</span>
            </div>
          </button>

          {/* CARD 3: SHOP OWNER LOGIN (Green) */}
          <button
            type="button"
            onClick={() => onSelectService('shop_owner')}
            className="group relative bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white rounded-3xl p-7 text-left shadow-[0_20px_50px_rgba(5,150,105,0.4)] hover:shadow-[0_25px_60px_rgba(5,150,105,0.6)] hover:-translate-y-2 hover:scale-[1.02] transition-all duration-300 flex flex-col justify-between overflow-hidden border border-emerald-400/50"
          >
            <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/15 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-inner group-hover:rotate-6 transition-transform">
                <Store className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-display font-bold text-white tracking-wide drop-shadow">
                  SHOP OWNER LOGIN
                </h3>
                <p className="text-sm text-emerald-100/90 mt-1.5 leading-relaxed font-sans">
                  Manage ration shop and distribution.
                </p>
              </div>
            </div>
            <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-emerald-100">
              <span>Shop Owner Access</span>
              <span className="transform group-hover:translate-x-1.5 transition-transform font-bold text-base">→</span>
            </div>
          </button>

          {/* CARD 4: CUSTOMER LOGIN (Orange) */}
          <button
            type="button"
            onClick={() => onSelectService('customer')}
            className="group relative bg-gradient-to-br from-orange-600 via-orange-700 to-amber-700 text-white rounded-3xl p-7 text-left shadow-[0_20px_50px_rgba(234,88,12,0.4)] hover:shadow-[0_25px_60px_rgba(234,88,12,0.6)] hover:-translate-y-2 hover:scale-[1.02] transition-all duration-300 flex flex-col justify-between overflow-hidden border border-orange-400/50"
          >
            <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/15 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform" />
            <div className="space-y-4 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-inner group-hover:rotate-6 transition-transform">
                <Users className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-xl font-display font-bold text-white tracking-wide drop-shadow">
                  CUSTOMER LOGIN
                </h3>
                <p className="text-sm text-orange-100/90 mt-1.5 leading-relaxed font-sans">
                  Access customer services and ration information.
                </p>
              </div>
            </div>
            <div className="mt-8 pt-4 border-t border-white/20 flex items-center justify-between text-xs font-semibold text-orange-100">
              <span>Customer Access</span>
              <span className="transform group-hover:translate-x-1.5 transition-transform font-bold text-base">→</span>
            </div>
          </button>
        </div>
      </main>

      <footer className="relative z-10 py-5 text-center text-xs text-amber-200/70 border-t border-amber-500/20 bg-[#0f2d24]/90 backdrop-blur-md">
        Smart Ration Distribution Management System · Department of Food, Civil Supplies & Consumer Affairs, Government of Karnataka
      </footer>
    </div>
  );
}
