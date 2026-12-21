import React, { useState } from 'react';
import { CalendarHeart, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { formatDisplayDate } from '../engine/astronomy.ts';
import type { KundaliBundle, LanguageCode, MarriageTimingWindow } from '../engine/types.ts';
import { trPlanet, trRashi } from '../lib/i18n.ts';
import { LiquidButton } from './ui/button.tsx';

interface MarriageTimingCardProps {
  bundle: KundaliBundle;
  language: LanguageCode;
  compact?: boolean;
}

export const MarriageTimingCard: React.FC<MarriageTimingCardProps> = ({
  bundle,
  language,
  compact = false,
}) => {
  const isHi = language === 'hi';
  const [showAllWindows, setShowAllWindows] = useState(false);
  const analysis = bundle.marriageTiming;
  const sig = analysis.keySignificators;

  const visibleWindows = compact
    ? showAllWindows
      ? analysis.windows
      : analysis.windows.slice(0, 4)
    : showAllWindows
      ? analysis.windows
      : analysis.windows.slice(0, 5);

  const promiseColor =
    analysis.promiseLevel === 'Strong'
      ? 'text-emerald-700 dark:text-emerald-400'
      : analysis.promiseLevel === 'Moderate'
        ? 'text-sky-700 dark:text-sky-400'
        : 'text-amber-700 dark:text-amber-400';

  const promiseLabel =
    analysis.promiseLevel === 'Strong'
      ? isHi
        ? 'प्रबल विवाह योग'
        : 'Strong Promise'
      : analysis.promiseLevel === 'Moderate'
        ? isHi
          ? 'संतुलित विवाह योग'
          : 'Moderate Promise'
        : isHi
          ? 'विलंब / परिपक्वता योग'
          : 'Delayed / Conditional';

  const strengthLabel = (s: MarriageTimingWindow['strength']) => {
    if (s === 'Prime') return isHi ? 'सर्वोत्तम अवधि' : 'Prime Window';
    if (s === 'Strong') return isHi ? 'प्रबल अवधि' : 'Strong Window';
    return isHi ? 'सहायक अवधि' : 'Supportive Window';
  };

  const statusLabel = (st: MarriageTimingWindow['status']) => {
    if (st === 'Active') return isHi ? 'सक्रिय वर्तमान' : 'ACTIVE NOW';
    if (st === 'Upcoming') return isHi ? 'आगामी अवधि' : 'UPCOMING';
    return isHi ? 'पूर्व अवधि (आयु संदर्भ)' : 'PAST REFERENCE';
  };

  return (
    <section
      className={`${
        compact ? 'p-3.5 sm:p-4 rounded-[14px] sm:rounded-[18px] lg:col-span-2' : 'p-4 sm:p-5 rounded-[16px]'
      } gg-glass-card space-y-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <CalendarHeart className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              {isHi
                ? 'कुंडली · दशा (आयु 18–50) · गुरु–शनि गोचर विश्लेषण'
                : 'Chart · Vimshottari Dasha (Age 18–50) · Jupiter–Saturn Gochara'}
            </span>
          </div>
          <h3 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi ? 'विवाह हेतु सर्वाधिक सहायक वर्ष एवं दशा अवधि' : 'Most Supportive Marriage Timing & Years'}
          </h3>
        </div>

        <div className="text-right font-mono text-xs space-y-0.5">
          <div className={`font-semibold ${promiseColor}`}>{promiseLabel}</div>
          <div className="text-zinc-500 dark:text-zinc-400 tabular-nums">
            {formatDisplayDate(analysis.horizonStartDate)} → {formatDisplayDate(analysis.horizonEndDate)}
          </div>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 max-w-4xl">
        {isHi ? analysis.promiseSummaryHi : analysis.promiseSummaryEn}
      </p>

      {/* Significator & Standout Years Grid (2-column left/right split) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="gg-data-well rounded-xl p-3 space-y-1.5 text-xs">
          <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{isHi ? 'प्रमुख सहायक विवाह वर्ष (18–50 वर्ष)' : 'Top Supportive Marriage Years (Age 18–50)'}</span>
          </div>
          <div className="flex flex-wrap gap-2 pt-0.5 font-mono tabular-nums">
            {analysis.topYears.map((yr) => (
              <span
                key={yr}
                className="px-2.5 py-1 rounded-lg border border-emerald-600/30 dark:border-emerald-400/30 bg-emerald-600/10 dark:bg-emerald-400/10 text-emerald-800 dark:text-emerald-300 font-semibold text-sm"
              >
                {yr}
              </span>
            ))}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {isHi
              ? 'ये वर्ष दशा स्वामी और गुरु/शनि के सप्तम भाव द्वि-गोचर के सर्वाधिक निकट संयोग दर्शाते हैं।'
              : 'Calendar years where supportive Mahadasha–Antardasha periods overlap strongest Jupiter & Saturn transits.'}
          </p>
        </div>

        <dl className="gg-data-well rounded-xl p-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'सप्तमेश / कलत्रकारक' : '7th Lord / Venus'}</dt>
            <dd className="font-medium text-zinc-900 dark:text-zinc-100 mt-0.5">
              {trPlanet(sig.seventhLord, language)} · {trPlanet(sig.kalatraKaraka, language)}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'नवांश (D9) सप्तमेश' : 'Navamsha (D9) 7th'}</dt>
            <dd className="font-medium text-zinc-900 dark:text-zinc-100 mt-0.5">
              {trRashi(sig.d9AscendantSign, language)} · {trPlanet(sig.d9SeventhLord, language)}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'जैमिनी दारकारक / उपपद' : 'Darakaraka / Upapada'}</dt>
            <dd className="font-medium text-zinc-900 dark:text-zinc-100 mt-0.5">
              {trPlanet(sig.darakaraka, language)} · {trRashi(sig.upapadaSign, language)}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'केपी सप्तम उपस्वामी' : 'KP 7th Sub Lord'}</dt>
            <dd className="font-medium text-zinc-900 dark:text-zinc-100 mt-0.5">
              {trPlanet(sig.kpSeventhCuspSubLord, language)}
              {sig.kpTwoSevenElevenStrong.length > 0
                ? ` · [${sig.kpTwoSevenElevenStrong.slice(0, 3).map((p) => trPlanet(p, language)).join(', ')}]`
                : ''}
            </dd>
          </div>
        </dl>
      </div>

      {/* Chronological Dasha + Gochara Windows */}
      <div className="space-y-2.5">
        {visibleWindows.map((w) => (
          <div
            key={w.id}
            className={`p-3 rounded-xl border transition-colors space-y-1.5 ${
              w.status === 'Active'
                ? 'border-emerald-600/35 dark:border-emerald-400/35 bg-emerald-500/[0.06]'
                : 'border-zinc-900/10 dark:border-white/10 bg-white/30 dark:bg-white/[0.02]'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="font-serif text-base font-semibold text-zinc-950 dark:text-zinc-50">
                  {trPlanet(w.mahadasha, language)} {isHi ? 'महादशा' : 'MD'} · {trPlanet(w.antardasha, language)}{' '}
                  {isHi ? 'अंतर्दशा' : 'AD'}
                </span>
                <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                  {w.ageRangeLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                <span
                  className={
                    w.status === 'Active'
                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      : w.status === 'Upcoming'
                        ? 'text-sky-700 dark:text-sky-400 font-semibold'
                        : 'text-zinc-500 dark:text-zinc-400'
                  }
                >
                  {statusLabel(w.status)}
                </span>
                <span className="text-zinc-400">·</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {strengthLabel(w.strength)} ({w.score}/100)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
              <span>
                {formatDisplayDate(w.startDate)} → {formatDisplayDate(w.endDate)}
              </span>
              {w.peakYears.length > 0 && (
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  {isHi ? 'प्रमुख वर्ष:' : 'Peak Year(s):'} {w.peakYears.join(', ')}
                </span>
              )}
            </div>

            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {isHi ? w.transitSummaryHi : w.transitSummaryEn}
            </p>

            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              <strong>{isHi ? 'सक्रिय कारक:' : 'Chart Links:'}</strong>{' '}
              {(isHi ? w.natalFactorsHi : w.natalFactorsEn).join(' · ')}
            </div>
          </div>
        ))}
      </div>

      {analysis.windows.length > (compact ? 4 : 5) && (
        <div className="pt-1 flex justify-end">
          <LiquidButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowAllWindows((prev) => !prev)}
            className="min-h-[44px] sm:min-h-[36px]"
          >
            {showAllWindows ? (
              <>
                <ChevronUp className="w-4 h-4" />
                <span>{isHi ? 'कम अवधियाँ दिखाएँ' : 'Show Fewer Windows'}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4" />
                <span>
                  {isHi
                    ? `सभी ${analysis.windows.length} सहायक अवधियाँ देखें (18–50 वर्ष)`
                    : `Show All ${analysis.windows.length} Supportive Windows (Age 18–50)`}
                </span>
              </>
            )}
          </LiquidButton>
        </div>
      )}
    </section>
  );
};
