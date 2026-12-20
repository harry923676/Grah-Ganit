import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';

const ExternalAuthBrowser = registerPlugin<{
  openUrl(options: { url: string }): Promise<void>;
}>('ExternalAuthBrowser');

export type NativeGoogleAuthErrorCode =
  | 'CANCELLED'
  | 'NO_CREDENTIAL'
  | 'CONFIG_ERROR'
  | 'CREDENTIAL_ERROR'
  | 'UNAVAILABLE';

export interface NativeGoogleAuthSuccess {
  ok: true;
  idToken: string;
  email?: string;
  displayName?: string;
  photoUrl?: string;
}

interface NativeGoogleAuthFailure {
  ok: false;
  code: NativeGoogleAuthErrorCode;
  message: string;
  packageName?: string;
  sha1?: string;
}

type NativeGoogleAuthResponse = NativeGoogleAuthSuccess | NativeGoogleAuthFailure;

const NativeGoogleAuth = registerPlugin<{
  signIn(options: { serverClientId: string }): Promise<NativeGoogleAuthResponse>;
  signOut(): Promise<void>;
  getAppIdentity(): Promise<{ packageName: string; sha1: string }>;
}>('NativeGoogleAuth');

export class NativeGoogleAuthError extends Error {
  readonly code: NativeGoogleAuthErrorCode;
  readonly packageName: string;
  readonly sha1: string;

  constructor(
    code: NativeGoogleAuthErrorCode,
    message: string,
    packageName = 'com.grahaganita.app',
    sha1 = '',
  ) {
    super(message);
    this.name = 'NativeGoogleAuthError';
    this.code = code;
    this.packageName = packageName;
    this.sha1 = sha1;
  }
}

export async function signInWithNativeGooglePopup(
  serverClientId: string,
): Promise<NativeGoogleAuthSuccess> {
  if (!isNativeAndroid()) {
    throw new NativeGoogleAuthError('UNAVAILABLE', 'Native Android sign-in is only available on Android.');
  }
  const clientId = (serverClientId || '').trim();
  if (!clientId) {
    throw new NativeGoogleAuthError('CONFIG_ERROR', 'Missing Google OAuth Web Client ID.');
  }
  let res: NativeGoogleAuthResponse;
  try {
    res = await NativeGoogleAuth.signIn({ serverClientId: clientId });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'In-app Google sign-in plugin is unavailable.';
    throw new NativeGoogleAuthError('UNAVAILABLE', msg);
  }
  if (!res || res.ok !== true || !res.idToken) {
    const fail = res as NativeGoogleAuthFailure | undefined;
    throw new NativeGoogleAuthError(
      fail?.code ?? 'CREDENTIAL_ERROR',
      fail?.message ?? 'Unable to complete in-app Google sign-in.',
      fail?.packageName ?? 'com.grahaganita.app',
      fail?.sha1 ?? '',
    );
  }
  return res;
}

export async function signOutNativeGoogle(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await NativeGoogleAuth.signOut();
  } catch {
    // Ignore Credential Manager clear errors on sign-out
  }
}

const DEFAULT_HOSTED_APP_URL = 'https://grah-ganit-sigma.vercel.app';
const LEGACY_UNPUBLISHED_PRE_URL = 'https://ais-pre-edm3wpsgdxc5bj43k57xml-16208643546.asia-southeast1.run.app';
const STORAGE_WEB_APP_URL_KEY = 'grahaganita_web_app_url';

function normalizeOriginUrl(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

const RAW_API_BASE = normalizeOriginUrl(
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || DEFAULT_HOSTED_APP_URL,
);
const RAW_WEB_URL = normalizeOriginUrl(
  (import.meta.env.VITE_WEB_APP_URL as string | undefined) || DEFAULT_HOSTED_APP_URL,
);

export function isAiStudioDevUrl(url: string): boolean {
  return /:\/\/ais-dev-[^/]+\.run\.app/i.test(url);
}

function isStaleUnpublishedPreUrl(url: string): boolean {
  return url === LEGACY_UNPUBLISHED_PRE_URL;
}

export function getStoredWebAppUrl(): string {
  try {
    const stored = normalizeOriginUrl(window.localStorage.getItem(STORAGE_WEB_APP_URL_KEY));
    if (!stored) return '';
    if (isAiStudioDevUrl(stored) || isStaleUnpublishedPreUrl(stored)) {
      window.localStorage.removeItem(STORAGE_WEB_APP_URL_KEY);
      return '';
    }
    return stored;
  } catch {
    return '';
  }
}

export function setStoredWebAppUrl(url: string): string {
  const normalized = normalizeOriginUrl(url);
  if (!normalized) {
    throw new Error('Please enter a valid https:// website URL.');
  }
  try {
    window.localStorage.setItem(STORAGE_WEB_APP_URL_KEY, normalized);
  } catch {
    // Ignore storage quota errors
  }
  return normalized;
}

export function clearStoredWebAppUrl(): void {
  try {
    window.localStorage.removeItem(STORAGE_WEB_APP_URL_KEY);
  } catch {
    // Ignore storage errors
  }
}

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
 * Inside a bundled Capacitor APK, uses `VITE_API_BASE_URL`, user-configured URL, or the default hosted URL.
 */
export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const base = getStoredWebAppUrl() || RAW_API_BASE || RAW_WEB_URL;
  if (isNativePlatform() && base) {
    return `${base}${normalized}`;
  }
  if (!isNativePlatform() && base && typeof window !== 'undefined' && window.location.protocol === 'capacitor:') {
    return `${base}${normalized}`;
  }
  return normalized;
}

export function getHostedWebAppUrl(): string {
  const candidate = getStoredWebAppUrl() || RAW_WEB_URL || RAW_API_BASE || '';
  if (isStaleUnpublishedPreUrl(candidate)) {
    return DEFAULT_HOSTED_APP_URL;
  }
  return candidate;
}

export type AuthBridgePreflightReason =
  | 'not_configured'
  | 'dev_url'
  | 'not_published_404'
  | 'unreachable';

export interface AuthBridgePreflightResult {
  ok: boolean;
  url: string;
  reason?: AuthBridgePreflightReason;
  status?: number;
}

export class AuthBridgePreflightError extends Error {
  readonly reason: AuthBridgePreflightReason;
  readonly checkedUrl: string;
  readonly status?: number;

  constructor(reason: AuthBridgePreflightReason, checkedUrl: string, status?: number) {
    const label =
      reason === 'dev_url'
        ? `Cannot use editor-only dev URL (${checkedUrl}) in Android Chrome.`
        : reason === 'not_published_404'
          ? `Hosted web app (${checkedUrl}) returned HTTP 404 and is not live yet.`
          : reason === 'not_configured'
            ? 'Hosted web app URL is not configured.'
            : `Hosted web app (${checkedUrl}) could not be reached.`;
    super(label);
    this.name = 'AuthBridgePreflightError';
    this.reason = reason;
    this.checkedUrl = checkedUrl;
    this.status = status;
  }
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 4500,
  mode: RequestMode = 'cors',
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      mode,
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function verifyHostedAuthBridge(candidateUrl?: string): Promise<AuthBridgePreflightResult> {
  const baseUrl = normalizeOriginUrl(candidateUrl ?? getHostedWebAppUrl());
  if (!baseUrl) {
    return { ok: false, url: '', reason: 'not_configured' };
  }
  if (isAiStudioDevUrl(baseUrl)) {
    return { ok: false, url: baseUrl, reason: 'dev_url' };
  }

  let saw404 = false;
  let sawCorsOrNetworkError = false;

  // 1. Probe /manifest.webmanifest first (static asset with CORS enabled on Vercel & GitHub Pages)
  try {
    const manifestRes = await fetchWithTimeout(`${baseUrl}/manifest.webmanifest`);
    if (manifestRes.redirected && manifestRes.url.includes('__cookie_check')) {
      return { ok: false, url: baseUrl, reason: 'dev_url', status: manifestRes.status };
    }
    if (manifestRes.ok) {
      const contentType = (manifestRes.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('json') || contentType.includes('manifest')) {
        return { ok: true, url: baseUrl, status: manifestRes.status };
      }
      const rawText = await manifestRes.text();
      try {
        const parsed = JSON.parse(rawText) as { name?: string };
        if (parsed && typeof parsed.name === 'string') {
          return { ok: true, url: baseUrl, status: manifestRes.status };
        }
      } catch {
        // Not valid JSON manifest
      }
    } else if (manifestRes.status === 404) {
      saw404 = true;
    }
  } catch {
    sawCorsOrNetworkError = true;
  }

  // 2. Fallback probe: /api/health (CORS-enabled Express / Vercel endpoint)
  try {
    const healthRes = await fetchWithTimeout(`${baseUrl}/api/health`);
    if (healthRes.redirected && healthRes.url.includes('__cookie_check')) {
      return { ok: false, url: baseUrl, reason: 'dev_url', status: healthRes.status };
    }
    if (healthRes.ok) {
      const contentType = (healthRes.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('application/json')) {
        return { ok: true, url: baseUrl, status: healthRes.status };
      }
    }
    if (healthRes.status === 404) {
      saw404 = true;
    }
  } catch {
    sawCorsOrNetworkError = true;
  }

  // 3. Fallback TLS/DNS reachability probe when CORS headers aren't yet deployed on a live host (skip unpublished run.app URLs)
  if (!saw404 && sawCorsOrNetworkError && !/\.run\.app$/i.test(new URL(baseUrl).hostname)) {
    try {
      await fetchWithTimeout(`${baseUrl}/manifest.webmanifest`, 4000, 'no-cors');
      return { ok: true, url: baseUrl };
    } catch {
      // Genuine network/DNS offline failure
    }
  }

  return {
    ok: false,
    url: baseUrl,
    reason: saw404 ? 'not_published_404' : 'unreachable',
    status: saw404 ? 404 : undefined,
  };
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
  const bg = theme === 'dark' ? '#0D0E11' : '#EEF0F3';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', bg);
  }
  if (!isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: bg });
  } catch {
    // Ignore on platforms/API levels where backgroundColor is ignored
  }
}

export async function openMobileAuthInBrowser(language: string, overrideUrl?: string): Promise<void> {
  const preflight = await verifyHostedAuthBridge(overrideUrl);
  if (!preflight.ok) {
    throw new AuthBridgePreflightError(
      preflight.reason ?? 'unreachable',
      preflight.url,
      preflight.status,
    );
  }
  const authUrl = `${preflight.url}/?mobile_auth=1&lang=${encodeURIComponent(language === 'hi' ? 'hi' : 'en')}`;

  if (isNativeAndroid()) {
    try {
      await ExternalAuthBrowser.openUrl({ url: authUrl });
      return;
    } catch {
      // Fallback to Capacitor Browser if native plugin is unavailable
    }
  }

  await Browser.open({
    url: authUrl,
    toolbarColor: '#18181B',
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
  let resumeTimer: number | null = null;
  let browserHandle: { remove: () => Promise<void> } | null = null;
  let appStateHandle: { remove: () => Promise<void> } | null = null;

  void Browser.addListener('browserFinished', cb)
    .then((handle) => {
      if (removed) void handle.remove();
      else browserHandle = handle;
    })
    .catch(() => {});

  // Also reset sign-in state when returning to app from external Chrome via Back button
  void CapApp.addListener('appStateChange', ({ isActive }) => {
    if (!isActive || removed) return;
    if (resumeTimer !== null) window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => {
      resumeTimer = null;
      if (!removed) cb();
    }, 650);
  })
    .then((handle) => {
      if (removed) void handle.remove();
      else appStateHandle = handle;
    })
    .catch(() => {});

  return () => {
    removed = true;
    if (resumeTimer !== null) window.clearTimeout(resumeTimer);
    if (browserHandle) void browserHandle.remove();
    if (appStateHandle) void appStateHandle.remove();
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
  const seenUrls = new Set<string>();

  const handleUrl = (url?: string) => {
    if (!url || removed || seenUrls.has(url)) return;
    const payload = parseAuthCallbackUrl(url);
    if (!payload) return;
    seenUrls.add(url);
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
