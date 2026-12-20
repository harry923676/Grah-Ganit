import React, { useEffect, useState } from 'react';
import type { LanguageCode } from '../engine/types.ts';

interface LiveHeaderClockProps {
  language: LanguageCode;
  variant: 'mobile' | 'desktop';
  className?: string;
}

const HINDI_SHORT_WEEKDAYS = ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'] as const;
const ENGLISH_SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function formatClockParts(now: Date, language: LanguageCode): {
  weekday: string;
  time: string;
  fullLabel: string;
} {
  const dayIdx = now.getDay();
  const weekday = language === 'hi' ? HINDI_SHORT_WEEKDAYS[dayIdx] : ENGLISH_SHORT_WEEKDAYS[dayIdx];
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const fullLabel = `${weekday} · ${time}`;
  return { weekday, time, fullLabel };
}

export const LiveHeaderClock: React.FC<LiveHeaderClockProps> = ({
  language,
  variant,
  className = '',
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const sync = () => setNow(new Date());
    const intervalId = window.setInterval(sync, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const { weekday, time, fullLabel } = formatClockParts(now, language);
  const ariaLabel =
    language === 'hi'
      ? `वर्तमान स्थानीय समय: ${weekday} ${time}`
      : `Current local time: ${weekday} ${time}`;

  if (variant === 'mobile') {
    return (
      <span
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`font-mono tabular-nums text-[11px] leading-[13px] font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap select-none ${className}`}
      >
        {fullLabel}
      </span>
    );
  }

  return (
    <span
      aria-label={ariaLabel}
      title={ariaLabel}
      className={`font-mono tabular-nums text-xs leading-none font-medium text-zinc-600 dark:text-zinc-300 whitespace-nowrap select-none ${className}`}
    >
      {fullLabel}
    </span>
  );
};
