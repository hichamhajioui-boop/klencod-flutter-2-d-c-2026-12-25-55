import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Home,
  MapPin,
  Moon,
  Scale,
  Search,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  OnboardingScreen,
  hasCompletedOnboarding,
  markOnboardingCompleted,
} from './components/OnboardingScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScreenLoadingSkeleton } from './components/SkeletonLoaders';
import { AppProvider, useApp } from './context/AppContext';
import { HomeScreen } from './screens/HomeScreen';
import type { AppTab, CourtType } from './types/legal';

const LibraryScreen = lazy(() =>
  import('./screens/LibraryScreen').then((m) => ({ default: m.LibraryScreen }))
);
const LawDetailScreen = lazy(() =>
  import('./screens/LawDetailScreen').then((m) => ({ default: m.LawDetailScreen }))
);
const ArticleDetailScreen = lazy(() =>
  import('./screens/ArticleDetailScreen').then((m) => ({ default: m.ArticleDetailScreen }))
);
const SearchScreen = lazy(() =>
  import('./screens/SearchScreen').then((m) => ({ default: m.SearchScreen }))
);
const AssistantScreen = lazy(() =>
  import('./screens/AssistantScreen').then((m) => ({ default: m.AssistantScreen }))
);
const SavedScreen = lazy(() =>
  import('./screens/SavedScreen').then((m) => ({ default: m.SavedScreen }))
);
const AccountScreen = lazy(() =>
  import('./screens/AccountScreen').then((m) => ({ default: m.AccountScreen }))
);
const SourcesScreen = lazy(() =>
  import('./screens/SourcesScreen').then((m) => ({ default: m.SourcesScreen }))
);
const WhatChangedScreen = lazy(() =>
  import('./screens/WhatChangedScreen').then((m) => ({ default: m.WhatChangedScreen }))
);
const GlossaryScreen = lazy(() =>
  import('./screens/GlossaryScreen').then((m) => ({ default: m.GlossaryScreen }))
);
const PrivacyPolicyScreen = lazy(() =>
  import('./screens/PrivacyPolicyScreen').then((m) => ({ default: m.PrivacyPolicyScreen }))
);
const AboutScreen = lazy(() =>
  import('./screens/AboutScreen').then((m) => ({ default: m.AboutScreen }))
);
const CourtsScreen = lazy(() =>
  import('./screens/CourtsScreen').then((m) => ({ default: m.CourtsScreen }))
);

type ViewRoute =
  | { kind: 'tab'; tab: AppTab }
  | { kind: 'law'; lawId: string; returnTo: AppTab }
  | { kind: 'article'; articleId: string; returnLawId?: string; returnTo: AppTab }
  | { kind: 'sources'; returnTo: AppTab }
  | { kind: 'privacy'; returnTo: AppTab }
  | { kind: 'about'; returnTo: AppTab }
  | { kind: 'changes'; lawId?: string; updateId?: string; returnTo: AppTab }
  | { kind: 'glossary'; termId?: string; returnTo: AppTab };

const MainShell: React.FC = () => {
  const {
    isDark,
    toggleDark,
    toastMessage,
    toastVariant,
    unreadFollowedUpdatesCount,
    triggerHaptic,
  } = useApp();
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !hasCompletedOnboarding());
  const [route, setRoute] = useState<ViewRoute>({ kind: 'tab', tab: 'home' });
  const [libraryCategoryId, setLibraryCategoryId] = useState<string>('all');
  const [searchInitialQuery, setSearchInitialQuery] = useState<string>('');
  const [searchSemanticQuery, setSearchSemanticQuery] = useState<string>('');
  const [pendingAssistantPrompt, setPendingAssistantPrompt] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [courtsLaunchParams, setCourtsLaunchParams] = useState<{
    query?: string;
    type?: CourtType | 'all';
    city?: string;
    focusCourtId?: string;
  }>({});

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const activeTab: AppTab = route.kind === 'tab' ? route.tab : route.returnTo;
  const showMobileBottomNav = route.kind === 'tab' && route.tab !== 'assistant';

  const switchTab = (tab: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'tab', tab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCourts = (params?: {
    query?: string;
    type?: CourtType | 'all';
    city?: string;
    focusCourtId?: string;
  }) => {
    triggerHaptic('tap');
    if (params) {
      setCourtsLaunchParams(params);
    }
    setRoute({ kind: 'tab', tab: 'courts' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLaw = (lawId: string, fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'law', lawId, returnTo: fromTab ?? activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openArticle = (articleId: string, fromLawId?: string, fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({
      kind: 'article',
      articleId,
      returnLawId: fromLawId,
      returnTo: fromTab ?? activeTab,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSources = (fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'sources', returnTo: fromTab ?? activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openWhatChanged = (lawId?: string, updateId?: string, fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'changes', lawId, updateId, returnTo: fromTab ?? activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openGlossary = (termId?: string, fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'glossary', termId, returnTo: fromTab ?? activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPrivacy = (fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'privacy', returnTo: fromTab ?? activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAbout = (fromTab?: AppTab) => {
    triggerHaptic('tap');
    setRoute({ kind: 'about', returnTo: fromTab ?? activeTab });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navItems: { id: AppTab; label: string; mobileLabel?: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'الرئيسية', icon: <Home className="w-5 h-5" /> },
    { id: 'library', label: 'القوانين', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'search', label: 'البحث', icon: <Search className="w-5 h-5" /> },
    {
      id: 'courts',
      label: 'الجهات القضائية',
      mobileLabel: 'المحاكم',
      icon: <MapPin className="w-5 h-5" />,
    },
    { id: 'saved', label: 'المحفوظات', icon: <Bookmark className="w-5 h-5" /> },
    { id: 'account', label: 'حسابي', icon: <User className="w-5 h-5" /> },
  ];

  const isAssistantActive = route.kind === 'tab' && route.tab === 'assistant';

  if (showOnboarding) {
    return (
      <OnboardingScreen
        onHaptic={triggerHaptic}
        onComplete={() => {
          markOnboardingCompleted();
          setShowOnboarding(false);
        }}
      />
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col bg-[#FAF8F4] dark:bg-[#071124] text-slate-900 dark:text-slate-100"
    >
      {gmpQuotaExceeded && (
        <div
          dir="ltr"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <OfflineIndicator onManageOffline={() => switchTab('saved')} />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/95 dark:bg-[#0A162D]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
        <div className="max-w-5xl mx-auto h-full px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Brand Wordmark (Aref Ruqaa reserved exclusively for logo mark) */}
          <button
            type="button"
            onClick={() => switchTab('home')}
            className="min-h-[44px] inline-flex items-center gap-2.5 text-[#0B1E3D] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            <span className="w-8 h-8 rounded-xl bg-[#0B1E3D] text-[#E6C767] flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </span>
            <span className="font-brand text-[24px] sm:text-[26px] font-bold leading-none text-[#0B1E3D] dark:text-[#E6C767]">
              قانوني
            </span>
          </button>

          {/* Zone 2: Desktop Nav Links (Tajawal UI) */}
          <nav
            aria-label="التنقل الرئيسي للحاسوب"
            className="hidden md:flex items-center gap-5 text-base font-medium font-ui text-slate-600 dark:text-slate-300"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id && route.kind === 'tab';
              const badgeCount = item.id === 'saved' ? unreadFollowedUpdatesCount : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] whitespace-nowrap shrink-0 px-1.5 border-b-2 inline-flex items-center gap-1.5 font-ui transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#C8A24A] text-[#0B1E3D] dark:text-[#E6C767] font-bold'
                      : 'border-transparent hover:text-[#0B1E3D] dark:hover:text-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {badgeCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#C8A24A] text-[#071124] text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Prominent Smart Assistant CTA + Theme / Install Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => switchTab('assistant')}
              aria-current={isAssistantActive ? 'page' : undefined}
              className={`min-h-[44px] px-3.5 sm:px-4 rounded-xl inline-flex items-center gap-1.5 text-[15px] sm:text-base font-bold font-ui transition-all active:scale-95 cursor-pointer ${
                isAssistantActive
                  ? 'bg-[#C8A24A] text-[#071124] shadow-sm'
                  : 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] hover:opacity-95'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>المساعد</span>
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                toggleDark();
              }}
              aria-label={isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-[#E6C767]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className={`flex-1 w-full max-w-5xl mx-auto px-3.5 sm:px-4 pt-4 sm:pt-5 ${
          showMobileBottomNav ? 'pb-24 md:pb-10' : 'pb-10'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={
              route.kind === 'tab'
                ? `tab-${route.tab}`
                : route.kind === 'law'
                ? `law-${route.lawId}`
                : route.kind === 'sources'
                ? `sources-${route.returnTo}`
                : route.kind === 'privacy'
                ? `privacy-${route.returnTo}`
                : route.kind === 'about'
                ? `about-${route.returnTo}`
                : route.kind === 'changes'
                ? `changes-${route.lawId ?? 'all'}-${route.updateId ?? 'none'}`
                : route.kind === 'glossary'
                ? `glossary-${route.termId ?? 'all'}`
                : `art-${route.articleId}`
            }
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            <Suspense fallback={<ScreenLoadingSkeleton />}>
              {route.kind === 'sources' ? (
                <SourcesScreen onBack={() => switchTab(route.returnTo)} />
              ) : route.kind === 'privacy' ? (
                <PrivacyPolicyScreen
                  onBack={() => switchTab(route.returnTo)}
                  onOpenAccount={() => switchTab('account')}
                />
              ) : route.kind === 'about' ? (
                <AboutScreen
                  onBack={() => switchTab(route.returnTo)}
                  onOpenSources={() => openSources(route.returnTo)}
                  onOpenPrivacy={() => openPrivacy(route.returnTo)}
                />
              ) : route.kind === 'changes' ? (
                <WhatChangedScreen
                  initialLawId={route.lawId}
                  initialUpdateId={route.updateId}
                  onBack={() => switchTab(route.returnTo)}
                  onOpenLaw={(lId) => openLaw(lId, route.returnTo)}
                  onOpenArticle={(artId) => openArticle(artId, route.lawId, route.returnTo)}
                />
              ) : route.kind === 'glossary' ? (
                <GlossaryScreen
                  initialTermId={route.termId}
                  onBack={() => switchTab(route.returnTo)}
                  onOpenArticle={(artId) => openArticle(artId, undefined, route.returnTo)}
                />
              ) : route.kind === 'law' ? (
                <LawDetailScreen
                  lawId={route.lawId}
                  onBack={() => switchTab(route.returnTo)}
                  onOpenArticle={(artId) => openArticle(artId, route.lawId, route.returnTo)}
                  onOpenSources={() => openSources(route.returnTo)}
                  onOpenWhatChanged={(lId) => openWhatChanged(lId, undefined, route.returnTo)}
                  onOpenGlossary={(termId) => openGlossary(termId, route.returnTo)}
                />
              ) : route.kind === 'article' ? (
                <ArticleDetailScreen
                  articleId={route.articleId}
                  onBack={() => {
                    if (route.returnLawId) {
                      openLaw(route.returnLawId, route.returnTo);
                    } else {
                      switchTab(route.returnTo);
                    }
                  }}
                  onOpenLaw={(lId) => openLaw(lId, route.returnTo)}
                  onOpenArticle={(artId) => openArticle(artId, route.returnLawId, route.returnTo)}
                  onOpenSources={() => openSources(route.returnTo)}
                  onOpenGlossary={(termId) => openGlossary(termId, route.returnTo)}
                />
              ) : route.tab === 'home' ? (
                <HomeScreen
                  onSearchSubmit={(q, semanticQ) => {
                    setSearchInitialQuery(q);
                    setSearchSemanticQuery(semanticQ ?? '');
                    switchTab('search');
                  }}
                  onSelectSituation={(q) => {
                    setPendingAssistantPrompt(q);
                    switchTab('assistant');
                  }}
                  onSelectCategory={(catId) => {
                    setLibraryCategoryId(catId);
                    switchTab('library');
                  }}
                  onOpenArticle={(artId) => openArticle(artId, undefined, 'home')}
                  onOpenLaw={(lId) => openLaw(lId, 'home')}
                  onOpenLibrary={() => {
                    setLibraryCategoryId('all');
                    switchTab('library');
                  }}
                  onOpenAssistant={() => switchTab('assistant')}
                  onOpenWhatChanged={(lId, uId) => openWhatChanged(lId, uId, 'home')}
                  onOpenSources={() => openSources('home')}
                  onOpenPrivacy={() => openPrivacy('home')}
                  onOpenAbout={() => openAbout('home')}
                  onOpenCourts={(opts) => openCourts(opts)}
                />
              ) : route.tab === 'library' ? (
                <LibraryScreen
                  selectedCategoryId={libraryCategoryId}
                  onSelectCategory={setLibraryCategoryId}
                  onOpenLaw={(lId) => openLaw(lId, 'library')}
                  onAskAssistant={() => switchTab('assistant')}
                  onOpenSources={() => openSources('library')}
                  onOpenWhatChanged={(lId) => openWhatChanged(lId, undefined, 'library')}
                  onOpenGlossary={() => openGlossary(undefined, 'library')}
                />
              ) : route.tab === 'search' ? (
                <SearchScreen
                  initialQuery={searchInitialQuery}
                  initialSemanticQuery={searchSemanticQuery}
                  onOpenLaw={(lId) => openLaw(lId, 'search')}
                  onOpenArticle={(artId) => openArticle(artId, undefined, 'search')}
                  onOpenCategory={(catId) => {
                    setLibraryCategoryId(catId);
                    switchTab('library');
                  }}
                  onOpenGlossary={() => openGlossary(undefined, 'search')}
                  onOpenCourts={(opts) => openCourts(opts)}
                />
              ) : route.tab === 'courts' ? (
                <CourtsScreen
                  initialQuery={courtsLaunchParams.query}
                  initialType={courtsLaunchParams.type}
                  initialCity={courtsLaunchParams.city}
                  initialFocusCourtId={courtsLaunchParams.focusCourtId}
                  onConsumeInitialParams={() => setCourtsLaunchParams({})}
                />
              ) : route.tab === 'assistant' ? (
                <AssistantScreen
                  pendingPrompt={pendingAssistantPrompt}
                  onConsumePendingPrompt={() => setPendingAssistantPrompt(null)}
                  onOpenArticle={(artId) => openArticle(artId, undefined, 'assistant')}
                  onBack={() => switchTab('home')}
                  onOpenCourts={(opts) => openCourts(opts)}
                />
              ) : route.tab === 'saved' ? (
                <SavedScreen
                  onOpenArticle={(artId) => openArticle(artId, undefined, 'saved')}
                  onOpenLaw={(lId) => openLaw(lId, 'saved')}
                  onOpenAccount={() => switchTab('account')}
                  onOpenWhatChanged={(lId, uId) => openWhatChanged(lId, uId, 'saved')}
                  onOpenCourts={(opts) => openCourts(opts)}
                />
              ) : (
                <AccountScreen
                  onOpenSources={() => openSources('account')}
                  onOpenGlossary={() => openGlossary(undefined, 'account')}
                  onOpenPrivacy={() => openPrivacy('account')}
                  onOpenAbout={() => openAbout('account')}
                />
              )}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Fixed Bottom Tab Bar for Mobile (<768px) on Primary Screens */}
      {showMobileBottomNav && (
        <nav
          aria-label="التنقل السفلي"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0A162D]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-6 items-center h-[64px] px-1 gap-0.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const badgeCount = item.id === 'saved' ? unreadFollowedUpdatesCount : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer ${
                    isActive
                      ? 'bg-sky-500/10 dark:bg-[#C8A24A]/15 text-[#0B1E3D] dark:text-[#E6C767] font-bold'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`relative transition-transform ${
                      isActive ? 'text-[#C8A24A] dark:text-[#E6C767]' : ''
                    }`}
                  >
                    {item.icon}
                    {badgeCount > 0 && (
                      <span className="absolute -top-1.5 -left-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C8A24A] text-[#071124] text-[10px] font-extrabold inline-flex items-center justify-center tabular-nums">
                        {badgeCount}
                      </span>
                    )}
                  </span>
                  <span className="text-[10.5px] leading-none whitespace-nowrap">
                    {item.mobileLabel ?? item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${
            showMobileBottomNav ? 'bottom-20 md:bottom-6' : 'bottom-6'
          } left-1/2 -translate-x-1/2 z-50 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xl whitespace-nowrap max-w-[90vw] truncate ${
            toastVariant === 'error'
              ? 'bg-rose-700 text-white animate-gentle-shake'
              : toastVariant === 'success'
              ? 'bg-emerald-700 text-white dark:bg-[#C8A24A] dark:text-[#071124] animate-gentle-pop'
              : 'bg-[#0B1E3D] text-white dark:bg-[#C8A24A] dark:text-[#071124] animate-gentle-pop'
          }`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
