import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import {
  extractGoogleTokens,
  getGoogleRedirectResult,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase.ts';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';

function buildDeepLink(tokens: { idToken?: string; accessToken?: string }): string {
  const params = new URLSearchParams();
  if (tokens.idToken) params.set('id_token', tokens.idToken);
  if (tokens.accessToken) params.set('access_token', tokens.accessToken);
  return `com.grahaganita.app://auth#${params.toString()}`;
}

export const MobileAuthBridge: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const isHi = params.get('lang') === 'hi';

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [returnUrl, setReturnUrl] = useState<string | null>(null);

  const forwardTokensToApp = (tokens: { idToken?: string; accessToken?: string } | null) => {
    if (!tokens) {
      setError(
        isHi
          ? 'Google टोकन प्राप्त नहीं हो सके। कृपया पुनः साइन-इन करें।'
          : 'Could not obtain Google sign-in credentials. Please try again.',
      );
      return;
    }
    const url = buildDeepLink(tokens);
    setReturnUrl(url);
    window.location.assign(url);
  };

  // Handle redirect-fallback completion if popup was blocked by browser
  useEffect(() => {
    let mounted = true;
    void getGoogleRedirectResult()
      .then((res) => {
        if (!mounted || !res) return;
        forwardTokensToApp(extractGoogleTokens(res));
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleContinue = async () => {
    setError(null);
    setBusy(true);
    try {
      const cred = await signInWithGoogle();
      forwardTokensToApp(extractGoogleTokens(cred));
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked') {
        await signInWithGoogleRedirect();
        return;
      }
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRedirectFallback = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start redirect sign-in.');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-8 bg-[#FBF9F5] dark:bg-[#11100E] text-[#1C1917] dark:text-[#F2EDE4]">
      <div className="w-full max-w-md rounded-xl border border-[#E2DACB] dark:border-[#2D2924] bg-white dark:bg-[#181512] p-6 sm:p-8 shadow-sm space-y-5">
        <div className="space-y-1.5">
          <div className="font-serif text-3xl font-bold tracking-tight text-[#9A3412] dark:text-[#F59E0B]">
            {isHi ? 'ग्रहगणित' : 'GrahaGanita'}
          </div>
          <h1 className="font-serif text-xl font-semibold">
            {isHi ? 'एंड्रॉइड ऐप में Google साइन-इन' : 'Sign in to GrahaGanita Android'}
          </h1>
          <p className="text-xs leading-relaxed text-[#575047] dark:text-[#B8AFA3]">
            {isHi
              ? 'अपने सहेजे गए कुंडली चार्ट, मिलान रिपोर्ट और प्राथमिकताएँ सिंक करने के लिए Chrome में Google से साइन-इन करें।'
              : 'Authenticate securely with Google in Chrome to sync your saved Kundalis, matchmaking reports, and preferences back to the Android app.'}
          </p>
        </div>

        {error && (
          <div className="rounded-md border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3.5 py-2.5 text-xs text-[#B91C1C] dark:text-[#F87171]">
            {error}
          </div>
        )}

        {returnUrl ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {isHi
                  ? 'साइन-इन सफल रहा! यदि ऐप अपने आप न खुले तो नीचे टैप करें।'
                  : 'Signed in! Tap below if GrahaGanita did not reopen automatically.'}
              </span>
            </div>
            <a
              href={returnUrl}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#9A3412] dark:bg-[#D97706] text-white text-sm font-semibold px-4 transition-opacity hover:opacity-95"
            >
              <span>{isHi ? 'ऐप पर वापस जाएँ' : 'Return to GrahaGanita App'}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleContinue();
              }}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-lg border border-[#D8CEBC] dark:border-[#3A342C] bg-[#FBF9F5] dark:bg-[#221E1A] hover:bg-[#EFE9DC] dark:hover:bg-[#2B2520] text-[#1C1917] dark:text-[#F2EDE4] text-sm font-semibold px-4 transition-colors disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#9A3412] dark:text-[#F59E0B]" />
              ) : (
                <GoogleLogoSVG className="w-4 h-4 shrink-0" />
              )}
              <span>{isHi ? 'Google से जारी रखें' : 'Continue with Google'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void handleRedirectFallback();
              }}
              className="w-full py-2 text-xs font-medium text-[#6B6257] dark:text-[#A39A8E] hover:text-[#9A3412] dark:hover:text-[#F59E0B] underline underline-offset-2 disabled:opacity-50"
            >
              {isHi
                ? 'पॉपअप अवरुद्ध होने पर रीडायरेक्ट से साइन-इन करें'
                : 'Popup blocked? Sign in with page redirect instead'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
