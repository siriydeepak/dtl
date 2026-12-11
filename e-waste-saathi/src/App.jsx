import { useCallback, useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { api, getToken, setToken } from './lib/api';
import Header from './components/Header';
import BottomNav from './components/BottomNav';
import LocationModal from './components/LocationModal';
import AuthModal from './components/AuthModal';
import QrTrackerModal from './components/QrTrackerModal';
import SaathiAiModal from './components/SaathiAiModal';
import HomePage from './pages/HomePage';
import PrivacyShieldPage from './pages/PrivacyShieldPage';
import DisposeFlowPage from './pages/DisposeFlowPage';
import ActivityPage from './pages/ActivityPage';
import RewardsPage from './pages/RewardsPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  const [tab, setTab] = useState('home');
  const [activitySubTab, setActivitySubTab] = useState('handovers');
  const [user, setUser] = useState(null);
  const [location, setLocation] = useState('Bengaluru, Jayanagar');
  const [devices, setDevices] = useState([]);
  const [handovers, setHandovers] = useState([]);
  const [swaps, setSwaps] = useState([]);

  const [disposeDraft, setDisposeDraft] = useState(null);
  const [flowKey, setFlowKey] = useState(0);

  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [activeQrHandover, setActiveQrHandover] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  async function handleInstallApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  }

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }, []);

  const loadUserData = useCallback(async () => {
    try {
      const swapRes = await api.getSwaps();
      setSwaps(swapRes.swaps || []);
    } catch {}

    if (!getToken()) return;
    try {
      const [meRes, devRes, handRes] = await Promise.all([
        api.me(),
        api.getDevices(),
        api.getHandovers(),
      ]);
      setUser(meRes.user);
      if (meRes.user?.location) setLocation(meRes.user.location);
      setDevices(devRes.devices || []);
      setHandovers(handRes.handovers || []);
    } catch {
      setToken('');
      setUser(null);
    }
  }, []);

  useEffect(() => {
    async function boot() {
      if (!getToken()) {
        try {
          const res = await api.demoLogin('user');
          setToken(res.token);
          setUser(res.user);
          if (res.user?.location) setLocation(res.user.location);
        } catch {}
      }
      await loadUserData();
    }
    boot();
  }, [loadUserData]);

  function handleAuthSuccess({ token, user: nextUser }) {
    setToken(token);
    setUser(nextUser);
    if (nextUser?.location) setLocation(nextUser.location);
    setShowAuthModal(false);
    showToast(`Signed in as ${nextUser.name} (${nextUser.role})`);
    loadUserData();
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {}
    setToken('');
    setUser(null);
    setDevices([]);
    setHandovers([]);
    showToast('Signed out');
  }

  async function handleSaveLocation(nextLoc) {
    setLocation(nextLoc);
    setShowLocationModal(false);
    if (user) {
      try {
        const res = await api.updateProfile({ location: nextLoc });
        setUser(res.user);
      } catch {}
    }
    showToast(`Location set to ${nextLoc}`);
  }

  function startFlow(draft = null) {
    setDisposeDraft(draft);
    setFlowKey((k) => k + 1);
    setTab('dispose');
    window.scrollTo(0, 0);
  }

  async function handleAdvanceStatus(handoverId) {
    try {
      const res = await api.advanceHandoverStatus(handoverId);
      setHandovers((prev) => prev.map((h) => (h.id === handoverId ? res.handover : h)));
      setActiveQrHandover(res.handover);
      showToast(`Status updated to ${res.handover.status}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  function handleAiAction(act) {
    setShowAiModal(false);
    if (act.action === 'shield') {
      setTab('shield');
    } else if (act.action === 'dispose') {
      startFlow({
        route: act.route || '',
        device_type: act.deviceType || 'Smartphone',
      });
    }
  }

  return (
    <div className="app-shell">
      {toast && <div className="toast">{toast}</div>}

      <Header
        user={user}
        location={location}
        onOpenLocation={() => setShowLocationModal(true)}
        onOpenAuth={() => (user ? setTab('profile') : setShowAuthModal(true))}
      />

      <main>
        {tab === 'home' && (
          <HomePage
            user={user}
            devices={devices}
            handovers={handovers}
            onStartFlow={startFlow}
            onOpenAi={() => setShowAiModal(true)}
            onOpenQr={(h) => setActiveQrHandover(h)}
            onGoTab={(nextTab, sub) => {
              if (sub) setActivitySubTab(sub);
              setTab(nextTab);
              window.scrollTo(0, 0);
            }}
          />
        )}

        {tab === 'shield' && (
          <PrivacyShieldPage
            user={user}
            handovers={handovers}
            onRequireAuth={() => setShowAuthModal(true)}
            onAccountDeleted={() => {
              setToken('');
              setUser(null);
              setDevices([]);
              setHandovers([]);
              setTab('home');
            }}
            onToast={showToast}
          />
        )}

        {tab === 'dispose' && (
          <DisposeFlowPage
            key={flowKey}
            user={user}
            location={location}
            initialDraft={disposeDraft}
            devices={devices}
            onRequireAuth={() => setShowAuthModal(true)}
            onDeviceSaved={(d) => setDevices((prev) => [d, ...prev])}
            onCompleted={(handover, updatedUser) => {
              setHandovers((prev) => [handover, ...prev]);
              if (updatedUser) setUser(updatedUser);
            }}
            onToast={showToast}
            onBackHome={() => setTab('home')}
          />
        )}

        {tab === 'activity' && (
          <ActivityPage
            user={user}
            location={location}
            subTab={activitySubTab}
            onChangeSubTab={setActivitySubTab}
            handovers={handovers}
            devices={devices}
            swaps={swaps}
            onOpenQr={(h) => setActiveQrHandover(h)}
            onStartFlow={startFlow}
            onRefresh={loadUserData}
            onRequireAuth={() => setShowAuthModal(true)}
            onToast={showToast}
          />
        )}

        {tab === 'rewards' && (
          <RewardsPage
            user={user}
            onRequireAuth={() => setShowAuthModal(true)}
            onUserUpdate={setUser}
            onToast={showToast}
          />
        )}

        {tab === 'profile' && (
          <ProfilePage
            user={user}
            onUserUpdate={setUser}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenShield={() => setTab('shield')}
            onLogout={handleLogout}
            onRefresh={loadUserData}
            onToast={showToast}
            installPrompt={installPrompt}
            onInstallApp={handleInstallApp}
          />
        )}
      </main>

      <button
        type="button"
        className="ai-fab"
        onClick={() => setShowAiModal(true)}
        aria-label="Open Saathi AI Assistant"
      >
        <Bot size={16} /> Saathi AI
      </button>

      <BottomNav
        activeTab={tab}
        onChange={(nextTab) => {
          if (nextTab === 'dispose' && tab !== 'dispose') {
            setDisposeDraft(null);
            setFlowKey((k) => k + 1);
          }
          setTab(nextTab);
          window.scrollTo(0, 0);
        }}
      />

      {showLocationModal && (
        <LocationModal
          current={location}
          onSave={handleSaveLocation}
          onClose={() => setShowLocationModal(false)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          onSuccess={handleAuthSuccess}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showAiModal && (
        <SaathiAiModal
          location={location}
          onClose={() => setShowAiModal(false)}
          onAction={handleAiAction}
        />
      )}

      {activeQrHandover && (
        <QrTrackerModal
          handover={activeQrHandover}
          userRole={user?.role || 'user'}
          onAdvanceStatus={handleAdvanceStatus}
          onOpenAuth={() => {
            setActiveQrHandover(null);
            setShowAuthModal(true);
          }}
          onClose={() => setActiveQrHandover(null)}
        />
      )}
    </div>
  );
}
