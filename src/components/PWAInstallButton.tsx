import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import { LiquidButton } from './ui/button.tsx';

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
      <LiquidButton
        type="button"
        variant="default"
        size="sm"
        onClick={() => {
          void install();
        }}
        title={isHi ? 'एंड्रॉइड या डेस्कटॉप पर ऐप इंस्टॉल करें' : 'Install GrahaGanita App'}
        className="min-h-[38px] sm:min-h-[34px] px-3 font-semibold shrink-0"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">{isHi ? 'ऐप इंस्टॉल करें' : 'Install App'}</span>
        <span className="sm:hidden">{isHi ? 'इंस्टॉल' : 'Install'}</span>
      </LiquidButton>
    );
  }

  if (isIOS) {
    return (
      <>
        <LiquidButton
          type="button"
          variant="default"
          size="sm"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[38px] sm:min-h-[34px] px-2.5 shrink-0"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>{isHi ? 'होम स्क्रीन' : 'Install'}</span>
        </LiquidButton>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-[22px] gg-glass-overlay p-5 text-zinc-900 dark:text-zinc-100">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                  {isHi ? 'होम स्क्रीन पर जोड़ें' : 'Install GrahaGanita'}
                </h3>
                <LiquidButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="h-10 w-10 -m-2 shrink-0"
                >
                  <X className="w-4 h-4" />
                </LiquidButton>
              </div>
              <ol className="mt-3 space-y-2 text-xs text-zinc-600 dark:text-zinc-400 list-decimal list-inside leading-relaxed">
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
              <LiquidButton
                type="button"
                variant="primary"
                size="lg"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full font-semibold"
              >
                {isHi ? 'ठीक है' : 'Got it'}
              </LiquidButton>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
