import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BookmarkCheck, BookmarkPlus, Menu, Moon, Sun, X } from 'lucide-react';
import { AYANAMSA_OPTIONS } from './engine/constants.ts';
import { computeKundali, DEFAULT_BIRTH_INPUT, DEFAULT_SETTINGS } from './engine/kundali.ts';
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

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

type TopSection = 'kundali' | 'matchmaking' | 'panchang' | 'knowledge' | 'validation';
type KundaliModule =
  | 'basic'
  | 'planets'
  | 'divisionals'
  | 'strengths'
  | 'yogas'
  | 'dasha'
  | 'kp'
  | 'lalkitab'
  | 'jaimini'
  | 'varshaphal'
  | 'predictions'
  | 'worksheet'
  | 'compare'
  | 'print';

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
  const [topSection, setTopSection] = useState<TopSection>('kundali');
  const [kundaliModule, setKundaliModule] = useState<KundaliModule>('basic');
  const [birthInput, setBirthInput] = useState<BirthInput>(DEFAULT_BIRTH_INPUT);
  const [settings, setSettings] = useState<CalculationSettings>(DEFAULT_SETTINGS);
  const [language, setLanguage] = useState<LanguageCode>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'form' | 'cloud'>('form');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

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
    if (!user) return;
    const uid = user.uid;
    if (prefTimerRef.current !== null) {
      window.clearTimeout(prefTimerRef.current);
    }
    prefTimerRef.current = window.setTimeout(() => {
      saveUserPreferences(uid, {
        defaultChartStyle: nextSettings.chartStyle,
        defaultAyanamsa: nextSettings.ayanamsa,
        defaultLanguage: nextLang,
        defaultTheme: nextTheme,
        nodeMode: nextSettings.nodeMode,
        dashaYearDays: nextSettings.dashaYearDays,
      }).catch(() => {});
    }, 1000);
  };

  const SIDEBAR_GROUPS: Array<{
    heading: string;
    items: Array<{ id: KundaliModule; label: string }>;
  }> = [
    {
      heading: language === 'hi' ? 'वैदिक ज्योतिष' : 'Vedic Parashari',
      items: [
        { id: 'basic', label: t.basicDetails },
        { id: 'planets', label: t.planetaryPos },
        { id: 'divisionals', label: t.divisionals },
        { id: 'strengths', label: t.strengths },
        { id: 'yogas', label: t.yogas },
      ],
    },
    {
      heading: language === 'hi' ? 'दशा एवं केपी' : 'Dasha & KP System',
      items: [
        { id: 'dasha', label: t.dashas },
        { id: 'kp', label: t.kpSystem },
      ],
    },
    {
      heading: language === 'hi' ? 'विशेष पद्धतियाँ' : 'Specialized Systems',
      items: [
        { id: 'lalkitab', label: t.lalKitab },
        { id: 'jaimini', label: t.jaimini },
        { id: 'varshaphal', label: t.varshaphal },
      ],
    },
    {
      heading: language === 'hi' ? 'फलादेश एवं रिपोर्ट' : 'Predictions & Studio',
      items: [
        { id: 'predictions', label: t.predictions },
        { id: 'worksheet', label: t.worksheet },
        { id: 'compare', label: t.compare },
        { id: 'print', label: t.printDossier },
      ],
    },
  ];

  const appShell = (
    <div className="min-h-dvh w-full max-w-full flex flex-col overflow-x-clip bg-[#FBF9F5] text-[#1C1917] dark:bg-[#11100E] dark:text-[#F2EDE4]">
      <div className="sticky top-0 z-40 w-full pt-safe bg-[#FBF9F5]/95 dark:bg-[#11100E]/95 backdrop-blur-sm no-print">
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-responsive-safe py-2.5 text-xs md:text-sm text-center shadow-sm">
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
        {/* Top Bar: Strict 3-Zone Contract */}
        <header className="min-h-[52px] px-responsive-safe py-1.5 border-b border-[#E2DACB] dark:border-[#2D2924] flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => {
            setTopSection('kundali');
            setKundaliModule('basic');
          }}
          className="font-serif text-lg sm:text-2xl font-bold tracking-tight text-[#1C1917] dark:text-[#F2EDE4] whitespace-nowrap truncate min-h-[40px] flex items-center"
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
              onClick={() => setTopSection(key)}
              className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                topSection === key
                  ? 'border-[#9A3412] dark:border-[#D97706] text-[#9A3412] dark:text-[#F59E0B]'
                  : 'border-transparent text-[#575047] dark:text-[#B8AFA3] hover:text-[#1C1917] dark:hover:text-[#F2EDE4]'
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
            onOpenMatches={() => setTopSection('matchmaking')}
            onOpenWorksheet={() => {
              setTopSection('kundali');
              setKundaliModule('worksheet');
            }}
          />
          <button
            type="button"
            onClick={() => {
              setDrawerTab('form');
              setDrawerOpen(true);
            }}
            className="min-h-[40px] sm:min-h-0 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white transition-colors whitespace-nowrap shrink-0"
          >
            {t.newChart}
          </button>
        </div>
      </header>

      {/* Workspace Utility Strip (Secondary Calculation & Display Controls) */}
      <div className="px-responsive-safe py-2 border-b border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/85 dark:bg-[#161411]/95 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3 text-xs">
        <div className="flex items-center gap-2.5 min-w-0 w-full md:w-auto md:flex-1">
          {topSection === 'kundali' && (
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
                  setDesktopSidebarOpen((prev) => !prev);
                } else {
                  setMobileNavOpen((prev) => !prev);
                }
              }}
              aria-label="Toggle module navigation"
              title={language === 'hi' ? 'मॉड्यूल मेनू बदलें' : 'Toggle modules menu'}
              className="min-h-[38px] min-w-[38px] shrink-0 inline-flex items-center justify-center p-1.5 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#1C1916] hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] text-[#1C1917] dark:text-[#F2EDE4] transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto min-w-0 flex-1 py-0.5">
            {([
              ['kundali', t.navKundali],
              ['matchmaking', t.navMatch],
              ['panchang', t.navPanchang],
              ['knowledge', t.navKnowledge],
              ['validation', t.navValidation],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTopSection(k)}
                className={`px-2.5 py-1.5 rounded whitespace-nowrap shrink-0 transition-colors ${
                  topSection === k
                    ? 'bg-[#9A3412] dark:bg-[#D97706] text-white font-medium'
                    : 'text-[#575047] dark:text-[#B8AFA3] hover:bg-[#EFE9DC] dark:hover:bg-[#221E1A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-2 text-[#575047] dark:text-[#B8AFA3] min-w-0 overflow-hidden">
            <span className="font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate max-w-[140px] lg:max-w-[190px]">{birthInput.name}</span>
            <span aria-hidden="true" className="hidden lg:inline">·</span>
            <span className="hidden lg:inline font-mono tabular-nums whitespace-nowrap">{birthInput.birthDate} {birthInput.birthTime}</span>
            <span aria-hidden="true" className="hidden xl:inline">·</span>
            <span className="hidden xl:inline truncate max-w-[150px]">{birthInput.placeName}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              disabled={quickSaveStatus === 'saving'}
              onClick={() => { void handleQuickSaveActiveChart(); }}
              className="inline-flex items-center gap-1 text-[#9A3412] dark:text-[#F59E0B] hover:underline font-medium whitespace-nowrap disabled:opacity-60"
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
            </button>
            {user && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('cloud');
                    setDrawerOpen(true);
                  }}
                  className="text-[#575047] dark:text-[#B8AFA3] hover:text-[#1C1917] dark:hover:text-[#F2EDE4] hover:underline whitespace-nowrap"
                >
                  {language === 'hi' ? `सहेजी गई (${savedProfiles.length})` : `Saved (${savedProfiles.length})`}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 w-full md:w-auto shrink-0">
          <div className="flex md:hidden items-center gap-1.5 min-w-0 flex-1 text-[#575047] dark:text-[#B8AFA3]">
            <span className="font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">{birthInput.name}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              disabled={quickSaveStatus === 'saving'}
              onClick={() => { void handleQuickSaveActiveChart(); }}
              className="inline-flex items-center gap-1 text-[#9A3412] dark:text-[#F59E0B] font-medium whitespace-nowrap shrink-0 disabled:opacity-60"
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
            </button>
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
              className="min-h-[34px] px-2 py-1 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#1C1916]"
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
              className="min-h-[34px] max-w-[140px] sm:max-w-none px-2 py-1 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#1C1916] truncate"
            >
              {AYANAMSA_OPTIONS.map((a) => (
                <option key={a.id} value={a.id}>{trAyanamsaName(a.label, language)}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                const nextLang: LanguageCode = language === 'en' ? 'hi' : 'en';
                setLanguage(nextLang);
                persistPreferencePatch(settings, nextLang, theme);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#1C1916] font-medium whitespace-nowrap"
            >
              {language === 'en' ? 'हिन्दी' : 'English'}
            </button>

            <button
              type="button"
              aria-label="Toggle light and dark theme"
              onClick={() => {
                const nextTheme = theme === 'light' ? 'dark' : 'light';
                setTheme(nextTheme);
                persistPreferencePatch(settings, language, nextTheme);
              }}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#1C1916]"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
      </div>

      {bannerError && (
        <div className="px-4 sm:px-6 py-2.5 text-xs bg-[#B91C1C]/10 border-b border-[#B91C1C]/30 text-[#B91C1C] dark:text-[#F87171] flex flex-wrap items-center justify-between gap-2 no-print">
          <span className="flex-1 min-w-[220px]">{bannerError}</span>
          <div className="flex items-center gap-3 shrink-0">
            {isNativePlatform() && (
              <button
                type="button"
                onClick={() => {
                  setMobileWebSetup({
                    open: true,
                    reason: null,
                    checkedUrl: getHostedWebAppUrl(),
                  });
                }}
                className="underline font-semibold hover:opacity-80"
              >
                {language === 'hi' ? 'वेबसाइट URL सेट करें' : 'Configure Website URL'}
              </button>
            )}
            <button type="button" onClick={() => setBannerError(null)} className="hover:underline">
              {language === 'hi' ? 'बंद करें' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {topSection === 'kundali' && (
          <>
            {mobileNavOpen && (
              <div
                className="fixed inset-0 z-[45] bg-black/45 backdrop-blur-[1px] lg:hidden no-print"
                onClick={() => setMobileNavOpen(false)}
                aria-hidden="true"
              />
            )}
            <aside
              className={`${
                mobileNavOpen
                  ? 'fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] py-drawer-safe shadow-2xl block'
                  : 'hidden'
              } ${
                desktopSidebarOpen ? 'lg:block' : 'lg:hidden'
              } lg:sticky lg:top-[124px] lg:self-start lg:max-h-[calc(100dvh-124px)] lg:w-64 shrink-0 border-r border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#11100E] px-4 lg:py-6 overflow-y-auto no-print`}
            >
              {mobileNavOpen && (
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E2DACB] dark:border-[#2D2924] lg:hidden">
                  <span className="font-serif text-lg font-bold">{t.brand}</span>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Close navigation menu"
                    className="p-2 rounded-md border border-[#D8CEBC] dark:border-[#342E27]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              <div className="space-y-6">
                {SIDEBAR_GROUPS.map((group) => (
                  <div key={group.heading}>
                    <div className="px-2.5 text-xs font-semibold tracking-wide text-[#7C7163] dark:text-[#8F867A] mb-1.5">
                      {group.heading}
                    </div>
                    <div className="space-y-0.5">
                      {group.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setKundaliModule(item.id);
                            setMobileNavOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2.5 lg:py-2 text-xs rounded-md transition-colors whitespace-nowrap truncate ${
                            kundaliModule === item.id
                              ? 'bg-[#EFE9DC] dark:bg-[#221E1A] text-[#9A3412] dark:text-[#F59E0B] font-semibold'
                              : 'text-[#575047] dark:text-[#B8AFA3] hover:bg-[#F3EFE6] dark:hover:bg-[#191613] hover:text-[#1C1917] dark:hover:text-[#F2EDE4]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          </>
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
      <footer className="border-t border-[#E2DACB] dark:border-[#2D2924] px-responsive-safe pt-4 pb-footer-safe text-xs text-[#6B6257] dark:text-[#A39A8E] flex flex-wrap items-center justify-between gap-2 no-print">
        <span>
          {language === 'hi'
            ? 'ग्रहगणित · VSOP87 / IAU2000B खगोलीय एवं शास्त्रीय वैदिक ज्योतिष प्रणाली'
            : 'GrahaGanita · Deterministic VSOP87 / IAU2000B Astronomical & Classical Jyotish Workstation'}
        </span>
        <span>{t.disclaimerNote}</span>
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
