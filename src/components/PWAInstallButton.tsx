import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  language: LanguageCode;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isHi = language === 'hi';

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        title={isHi ? 'एंड्रॉइड या डेस्कटॉप पर ऐप इंस्टॉल करें' : 'Install GrahaGanita App'}
        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#9A3412]/40 dark:border-[#D97706]/50 bg-[#EFE9DC] dark:bg-[#221E1A] text-[#9A3412] dark:text-[#F59E0B] hover:bg-[#E7DFCE] dark:hover:bg-[#2C2621] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">{isHi ? 'ऐप इंस्टॉल करें' : 'Install App'}</span>
        <span className="sm:hidden">{isHi ? 'इंस्टॉल' : 'Install'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#3A342C] bg-[#FBF9F5] dark:bg-[#1B1815] text-[#575047] dark:text-[#B8AFA3] hover:bg-[#EFE9DC] dark:hover:bg-[#24201B] transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>{isHi ? 'होम स्क्रीन' : 'Install'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#161411] p-5 shadow-2xl text-[#1C1917] dark:text-[#F2EDE4]">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-xl font-semibold">
                  {isHi ? 'होम स्क्रीन पर जोड़ें' : 'Install GrahaGanita'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center text-[#6B6257] hover:text-[#1C1917] dark:text-[#A39A8E] dark:hover:text-[#F2EDE4]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-[#575047] dark:text-[#B8AFA3] list-decimal list-inside leading-relaxed">
                <li>
                  {isHi
                    ? 'Safari टूलबार में Share बटन पर टैप करें।'
                    : 'Tap the Share button in your browser toolbar.'}
                </li>
                <li>
                  {isHi
                    ? 'नीचे स्क्रॉल करें और "Add to Home Screen" चुनें।'
                    : 'Scroll down and tap "Add to Home Screen".'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full min-h-[44px] rounded-lg bg-[#9A3412] dark:bg-[#D97706] text-white text-xs font-semibold"
              >
                {isHi ? 'ठीक है' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
