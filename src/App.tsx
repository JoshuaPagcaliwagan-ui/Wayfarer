import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Compass, Map as MapIcon, User as UserIcon, Users, WifiOff } from 'lucide-react';
import type {
  AppTab,
  CombinedUserProfile,
  Friendship,
  PublicProfile,
  TravelPlan,
} from './types/travel';
import { auth, db } from './lib/firebase';
import {
  signOutUser,
  subscribeToDiscoverableProfiles,
  subscribeToMyFriendships,
  subscribeToMyProfile,
  subscribeToMyTravelPlans,
} from './lib/firestoreService';
import { getUpcomingReminders } from './utils/travelLogic';
import type { ProfileLoadStatus } from './utils/profileLoadState';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { AuthScreen } from './components/AuthScreen';
import { DiscoverPeopleView } from './components/DiscoverPeopleView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FriendsView } from './components/FriendsView';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { TripsView } from './components/TripsView';
import { UserAvatar } from './components/UserAvatar';

function MainApp() {
  const skipSplash =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileLoadStatus>('loading');
  const [currentUser, setCurrentUser] = useState<CombinedUserProfile | null>(null);
  const [profileRetryKey, setProfileRetryKey] = useState(0);

  const [activeTab, setActiveTab] = useState<AppTab>('trips');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const [plans, setPlans] = useState<TravelPlan[]>([]);
  const [discoverableProfiles, setDiscoverableProfiles] = useState<PublicProfile[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [extraFriendProfiles, setExtraFriendProfiles] = useState<PublicProfile[]>([]);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setCurrentUser(null);
        setProfileStatus('loading');
        setPlans([]);
        setFriendships([]);
        setDiscoverableProfiles([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    setProfileStatus('loading');
    const unsub = subscribeToMyProfile(firebaseUser.uid, (profile, status) => {
      setCurrentUser(profile);
      setProfileStatus(status);
    });
    return () => unsub();
  }, [firebaseUser, profileRetryKey, isOnline]);

  useEffect(() => {
    if (!firebaseUser || profileStatus !== 'ready') return;
    const unsubPlans = subscribeToMyTravelPlans(firebaseUser.uid, setPlans);
    const unsubDiscover = subscribeToDiscoverableProfiles(setDiscoverableProfiles);
    const unsubFriends = subscribeToMyFriendships(firebaseUser.uid, setFriendships);
    return () => {
      unsubPlans();
      unsubDiscover();
      unsubFriends();
    };
  }, [firebaseUser, profileStatus]);

  const friendUidSet = useMemo(() => {
    const set = new Set<string>();
    if (!currentUser) return set;
    for (const f of friendships) {
      for (const uid of f.memberUids) {
        if (uid !== currentUser.uid) set.add(uid);
      }
    }
    return set;
  }, [friendships, currentUser]);

  // Ensure friend profiles are loaded even if not in initial discoverable cache
  useEffect(() => {
    if (!currentUser || friendUidSet.size === 0) {
      setExtraFriendProfiles([]);
      return;
    }
    const existingUids = new Set(discoverableProfiles.map((p) => p.uid));
    const missing = Array.from(friendUidSet).filter((uid) => !existingUids.has(uid));
    if (missing.length === 0) {
      setExtraFriendProfiles([]);
      return;
    }

    let cancelled = false;
    void Promise.all(
      missing.map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, 'publicProfiles', uid));
          return snap.exists() ? (snap.data() as PublicProfile) : null;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (!cancelled) {
        setExtraFriendProfiles(results.filter((p): p is PublicProfile => Boolean(p)));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [friendUidSet, discoverableProfiles, currentUser]);

  const friendProfiles = useMemo(() => {
    const map = new Map<string, PublicProfile>();
    for (const p of discoverableProfiles) {
      if (friendUidSet.has(p.uid)) map.set(p.uid, p);
    }
    for (const p of extraFriendProfiles) {
      if (friendUidSet.has(p.uid)) map.set(p.uid, p);
    }
    return Array.from(map.values()).sort((a, b) => a.firstName.localeCompare(b.firstName));
  }, [discoverableProfiles, extraFriendProfiles, friendUidSet]);

  const reminders = useMemo(() => {
    if (!currentUser) return [];
    return getUpcomingReminders(plans, currentUser.reminderDaysBefore);
  }, [plans, currentUser]);

  // Fire browser Notification once per session per reminder if permission granted
  useEffect(() => {
    if (!currentUser || reminders.length === 0) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

    for (const rem of reminders) {
      const storageKey = `wf_notified_${rem.plan.id}_${rem.daysUntil}`;
      if (!sessionStorage.getItem(storageKey)) {
        sessionStorage.setItem(storageKey, '1');
        try {
          new Notification('Wayfarer Trip Reminder', {
            body: rem.message,
            icon: '/pwa-192x192.png',
          });
        } catch {
          // Ignore environments blocking constructor Notification
        }
      }
    }
  }, [reminders, currentUser]);

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  if (!authReady || (firebaseUser && profileStatus === 'loading')) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#0F292E] mx-auto animate-pulse" />
          <p className="mt-3 text-sm font-medium text-[#4A6166]">Loading Wayfarer...</p>
        </div>
      </div>
    );
  }

  if (firebaseUser && profileStatus === 'offline_unavailable') {
    return (
      <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 border border-[#0F292E]/10 shadow-sm text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <WifiOff className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#0F292E] font-display">You&apos;re offline</h1>
            <p className="mt-1 text-sm text-[#4A6166]">
              Connect to the internet once to sync your Wayfarer profile and trips for offline use.
            </p>
          </div>
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="flex-1 min-h-[44px] rounded-xl border border-[#0F292E]/15 text-sm font-semibold text-[#0F292E] hover:bg-[#F8F7F4]"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => setProfileRetryKey((k) => k + 1)}
              className="flex-1 min-h-[44px] rounded-xl bg-[#D95D39] text-white text-sm font-semibold hover:bg-[#c24d2c]"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser || profileStatus !== 'ready' || !currentUser) {
    return (
      <AuthScreen
        pendingGoogleUser={
          firebaseUser && profileStatus === 'missing_confirmed' ? firebaseUser : null
        }
        onCancelGoogleOnboarding={signOutUser}
      />
    );
  }

  const navItems: { id: AppTab; label: string; icon: typeof MapIcon }[] = [
    { id: 'trips', label: 'Trips', icon: MapIcon },
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'friends', label: 'Friends', icon: Users },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  const myOwnedPlans = plans.filter((p) => p.ownerId === currentUser.uid);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#0F292E] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#0F292E]/10 p-6 justify-between">
        <div>
          <div className="flex items-center gap-3 px-2">
            <img
              src="/src/assets/images/app_icon_wayfarer_1796232569140.jpg"
              alt="Wayfarer"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover"
            />
            <span className="text-xl font-bold tracking-tight font-display">Wayfarer</span>
          </div>

          <nav aria-label="Primary navigation" className="mt-8 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id !== 'trips') setSelectedPlanId(null);
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#0F292E] text-white'
                      : 'text-[#4A6166] hover:bg-[#F8F7F4] hover:text-[#0F292E]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-4">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="w-full p-2.5 rounded-2xl bg-[#F8F7F4] hover:bg-[#EAE6DD] flex items-center gap-3 text-left transition-colors"
          >
            <UserAvatar
              firstName={currentUser.firstName}
              lastName={currentUser.lastName}
              username={currentUser.username}
              photoBase64={currentUser.photoBase64}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F292E] truncate">
                {currentUser.firstName} {currentUser.lastName}
              </p>
              <p className="text-[11px] text-[#4A6166] truncate">@{currentUser.username}</p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Header (<=52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-13 px-4 bg-[#F8F7F4]/90 backdrop-blur-md border-b border-[#0F292E]/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/src/assets/images/app_icon_wayfarer_1796232569140.jpg"
            alt="Wayfarer"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-cover"
          />
          <span className="text-lg font-bold tracking-tight font-display">Wayfarer</span>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          aria-label="Open profile"
          className="min-h-[44px] min-w-[44px] flex items-center justify-end"
        >
          <UserAvatar
            firstName={currentUser.firstName}
            lastName={currentUser.lastName}
            username={currentUser.username}
            photoBase64={currentUser.photoBase64}
            size="sm"
          />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeTab === 'trips' && (
            <TripsView
              currentUser={currentUser}
              plans={plans}
              friends={friendProfiles}
              reminders={reminders}
              selectedPlanId={selectedPlanId}
              onSelectPlanId={setSelectedPlanId}
            />
          )}

          {activeTab === 'discover' && (
            <DiscoverPeopleView
              currentUser={currentUser}
              discoverableProfiles={discoverableProfiles}
              friendUids={friendUidSet}
              onGoToProfile={() => setActiveTab('profile')}
            />
          )}

          {activeTab === 'friends' && (
            <FriendsView
              currentUser={currentUser}
              friends={friendProfiles}
              myOwnedPlans={myOwnedPlans}
            />
          )}

          {activeTab === 'profile' && <ProfileView currentUser={currentUser} />}
        </div>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (h-16, well within 15% cap) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#0F292E]/10 pb-safe"
      >
        <div className="grid grid-cols-4 items-center h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id !== 'trips') setSelectedPlanId(null);
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#D95D39]' : 'text-[#4A6166]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {!isOnline && (
        <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="w-4 h-4" />
          Offline Mode — Showing cached view
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
