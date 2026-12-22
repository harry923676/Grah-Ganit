import React, { useId, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Compass,
  Gauge,
  Orbit,
  Printer,
  Search,
  Sparkles,
  Star,
  Target,
  X,
} from 'lucide-react';
import { formatDisplayDate, formatDMS } from '../engine/astronomy.ts';
import { RASHIS } from '../engine/constants.ts';
import { computeYogakarakaAnalysis } from '../engine/vedic.ts';
import type { ChartStyle, KundaliBundle, LanguageCode } from '../engine/types.ts';
import { trDignity, trNakshatra, trPlanet, trPlanetShort, trRashi } from '../lib/i18n.ts';
import type { KundaliModuleId } from '../lib/workspaceStorage.ts';
import { KundaliChartSVG, type ChartPlanetToken } from './KundaliChartSVG.tsx';

interface AstrologyOverviewProps {
  bundle: KundaliBundle;
  language: LanguageCode;
  chartStyle: ChartStyle;
  savedProfilesCount: number;
  onNavigateModule: (mod: KundaliModuleId) => void;
  onOpenBirthDrawer: () => void;
}

type VisualMode = 'shadbala' | 'sav' | 'd1' | 'd9';

function computeDateProgress(startIso: string, endIso: string): number {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  const now = Date.now();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100));
}

export const AstrologyOverview: React.FC<AstrologyOverviewProps> = ({
  bundle,
  language,
  chartStyle,
  savedProfilesCount,
  onNavigateModule,
  onOpenBirthDrawer,
}) => {
  const isHi = language === 'hi';
  const chartId = useId().replace(/:/g, '');
  const [visualMode, setVisualMode] = useState<VisualMode>('shadbala');
  const [yogaFilter, setYogaFilter] = useState('');

  const ascSignIdx = Math.floor(((bundle.astro.ascendantSidereal % 360) + 360) % 360 / 30);
  const ascDeg = ((bundle.astro.ascendantSidereal % 30) + 30) % 30;
  const moon = bundle.vedicPlanets.find((p) => p.id === 'Moon');
  const sun = bundle.vedicPlanets.find((p) => p.id === 'Sun');

  const currentMaha = useMemo(
    () =>
      bundle.dashas.vimshottariMahadashas.find((d) => d.isCurrent) ??
      bundle.dashas.vimshottariMahadashas[0],
    [bundle.dashas.vimshottariMahadashas],
  );

  const mahaProgress = currentMaha
    ? computeDateProgress(currentMaha.startDate, currentMaha.endDate)
    : 0;

  const shadbalaStats = useMemo(() => {
    const entries = bundle.shadbala;
    const strongest = entries.reduce((a, b) => (b.totalRupas > a.totalRupas ? b : a), entries[0]);
    const avgRupas =
      entries.length > 0
        ? entries.reduce((sum, e) => sum + e.totalRupas, 0) / entries.length
        : 0;
    const strongCount = entries.filter((e) => e.isStrong).length;
    const maxVal = Math.max(
      1,
      ...entries.flatMap((e) => [e.totalRupas, e.requiredRupas]),
    );
    return { entries, strongest, avgRupas, strongCount, maxVal };
  }, [bundle.shadbala]);

  const savStats = useMemo(() => {
    const values = bundle.ashtakavarga.sarvashtakavarga;
    const maxVal = Math.max(1, ...values);
    const minVal = Math.min(...values);
    const avg = values.length > 0 ? bundle.ashtakavarga.savTotal / values.length : 0;
    return { values, maxVal, minVal, avg };
  }, [bundle.ashtakavarga]);

  const d1Tokens: ChartPlanetToken[] = useMemo(
    () =>
      bundle.vedicPlanets.map((p) => ({
        id: p.id as ChartPlanetToken['id'],
        rashiIndex: p.rashiIndex,
        degree: p.degreeInRashi,
        siderealLongitude: p.siderealLongitude,
        nakshatraIndex: p.nakshatraIndex,
        pada: p.pada,
        dignity: p.dignity,
        isRetrograde: p.isRetrograde,
        isCombust: p.isCombust,
      })),
    [bundle.vedicPlanets],
  );

  const d9Tokens: ChartPlanetToken[] = useMemo(() => {
    const d9 = bundle.divisionals.D9;
    return (Object.keys(d9.planets) as Array<keyof typeof d9.planets>).map((pid) => ({
      id: pid,
      rashiIndex: d9.planets[pid].rashiIndex,
      degree: d9.planets[pid].degree,
      isRetrograde: d9.planets[pid].isRetrograde,
    }));
  }, [bundle.divisionals.D9]);

  const highlightYogas = useMemo(() => {
    const active = bundle.yogas.filter((y) => y.present);
    const q = yogaFilter.trim().toLowerCase();
    const filtered = q
      ? active.filter(
          (y) =>
            y.name.toLowerCase().includes(q) ||
            (y.nameHi || '').toLowerCase().includes(q) ||
            y.category.toLowerCase().includes(q),
        )
      : active;
    return { totalPresent: active.length, list: filtered };
  }, [bundle.yogas, yogaFilter]);

  const atmakaraka = bundle.jaimini.charaKarakas.find((k) => k.karaka === 'AK');

  const yogakaraka = useMemo(
    () =>
      computeYogakarakaAnalysis(
        ascSignIdx,
        bundle.vedicPlanets,
        bundle.divisionals.D9,
        bundle.shadbala,
      ),
    [ascSignIdx, bundle.vedicPlanets, bundle.divisionals.D9, bundle.shadbala],
  );

  const topPlanets = useMemo(
    () => [...bundle.shadbala].sort((a, b) => b.ratio - a.ratio).slice(0, 3),
    [bundle.shadbala],
  );

  // SVG chart coordinate helpers (matching GlassWorkspace chart geometry)
  const renderLineChart = (
    labels: string[],
    primarySeries: number[],
    secondarySeries: number[],
    maxVal: number,
    unit: string,
    ariaLabel: string,
  ) => {
    const len = primarySeries.length;
    if (!len) return null;
    const xAt = (i: number) => (len === 1 ? 300 : (i * 600) / (len - 1));
    const yAt = (v: number) => 176 - (Math.max(0, v) / maxVal) * 154;
    const linePts = (arr: number[]) => arr.map((v, i) => `${xAt(i)},${yAt(v)}`).join(' ');
    const areaD = `M${xAt(0)} 180 ${primarySeries
      .map((v, i) => `L${xAt(i)} ${yAt(v)}`)
      .join(' ')} L${xAt(len - 1)} 180 Z`;

    return (
      <div className="relative pl-10 pt-1">
        <div className="absolute left-0 top-1 bottom-6 flex flex-col justify-between text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
          <span>{maxVal.toFixed(unit === 'R' ? 1 : 0)}</span>
          <span>{(maxVal / 2).toFixed(unit === 'R' ? 1 : 0)}</span>
          <span>0</span>
        </div>
        <svg
          viewBox="0 0 600 185"
          role="img"
          aria-label={ariaLabel}
          preserveAspectRatio="none"
          className="block w-full h-[142px] overflow-visible"
        >
          <defs>
            <linearGradient id={`${chartId}-area`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.18" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[22, 99, 176].map((y) => (
            <path
              key={y}
              d={`M0 ${y} H600`}
              stroke="currentColor"
              opacity="0.12"
              strokeDasharray="3 5"
            />
          ))}
          <path d={areaD} fill={`url(#${chartId}-area)`} className="text-zinc-900 dark:text-zinc-100" />
          <polyline
            points={linePts(primarySeries)}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="text-zinc-900 dark:text-zinc-100"
          />
          <polyline
            points={linePts(secondarySeries)}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.42"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="text-zinc-600 dark:text-zinc-400"
          />
          {primarySeries.map((v, i) => (
            <circle
              key={`${labels[i]}-${i}`}
              cx={xAt(i)}
              cy={yAt(v)}
              r="3.2"
              fill="currentColor"
              className="text-zinc-900 dark:text-zinc-100"
            />
          ))}
        </svg>
        <div className="relative h-6 pt-2 text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
          {labels.map((lbl, i) => (
            <span
              key={`${lbl}-${i}`}
              style={{
                left: `${xAt(i) / 6}%`,
                transform:
                  i === 0 && len > 1
                    ? 'none'
                    : i === len - 1 && len > 1
                      ? 'translateX(-100%)'
                      : 'translateX(-50%)',
              }}
              className="absolute whitespace-nowrap"
            >
              {lbl}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Top Overview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.04fr_1.26fr] 2xl:grid-cols-[1fr_1.18fr] gap-3 sm:gap-4 2xl:gap-5 items-stretch">
        {/* Left Focal Card: Side-by-Side Ascendant & Yogakaraka + Active Profile */}
        <section className="gw-panel gw-reveal p-3.5 sm:p-5 lg:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400 mb-2.5 sm:mb-3.5">
            <span>{isHi ? 'जन्म लग्न एवं योगकारक' : 'Ascendant & Yogakaraka'}</span>
            <Compass className="w-4 h-4 opacity-70" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-2.5 sm:gap-4 items-start">
            {/* Left Column: Ascendant Details */}
            <div className="min-w-0">
              <div className="font-serif text-[22px] sm:text-[30px] leading-[1.12] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 truncate">
                {trRashi(ascSignIdx, language)}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
                <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatDMS(ascDeg)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{isHi ? `स्वामी ${trPlanet(RASHIS[ascSignIdx].lord, language)}` : `${RASHIS[ascSignIdx].lord} ruled`}</span>
              </div>
              {moon && (
                <div className="mt-1 text-[11px] sm:text-xs text-zinc-600 dark:text-zinc-400 leading-snug">
                  {isHi ? 'चंद्र' : 'Moon'} {trRashi(moon.rashiIndex, language)} · {trNakshatra(moon.nakshatraIndex, language)} {isHi ? 'पद' : 'P'}{moon.pada}
                </div>
              )}
            </div>

            {/* Right Column: Authentic Parashari Yogakaraka (BPHS Ch. 34) */}
            <button
              type="button"
              onClick={() => onNavigateModule('basic')}
              className="min-w-0 text-left pl-2.5 sm:pl-4 border-l border-zinc-900/10 dark:border-white/10 space-y-1 cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-zinc-600 dark:text-zinc-400 min-w-0">
                  <Star className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{isHi ? 'योगकारक' : 'Yogakaraka'}</span>
                </span>
                <ArrowRight className="w-3 h-3 text-zinc-400 group-hover:translate-x-0.5 transition-transform shrink-0" aria-hidden="true" />
              </div>

              {yogakaraka.hasSingleYogakaraka && yogakaraka.primary ? (
                <div className="space-y-0.5 text-[11px] leading-snug">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                    <span className="font-serif text-[16px] sm:text-[18px] font-semibold leading-tight text-amber-700 dark:text-amber-300">
                      {trPlanet(yogakaraka.primary.planet, language)}
                    </span>
                    <span className="font-mono text-[10.5px] sm:text-[11px] text-zinc-500 dark:text-zinc-400">
                      {yogakaraka.primary.ownedHouses.map((h) => (isHi ? `भा${h}` : `H${h}`)).join('+')}
                    </span>
                    {yogakaraka.primary.shadbalaRatio !== null && (
                      <span className={`font-mono tabular-nums text-[10.5px] sm:text-[11px] ${yogakaraka.primary.isShadbalaStrong ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-zinc-500 dark:text-zinc-400'}`}>
                        {isHi ? 'बल' : 'SB'} {yogakaraka.primary.shadbalaRatio.toFixed(2)}×
                      </span>
                    )}
                  </div>
                  <div className="font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                    <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                      {isHi ? `भाव ${yogakaraka.primary.houseWholeSign}` : `H${yogakaraka.primary.houseWholeSign}`}
                    </span>{' '}
                    · {trRashi(yogakaraka.primary.rashiIndex, language)} {formatDMS(yogakaraka.primary.degreeInRashi)}
                  </div>
                  <div className="text-zinc-600 dark:text-zinc-400">
                    {trDignity(yogakaraka.primary.dignity, language)}
                    {yogakaraka.primary.isRetrograde ? (
                      <span className="ml-1 text-amber-700 dark:text-amber-400 font-semibold">{isHi ? 'व' : 'R'}</span>
                    ) : null}
                    {yogakaraka.primary.isCombust ? (
                      <span className="ml-1 text-rose-600 dark:text-rose-400 font-semibold">{isHi ? 'अस्त' : 'C'}</span>
                    ) : null}
                    {yogakaraka.primary.isVargottama ? (
                      <span className="ml-1 text-emerald-700 dark:text-emerald-400 font-semibold">{isHi ? 'वर्गोत्तम' : 'Varg'}</span>
                    ) : null}
                    {yogakaraka.primary.d9RashiIndex !== null && (
                      <span className="font-mono"> · D9 {trRashi(yogakaraka.primary.d9RashiIndex, language)}</span>
                    )}
                  </div>
                  <div className="text-[10.5px] sm:text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isHi ? yogakaraka.primary.noteHi : yogakaraka.primary.noteEn}
                  </div>
                </div>
              ) : (
                <div className="space-y-1 text-[11px] leading-snug">
                  <div className="text-[10.5px] sm:text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                    {isHi ? 'एकल नहीं · प्रमुख शुभ ग्रह' : 'No single · Key Benefics'}
                  </div>
                  <div className="space-y-0.5">
                    {yogakaraka.keyBenefics.map((kb) => (
                      <div key={kb.planet} className="text-zinc-600 dark:text-zinc-400">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {trPlanet(kb.planet, language)}
                        </span>{' '}
                        <span className="font-mono text-[10.5px]">
                          ({kb.ownedHouses.map((h) => (isHi ? `भा${h}` : `H${h}`)).join('+')})
                        </span>{' '}
                        · <span className="font-mono tabular-nums">
                          {isHi ? `भा${kb.houseWholeSign}` : `H${kb.houseWholeSign}`} {trRashi(kb.rashiIndex, language)}
                        </span>{' '}
                        · {trDignity(kb.dignity, language)}
                        {kb.isRetrograde ? (isHi ? ' व' : ' R') : ''}
                        {kb.isCombust ? (isHi ? ' अस्त' : ' C') : ''}
                        {kb.isVargottama ? (isHi ? ' वर्गो' : ' Varg') : ''}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </button>
          </div>

          {currentMaha && (
            <div className="mt-3.5 pt-3.5 border-t border-zinc-900/8 dark:border-white/10 text-xs text-zinc-600 dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2">
              <span>{isHi ? 'वर्तमान महादशा' : 'Current Mahadasha'}</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                {trPlanet(currentMaha.lord, language)} · {Math.round(mahaProgress)}%
              </span>
            </div>
          )}

          {sun && atmakaraka && (
            <div className="mt-2 text-xs text-zinc-600 dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2">
              <span>{isHi ? 'सूर्य / आत्मकारक' : 'Sun / Atmakaraka'}</span>
              <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                {trRashi(sun.rashiIndex, language)} · {trPlanet(atmakaraka.planet, language)}
              </span>
            </div>
          )}

          {/* Account-style profile action strip matching gw-account */}
          <div className="mt-auto pt-4 sm:pt-6 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-[11px] bg-zinc-900/[0.06] dark:bg-white/[0.08] grid place-items-center text-zinc-700 dark:text-zinc-200 shrink-0">
              <Orbit className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                {bundle.input.name}
              </div>
              <div className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 truncate">
                {formatDisplayDate(bundle.input.birthDate)} · {bundle.input.placeName}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenBirthDrawer}
              aria-label={isHi ? 'जन्म विवरण संपादित करें' : 'Edit birth details'}
              title={isHi ? 'जन्म विवरण संपादित करें' : 'Edit birth details'}
              className="w-9 h-9 rounded-full bg-zinc-900/[0.06] dark:bg-white/[0.08] hover:bg-zinc-900/[0.12] dark:hover:bg-white/[0.14] grid place-items-center text-zinc-800 dark:text-zinc-200 transition-colors shrink-0 cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Right Visual Card: Strength Curve / SAV / D1 / D9 */}
        <section className="gw-panel gw-reveal p-3.5 sm:p-5 lg:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 sm:mb-4">
            <h2 className="font-sans text-[13.5px] sm:text-[14px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {visualMode === 'shadbala'
                ? isHi ? 'ग्रह षड्बल विश्लेषण' : 'Planetary strength'
                : visualMode === 'sav'
                  ? isHi ? 'सर्वाष्टकवर्ग बिंदु' : 'Sarvashtakavarga'
                  : visualMode === 'd1'
                    ? isHi ? 'लग्न कुंडली (D1)' : 'Lagna chart (D1)'
                    : isHi ? 'नवमांश कुंडली (D9)' : 'Navamsha chart (D9)'}
            </h2>
            <div
              className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-zinc-900/[0.05] dark:bg-white/[0.06]"
              role="group"
              aria-label={isHi ? 'चार्ट दृश्य चुनें' : 'Overview chart mode'}
            >
              {([
                ['shadbala', isHi ? 'षड्बल' : 'Shadbala'],
                ['sav', isHi ? 'SAV' : 'SAV'],
                ['d1', 'D1'],
                ['d9', 'D9'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={visualMode === key}
                  onClick={() => setVisualMode(key)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    visualMode === key
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 font-semibold shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {visualMode === 'shadbala' && (
            <>
              <div className="grid grid-cols-3 gap-2.5 sm:flex sm:flex-wrap sm:gap-8 mb-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-zinc-100 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isHi ? 'औसत बल' : 'Avg Rupas'}</span>
                  </div>
                  <div className="text-[18px] sm:text-[22px] font-medium tracking-tight font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {shadbalaStats.avgRupas.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isHi ? 'सशक्त ग्रह' : 'Strong'}</span>
                  </div>
                  <div className="text-[18px] sm:text-[22px] font-medium tracking-tight font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {shadbalaStats.strongCount}/{shadbalaStats.entries.length}
                  </div>
                </div>
                {shadbalaStats.strongest && (
                  <div className="min-w-0">
                    <div className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {isHi ? 'सर्वोच्च' : 'Strongest'}
                    </div>
                    <div className="text-[18px] sm:text-[22px] font-medium tracking-tight text-zinc-950 dark:text-zinc-50 mt-0.5 truncate">
                      {trPlanet(shadbalaStats.strongest.planet, language)}
                    </div>
                  </div>
                )}
              </div>
              {renderLineChart(
                shadbalaStats.entries.map((e) => trPlanetShort(e.planet, language)),
                shadbalaStats.entries.map((e) => e.totalRupas),
                shadbalaStats.entries.map((e) => e.requiredRupas),
                Math.ceil(shadbalaStats.maxVal + 0.5),
                'R',
                'Shadbala total rupas compared with required rupas across seven planets',
              )}
              <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  {isHi
                    ? 'सतत रेखा: प्राप्त रूप · खंडित रेखा: न्यूनतम आवश्यक रूप'
                    : 'Solid line: obtained Rupas · Dashed line: required threshold'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateModule('strengths')}
                  className="inline-flex items-center gap-1 text-zinc-800 dark:text-zinc-200 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isHi ? 'विस्तार' : 'Details'}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {visualMode === 'sav' && (
            <>
              <div className="grid grid-cols-3 gap-2.5 sm:flex sm:flex-wrap sm:gap-8 mb-3">
                <div>
                  <div className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {isHi ? 'कुल योग' : 'Total'}
                  </div>
                  <div className="text-[18px] sm:text-[22px] font-medium font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {bundle.ashtakavarga.savTotal}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {isHi ? 'उच्चतम' : 'Peak'}
                  </div>
                  <div className="text-[18px] sm:text-[22px] font-medium font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {savStats.maxVal}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {isHi ? 'न्यूनतम' : 'Lowest'}
                  </div>
                  <div className="text-[18px] sm:text-[22px] font-medium font-mono tabular-nums text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {savStats.minVal}
                  </div>
                </div>
              </div>
              {renderLineChart(
                RASHIS.map((r) => (isHi ? r.hi.slice(0, 2) : r.short)),
                savStats.values,
                savStats.values.map(() => savStats.avg),
                Math.max(40, savStats.maxVal + 4),
                'B',
                'Sarvashtakavarga bindus across all twelve zodiac signs',
              )}
              <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  {isHi
                    ? 'सतत रेखा: राशि बिंदु · खंडित रेखा: औसत (28.08)'
                    : 'Solid line: sign bindus · Dashed line: 12-sign mean'}
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateModule('strengths')}
                  className="inline-flex items-center gap-1 text-zinc-800 dark:text-zinc-200 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isHi ? 'अष्टकवर्ग खोलें' : 'Open table'}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </>
          )}

          {(visualMode === 'd1' || visualMode === 'd9') && (
            <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4">
              <div className="gg-data-well p-2.5 sm:p-3 w-full max-w-[340px] sm:max-w-[300px] xl:max-w-[350px] 2xl:max-w-[390px]">
                <KundaliChartSVG
                  title={visualMode === 'd1' ? (isHi ? 'लग्न कुंडली (D1)' : 'Lagna (D1)') : (isHi ? 'नवमांश (D9)' : 'Navamsha (D9)')}
                  style={chartStyle}
                  ascendantSign={visualMode === 'd1' ? ascSignIdx : bundle.divisionals.D9.ascendantSign}
                  planets={visualMode === 'd1' ? d1Tokens : d9Tokens}
                  language={language}
                  size={250}
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2.5 text-xs text-zinc-600 dark:text-zinc-400 self-stretch flex flex-col justify-center">
                <p className="leading-relaxed">
                  {visualMode === 'd1'
                    ? isHi
                      ? 'यह मुख्य राशि चक्र है जो ग्रहों की वास्तविक नाक्षत्र स्थिति और भावों का निर्माण दर्शाता है।'
                      : 'Primary sidereal Rashi chart showing natal house placements, dignities, and planetary aspects.'
                    : isHi
                      ? 'नवमांश कुंडली ग्रहों की आंतरिक शक्ति, धर्म और वैवाहिक स्थिरता का सूक्ष्म दर्पण है।'
                      : 'Divisional D9 chart revealing inner planetary strength, dharma, and relational harmony.'}
                </p>
                <div className="pt-2 border-t border-zinc-900/8 dark:border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>{isHi ? 'अयनांश' : 'Ayanamsa'}</span>
                    <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {bundle.astro.ayanamsaDeg.toFixed(2)}°
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>{isHi ? 'सहेजे गए चार्ट' : 'Saved Charts'}</span>
                    <span className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {savedProfilesCount}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateModule(visualMode === 'd1' ? 'basic' : 'divisionals')}
                  className="inline-flex items-center gap-1.5 text-zinc-900 dark:text-zinc-100 font-medium hover:underline pt-1 cursor-pointer w-fit"
                >
                  <span>{isHi ? 'पूर्ण चार्ट देखें' : 'Open full charts'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Lower Overview Grid (mirrors GlassWorkspace 1.3fr / 1fr) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.32fr_1fr] 2xl:grid-cols-[1.35fr_1fr] gap-3 sm:gap-4 2xl:gap-5 items-stretch">
        {/* Left Card: Active Yogas & Doshas (mirrors gw-transactions) */}
        <section className="gw-panel gw-reveal p-3.5 sm:p-5 lg:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-sans text-[13.5px] sm:text-[14px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {isHi ? 'सक्रिय योग एवं दोष' : 'Key yogas & doshas'}
              <span className="ml-2 text-xs font-mono font-normal text-zinc-500 dark:text-zinc-400">
                {highlightYogas.totalPresent}
              </span>
            </h2>
            <div className="flex items-center gap-2">
              <label className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-900/12 dark:border-white/12 bg-white/60 dark:bg-white/[0.04] text-xs">
                <Search className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                <input
                  type="text"
                  value={yogaFilter}
                  onChange={(e) => setYogaFilter(e.target.value)}
                  placeholder={isHi ? 'खोजें' : 'Filter'}
                  aria-label={isHi ? 'योग खोजें' : 'Filter yogas'}
                  className="w-24 bg-transparent outline-none text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-500"
                />
                {yogaFilter && (
                  <button
                    type="button"
                    onClick={() => setYogaFilter('')}
                    aria-label={isHi ? 'खोज हटाएँ' : 'Clear filter'}
                    className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </label>
              <button
                type="button"
                onClick={() => onNavigateModule('yogas')}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer whitespace-nowrap"
              >
                {isHi ? 'सभी देखें' : 'View all'}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {highlightYogas.list.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {yogaFilter
                ? isHi ? 'कोई मेल खाने वाला योग नहीं मिला।' : 'No matching yogas found.'
                : isHi ? 'इस कुंडली में कोई प्रमुख योग सक्रिय नहीं है।' : 'No active yogas detected in this chart.'}
            </div>
          ) : (
            <div className="divide-y divide-zinc-900/8 dark:divide-white/10">
              {highlightYogas.list.slice(0, 5).map((item) => {
                const isDosha = item.category === 'Dosha';
                const statusLabel = item.cancelled
                  ? isHi ? 'भंग' : 'Cancelled'
                  : item.subStatus === 'Partial'
                    ? isHi ? 'आंशिक' : 'Partial'
                    : isHi ? 'सक्रिय' : 'Present';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateModule('yogas')}
                    className="w-full py-3 first:pt-0 last:pb-0 flex items-center gap-3 text-left hover:bg-zinc-900/[0.03] dark:hover:bg-white/[0.04] rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                  >
                    <span
                      className={`w-9 h-9 rounded-[10px] grid place-items-center shrink-0 ${
                        isDosha && !item.cancelled
                          ? 'bg-red-500/12 text-red-700 dark:text-red-400'
                          : 'bg-zinc-900/[0.06] dark:bg-white/[0.07] text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      {isDosha ? (
                        <Target className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                        {isHi ? item.nameHi || item.name : item.name}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {item.category} · {item.sourceRef}
                      </div>
                    </div>
                    <span
                      className={`hidden sm:inline-flex items-center gap-1 text-xs shrink-0 ${
                        item.cancelled
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : isDosha
                            ? 'text-red-700 dark:text-red-400'
                            : item.subStatus === 'Partial'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {!isDosha && !item.subStatus && (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      )}
                      {statusLabel}
                    </span>
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 shrink-0 font-mono">
                      {item.strength}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Card: Dasha Progress & Strength Trackers (mirrors gw-goals) */}
        <section className="gw-panel gw-reveal p-3.5 sm:p-5 lg:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3.5 sm:mb-5">
            <h2 className="font-sans text-[13.5px] sm:text-[14px] font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              {isHi ? 'दशा एवं प्रमुख बल' : 'Dasha & key pillars'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateModule('dasha')}
              className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer whitespace-nowrap"
            >
              {isHi ? 'दशा देखें' : 'Open dashas'}
            </button>
          </div>

          <div className="space-y-5 flex-1">
            {currentMaha && (
              <div>
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="w-8 h-8 rounded-[9px] bg-zinc-900/[0.06] dark:bg-white/[0.07] grid place-items-center text-zinc-700 dark:text-zinc-200 shrink-0">
                    <Clock3 className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-semibold text-zinc-950 dark:text-zinc-50 flex-1 truncate">
                    {isHi ? `${trPlanet(currentMaha.lord, language)} महादशा` : `${currentMaha.lord} Mahadasha`}
                  </span>
                  <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {Math.round(mahaProgress)}%
                  </span>
                </div>
                <div
                  className="h-1.5 rounded-full bg-zinc-900/10 dark:bg-white/12 mt-2.5 overflow-hidden"
                  role="progressbar"
                  aria-label="Mahadasha elapsed progress"
                  aria-valuenow={Math.round(mahaProgress)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                    style={{ width: `${mahaProgress}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                  <span>{formatDisplayDate(currentMaha.startDate)}</span>
                  <span>{formatDisplayDate(currentMaha.endDate)}</span>
                </div>
              </div>
            )}

            {topPlanets.map((entry) => {
              const pct = Math.min(100, Math.round(entry.ratio * 65));
              return (
                <div key={entry.planet}>
                  <div className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 h-8 rounded-[9px] bg-zinc-900/[0.06] dark:bg-white/[0.07] grid place-items-center text-zinc-700 dark:text-zinc-200 shrink-0">
                      <Gauge className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="font-semibold text-zinc-950 dark:text-zinc-50 flex-1 truncate">
                      {trPlanet(entry.planet, language)}
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {entry.totalRupas.toFixed(2)} R
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full bg-zinc-900/10 dark:bg-white/12 mt-2.5 overflow-hidden"
                    role="progressbar"
                    aria-label={`${entry.planet} strength`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={`h-full rounded-full ${
                        entry.isStrong
                          ? 'bg-emerald-600 dark:bg-emerald-400'
                          : 'bg-zinc-700 dark:bg-zinc-300'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    <span>
                      {isHi ? `न्यूनतम ${entry.requiredRupas.toFixed(1)} R` : `Req ${entry.requiredRupas.toFixed(1)} R`}
                    </span>
                    <span>{(entry.ratio * 100).toFixed(0)}%</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-900/8 dark:border-white/10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigateModule('planets')}
              className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <Star className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHi ? 'ग्रह तालिका' : 'Planets'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('predictions')}
              className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHi ? 'फलादेश' : 'Predictions'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule('print')}
              className="inline-flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isHi ? 'प्रिंट / PDF' : 'Print Dossier'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
