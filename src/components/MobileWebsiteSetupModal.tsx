import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Globe, Loader2, RotateCcw, X } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import {
  clearStoredWebAppUrl,
  getHostedWebAppUrl,
  getStoredWebAppUrl,
  isAiStudioDevUrl,
  openMobileAuthInBrowser,
  setStoredWebAppUrl,
  verifyHostedAuthBridge,
  type AuthBridgePreflightReason,
} from '../lib/platform.ts';

interface MobileWebsiteSetupModalProps {
  open: boolean;
  language: LanguageCode;
  failureReason: AuthBridgePreflightReason | null;
  checkedUrl: string;
  onClose: () => void;
  onLaunchedBrowser: () => void;
}

export const MobileWebsiteSetupModal: React.FC<MobileWebsiteSetupModalProps> = ({
  open,
  language,
  failureReason,
  checkedUrl,
  onClose,
  onLaunchedBrowser,
}) => {
  const isHi = language === 'hi';
  const [urlInput, setUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [hasCustomStored, setHasCustomStored] = useState(false);

  useEffect(() => {
    if (!open) return;
    const stored = getStoredWebAppUrl();
    setHasCustomStored(Boolean(stored));
    setUrlInput(stored || checkedUrl || getHostedWebAppUrl());
    setStatusError(null);
  }, [open, checkedUrl]);

  if (!open) return null;

  const reasonSummary = (() => {
    if (failureReason === 'dev_url') {
      return isHi
        ? `यह URL (${checkedUrl}) केवल AI Studio एडिटर के लिए है और मोबाइल Chrome में खाली स्क्रीन दिखाता है।`
        : `The URL (${checkedUrl}) is an AI Studio editor session URL and cannot load inside mobile Chrome.`;
    }
    if (failureReason === 'not_published_404') {
      return isHi
        ? `डिफ़ॉल्ट वेबसाइट URL (${checkedUrl}) अभी प्रकाशित (Published) नहीं है और HTTP 404 (खाली पेज) लौटा रहा है।`
        : `The default hosted URL (${checkedUrl}) returned HTTP 404 (empty page) because it is not published yet.`;
    }
    if (failureReason === 'not_configured') {
      return isHi
        ? 'मोबाइल Google साइन-इन के लिए कोई लाइव वेबसाइट URL सेट नहीं है।'
        : 'No live website URL is configured for Android Google Sign-In.';
    }
    return isHi
      ? `वेबसाइट (${checkedUrl || getHostedWebAppUrl()}) तक पहुँचा नहीं जा सका। कृपया अपना लाइव Vercel या प्रकाशित URL जांचें।`
      : `Could not reach (${checkedUrl || getHostedWebAppUrl()}). Please verify your live Vercel or published URL.`;
  })();

  const handleSaveAndVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setBusy(true);
    try {
      const trimmed = urlInput.trim().replace(/\/+$/, '');
      let normalized = '';
      try {
        const parsed = new URL(trimmed.startsWith('http://') || trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          normalized = parsed.origin;
        }
      } catch {
        // Handled below
      }
      if (!normalized) {
        setStatusError(isHi ? 'कृपया मान्य https:// वेबसाइट URL दर्ज करें।' : 'Please enter a valid https:// website URL.');
        setBusy(false);
        return;
      }

      if (isAiStudioDevUrl(normalized)) {
        setStatusError(
          isHi
            ? 'कृपया ais-dev-... URL के बजाय अपनी लाइव Vercel वेबसाइट (https://grah-ganit-sigma.vercel.app) का URL डालें।'
            : 'Please enter your live Vercel URL (https://grah-ganit-sigma.vercel.app) instead of an ais-dev-... editor URL.',
        );
        setBusy(false);
        return;
      }

      const check = await verifyHostedAuthBridge(normalized);
      if (!check.ok) {
        if (check.reason === 'not_published_404') {
          setStatusError(
            isHi
              ? `${normalized} ने HTTP 404 लौटाया। सुनिश्चित करें कि वेबसाइट लाइव व नवीनतम कोड के साथ डिप्लॉय है।`
              : `${normalized} returned HTTP 404. Make sure your web app is live and deployed with the latest code.`,
          );
        } else {
          setStatusError(
            isHi
              ? `${normalized} से कनेक्ट नहीं हो सका। सुनिश्चित करें कि वेबसाइट नवीनतम अपडेट के साथ लाइव है और Firebase Authorized Domains में जोड़ी गई है।`
              : `Could not verify ${normalized}. Make sure your site is deployed with the latest update and listed in Firebase Authorized Domains.`,
          );
        }
        setBusy(false);
        return;
      }

      const savedUrl = setStoredWebAppUrl(normalized);
      setHasCustomStored(true);
      onLaunchedBrowser();
      await openMobileAuthInBrowser(language, savedUrl);
      onClose();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Invalid website URL.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefault = () => {
    clearStoredWebAppUrl();
    setHasCustomStored(false);
    setUrlInput(getHostedWebAppUrl());
    setStatusError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px] no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-web-setup-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#181512] text-[#1C1917] dark:text-[#F2EDE4] shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2DACB] dark:border-[#2D2924] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-[#9A3412] dark:text-[#F59E0B] shrink-0" />
            <h2 id="mobile-web-setup-title" className="font-serif text-lg font-semibold">
              {isHi ? 'क्लाउड सिंक वेबसाइट कनेक्ट करें' : 'Connect Live Website for Google Sign-In'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close'}
            className="p-1.5 rounded-md hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] text-[#6B6257] dark:text-[#A39A8E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => { void handleSaveAndVerify(e); }} className="p-5 space-y-4 text-xs">
          <div className="rounded-lg border border-[#B45309]/30 bg-[#B45309]/10 p-3 flex items-start gap-2.5 text-[#7C2D12] dark:text-[#FCD34D]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1 leading-relaxed">
              <p className="font-medium">{reasonSummary}</p>
              <p className="opacity-90">
                {isHi
                  ? 'खाली स्क्रीन से बचाने के लिए साइन-इन रोक दिया गया है। नीचे अपनी लाइव Vercel या प्रकाशित ग्रहगणित वेबसाइट का URL डालें।'
                  : 'Sign-in was paused to prevent opening a blank screen. Enter your live Vercel or published GrahaGanita web app URL below.'}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="hosted-web-url" className="block font-medium text-[#1C1917] dark:text-[#F2EDE4]">
              {isHi ? 'लाइव वेबसाइट URL (VITE_WEB_APP_URL)' : 'Live Website URL (Vercel or Published App)'}
            </label>
            <input
              id="hosted-web-url"
              type="url"
              required
              placeholder="https://grah-ganit-sigma.vercel.app"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full px-3 py-2.5 rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#12100E] text-xs font-mono text-[#1C1917] dark:text-[#F2EDE4] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/40 dark:focus:ring-[#F59E0B]/40"
            />
            <p className="text-[11px] text-[#6B6257] dark:text-[#A39A8E] leading-relaxed">
              {isHi
                ? 'ध्यान दें: यह डोमेन Firebase Console → Authentication → Settings → Authorized domains में जुड़ा होना चाहिए।'
                : 'Note: Ensure this domain is also listed under Firebase Console → Authentication → Settings → Authorized domains.'}
            </p>
          </div>

          {statusError && (
            <div className="rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2 text-[#B91C1C] dark:text-[#F87171] leading-relaxed">
              {statusError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {hasCustomStored ? (
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#D8CEBC] dark:border-[#342E27] hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] text-[#575047] dark:text-[#B8AFA3] font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isHi ? 'डिफ़ॉल्ट रीसेट' : 'Reset Default'}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-md border border-[#D8CEBC] dark:border-[#342E27] hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] font-medium"
              >
                {isHi ? 'बाद में' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white font-semibold disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>{isHi ? 'जांचें और साइन-इन करें' : 'Verify & Sign In'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
