import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  BookOpen,
  CalendarDays,
  Clock3,
  Columns2,
  Compass,
  Crosshair,
  Gauge,
  HeartHandshake,
  LayoutGrid,
  LayoutTemplate,
  Menu,
  Moon,
  Orbit,
  Printer,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  UserRound,
} from 'lucide-react';
import { AYANAMSA_OPTIONS } from './engine/constants.ts';
import { computeKundali } from './engine/kundali.ts';
import type { AyanamsaId, BirthInput, CalculationSettings, ChartStyle, LanguageCode, MangalDoshaSchool } from './engine/types.ts';
import { auth, logOut, signInWithGoogle, signInWithGoogleCredential } from './lib/firebase.ts';
import {
  deleteKundaliProfile,
  deleteMatchReport,
  ensureUserAccount,
  importKundaliProfiles,
  saveKundaliProfile,
  saveMatchReport,
  saveUserPreferences,
  saveWorksheetLayout,
  subscribeDefaultWorksheet,
  subscribeMatches,
  subscribeProfiles,
  type SavedCloudProfile,
  type SavedMatchRecord,
} from './lib/firestoreStore.ts';
import { UI_STRINGS, trAyanamsaName } from './lib/i18n.ts';
import {
  loadBirthInput,
  loadCalcSettings,
  loadDesktopSidebarOpen,
  loadKundaliModule,
  loadLanguage,
  loadTheme,
  loadTopSection,
  saveBirthInput,
  saveCalcSettings,
  saveDesktopSidebarOpen,
  saveKundaliModule,
  saveLanguage,
  saveTheme,
  saveTopSection,
  type KundaliModuleId,
  type TopSectionId,
} from './lib/workspaceStorage.ts';
import {
  AuthBridgePreflightError,
  getHostedWebAppUrl,
  isNativePlatform,
  onSystemBrowserFinished,
  openMobileAuthInBrowser,
  registerAndroidBackHandler,
  registerAuthDeepLinkHandler,
  syncSystemThemeChrome,
  type AuthBridgePreflightReason,
} from './lib/platform.ts';
import { BirthProfileDrawer } from './components/BirthProfileDrawer.tsx';
import { DashaAndKPModules } from './components/DashaAndKPModules.tsx';
import { GoogleAuthControl } from './components/GoogleAuthControl.tsx';
import { MapsProviderContext } from './components/LiveLocationInput.tsx';
import { MobileAuthBridge } from './components/MobileAuthBridge.tsx';
import { MobileWebsiteSetupModal } from './components/MobileWebsiteSetupModal.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SpecializedModules } from './components/SpecializedModules.tsx';
import { TopLevelTools } from './components/TopLevelTools.tsx';
import { VedicModules } from './components/VedicModules.tsx';
import { LiquidButton } from './components/ui/button.tsx';
import {
  LiquidGlassExpandableSidebar,
  type GlassNavGroup,
  type GlassNavItem,
} from './components/ui/liquid-glass-expandable-sidebar.tsx';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

type TopSection = TopSectionId;
type KundaliModule = KundaliModuleId;

function isMobileAuthBridgeMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('mobile_auth') === '1';
}

export default function App() {
  if (isMobileAuthBridgeMode()) {
    return <MobileAuthBridge />;
  }
  return <GrahaGanitaWorkspace />;
}

function GrahaGanitaWorkspace() {
  const [topSection, setTopSection] = useState<TopSection>(() => loadTopSection());
  const [kundaliModule, setKundaliModule] = useState<KundaliModule>(() => loadKundaliModule());
  const [birthInput, setBirthInput] = useState<BirthInput>(() => loadBirthInput());
  const [settings, setSettings] = useState<CalculationSettings>(() => loadCalcSettings());
  const [language, setLanguage] = useState<LanguageCode>(() => loadLanguage());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'form' | 'cloud'>('form');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => loadDesktopSidebarOpen());

  // Firebase Auth + Firestore real-time synced state
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [savedProfiles, setSavedProfiles] = useState<SavedCloudProfile[]>([]);
  const [savedMatches, setSavedMatches] = useState<SavedMatchRecord[]>([]);
  const [worksheetWidgets, setWorksheetWidgets] = useState<string[]>(['D1', 'D9', 'PLANETS', 'DASHAS']);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [quickSaveStatus, setQuickSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [mobileWebSetup, setMobileWebSetup] = useState<{
    open: boolean;
    reason: AuthBridgePreflightReason | null;
    checkedUrl: string;
  }>({ open: false, reason: null, checkedUrl: '' });

  const prefTimerRef = useRef<number | null>(null);
  const completingDeepLinkRef = useRef(false);
  const defaultsRef = useRef({ settings, language, theme });
  defaultsRef.current = { settings, language, theme };

  // Listen for Google Maps Platform demo-key quota exhaustion events
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Apply Tailwind v4 `.dark` class cleanly on <html> and sync Android/PWA chrome
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    void syncSystemThemeChrome(theme);
  }, [theme]);

  // Handle Android hardware Back button cleanly for drawers & mobile sidebar
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (mobileNavOpen) {
        setMobileNavOpen(false);
        return true;
      }
      return false;
    });
  }, [drawerOpen, mobileNavOpen]);

  // Keep HTML lang attribute synchronized for Hindi Devanagari typography & PDF rendering
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Persist active Kundali, live location, navigation & settings across page/app refreshes
  useEffect(() => {
    saveTopSection(topSection);
  }, [topSection]);

  useEffect(() => {
    saveKundaliModule(kundaliModule);
  }, [kundaliModule]);

  useEffect(() => {
    saveBirthInput(birthInput);
  }, [birthInput]);

  useEffect(() => {
    saveCalcSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveLanguage(language);
  }, [language]);

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveDesktopSidebarOpen(desktopSidebarOpen);
  }, [desktopSidebarOpen]);

  // Cleanup any pending debounced preference write on unmount
  useEffect(() => {
    return () => {
      if (prefTimerRef.current !== null) {
        window.clearTimeout(prefTimerRef.current);
      }
    };
  }, []);

  // Step 1: Track Firebase Auth state cleanly & handle native Android Chrome Custom Tabs deep-link returns
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });

    const unsubBrowser = onSystemBrowserFinished(() => {
      if (!completingDeepLinkRef.current) {
        setSigningIn(false);
      }
    });

    const unsubDeepLink = registerAuthDeepLinkHandler((payload) => {
      if (payload.error) {
        setBannerError(payload.error);
        setSigningIn(false);
        return;
      }
      if (!payload.idToken && !payload.accessToken) return;

      completingDeepLinkRef.current = true;
      setBannerError(null);
      setSigningIn(true);

      void signInWithGoogleCredential(payload.idToken, payload.accessToken)
        .then(async (cred) => {
          const { settings: curSettings, language: curLang, theme: curTheme } = defaultsRef.current;
          await ensureUserAccount(cred.user, {
            defaultChartStyle: curSettings.chartStyle,
            defaultAyanamsa: curSettings.ayanamsa,
            defaultLanguage: curLang,
            defaultTheme: curTheme,
            nodeMode: curSettings.nodeMode,
            dashaYearDays: curSettings.dashaYearDays,
          });
        })
        .catch((err) => {
          setBannerError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
        })
        .finally(() => {
          completingDeepLinkRef.current = false;
          setSigningIn(false);
        });
    });

    return () => {
      unsubAuth();
      unsubBrowser();
      unsubDeepLink();
    };
  }, []);

  // Step 2: Hydrate user account & attach bounded Firestore real-time listeners once authReady
  const userUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    const currentUser = auth.currentUser ?? user;
    if (!userUid || !currentUser) {
      setSavedProfiles([]);
      setSavedMatches([]);
      setWorksheetWidgets(['D1', 'D9', 'PLANETS', 'DASHAS']);
      setLoadingCloud(false);
      return;
    }

    let cancelled = false;
    let unsubProfiles: (() => void) | null = null;
    let unsubMatches: (() => void) | null = null;
    let unsubWorksheet: (() => void) | null = null;

    setLoadingCloud(true);
    setBannerError(null);

    const { settings: curSettings, language: curLang, theme: curTheme } = defaultsRef.current;

    ensureUserAccount(currentUser, {
      defaultChartStyle: curSettings.chartStyle,
      defaultAyanamsa: curSettings.ayanamsa,
      defaultLanguage: curLang,
      defaultTheme: curTheme,
      nodeMode: curSettings.nodeMode,
      dashaYearDays: curSettings.dashaYearDays,
    })
      .then((prefs) => {
        if (cancelled) return;
        setSettings((prev) => ({
          ...prev,
          chartStyle: prefs.defaultChartStyle,
          ayanamsa: prefs.defaultAyanamsa,
          nodeMode: prefs.nodeMode,
          dashaYearDays: prefs.dashaYearDays,
        }));
        setLanguage(prefs.defaultLanguage);
        setTheme(prefs.defaultTheme);

        const handleSyncError = () => {
          if (!cancelled) {
            setBannerError(
              'Firestore sync encountered a permissions or network issue. Local astronomical calculations remain fully functional.',
            );
            setLoadingCloud(false);
          }
        };

        unsubProfiles = subscribeProfiles(
          userUid,
          (items) => {
            if (!cancelled) {
              setSavedProfiles(items);
              setLoadingCloud(false);
            }
          },
          handleSyncError,
        );

        unsubMatches = subscribeMatches(
          userUid,
          (items) => {
            if (!cancelled) setSavedMatches(items);
          },
          handleSyncError,
        );

        unsubWorksheet = subscribeDefaultWorksheet(
          userUid,
          (widgets) => {
            if (!cancelled && widgets.length > 0) setWorksheetWidgets(widgets);
          },
          handleSyncError,
        );
      })
      .catch((err) => {
        console.error('Firestore initialization failed:', err);
        if (!cancelled) {
          setBannerError(
            'Firestore sync temporarily unavailable. Local astronomical calculations remain fully functional.',
          );
          setLoadingCloud(false);
        }
      });

    return () => {
      cancelled = true;
      unsubProfiles?.();
      unsubMatches?.();
      unsubWorksheet?.();
    };
  }, [authReady, userUid]);

  const bundle = useMemo(() => computeKundali(birthInput, settings), [birthInput, settings]);
  const t = UI_STRINGS[language];

  const handleSignIn = async (): Promise<boolean> => {
    if (isNativePlatform()) {
      setBannerError(null);
      setSigningIn(true);
      try {
        await openMobileAuthInBrowser(defaultsRef.current.language);
      } catch (err) {
        setSigningIn(false);
        if (err instanceof AuthBridgePreflightError) {
          setMobileWebSetup({
            open: true,
            reason: err.reason,
            checkedUrl: err.checkedUrl,
          });
        } else {
          setBannerError(
            err instanceof Error
              ? err.message
              : 'Unable to open secure Chrome sign-in tab. Check your network connection and try again.',
          );
        }
      }
      return false;
    }

    setBannerError(null);
    setSigningIn(true);
    try {
      const cred = await signInWithGoogle();
      const { settings: curSettings, language: curLang, theme: curTheme } = defaultsRef.current;
      await ensureUserAccount(cred.user, {
        defaultChartStyle: curSettings.chartStyle,
        defaultAyanamsa: curSettings.ayanamsa,
        defaultLanguage: curLang,
        defaultTheme: curTheme,
        nodeMode: curSettings.nodeMode,
        dashaYearDays: curSettings.dashaYearDays,
      });
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return false;
      }
      if (code === 'auth/popup-blocked') {
        setBannerError(
          language === 'hi'
            ? 'आपके ब्राउज़र ने साइन-इन पॉपअप रोक दिया है। कृपया पॉपअप की अनुमति दें और पुनः प्रयास करें।'
            : 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.',
        );
      } else {
        setBannerError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
      }
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setBirthInput((prev) => ({ ...prev, id: undefined }));
  };

  const handleSaveProfile = async (input: BirthInput, existingId?: string) => {
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) throw new Error('Sign in with Google to save charts to Firestore.');
    const savedId = await saveKundaliProfile(activeUser.uid, input, settings, existingId);
    setBirthInput({ ...input, id: savedId });
  };

  const handleQuickSaveActiveChart = async () => {
    setBannerError(null);
    setQuickSaveStatus('saving');
    try {
      let activeUser = auth.currentUser ?? user;
      if (!activeUser) {
        const ok = await handleSignIn();
        if (!ok) {
          setQuickSaveStatus('idle');
          return;
        }
        activeUser = auth.currentUser;
      }
      if (!activeUser) {
        setQuickSaveStatus('idle');
        return;
      }
      const savedId = await saveKundaliProfile(activeUser.uid, birthInput, settings, birthInput.id);
      setBirthInput((prev) => ({ ...prev, id: savedId }));
      setQuickSaveStatus('saved');
      window.setTimeout(() => setQuickSaveStatus('idle'), 2500);
    } catch (err) {
      setQuickSaveStatus('idle');
      setBannerError(err instanceof Error ? err.message : 'Unable to save Kundali to Firestore.');
    }
  };

  const handleDeleteProfile = async (id: string) => {
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) return;
    await deleteKundaliProfile(activeUser.uid, id);
    if (birthInput.id === id) {
      setBirthInput((prev) => ({ ...prev, id: undefined }));
    }
  };

  const handleImportProfiles = async (items: BirthInput[]) => {
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) throw new Error('Sign in with Google to import charts to Firestore.');
    await importKundaliProfiles(activeUser.uid, items, settings);
  };

  const handleSaveMatch = async (title: string, boy: BirthInput, girl: BirthInput, totalScore: number) => {
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) throw new Error('Sign in with Google to save matchmaking reports.');
    await saveMatchReport(activeUser.uid, title, boy, girl, totalScore);
  };

  const handleDeleteMatch = async (id: string) => {
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) return;
    await deleteMatchReport(activeUser.uid, id);
  };

  const handleSaveWorksheet = async (title: string, widgets: string[]) => {
    setWorksheetWidgets(widgets);
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) return;
    await saveWorksheetLayout(activeUser.uid, title, widgets);
  };

  const persistPreferencePatch = (
    nextSettings: CalculationSettings,
    nextLang: LanguageCode,
    nextTheme: 'light' | 'dark',
  ) => {
    saveCalcSettings(nextSettings);
    saveLanguage(nextLang);
    saveTheme(nextTheme);
    if (!user) return;
    const uid = user.uid;
    if (prefTimerRef.current !== null) {
      window.clearTimeout(prefTimerRef.current);
      prefTimerRef.current = null;
    }
    saveUserPreferences(uid, {
      defaultChartStyle: nextSettings.chartStyle,
      defaultAyanamsa: nextSettings.ayanamsa,
      defaultLanguage: nextLang,
      defaultTheme: nextTheme,
      nodeMode: nextSettings.nodeMode,
      dashaYearDays: nextSettings.dashaYearDays,
    }).catch(() => {});
  };

  const moduleNavGroups: GlassNavGroup[] = useMemo(
    () => [
      {
        label: language === 'hi' ? 'वैदिक ज्योतिष' : 'Vedic Parashari',
        items: [
          { id: 'basic', href: '#basic', label: t.basicDetails, icon: <Sparkles /> },
          { id: 'planets', href: '#planets', label: t.planetaryPos, icon: <Orbit /> },
          { id: 'divisionals', href: '#divisionals', label: t.divisionals, icon: <LayoutGrid /> },
          { id: 'strengths', href: '#strengths', label: t.strengths, icon: <Gauge /> },
          { id: 'yogas', href: '#yogas', label: t.yogas, icon: <Star /> },
        ],
      },
      {
        label: language === 'hi' ? 'दशा एवं केपी' : 'Dasha & KP System',
        items: [
          { id: 'dasha', href: '#dasha', label: t.dashas, icon: <Clock3 /> },
          { id: 'kp', href: '#kp', label: t.kpSystem, icon: <Crosshair /> },
        ],
      },
      {
        label: language === 'hi' ? 'विशेष पद्धतियाँ' : 'Specialized Systems',
        items: [
          { id: 'lalkitab', href: '#lalkitab', label: t.lalKitab, icon: <BookMarked /> },
          { id: 'jaimini', href: '#jaimini', label: t.jaimini, icon: <Compass /> },
          { id: 'varshaphal', href: '#varshaphal', label: t.varshaphal, icon: <Sun /> },
        ],
      },
      {
        label: language === 'hi' ? 'फलादेश एवं रिपोर्ट' : 'Predictions & Studio',
        items: [
          { id: 'predictions', href: '#predictions', label: t.predictions, icon: <ScrollText /> },
          { id: 'worksheet', href: '#worksheet', label: t.worksheet, icon: <LayoutTemplate /> },
          { id: 'compare', href: '#compare', label: t.compare, icon: <Columns2 /> },
          { id: 'print', href: '#print', label: t.printDossier, icon: <Printer /> },
        ],
      },
    ],
    [language, t],
  );

  const drawerNavGroups: GlassNavGroup[] = useMemo(
    () => [
      {
        label: language === 'hi' ? 'मुख्य अनुभाग' : 'Workspace Sections',
        items: [
          { id: 'sec:kundali', href: '#kundali', label: t.navKundali, icon: <Compass /> },
          { id: 'sec:matchmaking', href: '#matchmaking', label: t.navMatch, icon: <HeartHandshake /> },
          { id: 'sec:panchang', href: '#panchang', label: t.navPanchang, icon: <CalendarDays /> },
          { id: 'sec:knowledge', href: '#knowledge', label: t.navKnowledge, icon: <BookOpen /> },
          { id: 'sec:validation', href: '#validation', label: t.navValidation, icon: <ShieldCheck /> },
        ],
      },
      ...moduleNavGroups,
    ],
    [language, t, moduleNavGroups],
  );

  const sidebarAccount = useMemo(() => {
    if (user) {
      const displayName =
        user.displayName || user.email?.split('@')[0] || (language === 'hi' ? 'खाता' : 'Account');
      const initials =
        (user.displayName || user.email || 'U')
          .split(/[\s.@]+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() || '')
          .join('') || 'U';
      return {
        id: '__account__',
        name: displayName,
        detail:
          language === 'hi'
            ? `${savedProfiles.length} सहेजी गईं कुंडलियाँ`
            : `${savedProfiles.length} saved charts`,
        initials,
        href: '#saved-charts',
      };
    }
    return {
      id: '__account__',
      name: language === 'hi' ? 'साइन इन करें' : 'Sign in',
      detail: language === 'hi' ? 'कुंडलियाँ क्लाउड में सहेजें' : 'Sync saved charts',
      initials: 'GG',
      icon: <UserRound className="w-4 h-4" />,
      href: '#sign-in',
    };
  }, [user, savedProfiles.length, language]);

  const handleSidebarNavigate = (
    item: GlassNavItem,
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    event.preventDefault();
    if (item.id === '__account__') {
      setMobileNavOpen(false);
      if (user) {
        setDrawerTab('cloud');
        setDrawerOpen(true);
      } else {
        void handleSignIn();
      }
      return;
    }
    if (item.id.startsWith('sec:')) {
      const nextSection = item.id.slice(4) as TopSection;
      setTopSection(nextSection);
      setMobileNavOpen(false);
      return;
    }
    setTopSection('kundali');
    setKundaliModule(item.id as KundaliModule);
    setMobileNavOpen(false);
  };

  const appShell = (
    <div className="min-h-dvh w-full max-w-full flex flex-col overflow-x-clip gg-ambient-bg text-zinc-900 dark:text-zinc-100">
      <div className="sticky top-0 z-40 w-full pt-safe px-2 sm:px-3 pt-2 no-print">
        <div className="max-w-[1440px] mx-auto gg-glass-shell rounded-[22px] border border-zinc-900/10 dark:border-white/12 overflow-hidden">
          {mapsQuotaExceeded && (
            <div className="bg-amber-50/90 dark:bg-amber-950/60 border-b border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 px-responsive-safe py-2 text-xs md:text-sm text-center">
              <span>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold hover:opacity-80"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}
          {/* Top Bar: Strict 3-Zone Contract */}
          <header className="min-h-[52px] px-3 sm:px-5 lg:px-6 py-1.5 border-b border-zinc-900/8 dark:border-white/10 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setTopSection('kundali');
                setKundaliModule('basic');
              }}
              className="font-serif text-lg sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap truncate min-h-[40px] flex items-center cursor-pointer"
            >
              {t.brand}
            </button>

            {/* Zone 2: 5 Concise Single-Line Navigation Links */}
            <nav className="hidden md:flex items-center gap-3.5 lg:gap-6 text-sm font-medium">
              {([
                ['kundali', t.navKundali],
                ['matchmaking', t.navMatch],
                ['panchang', t.navPanchang],
                ['knowledge', t.navKnowledge],
                ['validation', t.navValidation],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTopSection(key);
                    setMobileNavOpen(false);
                  }}
                  className={`py-3.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    topSection === key
                      ? 'border-zinc-900 dark:border-zinc-100 text-zinc-950 dark:text-white font-semibold'
                      : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

        {/* Zone 3: Install Prompt, Google Account & Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton language={language} />
          <GoogleAuthControl
            user={user}
            authReady={authReady}
            signingIn={signingIn}
            savedProfilesCount={savedProfiles.length}
            savedMatchesCount={savedMatches.length}
            language={language}
            onSignIn={() => { void handleSignIn(); }}
            onSignOut={handleSignOut}
            onOpenSavedCharts={() => {
              setDrawerTab('cloud');
              setDrawerOpen(true);
            }}
            onOpenMatches={() => {
              setTopSection('matchmaking');
              setMobileNavOpen(false);
            }}
            onOpenWorksheet={() => {
              setTopSection('kundali');
              setKundaliModule('worksheet');
              setMobileNavOpen(false);
            }}
          />
          <LiquidButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              setDrawerTab('form');
              setDrawerOpen(true);
            }}
            className="min-h-[38px] sm:min-h-[34px] px-3 sm:px-3.5 text-xs font-semibold shrink-0"
          >
            {t.newChart}
          </LiquidButton>
        </div>
      </header>

      {/* Workspace Utility Strip (Secondary Calculation & Display Controls) */}
      <div className="px-3 sm:px-5 lg:px-6 py-2 bg-white/35 dark:bg-white/[0.03] flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0 w-full md:w-auto md:flex-1">
          <LiquidButton
            type="button"
            variant="default"
            size="icon"
            onClick={() => {
              if (topSection === 'kundali' && typeof window !== 'undefined' && window.innerWidth >= 1024) {
                setDesktopSidebarOpen((prev) => !prev);
              } else {
                setMobileNavOpen((prev) => !prev);
              }
            }}
            aria-label="Toggle module navigation"
            aria-controls="workspace-nav-drawer"
            title={language === 'hi' ? 'मॉड्यूल मेनू बदलें' : 'Toggle modules menu'}
            className="h-[38px] w-[38px] shrink-0"
          >
            <Menu className="w-4 h-4" />
          </LiquidButton>
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto min-w-0 flex-1 py-0.5 px-0.5">
            {([
              ['kundali', t.navKundali],
              ['matchmaking', t.navMatch],
              ['panchang', t.navPanchang],
              ['knowledge', t.navKnowledge],
              ['validation', t.navValidation],
            ] as const).map(([k, label]) => (
              <LiquidButton
                key={k}
                type="button"
                size="sm"
                active={topSection === k}
                variant={topSection === k ? 'primary' : 'default'}
                aria-pressed={topSection === k}
                onClick={() => {
                  setTopSection(k);
                  setMobileNavOpen(false);
                }}
                className="min-h-[34px] px-2.5 py-1 shrink-0"
              >
                {label}
              </LiquidButton>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-2 text-zinc-600 dark:text-zinc-400 min-w-0 overflow-hidden">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[140px] lg:max-w-[190px]">{birthInput.name}</span>
            <span aria-hidden="true" className="hidden lg:inline">·</span>
            <span className="hidden lg:inline font-mono tabular-nums whitespace-nowrap">{birthInput.birthDate} {birthInput.birthTime}</span>
            <span aria-hidden="true" className="hidden xl:inline">·</span>
            <span className="hidden xl:inline truncate max-w-[150px]">{birthInput.placeName}</span>
            <span aria-hidden="true">·</span>
            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              disabled={quickSaveStatus === 'saving'}
              onClick={() => { void handleQuickSaveActiveChart(); }}
              className="min-h-[30px] px-2.5 py-1 text-xs font-medium shrink-0"
            >
              {quickSaveStatus === 'saved' ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'सहेजा गया' : 'Saved'}</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>
                    {quickSaveStatus === 'saving'
                      ? (language === 'hi' ? 'सहेज रहे हैं...' : 'Saving...')
                      : birthInput.id
                        ? (language === 'hi' ? 'कुंडली अपडेट करें' : 'Update Kundali')
                        : (language === 'hi' ? 'कुंडली सहेजें' : 'Save Kundali')}
                  </span>
                </>
              )}
            </LiquidButton>
            {user && (
              <>
                <span aria-hidden="true">·</span>
                <LiquidButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDrawerTab('cloud');
                    setDrawerOpen(true);
                  }}
                  className="min-h-[30px] px-2 py-1 text-xs shrink-0"
                >
                  {language === 'hi' ? `सहेजी गई (${savedProfiles.length})` : `Saved (${savedProfiles.length})`}
                </LiquidButton>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 w-full md:w-auto shrink-0">
          <div className="flex md:hidden items-center gap-1.5 min-w-0 flex-1 text-zinc-600 dark:text-zinc-400">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">{birthInput.name}</span>
            <span aria-hidden="true">·</span>
            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              disabled={quickSaveStatus === 'saving'}
              onClick={() => { void handleQuickSaveActiveChart(); }}
              className="min-h-[32px] px-2.5 py-1 text-xs font-medium shrink-0"
            >
              {quickSaveStatus === 'saved' ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>
                {quickSaveStatus === 'saved'
                  ? (language === 'hi' ? 'सहेजा गया' : 'Saved')
                  : quickSaveStatus === 'saving'
                    ? '...'
                    : (language === 'hi' ? 'सहेजें' : 'Save')}
              </span>
            </LiquidButton>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <select
              aria-label="Chart layout style"
              value={settings.chartStyle}
              onChange={(e) => {
                const next = { ...settings, chartStyle: e.target.value as ChartStyle };
                setSettings(next);
                persistPreferencePatch(next, language, theme);
              }}
              className="gg-glass-input min-h-[34px] px-2.5 py-1 text-xs font-medium"
            >
              <option value="north">{t.northIndian}</option>
              <option value="south">{t.southIndian}</option>
              <option value="east">{t.eastIndian}</option>
            </select>

            <select
              aria-label="Ayanamsa system"
              value={settings.ayanamsa}
              onChange={(e) => {
                const next = { ...settings, ayanamsa: e.target.value as AyanamsaId };
                setSettings(next);
                persistPreferencePatch(next, language, theme);
              }}
              className="gg-glass-input min-h-[34px] max-w-[140px] sm:max-w-none px-2.5 py-1 text-xs font-medium truncate"
            >
              {AYANAMSA_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>{trAyanamsaName(a.label, language)}</option>
              ))}
            </select>

            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                const nextLang: LanguageCode = language === 'en' ? 'hi' : 'en';
                setLanguage(nextLang);
                persistPreferencePatch(settings, nextLang, theme);
              }}
              className="min-h-[34px] px-2.5 py-1 font-medium shrink-0"
            >
              {language === 'en' ? 'हिन्दी' : 'English'}
            </LiquidButton>

            <LiquidButton
              type="button"
              variant="default"
              size="icon"
              aria-label="Toggle light and dark theme"
              onClick={() => {
                const nextTheme = theme === 'light' ? 'dark' : 'light';
                setTheme(nextTheme);
                persistPreferencePatch(settings, language, nextTheme);
              }}
              className="h-[34px] w-[34px] shrink-0"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </LiquidButton>
          </div>
        </div>
        </div>
      </div>
      </div>

      {bannerError && (
        <div className="max-w-[1440px] w-full mx-auto px-2 sm:px-3 pt-2 no-print">
          <div className="px-4 py-2.5 text-xs rounded-2xl border border-red-500/30 bg-red-500/10 backdrop-blur-md text-red-700 dark:text-red-300 flex flex-wrap items-center justify-between gap-2">
          <span className="flex-1 min-w-[220px]">{bannerError}</span>
          <div className="flex items-center gap-3 shrink-0">
            {isNativePlatform() && (
              <LiquidButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileWebSetup({
                    open: true,
                    reason: null,
                    checkedUrl: getHostedWebAppUrl(),
                  });
                }}
                className="min-h-[32px]"
              >
                {language === 'hi' ? 'वेबसाइट URL सेट करें' : 'Configure Website URL'}
              </LiquidButton>
            )}
            <LiquidButton type="button" variant="ghost" size="sm" onClick={() => setBannerError(null)} className="min-h-[32px]">
              {language === 'hi' ? 'बंद करें' : 'Dismiss'}
            </LiquidButton>
          </div>
        </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {mobileNavOpen && (
          <>
            <div
              className={`fixed inset-0 z-[45] bg-black/45 backdrop-blur-[1px] no-print ${
                topSection === 'kundali' ? 'lg:hidden' : ''
              }`}
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <div
              className={`fixed inset-y-0 left-0 z-50 flex py-drawer-safe pl-3 pr-2 no-print ${
                topSection === 'kundali' ? 'lg:hidden' : ''
              }`}
            >
              <LiquidGlassExpandableSidebar
                navId="workspace-nav-drawer"
                variant="drawer"
                groups={drawerNavGroups}
                activeId={topSection === 'kundali' ? kundaliModule : `sec:${topSection}`}
                brand={t.brand}
                brandDetail={language === 'hi' ? 'ज्योतिष कार्यस्थल' : 'Jyotish Studio'}
                brandIcon={<Orbit className="w-4 h-4" />}
                searchPlaceholder={language === 'hi' ? 'पृष्ठ खोजें' : 'Find a page'}
                emptyText={
                  language === 'hi'
                    ? 'कोई पृष्ठ नहीं मिला।'
                    : 'No matching pages. Try another name.'
                }
                closeLabel={language === 'hi' ? 'मेनू बंद करें' : 'Close navigation menu'}
                onClose={() => setMobileNavOpen(false)}
                account={sidebarAccount}
                onNavigate={handleSidebarNavigate}
                selectionLight={0.85}
                glass={{ blur: 10, edge: 0.85, distortion: 20 }}
              />
            </div>
          </>
        )}
        {topSection === 'kundali' && (
          <aside
            className="hidden lg:flex lg:flex-col lg:sticky lg:top-[128px] lg:self-start lg:py-4 lg:pl-4 lg:pr-2 lg:z-30 shrink-0 no-print"
            style={{ '--gn-sidebar-inset': '152px' } as React.CSSProperties}
          >
            <LiquidGlassExpandableSidebar
              navId={!mobileNavOpen ? 'workspace-nav-drawer' : undefined}
              groups={moduleNavGroups}
              activeId={kundaliModule}
              brand={t.brand}
              brandDetail={language === 'hi' ? 'ज्योतिष कार्यस्थल' : 'Jyotish Studio'}
              brandIcon={<Orbit className="w-4 h-4" />}
              searchPlaceholder={language === 'hi' ? 'पृष्ठ खोजें' : 'Find a page'}
              emptyText={
                language === 'hi'
                  ? 'कोई पृष्ठ नहीं मिला।'
                  : 'No matching pages. Try another name.'
              }
              collapseLabel={language === 'hi' ? 'मेनू छोटा करें' : 'Collapse navigation'}
              expandLabel={language === 'hi' ? 'मेनू बड़ा करें' : 'Expand navigation'}
              account={sidebarAccount}
              expanded={desktopSidebarOpen}
              onExpandedChange={setDesktopSidebarOpen}
              onNavigate={handleSidebarNavigate}
              selectionLight={0.85}
              glass={{ blur: 10, edge: 0.85, distortion: 20 }}
            />
          </aside>
        )}

        <main className="flex-1 min-w-0 w-full px-3.5 sm:px-6 lg:px-10 py-5 sm:py-8 overflow-x-clip">
          {topSection === 'kundali' ? (
            <>
              {(['basic', 'planets', 'divisionals', 'strengths', 'yogas'] as const).includes(kundaliModule as 'basic') && (
                <VedicModules
                  bundle={bundle}
                  language={language}
                  view={kundaliModule as 'basic' | 'planets' | 'divisionals' | 'strengths' | 'yogas'}
                  onChangeMangalSchool={(school: MangalDoshaSchool) =>
                    setSettings((prev) => ({ ...prev, mangalDoshaSchool: school }))
                  }
                />
              )}
              {(kundaliModule === 'dasha' || kundaliModule === 'kp') && (
                <DashaAndKPModules bundle={bundle} language={language} mode={kundaliModule} />
              )}
              {(['lalkitab', 'jaimini', 'varshaphal', 'predictions', 'worksheet', 'compare', 'print'] as const).includes(
                kundaliModule as 'lalkitab',
              ) && (
                <SpecializedModules
                  bundle={bundle}
                  language={language}
                  mode={kundaliModule as 'lalkitab' | 'jaimini' | 'varshaphal' | 'predictions' | 'worksheet' | 'compare' | 'print'}
                  savedProfiles={savedProfiles}
                  userEmail={user?.email ?? null}
                  worksheetWidgets={worksheetWidgets}
                  onSignIn={handleSignIn}
                  onSaveWorksheet={handleSaveWorksheet}
                />
              )}
            </>
          ) : (
            <TopLevelTools
              section={topSection}
              activeBundle={bundle}
              settings={settings}
              language={language}
              savedProfiles={savedProfiles}
              savedMatches={savedMatches}
              userEmail={user?.email ?? null}
              onSignIn={handleSignIn}
              onSaveMatch={handleSaveMatch}
              onDeleteMatch={handleDeleteMatch}
              onChangeMangalSchool={(school: MangalDoshaSchool) =>
                setSettings((prev) => ({ ...prev, mangalDoshaSchool: school }))
              }
            />
          )}
        </main>
      </div>

      {/* Quiet Editorial Footer */}
      <footer className="px-2 sm:px-3 pb-footer-safe pt-2 no-print">
        <div className="max-w-[1440px] mx-auto gg-glass-shell rounded-[20px] border border-zinc-900/10 dark:border-white/12 px-4 sm:px-6 py-3.5 text-xs text-zinc-600 dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            {language === 'hi'
              ? 'ग्रहगणित · VSOP87 / IAU2000B खगोलीय एवं शास्त्रीय वैदिक ज्योतिष प्रणाली'
              : 'GrahaGanita · Deterministic VSOP87 / IAU2000B Astronomical & Classical Jyotish Workstation'}
          </span>
          <span>{t.disclaimerNote}</span>
        </div>
      </footer>

      <OfflineIndicator language={language} />

      {/* Birth Details & Cloud Library Drawer */}
      <BirthProfileDrawer
        open={drawerOpen}
        initialTab={drawerTab}
        onClose={() => setDrawerOpen(false)}
        activeInput={birthInput}
        settings={settings}
        onApplyBirth={(nextInput, nextSettings) => {
          setBirthInput(nextInput);
          setSettings(nextSettings);
          setTopSection('kundali');
        }}
        userEmail={user?.email ?? null}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        savedProfiles={savedProfiles}
        loadingProfiles={loadingCloud}
        onSaveProfile={handleSaveProfile}
        onDeleteProfile={handleDeleteProfile}
        onImportProfiles={handleImportProfiles}
        language={language}
      />

      <MobileWebsiteSetupModal
        open={mobileWebSetup.open}
        language={language}
        failureReason={mobileWebSetup.reason}
        checkedUrl={mobileWebSetup.checkedUrl}
        onClose={() => setMobileWebSetup((prev) => ({ ...prev, open: false }))}
        onLaunchedBrowser={() => {
          setBannerError(null);
          setSigningIn(true);
        }}
      />
    </div>
  );

  if (!MAPS_API_KEY) {
    return <MapsProviderContext.Provider value={false}>{appShell}</MapsProviderContext.Provider>;
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language={language === 'hi' ? 'hi' : 'en'}
      region="IN"
    >
      <MapsProviderContext.Provider value={true}>{appShell}</MapsProviderContext.Provider>
    </APIProvider>
  );
}
