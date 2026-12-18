import React from 'react';
import { BookOpen, Flame, HandHeart, ShieldCheck, Sparkles, Compass } from 'lucide-react';
import type { DoshaRemedy, LanguageCode } from '../engine/types.ts';
import { UI_STRINGS } from '../lib/i18n.ts';

interface DoshaRemedyCardProps {
  remedy?: DoshaRemedy;
  cancelled?: boolean;
  language: LanguageCode;
  /** Render in light-paper manuscript styling (for PDF / Print dossier). */
  printLight?: boolean;
}

export const DoshaRemedyCard: React.FC<DoshaRemedyCardProps> = ({
  remedy,
  cancelled,
  language,
  printLight = false,
}) => {
  const t = UI_STRINGS[language];
  const isHi = language === 'hi';

  if (cancelled) {
    return (
      <div
        className={`mt-2.5 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
          printLight
            ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]'
            : 'border-emerald-600/25 dark:border-emerald-400/25 bg-emerald-600/8 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-400'
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>{t.bhangaReassurance}</span>
      </div>
    );
  }

  if (!remedy) return null;

  const surfaceCls = printLight
    ? 'rounded-lg border border-[#D4D4D8] bg-[#FFFFFF] text-[#18181B]'
    : 'gg-glass-card rounded-[16px] text-zinc-900 dark:text-zinc-100 overflow-hidden';

  const cellBorderCls = printLight
    ? 'border-[#E4E4E7]'
    : 'border-zinc-900/10 dark:border-white/10';

  const mutedCls = printLight
    ? 'text-[#52525B]'
    : 'text-zinc-600 dark:text-zinc-400';

  const accentCls = printLight
    ? 'text-[#18181B]'
    : 'text-zinc-900 dark:text-zinc-100';

  return (
    <div className={`mt-3 ${surfaceCls}`}>
      <div className={`px-3.5 py-2.5 border-b ${cellBorderCls} flex flex-wrap items-center justify-between gap-2 ${printLight ? 'bg-[#F4F4F5]' : 'bg-white/35 dark:bg-white/[0.03]'}`}>
        <div className="flex items-center gap-2">
          <Sparkles className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${accentCls}`}>
            {t.remedyHeader}
          </span>
        </div>
        <span className={`text-xs font-medium ${mutedCls}`}>
          {isHi ? remedy.titleHi : remedy.titleEn}
        </span>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x ${cellBorderCls}`}>
        {/* 1. Permanent Shanti Puja */}
        <div className={`p-3.5 space-y-1.5 border-b ${cellBorderCls}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Flame className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
            <span>{t.pujaLabel}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.permanentPujaHi : remedy.permanentPujaEn}
          </p>
        </div>

        {/* 2. Authentic Vedic Mantra & Japa */}
        <div className={`p-3.5 space-y-1.5 border-b ${cellBorderCls}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <BookOpen className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
            <span>{t.mantraLabel}</span>
          </div>
          <div
            className={`px-3 py-2 rounded-xl text-sm font-medium leading-relaxed ${
              printLight
                ? 'border border-[#D4D4D8] bg-[#F8F8FA] text-[#18181B]'
                : 'gg-data-well text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {remedy.vedicMantraDevanagari}
          </div>
          {!isHi && (
            <p className={`text-xs italic ${mutedCls}`}>
              {remedy.vedicMantraTranslit}
            </p>
          )}
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.japaCountHi : remedy.japaCountEn}
          </p>
        </div>

        {/* 3. Prescribed Daan */}
        <div className="p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <HandHeart className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
            <span>{t.daanLabel}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.daanCharityHi : remedy.daanCharityEn}
          </p>
        </div>

        {/* 4. Permanent Lifestyle Niyama */}
        <div className="p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Compass className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
            <span>{t.niyamaLabel}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.lifestyleNiyamaHi : remedy.lifestyleNiyamaEn}
          </p>
        </div>
      </div>

      <div className={`px-3.5 py-2 border-t ${cellBorderCls} text-xs ${mutedCls} flex flex-wrap items-center justify-between gap-2 ${printLight ? 'bg-[#F8F8FA]' : 'bg-white/25 dark:bg-white/[0.02]'}`}>
        <span>
          <strong>{t.scriptureLabel}:</strong> {isHi ? remedy.scriptureRefHi : remedy.scriptureRefEn}
        </span>
      </div>
    </div>
  );
};
