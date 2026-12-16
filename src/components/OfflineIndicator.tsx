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
      <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-[#B45309]/40 bg-[#FFFBEB] dark:bg-[#231B12] text-[#78350F] dark:text-[#FDE68A] px-3.5 py-2 text-xs font-medium shadow-lg">
        <WifiOff className="w-4 h-4 shrink-0 text-[#B45309] dark:text-[#F59E0B]" />
        <span>
          {isHi
            ? 'ऑफ़लाइन — स्थानीय ज्योतिष गणना सक्रिय है; नेटवर्क जुड़ने तक क्लाउड सिंक रुका है।'
            : 'Offline — Local Jyotish engine is active; Firebase cloud sync pauses until online.'}
        </span>
      </div>
    </div>
  );
};
