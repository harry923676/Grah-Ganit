import React from 'react';
import { WifiOff } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

interface OfflineIndicatorProps {
  language: LanguageCode;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const isOnline = useOnlineStatus();
  const isHi = language === 'hi';

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-md z-50 pb-safe no-print pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-50/85 dark:bg-amber-950/65 backdrop-blur-md text-amber-900 dark:text-amber-200 px-3.5 py-2.5 text-xs font-medium shadow-lg">
        <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          {isHi
            ? 'ऑफ़लाइन — स्थानीय ज्योतिष गणना सक्रिय है; नेटवर्क जुड़ने तक क्लाउड सिंक रुका है।'
            : 'Offline — Local Jyotish engine is active; Firebase cloud sync pauses until online.'}
        </span>
      </div>
    </div>
  );
};
