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
        className={`mt-2.5 flex items-center gap-2 border px-3 py-2 text-xs ${
          printLight
            ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]'
            : 'border-[#15803D]/30 dark:border-[#4ADE80]/25 bg-[#15803D]/5 dark:bg-[#4ADE80]/8 text-[#15803D] dark:text-[#4ADE80]'
        }`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>{t.bhangaReassurance}</span>
      </div>
    );
  }

  if (!remedy) return null;

  const surfaceCls = printLight
    ? 'border-[#D6CCB8] bg-[#FBF9F5] text-[#1C1917]'
    : 'border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/55 dark:bg-[#191613] text-[#1C1917] dark:text-[#F2ECE1]';

  const cellBorderCls = printLight
    ? 'border-[#E2DACB]'
    : 'border-[#E2DACB] dark:border-[#2D2924]';

  const mutedCls = printLight
    ? 'text-[#665F57]'
    : 'text-[#665F57] dark:text-[#A39A8E]';

  const accentCls = printLight
    ? 'text-[#9A3412]'
    : 'text-[#9A3412] dark:text-[#D97706]';

  return (
    <div className={`mt-3 border ${surfaceCls}`}>
      <div className={`px-3.5 py-2 border-b ${cellBorderCls} flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-2">
          <Sparkles className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
          <span className={`text-[11px] font-semibold uppercase tracking-wider ${accentCls}`}>
            {t.remedyHeader}
          </span>
        </div>
        <span className={`text-[11px] font-medium ${mutedCls}`}>
          {isHi ? remedy.titleHi : remedy.titleEn}
        </span>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x ${cellBorderCls}`}>
        {/* 1. Permanent Shanti Puja */}
        <div className={`p-3.5 space-y-1.5 border-b ${cellBorderCls}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Flame className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
            <span>{t.pujaLabel}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.permanentPujaHi : remedy.permanentPujaEn}
          </p>
        </div>

        {/* 2. Authentic Vedic Mantra & Japa */}
        <div className={`p-3.5 space-y-1.5 border-b ${cellBorderCls}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <BookOpen className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
            <span>{t.mantraLabel}</span>
          </div>
          <div
            className={`px-2.5 py-1.5 border text-sm font-medium leading-relaxed ${
              printLight
                ? 'border-[#E2DACB] bg-white text-[#9A3412]'
                : 'border-[#E2DACB] dark:border-[#2D2924] bg-[#FFFFFF] dark:bg-[#141210] text-[#9A3412] dark:text-[#F59E0B]'
            }`}
          >
            {remedy.vedicMantraDevanagari}
          </div>
          {!isHi && (
            <p className={`text-[11px] italic ${mutedCls}`}>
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
            <HandHeart className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
            <span>{t.daanLabel}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.daanCharityHi : remedy.daanCharityEn}
          </p>
        </div>

        {/* 4. Permanent Lifestyle Niyama */}
        <div className="p-3.5 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold">
            <Compass className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
            <span>{t.niyamaLabel}</span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isHi ? remedy.lifestyleNiyamaHi : remedy.lifestyleNiyamaEn}
          </p>
        </div>
      </div>

      <div className={`px-3.5 py-1.5 border-t ${cellBorderCls} text-[11px] ${mutedCls} flex flex-wrap items-center justify-between gap-2`}>
        <span>
          <strong>{t.scriptureLabel}:</strong> {isHi ? remedy.scriptureRefHi : remedy.scriptureRefEn}
        </span>
      </div>
    </div>
  );
};
