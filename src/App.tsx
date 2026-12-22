import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Bell,
  BookmarkCheck,
  BookmarkPlus,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Columns2,
  Compass,
  Crosshair,
  Gauge,
  HeartHandshake,
  Home,
  LayoutGrid,
  LayoutTemplate,
  Menu,
  Moon,
  Orbit,
  Plus,
  Printer,
  ScrollText,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  UserRound,
} from 'lucide-react';
import { formatDisplayDate } from './engine/astronomy.ts';
import { AYANAMSA_OPTIONS } from './engine/constants.ts';
import { computeKundali } from './engine/kundali.ts';
import type {
  AyanamsaId,
  BirthInput,
  CalculationSettings,
  ChartStyle,
  DoshaRitualRecord,
  LanguageCode,
  MangalDoshaSchool,
  PlannedRitualRecord,
  PlannedRitualStatus,
} from './engine/types.ts';
import { auth, googleOAuthClientId, logOut, signInWithGoogle, signInWithGoogleCredential } from './lib/firebase.ts';
import {
  deleteKundaliProfile,
  deleteMatchReport,
  deletePlannedRitual,
  ensureUserAccount,
  importKundaliProfiles,
  saveDoshaRitualsToProfile,
  saveKundaliProfile,
  saveMatchReport,
  savePlannedRitual,
  saveUserPreferences,
  saveWorksheetLayout,
  subscribeDefaultWorksheet,
  subscribeMatches,
  subscribePlannedRituals,
  subscribeProfiles,
  updatePlannedRitualStatus,
  type SavedCloudProfile,
  type SavedMatchRecord,
} from './lib/firestoreStore.ts';
import { UI_STRINGS, trAyanamsaName } from './lib/i18n.ts';
import {
  DEFAULT_GLASS_SETTINGS,
  loadBirthInput,
  loadCachedCloudProfiles,
  loadCalcSettings,
  loadDeletedCloudProfiles,
  loadDesktopSidebarOpen,
  loadGlassSettings,
  loadKundaliModule,
  loadLanguage,
  loadPlannedRitualsLocal,
  loadTheme,
  loadTopSection,
  pushDeletedCloudProfile,
  removeDeletedCloudProfile,
  saveBirthInput,
  saveCachedCloudProfiles,
  saveCalcSettings,
  saveDesktopSidebarOpen,
  saveGlassSettings,
  saveKundaliModule,
  saveLanguage,
  savePlannedRitualsLocal,
  saveTheme,
  saveTopSection,
  type DeletedCloudProfile,
  type GlassSettings,
  type KundaliModuleId,
  type TopSectionId,
} from './lib/workspaceStorage.ts';
import {
  AuthBridgePreflightError,
  NativeGoogleAuthError,
  getHostedWebAppUrl,
  isNativeAndroid,
  isNativePlatform,
  onSystemBrowserFinished,
  openMobileAuthInBrowser,
  registerAndroidBackHandler,
  registerAuthDeepLinkHandler,
  signInWithNativeGooglePopup,
  signOutNativeGoogle,
  syncSystemThemeChrome,
  type AuthBridgePreflightReason,
  type NativeGoogleAuthErrorCode,
} from './lib/platform.ts';
import { useOnlineStatus } from './hooks/useOnlineStatus.ts';
import { AndroidSignInModal } from './components/AndroidSignInModal.tsx';
import { AstrologyOverview } from './components/AstrologyOverview.tsx';
import { BirthProfileDrawer } from './components/BirthProfileDrawer.tsx';
import { DashaAndKPModules } from './components/DashaAndKPModules.tsx';
import { GlassAppearancePopover, WorkspaceAlertsPopover } from './components/GlassAppearancePopover.tsx';
import { GoogleAuthControl } from './components/GoogleAuthControl.tsx';
import { LiveHeaderClock } from './components/LiveHeaderClock.tsx';
import { MapsProviderContext } from './components/LiveLocationInput.tsx';
import { MobileAuthBridge } from './components/MobileAuthBridge.tsx';
import { MobileWebsiteSetupModal } from './components/MobileWebsiteSetupModal.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SpecializedModules } from './components/SpecializedModules.tsx';
import { TopLevelTools } from './components/TopLevelTools.tsx';
import { VedicModules } from './components/VedicModules.tsx';
import macGlassLight from './assets/images/macos_glass_light_1797690641018.jpg';
import macGlassDark from './assets/images/macos_glass_dark_1797690643553.jpg';
import { ErikHubSeal } from './components/ErikHubSeal.tsx';
import { LiquidButton } from './components/ui/button.tsx';
import { MenuBar, type MenuItem } from './components/ui/glow-menu.tsx';
import {
  LiquidGlassExpandableSidebar,
  type GlassNavGroup,
  type GlassNavItem,
} from './components/ui/liquid-glass-expandable-sidebar.tsx';

gsap.registerPlugin(useGSAP);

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
  const [glassSettings, setGlassSettings] = useState<GlassSettings>(() => loadGlassSettings());
  const [glassOpen, setGlassOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [toastNotice, setToastNotice] = useState('');
  const isOnline = useOnlineStatus();

  // Firebase Auth + Firestore real-time synced state
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [savedProfiles, setSavedProfiles] = useState<SavedCloudProfile[]>([]);
  const [deletedProfiles, setDeletedProfiles] = useState<DeletedCloudProfile[]>([]);
  const [savedMatches, setSavedMatches] = useState<SavedMatchRecord[]>([]);
  const [plannedRituals, setPlannedRituals] = useState<PlannedRitualRecord[]>(() => loadPlannedRitualsLocal());
  const [worksheetWidgets, setWorksheetWidgets] = useState<string[]>([
    'D1',
    'D9',
    'PLANETS',
    'DASHAS',
    'MARRIAGE_TIMING',
  ]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [quickSaveStatus, setQuickSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [mobileWebSetup, setMobileWebSetup] = useState<{
    open: boolean;
    reason: AuthBridgePreflightReason | null;
    checkedUrl: string;
  }>({ open: false, reason: null, checkedUrl: '' });
  const [androidAuthModal, setAndroidAuthModal] = useState<{
    open: boolean;
    code: NativeGoogleAuthErrorCode | null;
    message: string;
    packageName: string;
    sha1: string;
  }>({
    open: false,
    code: null,
    message: '',
    packageName: 'com.grahaganita.app',
    sha1: '',
  });

  const headerShellRef = useRef<HTMLDivElement>(null);
  const mainContentRef = useRef<HTMLDivElement>(null);
  const glassTriggerRef = useRef<HTMLButtonElement>(null);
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

  // Persist live Adjust Glass preferences locally
  useEffect(() => {
    saveGlassSettings(glassSettings);
  }, [glassSettings]);

  // Auto-dismiss transient toast notice
  useEffect(() => {
    if (!toastNotice) return;
    const timer = window.setTimeout(() => setToastNotice(''), 3000);
    return () => window.clearTimeout(timer);
  }, [toastNotice]);

  // Close popovers on Escape (returning focus to Adjust Glass trigger) or outside pointerdown
  useEffect(() => {
    if (!glassOpen && !alertsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const restoreGlassFocus = glassOpen;
        setGlassOpen(false);
        setAlertsOpen(false);
        if (restoreGlassFocus) {
          glassTriggerRef.current?.focus();
        }
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (!headerShellRef.current?.contains(event.target as Node)) {
        setGlassOpen(false);
        setAlertsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [glassOpen, alertsOpen]);

  // Gentle GSAP reveal for active Overview panels respecting reduced motion
  useGSAP(
    () => {
      const panels = mainContentRef.current?.querySelectorAll('.gw-reveal');
      if (!panels || panels.length === 0) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          panels,
          { y: 12, opacity: 0.55, filter: 'blur(3px)' },
          {
            y: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: 0.46,
            stagger: 0.045,
            ease: 'power3.out',
            clearProps: 'transform,opacity,filter',
          },
        );
      });
    },
    { scope: mainContentRef, dependencies: [topSection, kundaliModule], revertOnUpdate: true },
  );

  // Handle Android hardware Back button cleanly for popovers, drawers & mobile sidebar
  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (androidAuthModal.open) {
        setAndroidAuthModal((prev) => ({ ...prev, open: false }));
        return true;
      }
      if (glassOpen) {
        setGlassOpen(false);
        return true;
      }
      if (alertsOpen) {
        setAlertsOpen(false);
        return true;
      }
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
  }, [androidAuthModal.open, glassOpen, alertsOpen, drawerOpen, mobileNavOpen]);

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

  // Step 2: Hydrate user account & attach bounded Firestore real-time listeners once authReady & online
  const userUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady) return;
    const currentUser = auth.currentUser ?? user;
    if (!userUid || !currentUser) {
      setSavedProfiles([]);
      setDeletedProfiles([]);
      setSavedMatches([]);
      setPlannedRituals(loadPlannedRitualsLocal());
      setWorksheetWidgets(['D1', 'D9', 'PLANETS', 'DASHAS']);
      setLoadingCloud(false);
      return;
    }

    const cachedProfiles = loadCachedCloudProfiles(userUid);
    if (cachedProfiles.length > 0) {
      setSavedProfiles(cachedProfiles);
    }
    setDeletedProfiles(loadDeletedCloudProfiles(userUid));

    if (!isOnline) {
      setLoadingCloud(false);
      return;
    }

    let cancelled = false;
    let unsubProfiles: (() => void) | null = null;
    let unsubMatches: (() => void) | null = null;
    let unsubWorksheet: (() => void) | null = null;
    let unsubPlannedRituals: (() => void) | null = null;

    setLoadingCloud(cachedProfiles.length === 0);
    setBannerError(null);

    const { settings: curSettings, language: curLang, theme: curTheme } = defaultsRef.current;

    void (async () => {
      try {
        await currentUser.getIdToken(false);
      } catch (tokenErr) {
        if (!cancelled) {
          const code = (tokenErr as { code?: string })?.code ?? '';
          if (code === 'auth/network-request-failed') {
            setBannerError(
              curLang === 'hi'
                ? 'नेटवर्क अस्थायी रूप से अनुपलब्ध है; सहेजे गए चार्ट ऑफ़लाइन कैश से दिखाए जा रहे हैं।'
                : 'Network connection interrupted; showing locally cached Kundalis until connection resumes.',
            );
          }
          setLoadingCloud(false);
        }
        return;
      }

      if (cancelled) return;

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
                'Firestore sync paused due to a network or permissions interruption. Local calculations and cached charts remain available.',
              );
              setLoadingCloud(false);
            }
          };

          unsubProfiles = subscribeProfiles(
            userUid,
            (items) => {
              if (!cancelled) {
                setSavedProfiles(items);
                saveCachedCloudProfiles(userUid, items);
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

          unsubPlannedRituals = subscribePlannedRituals(
            userUid,
            (items) => {
              if (!cancelled) setPlannedRituals(items);
            },
            handleSyncError,
          );
        })
        .catch((err) => {
          if (!cancelled) {
            const msg = err instanceof Error ? err.message : String(err ?? '');
            if (msg.includes('auth/network-request-failed') || msg.includes('unavailable')) {
              setBannerError(
                'Network connection interrupted; showing locally cached Kundalis until connection resumes.',
              );
            } else {
              console.error('Firestore initialization failed:', err);
              setBannerError(
                'Firestore sync temporarily unavailable. Local astronomical calculations remain fully functional.',
              );
            }
            setLoadingCloud(false);
          }
        });
    })();

    return () => {
      cancelled = true;
      unsubProfiles?.();
      unsubMatches?.();
      unsubWorksheet?.();
      unsubPlannedRituals?.();
    };
  }, [authReady, userUid, isOnline]);

  const bundle = useMemo(() => computeKundali(birthInput, settings), [birthInput, settings]);
  const t = UI_STRINGS[language];

  const handleSignIn = async (): Promise<boolean> => {
    // Android: True native in-app Google Sign-In popup (Credential Manager) — never opens any external web page.
    if (isNativeAndroid()) {
      setBannerError(null);
      setSigningIn(true);
      try {
        const nativeRes = await signInWithNativeGooglePopup(googleOAuthClientId);
        const cred = await signInWithGoogleCredential(nativeRes.idToken);
        const { settings: curSettings, language: curLang, theme: curTheme } = defaultsRef.current;
        await ensureUserAccount(cred.user, {
          defaultChartStyle: curSettings.chartStyle,
          defaultAyanamsa: curSettings.ayanamsa,
          defaultLanguage: curLang,
          defaultTheme: curTheme,
          nodeMode: curSettings.nodeMode,
          dashaYearDays: curSettings.dashaYearDays,
        });
        setAndroidAuthModal((prev) => ({ ...prev, open: false }));
        return true;
      } catch (err) {
        if (err instanceof NativeGoogleAuthError) {
          if (err.code === 'CANCELLED') {
            return false;
          }
          setAndroidAuthModal({
            open: true,
            code: err.code,
            message: err.message,
            packageName: err.packageName || 'com.grahaganita.app',
            sha1: err.sha1 || '',
          });
          return false;
        }
        setAndroidAuthModal({
          open: true,
          code: 'CREDENTIAL_ERROR',
          message: err instanceof Error ? err.message : 'Google in-app sign-in failed. Please try again.',
          packageName: 'com.grahaganita.app',
          sha1: '',
        });
        return false;
      } finally {
        setSigningIn(false);
      }
    }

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
              : 'Unable to open secure sign-in. Check your network connection and try again.',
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
    await Promise.allSettled([logOut(), signOutNativeGoogle()]);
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
    const target = savedProfiles.find((p) => p.id === id);
    if (target) {
      setDeletedProfiles(pushDeletedCloudProfile(activeUser.uid, target));
    }
    await deleteKundaliProfile(activeUser.uid, id);
    if (birthInput.id === id) {
      setBirthInput((prev) => ({ ...prev, id: undefined }));
    }
  };

  const handleRestoreDeletedProfile = async (deleted: DeletedCloudProfile) => {
    const activeUser = auth.currentUser ?? user;
    if (!activeUser) throw new Error('Sign in with Google to restore charts to Firestore.');
    const restoredId = await saveKundaliProfile(activeUser.uid, deleted, {
      ...settings,
      ayanamsa: deleted.ayanamsa || settings.ayanamsa,
      houseSystem: deleted.houseSystem || settings.houseSystem,
      nodeMode: deleted.nodeMode || settings.nodeMode,
    });
    setDeletedProfiles(removeDeletedCloudProfile(activeUser.uid, deleted.id));
    setBirthInput({ ...deleted, id: restoredId });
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

  const handleSaveDoshaRitual = async (doshaId: string, record: DoshaRitualRecord) => {
    const nextRituals: Record<string, DoshaRitualRecord> = {
      ...(birthInput.doshaRituals ?? {}),
      [doshaId]: record,
    };
    const nextInput: BirthInput = {
      ...birthInput,
      doshaRituals: nextRituals,
    };
    setBirthInput(nextInput);

    const activeUser = auth.currentUser ?? user;
    if (!activeUser) return;

    if (birthInput.id) {
      await saveDoshaRitualsToProfile(activeUser.uid, birthInput.id, nextRituals);
    } else {
      const savedId = await saveKundaliProfile(activeUser.uid, nextInput, settings);
      setBirthInput((prev) => ({ ...prev, id: savedId, doshaRituals: nextRituals }));
    }
  };

  const handleSavePlannedRitual = async (
    record: Omit<PlannedRitualRecord, 'id' | 'updatedAt'> & { id?: string },
  ) => {
    const activeUser = auth.currentUser ?? user;
    if (activeUser) {
      await savePlannedRitual(activeUser.uid, record);
      return;
    }
    const existing = loadPlannedRitualsLocal();
    const id = record.id || record.ritualKey;
    const nextItem: PlannedRitualRecord = {
      ...record,
      id,
      updatedAt: new Date().toISOString(),
    };
    const nextList = [
      ...existing.filter((x) => x.id !== id && x.ritualKey !== record.ritualKey),
      nextItem,
    ].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    savePlannedRitualsLocal(nextList);
    setPlannedRituals(nextList);
  };

  const handleUpdatePlannedRitualStatus = async (
    ritualId: string,
    status: PlannedRitualStatus,
    performedDate: string,
    notes: string,
  ) => {
    const activeUser = auth.currentUser ?? user;
    if (activeUser) {
      await updatePlannedRitualStatus(activeUser.uid, ritualId, status, performedDate, notes);
      return;
    }
    const nextList = loadPlannedRitualsLocal().map((item) =>
      item.id === ritualId
        ? {
            ...item,
            status,
            performedDate: status === 'performed' ? performedDate : '',
            notes: notes.slice(0, 1000),
            updatedAt: new Date().toISOString(),
          }
        : item,
    );
    savePlannedRitualsLocal(nextList);
    setPlannedRituals(nextList);
  };

  const handleDeletePlannedRitual = async (ritualId: string) => {
    const activeUser = auth.currentUser ?? user;
    if (activeUser) {
      await deletePlannedRitual(activeUser.uid, ritualId);
      return;
    }
    const nextList = loadPlannedRitualsLocal().filter((item) => item.id !== ritualId);
    savePlannedRitualsLocal(nextList);
    setPlannedRituals(nextList);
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
          {
            id: 'overview',
            href: '#overview',
            label: language === 'hi' ? 'अवलोकन' : 'Overview',
            icon: <Home />,
          },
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
      setGlassOpen(false);
      setAlertsOpen(false);
      if (user) {
        setDrawerTab('cloud');
        setDrawerOpen(true);
      } else {
        void handleSignIn();
      }
      return;
    }
    setGlassOpen(false);
    setAlertsOpen(false);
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

  const hasAlerts = !isOnline || mapsQuotaExceeded;

  const moduleTitleMap: Record<KundaliModule, string> = {
    overview: language === 'hi' ? 'ज्योतिष अवलोकन' : 'Overview',
    basic: t.basicDetails,
    planets: t.planetaryPos,
    divisionals: t.divisionals,
    strengths: t.strengths,
    yogas: t.yogas,
    dasha: t.dashas,
    kp: t.kpSystem,
    lalkitab: t.lalKitab,
    jaimini: t.jaimini,
    varshaphal: t.varshaphal,
    predictions: t.predictions,
    worksheet: t.worksheet,
    compare: t.compare,
    print: t.printDossier,
  };

  const sectionTitleMap: Record<TopSection, string> = {
    kundali: moduleTitleMap[kundaliModule],
    matchmaking: t.navMatch,
    panchang: t.navPanchang,
    knowledge: t.navKnowledge,
    validation: t.navValidation,
  };

  const activeTitle = sectionTitleMap[topSection];
  const activeAyanamsaLabel =
    trAyanamsaName(
      AYANAMSA_OPTIONS.find((a) => a.id === settings.ayanamsa)?.label || settings.ayanamsa,
      language,
    );

  const sidebarGlassProps = {
    blur: Math.max(18, Math.round(glassSettings.blur * 0.72)),
    opacity: Math.min(0.46, Number((glassSettings.opacity * 0.72).toFixed(2))),
    saturation: Math.max(1.5, glassSettings.saturation),
    tint: glassSettings.tint.toLowerCase() !== '#ffffff' ? glassSettings.tint : undefined,
    edge: Math.max(0.82, glassSettings.edge),
    distortion: 20,
  };

  const workspaceGlassStyle = {
    '--gw-blur': `${glassSettings.blur}px`,
    '--gw-opacity': String(glassSettings.opacity),
    '--gw-saturation': String(glassSettings.saturation),
    '--gw-tint': `color-mix(in srgb, var(--gg-card) 80%, ${glassSettings.tint})`,
    '--gw-edge': String(glassSettings.edge),
  } as React.CSSProperties;

  const topMenuItems: MenuItem[] = useMemo(
    () => [
      {
        id: 'kundali',
        icon: Compass,
        label: t.navKundali,
        href: '#kundali',
        gradient:
          'radial-gradient(circle, rgba(59,130,246,0.18) 0%, rgba(37,99,235,0.06) 50%, rgba(29,78,216,0) 100%)',
        iconColor: 'text-blue-600 dark:text-blue-400',
        hoverIconColor: 'group-hover:text-blue-600 dark:group-hover:text-blue-400',
      },
      {
        id: 'matchmaking',
        icon: HeartHandshake,
        label: t.navMatch,
        href: '#matchmaking',
        gradient:
          'radial-gradient(circle, rgba(249,115,22,0.18) 0%, rgba(234,88,12,0.06) 50%, rgba(194,65,12,0) 100%)',
        iconColor: 'text-orange-600 dark:text-orange-400',
        hoverIconColor: 'group-hover:text-orange-600 dark:group-hover:text-orange-400',
      },
      {
        id: 'panchang',
        icon: CalendarDays,
        label: t.navPanchang,
        href: '#panchang',
        gradient:
          'radial-gradient(circle, rgba(34,197,94,0.18) 0%, rgba(22,163,74,0.06) 50%, rgba(21,128,61,0) 100%)',
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        hoverIconColor: 'group-hover:text-emerald-600 dark:group-hover:text-emerald-400',
      },
      {
        id: 'knowledge',
        icon: BookOpen,
        label: t.navKnowledge,
        href: '#knowledge',
        gradient:
          'radial-gradient(circle, rgba(168,85,247,0.18) 0%, rgba(147,51,234,0.06) 50%, rgba(126,34,206,0) 100%)',
        iconColor: 'text-purple-600 dark:text-purple-400',
        hoverIconColor: 'group-hover:text-purple-600 dark:group-hover:text-purple-400',
      },
      {
        id: 'validation',
        icon: ShieldCheck,
        label: t.navValidation,
        href: '#validation',
        gradient:
          'radial-gradient(circle, rgba(239,68,68,0.18) 0%, rgba(220,38,38,0.06) 50%, rgba(185,28,28,0) 100%)',
        iconColor: 'text-red-600 dark:text-red-400',
        hoverIconColor: 'group-hover:text-red-600 dark:group-hover:text-red-400',
      },
    ],
    [t],
  );

  const firstName = user?.displayName?.split(/\s+/)[0] || null;

  const appShell = (
    <div
      style={workspaceGlassStyle}
      className="relative min-h-dvh w-full max-w-full flex flex-col overflow-x-clip gg-ambient-bg text-zinc-900 dark:text-zinc-100"
    >
      {/* Fixed macOS Liquid Glass Wallpaper Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat transition-opacity duration-300 no-print"
        style={{
          backgroundImage: `url(${theme === 'dark' ? macGlassDark : macGlassLight})`,
        }}
      />
      <div className="relative z-10 flex-1 flex flex-col min-w-0 w-full">
      <div className="sticky top-0 z-40 w-full pt-safe px-0 lg:px-3 lg:pt-2 no-print">
        <div ref={headerShellRef} className="relative max-w-[1440px] mx-auto">
        <div className="gg-glass-shell rounded-none lg:rounded-[24px] border-x-0 border-t-0 lg:border overflow-hidden">
          {mapsQuotaExceeded && (
            <div className="bg-amber-50/90 dark:bg-amber-950/60 border-b border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 px-3 py-1.5 text-[11px] sm:text-xs text-center">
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

          {/* Compact Single-Row Native Mobile App Bar (<lg) */}
          <header className="flex lg:hidden h-[54px] px-2 sm:px-4 items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen((prev) => !prev);
                  setGlassOpen(false);
                  setAlertsOpen(false);
                }}
                aria-label="Open navigation menu"
                aria-controls="workspace-nav-drawer"
                className="h-9 w-9 rounded-full grid place-items-center text-zinc-800 dark:text-zinc-100 hover:bg-zinc-900/8 dark:hover:bg-white/10 active:scale-95 transition shrink-0 cursor-pointer"
              >
                <Menu className="w-[19px] h-[19px]" />
              </button>
              <ErikHubSeal size={26} />
              <button
                type="button"
                onClick={() => {
                  setTopSection('kundali');
                  setKundaliModule('overview');
                  setGlassOpen(false);
                  setAlertsOpen(false);
                }}
                className="flex flex-col items-start justify-center min-w-0 text-left leading-tight cursor-pointer"
              >
                <span className="font-serif text-[15px] leading-[18px] font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap truncate max-w-full">
                  {activeTitle}
                </span>
                <LiveHeaderClock language={language} variant="mobile" />
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={language === 'hi' ? 'ग्लास स्वरूप' : 'Adjust glass appearance'}
                aria-expanded={glassOpen}
                aria-controls="gw-glass-settings"
                onClick={() => {
                  setGlassOpen((v) => !v);
                  setAlertsOpen(false);
                }}
                className={`h-9 w-9 rounded-full grid place-items-center transition cursor-pointer shrink-0 ${
                  glassOpen
                    ? 'bg-zinc-900/12 dark:bg-white/18 text-zinc-950 dark:text-white'
                    : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/8 dark:hover:bg-white/10'
                }`}
              >
                <Settings2 className="w-[17px] h-[17px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label={language === 'hi' ? 'सूचनाएँ' : 'Notifications'}
                aria-expanded={alertsOpen}
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setGlassOpen(false);
                }}
                className={`relative h-9 w-9 rounded-full grid place-items-center transition cursor-pointer shrink-0 ${
                  alertsOpen
                    ? 'bg-zinc-900/12 dark:bg-white/18 text-zinc-950 dark:text-white'
                    : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-900/8 dark:hover:bg-white/10'
                }`}
              >
                <Bell className="w-[17px] h-[17px]" aria-hidden="true" />
                {hasAlerts && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-amber-500 absolute top-1.5 right-1.5"
                  />
                )}
              </button>

              <button
                type="button"
                aria-label={t.newChart}
                onClick={() => {
                  setDrawerTab('form');
                  setDrawerOpen(true);
                  setGlassOpen(false);
                  setAlertsOpen(false);
                }}
                className="h-9 w-9 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 grid place-items-center shadow-xs active:scale-95 transition cursor-pointer shrink-0"
              >
                <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Top Glass Bar: Full macOS GlassWorkspace Frame (lg+) */}
          <header className="hidden lg:flex min-h-[52px] px-5 py-1.5 border-b border-zinc-900/8 dark:border-white/10 items-center justify-between gap-6">
            {/* Zone 1: Brand Wordmark + ERIK HUB Developers Seal */}
            <div className="flex items-center gap-2.5 min-w-0">
              <ErikHubSeal size={34} />
              <button
                type="button"
                onClick={() => {
                  setTopSection('kundali');
                  setKundaliModule('overview');
                  setGlassOpen(false);
                  setAlertsOpen(false);
                }}
                className="font-serif text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap truncate min-h-[38px] flex items-center cursor-pointer"
              >
                {t.brand}
              </button>
              <span aria-hidden="true" className="hidden 2xl:inline-block h-4 w-px bg-zinc-900/15 dark:bg-white/15 shrink-0" />
              <span className="hidden 2xl:inline text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap truncate">
                {language === 'hi' ? 'ज्योतिष कार्यस्थल' : 'Jyotish Workspace'}
              </span>
              <span aria-hidden="true" className="inline-block h-4 w-px bg-zinc-900/15 dark:bg-white/15 shrink-0" />
              <LiveHeaderClock language={language} variant="desktop" />
            </div>

            {/* Zone 2: 5 Concise Single-Line Section Links */}
            <MenuBar
              className="shrink-0"
              items={topMenuItems}
              activeItem={topSection}
              theme={theme}
              aria-label={language === 'hi' ? 'मुख्य नेविगेशन' : 'Primary navigation'}
              onItemClick={(_label, item) => {
                if (!item.id) return;
                setTopSection(item.id as TopSection);
                setMobileNavOpen(false);
                setGlassOpen(false);
                setAlertsOpen(false);
              }}
            />

            {/* Zone 3: Quick Actions (Adjust Glass, Alerts, Install, Sign-In, New Chart) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                ref={glassTriggerRef}
                type="button"
                aria-expanded={glassOpen}
                aria-controls="gw-glass-settings"
                onClick={() => {
                  setGlassOpen((v) => !v);
                  setAlertsOpen(false);
                }}
                className={`inline-flex items-center gap-1.5 h-[34px] px-3 rounded-full border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  glassOpen
                    ? 'border-zinc-900/30 dark:border-white/30 bg-zinc-900/10 dark:bg-white/14 text-zinc-950 dark:text-white'
                    : 'border-zinc-900/12 dark:border-white/14 bg-white/50 dark:bg-white/[0.06] hover:bg-white/75 dark:hover:bg-white/[0.12] text-zinc-800 dark:text-zinc-200'
                }`}
                title={language === 'hi' ? 'ग्लास स्वरूप समायोजित करें' : 'Adjust glass appearance'}
              >
                <Settings2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">
                  {language === 'hi' ? 'ग्लास' : 'Adjust glass'}
                </span>
              </button>

              <button
                type="button"
                aria-label={language === 'hi' ? 'सूचनाएँ' : 'Notifications'}
                aria-expanded={alertsOpen}
                onClick={() => {
                  setAlertsOpen((v) => !v);
                  setGlassOpen(false);
                }}
                className={`relative h-[34px] w-[34px] rounded-full border grid place-items-center transition-colors cursor-pointer shrink-0 ${
                  alertsOpen
                    ? 'border-zinc-900/30 dark:border-white/30 bg-zinc-900/10 dark:bg-white/14 text-zinc-950 dark:text-white'
                    : 'border-zinc-900/12 dark:border-white/14 bg-white/50 dark:bg-white/[0.06] hover:bg-white/75 dark:hover:bg-white/[0.12] text-zinc-800 dark:text-zinc-200'
                }`}
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                {hasAlerts && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-amber-500 absolute top-1.5 right-1.5"
                  />
                )}
              </button>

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
                  setGlassOpen(false);
                  setAlertsOpen(false);
                }}
                className="min-h-[34px] px-3.5 text-xs font-semibold shrink-0"
              >
                {t.newChart}
              </LiquidButton>
            </div>
          </header>

          {/* Desktop Workspace Utility Strip (lg+) */}
          <div className="hidden lg:flex px-6 py-2 bg-white/35 dark:bg-white/[0.03] items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <LiquidButton
                type="button"
                variant="default"
                size="icon"
                onClick={() => {
                  if (topSection === 'kundali') {
                    setDesktopSidebarOpen((prev) => !prev);
                  } else {
                    setMobileNavOpen((prev) => !prev);
                  }
                }}
                aria-label="Toggle module navigation"
                aria-controls="workspace-nav-drawer"
                title={language === 'hi' ? 'मॉड्यूल मेनू बदलें' : 'Toggle modules menu'}
                className="h-[36px] w-[36px] shrink-0"
              >
                <Menu className="w-4 h-4" />
              </LiquidButton>
              <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-400 min-w-0 overflow-hidden">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[190px]">{birthInput.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums whitespace-nowrap">{formatDisplayDate(birthInput.birthDate)} {birthInput.birthTime}</span>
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

            <div className="flex items-center gap-2 shrink-0">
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
                className="gg-glass-input min-h-[34px] px-2.5 py-1 text-xs font-medium truncate"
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
        <GlassAppearancePopover
          id="gw-glass-settings"
          open={glassOpen}
          settings={glassSettings}
          language={language}
          onChange={setGlassSettings}
          onReset={() => {
            setGlassSettings(DEFAULT_GLASS_SETTINGS);
            setToastNotice(
              language === 'hi' ? 'ग्लास स्वरूप रीसेट किया गया।' : 'Glass appearance reset.',
            );
          }}
          onClose={() => {
            setGlassOpen(false);
            glassTriggerRef.current?.focus();
          }}
        />
        <WorkspaceAlertsPopover
          open={alertsOpen}
          language={language}
          isOffline={!isOnline}
          mapsQuotaExceeded={mapsQuotaExceeded}
          signedIn={Boolean(user)}
          savedProfilesCount={savedProfiles.length}
          savedMatchesCount={savedMatches.length}
          onOpenSavedCharts={() => {
            setDrawerTab('cloud');
            setDrawerOpen(true);
          }}
          onOpenMatches={() => {
            setTopSection('matchmaking');
            setMobileNavOpen(false);
          }}
          onClose={() => setAlertsOpen(false)}
        />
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
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto px-2 sm:px-3 pt-2.5 sm:pt-3 pb-mobile-nav-safe gap-2.5 lg:gap-3.5">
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
                theme={theme}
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
                glass={sidebarGlassProps}
              />
            </div>
          </>
        )}
        {topSection === 'kundali' && (
          <aside
            className="hidden lg:flex lg:flex-col lg:sticky lg:top-[126px] lg:self-start lg:z-30 shrink-0 no-print"
            style={{ '--gn-sidebar-inset': '152px' } as React.CSSProperties}
          >
            <LiquidGlassExpandableSidebar
              navId={!mobileNavOpen ? 'workspace-nav-drawer' : undefined}
              theme={theme}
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
              glass={sidebarGlassProps}
            />
          </aside>
        )}

        <main className="flex-1 min-w-0 w-full">
          <div className="gw-glass-main min-h-[calc(100dvh-130px)] lg:min-h-[calc(100dvh-160px)] p-3 sm:p-5 lg:p-7 flex flex-col overflow-x-clip">
            {/* macOS Window Chrome Strip (Desktop only) */}
            <div className="hidden lg:flex items-center justify-between gap-3 mb-4 pb-3 border-b border-zinc-900/8 dark:border-white/10 no-print">
              <div className="flex items-center gap-2 shrink-0 group">
                <button
                  type="button"
                  onClick={() => {
                    setTopSection('kundali');
                    setKundaliModule('overview');
                  }}
                  aria-label={language === 'hi' ? 'अवलोकन पर जाएँ' : 'Return to Overview'}
                  title={language === 'hi' ? 'अवलोकन' : 'Overview'}
                  className="w-3 h-3 rounded-full bg-[#ff5f57]/90 ring-1 ring-black/10 dark:ring-white/10 hover:brightness-95 transition cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen((prev) => !prev)}
                  aria-label={language === 'hi' ? 'साइडबार टॉगल करें' : 'Toggle sidebar'}
                  title={language === 'hi' ? 'साइडबार बदलें' : 'Toggle sidebar'}
                  className="w-3 h-3 rounded-full bg-[#febc2e]/90 ring-1 ring-black/10 dark:ring-white/10 hover:brightness-95 transition cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => {
                    const nextTheme = theme === 'light' ? 'dark' : 'light';
                    setTheme(nextTheme);
                    persistPreferencePatch(settings, language, nextTheme);
                  }}
                  aria-label={language === 'hi' ? 'थीम बदलें' : 'Toggle light and dark theme'}
                  title={theme === 'light' ? (language === 'hi' ? 'डार्क मोड' : 'Dark appearance') : (language === 'hi' ? 'लाइट मोड' : 'Light appearance')}
                  className="w-3 h-3 rounded-full bg-[#28c840]/90 ring-1 ring-black/10 dark:ring-white/10 hover:brightness-95 transition cursor-pointer"
                />
              </div>
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300 truncate">
                {t.brand} — {activeTitle}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                {formatDisplayDate(birthInput.birthDate)}
              </span>
            </div>

            {/* Native Mobile Profile & Quick Controls Strip (Scrolls cleanly, <lg) */}
            <div className="flex lg:hidden flex-col gap-2 mb-3.5 pb-3 border-b border-zinc-900/8 dark:border-white/10 no-print">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerTab('form');
                    setDrawerOpen(true);
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-[14px] font-semibold text-zinc-950 dark:text-zinc-50 truncate leading-tight">
                    {birthInput.name}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {formatDisplayDate(birthInput.birthDate)} · {birthInput.birthTime} · {birthInput.placeName}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={quickSaveStatus === 'saving'}
                    onClick={() => { void handleQuickSaveActiveChart(); }}
                    aria-label={language === 'hi' ? 'कुंडली सहेजें' : 'Save Kundali'}
                    className="h-9 px-2.5 rounded-xl border border-zinc-900/12 dark:border-white/14 bg-white/60 dark:bg-white/[0.08] text-[12px] font-medium inline-flex items-center gap-1 text-zinc-900 dark:text-zinc-100 active:scale-95 transition cursor-pointer shrink-0"
                  >
                    {quickSaveStatus === 'saved' ? (
                      <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <BookmarkPlus className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {quickSaveStatus === 'saved'
                        ? (language === 'hi' ? 'सहेजा' : 'Saved')
                        : (language === 'hi' ? 'सहेजें' : 'Save')}
                    </span>
                  </button>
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
                </div>
              </div>

              {/* 1-Tap Chart Style Switcher + Language + Theme + Ayanamsa */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div
                  role="group"
                  aria-label="Chart layout style"
                  className="inline-flex items-center p-0.5 rounded-xl bg-zinc-900/[0.07] dark:bg-white/[0.08] border border-zinc-900/8 dark:border-white/10"
                >
                  {([
                    ['north', language === 'hi' ? 'उत्तर' : 'North'],
                    ['south', language === 'hi' ? 'दक्षिण' : 'South'],
                    ['east', language === 'hi' ? 'पूर्व' : 'East'],
                  ] as const).map(([styleKey, label]) => {
                    const active = settings.chartStyle === styleKey;
                    return (
                      <button
                        key={styleKey}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const next = { ...settings, chartStyle: styleKey };
                          setSettings(next);
                          persistPreferencePatch(next, language, theme);
                        }}
                        className={`px-2.5 h-[30px] rounded-[9px] text-[12px] font-medium transition cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-semibold shadow-xs'
                            : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <select
                    aria-label="Ayanamsa system"
                    value={settings.ayanamsa}
                    onChange={(e) => {
                      const next = { ...settings, ayanamsa: e.target.value as AyanamsaId };
                      setSettings(next);
                      persistPreferencePatch(next, language, theme);
                    }}
                    className="gg-glass-input h-[32px] max-w-[112px] px-2 text-[11.5px] font-medium truncate"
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
                    className="h-[32px] px-2.5 rounded-[10px] border border-zinc-900/12 dark:border-white/14 bg-white/55 dark:bg-white/[0.08] text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100 cursor-pointer shrink-0"
                  >
                    {language === 'en' ? 'हिन्दी' : 'EN'}
                  </button>
                  <button
                    type="button"
                    aria-label="Toggle light and dark theme"
                    onClick={() => {
                      const nextTheme = theme === 'light' ? 'dark' : 'light';
                      setTheme(nextTheme);
                      persistPreferencePatch(settings, language, nextTheme);
                    }}
                    className="h-[32px] w-[32px] rounded-[10px] border border-zinc-900/12 dark:border-white/14 bg-white/55 dark:bg-white/[0.08] grid place-items-center text-zinc-800 dark:text-zinc-200 cursor-pointer shrink-0"
                  >
                    {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Editorial GlassWorkspace View Heading Row (Desktop lg+) */}
            <div className="hidden lg:flex flex-wrap items-end justify-between gap-3 mb-5 pb-4 border-b border-zinc-900/8 dark:border-white/10 no-print">
              <div className="min-w-0">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {topSection === 'kundali' && kundaliModule === 'overview'
                    ? firstName
                      ? language === 'hi'
                        ? `पुनः स्वागत है, ${firstName}।`
                        : `Welcome back, ${firstName}.`
                      : `${birthInput.name} · ${birthInput.placeName}`
                    : `${birthInput.name} · ${formatDisplayDate(birthInput.birthDate)} · ${birthInput.placeName}`}
                </p>
                <h1 className="font-serif text-[30px] font-semibold tracking-tight leading-tight text-zinc-950 dark:text-zinc-50 mt-0.5">
                  {activeTitle}
                </h1>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                <span className="font-mono tabular-nums">
                  {formatDisplayDate(birthInput.birthDate)} · {birthInput.birthTime}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeAyanamsaLabel}</span>
                {topSection === 'kundali' && kundaliModule === 'overview' && (
                  <LiquidButton
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => setKundaliModule('print')}
                    className="min-h-[32px] px-2.5 ml-1"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{language === 'hi' ? 'प्रिंट' : 'Print'}</span>
                  </LiquidButton>
                )}
              </div>
            </div>

            <div ref={mainContentRef} className="flex-1 min-w-0">
              {topSection === 'kundali' ? (
                <>
                  {kundaliModule === 'overview' && (
                    <AstrologyOverview
                      bundle={bundle}
                      language={language}
                      chartStyle={settings.chartStyle}
                      savedProfilesCount={savedProfiles.length}
                      onNavigateModule={(mod) => setKundaliModule(mod)}
                      onOpenBirthDrawer={() => {
                        setDrawerTab('form');
                        setDrawerOpen(true);
                      }}
                    />
                  )}
                  {(['basic', 'planets', 'divisionals', 'strengths', 'yogas'] as const).includes(kundaliModule as 'basic') && (
                    <VedicModules
                      bundle={bundle}
                      language={language}
                      view={kundaliModule as 'basic' | 'planets' | 'divisionals' | 'strengths' | 'yogas'}
                      onChangeMangalSchool={(school: MangalDoshaSchool) =>
                        setSettings((prev) => ({ ...prev, mangalDoshaSchool: school }))
                      }
                      onSaveDoshaRitual={handleSaveDoshaRitual}
                      userEmail={user?.email ?? null}
                      isProfileSaved={Boolean(birthInput.id)}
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
                  plannedRituals={plannedRituals}
                  userEmail={user?.email ?? null}
                  onSignIn={handleSignIn}
                  onSaveMatch={handleSaveMatch}
                  onDeleteMatch={handleDeleteMatch}
                  onSavePlannedRitual={handleSavePlannedRitual}
                  onUpdatePlannedRitualStatus={handleUpdatePlannedRitualStatus}
                  onDeletePlannedRitual={handleDeletePlannedRitual}
                  onChangeMangalSchool={(school: MangalDoshaSchool) =>
                    setSettings((prev) => ({ ...prev, mangalDoshaSchool: school }))
                  }
                />
              )}
            </div>

            {/* Quiet Editorial Footer Inside Glass Frame */}
            <footer className="mt-6 lg:mt-8 pt-3.5 border-t border-zinc-900/8 dark:border-white/10 text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2.5 no-print">
              <div className="flex items-center gap-2 min-w-0">
                <ErikHubSeal size={30} />
                <div className="min-w-0">
                  <div className="font-medium text-zinc-700 dark:text-zinc-200 truncate">
                    {language === 'hi'
                      ? 'ग्रहगणित · शास्त्रीय वैदिक ज्योतिष'
                      : 'GrahaGanita · Classical Jyotish'}
                  </div>
                  <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    ERIK HUB Developers
                  </div>
                </div>
              </div>
              <span className="sm:text-right leading-snug">{t.disclaimerNote}</span>
            </footer>
          </div>
        </main>
      </div>

      {/* Fixed Native Android Bottom Navigation Bar (<lg) */}
      <nav
        aria-label={language === 'hi' ? 'मोबाइल नेविगेशन' : 'Bottom navigation'}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 android-bottom-nav pb-safe no-print"
      >
        <div className="grid grid-cols-5 h-[58px] px-1">
          {([
            {
              key: 'overview',
              label: language === 'hi' ? 'होम' : 'Home',
              icon: Home,
              active: topSection === 'kundali' && kundaliModule === 'overview',
              onClick: () => {
                setTopSection('kundali');
                setKundaliModule('overview');
                setMobileNavOpen(false);
              },
            },
            {
              key: 'charts',
              label: language === 'hi' ? 'कुंडली' : 'Charts',
              icon: Compass,
              active: topSection === 'kundali' && kundaliModule !== 'overview',
              onClick: () => {
                setTopSection('kundali');
                if (kundaliModule === 'overview') setKundaliModule('basic');
                setMobileNavOpen(false);
              },
            },
            {
              key: 'matchmaking',
              label: language === 'hi' ? 'मिलान' : 'Match',
              icon: HeartHandshake,
              active: topSection === 'matchmaking',
              onClick: () => {
                setTopSection('matchmaking');
                setMobileNavOpen(false);
              },
            },
            {
              key: 'panchang',
              label: language === 'hi' ? 'पंचांग' : 'Panchang',
              icon: CalendarDays,
              active: topSection === 'panchang',
              onClick: () => {
                setTopSection('panchang');
                setMobileNavOpen(false);
              },
            },
            {
              key: 'more',
              label: language === 'hi' ? 'अधिक' : 'More',
              icon: LayoutGrid,
              active: mobileNavOpen || topSection === 'knowledge' || topSection === 'validation',
              onClick: () => {
                setMobileNavOpen(true);
              },
            },
          ] as const).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                aria-current={tab.active ? 'page' : undefined}
                onClick={tab.onClick}
                className="flex flex-col items-center justify-center gap-0.5 min-w-0 cursor-pointer active:scale-95 transition-transform"
              >
                <span
                  className={`h-7 w-12 rounded-full grid place-items-center transition-colors ${
                    tab.active
                      ? 'bg-zinc-900/10 dark:bg-white/16 text-zinc-950 dark:text-white'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={tab.active ? 2.2 : 1.75} aria-hidden="true" />
                </span>
                <span
                  className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                    tab.active
                      ? 'font-semibold text-zinc-950 dark:text-white'
                      : 'font-medium text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {toastNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 bottom-[74px] lg:bottom-6 -translate-x-1/2 z-[60] flex items-center gap-2 rounded-full gg-glass-overlay px-4 py-2 text-xs font-medium text-zinc-900 dark:text-zinc-100 no-print whitespace-nowrap max-w-[calc(100vw-24px)]"
        >
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{toastNotice}</span>
        </div>
      )}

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
        deletedProfiles={deletedProfiles}
        loadingProfiles={loadingCloud}
        onSaveProfile={handleSaveProfile}
        onDeleteProfile={handleDeleteProfile}
        onRestoreDeletedProfile={handleRestoreDeletedProfile}
        onImportProfiles={handleImportProfiles}
        language={language}
      />

      <AndroidSignInModal
        open={androidAuthModal.open}
        language={language}
        code={androidAuthModal.code}
        message={androidAuthModal.message}
        packageName={androidAuthModal.packageName}
        sha1={androidAuthModal.sha1}
        retrying={signingIn}
        onRetry={() => {
          void handleSignIn();
        }}
        onClose={() => setAndroidAuthModal((prev) => ({ ...prev, open: false }))}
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
