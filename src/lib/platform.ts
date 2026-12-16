import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';

const DEFAULT_HOSTED_APP_URL = 'https://ais-pre-edm3wpsgdxc5bj43k57xml-16208643546.asia-southeast1.run.app';

const RAW_API_BASE = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || DEFAULT_HOSTED_APP_URL
)
  .trim()
  .replace(/\/+$/, '');
const RAW_WEB_URL = (
  (import.meta.env.VITE_WEB_APP_URL as string | undefined) || DEFAULT_HOSTED_APP_URL
)
  .trim()
  .replace(/\/+$/, '');

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * Resolves `/api/*` routes. On web/Vercel, returns a relative `/api/...` URL.
 * Inside a bundled Capacitor APK, uses `VITE_API_BASE_URL` (or the default hosted URL).
 */
export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (isNativePlatform() && RAW_API_BASE) {
    return `${RAW_API_BASE}${normalized}`;
  }
  if (!isNativePlatform() && RAW_API_BASE && typeof window !== 'undefined' && window.location.protocol === 'capacitor:') {
    return `${RAW_API_BASE}${normalized}`;
  }
  return normalized;
}

export function getHostedWebAppUrl(): string {
  return RAW_WEB_URL || RAW_API_BASE || '';
}

export async function openInSystemBrowser(url: string): Promise<void> {
  if (!url) return;
  if (isNativePlatform()) {
    await Browser.open({ url });
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function syncSystemThemeChrome(theme: 'light' | 'dark'): Promise<void> {
  const bg = theme === 'dark' ? '#11100E' : '#FBF9F5';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#11100E' : '#9A3412');
  }
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: bg });
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
  } catch {
    // Ignore on platforms where StatusBar plugin calls are unsupported
  }
}

export async function openMobileAuthInBrowser(language: string): Promise<void> {
  const baseUrl = getHostedWebAppUrl();
  if (!baseUrl) {
    throw new Error('Hosted web URL is not configured for mobile sign-in.');
  }
  const authUrl = `${baseUrl}/?mobile_auth=1&lang=${encodeURIComponent(language === 'hi' ? 'hi' : 'en')}`;
  await Browser.open({
    url: authUrl,
    toolbarColor: '#9A3412',
    presentationStyle: 'popover',
  });
}

export async function closeSystemBrowser(): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await Browser.close();
  } catch {
    // Ignore if already closed or unsupported
  }
}

export function onSystemBrowserFinished(cb: () => void): () => void {
  if (!isNativePlatform()) return () => {};
  let removed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;
  void Browser.addListener('browserFinished', cb)
    .then((handle) => {
      if (removed) void handle.remove();
      else listenerHandle = handle;
    })
    .catch(() => {});
  return () => {
    removed = true;
    if (listenerHandle) void listenerHandle.remove();
  };
}

export interface AuthDeepLinkPayload {
  idToken?: string;
  accessToken?: string;
  error?: string;
}

function parseAuthCallbackUrl(rawUrl: string): AuthDeepLinkPayload | null {
  if (!rawUrl || !rawUrl.startsWith('com.grahaganita.app://auth')) return null;
  try {
    const normalized = rawUrl.replace(/^com\.grahaganita\.app:\/\/auth/, 'https://auth.local');
    const parsed = new URL(normalized);
    const hashRaw = parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash;
    const hashParams = new URLSearchParams(hashRaw);
    const queryParams = parsed.searchParams;
    const idToken = hashParams.get('id_token') || queryParams.get('id_token') || undefined;
    const accessToken = hashParams.get('access_token') || queryParams.get('access_token') || undefined;
    const error = hashParams.get('error') || queryParams.get('error') || undefined;
    if (!idToken && !accessToken && !error) return null;
    return { idToken, accessToken, error };
  } catch {
    return null;
  }
}

export function registerAuthDeepLinkHandler(
  onAuthPayload: (payload: AuthDeepLinkPayload) => void,
): () => void {
  if (!isNativeAndroid()) return () => {};
  let removed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  const handleUrl = (url?: string) => {
    if (!url || removed) return;
    const payload = parseAuthCallbackUrl(url);
    if (!payload) return;
    void closeSystemBrowser();
    onAuthPayload(payload);
  };

  void CapApp.getLaunchUrl()
    .then((res) => {
      handleUrl(res?.url);
    })
    .catch(() => {});

  void CapApp.addListener('appUrlOpen', (event) => {
    handleUrl(event.url);
  })
    .then((handle) => {
      if (removed) void handle.remove();
      else listenerHandle = handle;
    })
    .catch(() => {});

  return () => {
    removed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}

export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!isNativeAndroid()) return () => {};
  let removed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  void CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (handled) return;
    if (canGoBack) {
      window.history.back();
    } else {
      void CapApp.minimizeApp();
    }
  }).then((handle) => {
    if (removed) {
      void handle.remove();
    } else {
      listenerHandle = handle;
    }
  });

  return () => {
    removed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}
