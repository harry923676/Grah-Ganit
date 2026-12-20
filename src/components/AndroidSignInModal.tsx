import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import type { NativeGoogleAuthErrorCode } from '../lib/platform.ts';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { LiquidButton } from './ui/button.tsx';

interface AndroidSignInModalProps {
  open: boolean;
  language: LanguageCode;
  code: NativeGoogleAuthErrorCode | null;
  message: string;
  packageName: string;
  sha1: string;
  retrying: boolean;
  onRetry: () => void;
  onClose: () => void;
}

export const AndroidSignInModal: React.FC<AndroidSignInModalProps> = ({
  open,
  language,
  code,
  message,
  packageName,
  sha1,
  retrying,
  onRetry,
  onClose,
}) => {
  const isHi = language === 'hi';
  const [copiedField, setCopiedField] = useState<'pkg' | 'sha1' | null>(null);

  if (!open) return null;

  const showSetupDetails =
    (code === 'CONFIG_ERROR' || code === 'NO_CREDENTIAL' || code === 'CREDENTIAL_ERROR') &&
    Boolean(sha1);

  const titleText =
    code === 'NO_CREDENTIAL'
      ? isHi
        ? 'Google खाता नहीं मिला'
        : 'No Google Account Ready'
      : code === 'CONFIG_ERROR'
        ? isHi
          ? 'इन-ऐप साइन-इन सेटअप आवश्यक'
          : 'In-App Sign-In Setup Required'
        : isHi
          ? 'साइन-इन पूरा नहीं हो सका'
          : 'Sign-In Could Not Complete';

  const bodyText =
    code === 'NO_CREDENTIAL'
      ? isHi
        ? 'इस डिवाइस पर Google खाता जोड़ें (सेटिंग्स → खाते), या यदि खाता पहले से जुड़ा है तो सुनिश्चित करें कि इस APK की SHA-1 फ़िंगरप्रिंट Firebase में पंजीकृत है।'
        : 'Make sure a Google account is signed in on this Android device, and if you already have one, confirm this APK SHA-1 fingerprint is registered in Firebase.'
      : code === 'CONFIG_ERROR'
        ? isHi
          ? 'इन-ऐप Google पॉपअप के लिए Firebase Console में Android ऐप (com.grahaganita.app) के साथ नीचे दिया गया SHA-1 फ़िंगरप्रिंट जोड़ें।'
          : 'To enable the native in-app Google popup without leaving the app, add this APK SHA-1 fingerprint to your Android app inside Firebase Console.'
        : message || (isHi ? 'कृपया पुनः प्रयास करें।' : 'Please try signing in again.');

  const copyValue = async (text: string, field: 'pkg' | 'sha1') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures on restricted WebViews
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-signin-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[22px] gg-glass-overlay border border-white/60 dark:border-white/15 shadow-2xl p-4 sm:p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-full bg-white dark:bg-zinc-900 border border-zinc-900/10 dark:border-white/15 grid place-items-center shrink-0">
              <GoogleLogoSVG className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="android-signin-modal-title"
                className="font-serif text-lg font-semibold text-zinc-950 dark:text-zinc-50 leading-tight"
              >
                {titleText}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>{isHi ? 'सुरक्षित इन-ऐप Google पॉपअप' : 'Secure in-app Google popup'}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close'}
            className="h-8 w-8 rounded-full grid place-items-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-900/8 dark:hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2.5 text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{bodyText}</p>
        </div>

        {showSetupDetails && (
          <div className="space-y-2 rounded-xl gg-data-well p-3 text-[11px]">
            <div>
              <div className="text-zinc-500 dark:text-zinc-400 mb-0.5">
                {isHi ? 'Android पैकेज नाम' : 'Android Package Name'}
              </div>
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-zinc-900 dark:text-zinc-100 truncate">
                  {packageName || 'com.grahaganita.app'}
                </code>
                <button
                  type="button"
                  onClick={() => { void copyValue(packageName || 'com.grahaganita.app', 'pkg'); }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
                >
                  {copiedField === 'pkg' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'pkg' ? (isHi ? 'कॉपी' : 'Copied') : (isHi ? 'कॉपी' : 'Copy')}</span>
                </button>
              </div>
            </div>
            <div className="pt-2 border-t border-zinc-900/10 dark:border-white/10">
              <div className="text-zinc-500 dark:text-zinc-400 mb-0.5">
                {isHi ? 'ऐप SHA-1 फ़िंगरप्रिंट' : 'APK SHA-1 Fingerprint'}
              </div>
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-[10.5px] text-zinc-900 dark:text-zinc-100 break-all">
                  {sha1}
                </code>
                <button
                  type="button"
                  onClick={() => { void copyValue(sha1, 'sha1'); }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900/[0.06] dark:bg-white/[0.08] text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
                >
                  {copiedField === 'sha1' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'sha1' ? (isHi ? 'कॉपी' : 'Copied') : (isHi ? 'कॉपी' : 'Copy')}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <LiquidButton
            type="button"
            variant="ghost"
            size="default"
            onClick={onClose}
          >
            {isHi ? 'बंद करें' : 'Close'}
          </LiquidButton>
          <LiquidButton
            type="button"
            variant="primary"
            size="default"
            disabled={retrying}
            onClick={onRetry}
            className="font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isHi ? 'पुनः प्रयास करें' : 'Try Again'}</span>
          </LiquidButton>
        </div>
      </div>
    </div>
  );
};
