import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Bookmark, ChevronDown, HeartHandshake, Loader2, LogOut, SlidersHorizontal } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';

export const GoogleLogoSVG: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
    />
  </svg>
);

interface GoogleAuthControlProps {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  savedProfilesCount: number;
  savedMatchesCount: number;
  language: LanguageCode;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenSavedCharts: () => void;
  onOpenMatches: () => void;
  onOpenWorksheet: () => void;
}

export const GoogleAuthControl: React.FC<GoogleAuthControlProps> = ({
  user,
  authReady,
  signingIn,
  savedProfilesCount,
  savedMatchesCount,
  language,
  onSignIn,
  onSignOut,
  onOpenSavedCharts,
  onOpenMatches,
  onOpenWorksheet,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImgError(false);
  }, [user?.photoURL]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  if (!authReady) {
    return (
      <div className="h-8 w-24 rounded-md bg-[#EFE9DC] dark:bg-[#221E1A] animate-pulse shrink-0" />
    );
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={onSignIn}
        disabled={signingIn}
        className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[40px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#3A342C] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4] hover:bg-[#F3EFE6] dark:hover:bg-[#24201B] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
      >
        {signingIn ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9A3412] dark:text-[#F59E0B]" />
        ) : (
          <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="sm:hidden">{language === 'hi' ? 'साइन इन' : 'Sign in'}</span>
        <span className="hidden sm:inline">{language === 'hi' ? 'गूगल साइन इन' : 'Sign in with Google'}</span>
      </button>
    );
  }

  const displayName = user.displayName || user.email?.split('@')[0] || 'Account';
  const firstName = displayName.split(' ')[0];
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#3A342C] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4] hover:bg-[#F3EFE6] dark:hover:bg-[#24201B] transition-colors whitespace-nowrap"
      >
        {user.photoURL && !imgError ? (
          <img
            src={user.photoURL}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-6 h-6 rounded-full object-cover border border-[#E2DACB] dark:border-[#342E27]"
          />
        ) : (
          <span className="w-6 h-6 rounded-full bg-[#9A3412] dark:bg-[#D97706] text-white text-[10px] font-semibold inline-flex items-center justify-center">
            {initials || 'U'}
          </span>
        )}
        <span className="hidden sm:inline max-w-[110px] truncate">{firstName}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[#6B6257] dark:text-[#A39A8E]" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-64 rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#181512] shadow-xl z-50 overflow-hidden"
        >
          <div className="px-3.5 py-3 border-b border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/60 dark:bg-[#1D1A16]">
            <div className="text-xs font-semibold text-[#1C1917] dark:text-[#F2EDE4] truncate">
              {displayName}
            </div>
            <div className="text-[11px] text-[#6B6257] dark:text-[#A39A8E] truncate mt-0.5">
              {user.email}
            </div>
          </div>

          <div className="py-1 text-xs">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenSavedCharts();
              }}
              className="w-full px-3.5 py-2 text-left flex items-center justify-between hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] text-[#1C1917] dark:text-[#F2EDE4]"
            >
              <span className="inline-flex items-center gap-2">
                <Bookmark className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#F59E0B]" />
                {language === 'hi' ? 'सहेजी गई कुंडलियाँ' : 'Saved Kundalis'}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#6B6257] dark:text-[#A39A8E]">
                {savedProfilesCount}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenMatches();
              }}
              className="w-full px-3.5 py-2 text-left flex items-center justify-between hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] text-[#1C1917] dark:text-[#F2EDE4]"
            >
              <span className="inline-flex items-center gap-2">
                <HeartHandshake className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#F59E0B]" />
                {language === 'hi' ? 'कुंडली मिलान रिपोर्ट' : 'Saved Match Reports'}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#6B6257] dark:text-[#A39A8E]">
                {savedMatchesCount}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenWorksheet();
              }}
              className="w-full px-3.5 py-2 text-left flex items-center gap-2 hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] text-[#1C1917] dark:text-[#F2EDE4]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#F59E0B]" />
              <span>{language === 'hi' ? 'कस्टम वर्कशीट लेआउट' : 'Saved Worksheet Layout'}</span>
            </button>
          </div>

          <div className="border-t border-[#E2DACB] dark:border-[#2D2924] py-1">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onSignOut();
              }}
              className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#B91C1C] dark:text-[#F87171] hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] inline-flex items-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'साइन आउट' : 'Sign Out'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
