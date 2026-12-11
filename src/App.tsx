import { useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin3D } from './components/AdminLogin3D';
import { CustomerDashboard } from './components/CustomerDashboard';
import { CustomerLogin3D } from './components/CustomerLogin3D';
import { PublicPortal } from './components/PublicPortal';
import { SecondPortalScreen } from './components/SecondPortalScreen';
import { ShopOwnerDashboard } from './components/ShopOwnerDashboard';
import { ShopOwnerLogin3D } from './components/ShopOwnerLogin3D';
import { WelcomeSplash3D } from './components/WelcomeSplash3D';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import type { AuthUser } from './types';

function AppShell() {
  const [session, setSession] = useState<{ token: string; user: AuthUser } | null>(null);
  const [hasEntered, setHasEntered] = useState(false);
  const [selectedServiceRole, setSelectedServiceRole] = useState<'admin' | 'shop_owner' | 'customer' | 'token_booking' | null>(null);
  const [portalView, setPortalView] = useState<'dashboard' | 'home' | 'services'>('dashboard');
  const { syncFromUser } = useLanguage();

  const handleAuthenticated = (token: string, user: AuthUser) => {
    syncFromUser(user.preferred_lang);
    setSession({ token, user });
    setSelectedServiceRole(null);
    setPortalView('dashboard');
  };

  const handleNavigateHomePreservingSession = () => {
    setSelectedServiceRole(null);
    setPortalView('home');
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      window.scrollTo(0, 0);
    }
  };

  const handleLogout = () => {
    const activeToken = session?.token;
    setSession(null);
    setSelectedServiceRole(null);
    setPortalView('dashboard');
    if (activeToken) {
      void fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${activeToken}` },
      }).catch(() => {
        // Ignore network errors during logout cleanup
      });
    }
  };

  if (session && portalView === 'home') {
    return (
      <WelcomeSplash3D
        onEnter={() => {
          setSelectedServiceRole(null);
          setPortalView('services');
        }}
      />
    );
  }

  if (session && portalView === 'services' && !selectedServiceRole) {
    return (
      <SecondPortalScreen
        authToken={session.token}
        onSelectService={(role) => {
          if (role === session.user.role) {
            setSelectedServiceRole(null);
            setPortalView('dashboard');
            return;
          }
          setSelectedServiceRole(role);
        }}
        onBackToHome={() => setPortalView('home')}
      />
    );
  }

  if (!session || (portalView === 'services' && selectedServiceRole)) {
    if (!session && !hasEntered) {
      return <WelcomeSplash3D onEnter={() => setHasEntered(true)} />;
    }

    if (!selectedServiceRole) {
      return (
        <SecondPortalScreen
          onSelectService={(role) => setSelectedServiceRole(role)}
          onBackToHome={() => setHasEntered(false)}
        />
      );
    }

    if (selectedServiceRole === 'admin') {
      return (
        <AdminLogin3D
          onAuthenticated={handleAuthenticated}
          onBackToService={() => setSelectedServiceRole(null)}
        />
      );
    }

    if (selectedServiceRole === 'shop_owner') {
      return (
        <ShopOwnerLogin3D
          onAuthenticated={handleAuthenticated}
          onBackToService={() => setSelectedServiceRole(null)}
          adminToken={session?.user.role === 'admin' ? session.token : undefined}
        />
      );
    }

    if (selectedServiceRole === 'customer') {
      return (
        <CustomerLogin3D
          onAuthenticated={handleAuthenticated}
          onBackToService={() => setSelectedServiceRole(null)}
        />
      );
    }

    return (
      <div className="min-h-screen flex flex-col">
        <div className="bg-[#0f2d24] text-amber-300 px-6 py-2.5 flex items-center justify-between text-xs font-semibold border-b border-amber-500/20">
          <span>Smart Ration Distribution Portal Hub</span>
          <button
            type="button"
            onClick={() => setSelectedServiceRole(null)}
            className="hover:text-white underline transition-colors"
          >
            ← Back to Service Options
          </button>
        </div>
        <div className="flex-1">
          <PublicPortal onAuthenticated={handleAuthenticated} initialRole={selectedServiceRole} />
        </div>
      </div>
    );
  }

  if (session.user.role === 'admin') {
    return (
      <AdminDashboard
        token={session.token}
        user={session.user}
        onLogout={handleLogout}
        onBackToHome={handleNavigateHomePreservingSession}
      />
    );
  }

  if (session.user.role === 'shop_owner') {
    return <ShopOwnerDashboard token={session.token} user={session.user} onLogout={handleLogout} />;
  }

  return <CustomerDashboard token={session.token} user={session.user} onLogout={handleLogout} />;
}

export default function App() {
  return (
    <LanguageProvider>
      <AppShell />
    </LanguageProvider>
  );
}
