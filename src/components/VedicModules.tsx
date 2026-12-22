import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { formatDisplayDate, formatDMS, formatHoursHMS, formatUtcToLocalTime } from '../engine/astronomy.ts';
import { DIVISIONAL_META, RASHIS, SEVEN_PLANETS } from '../engine/constants.ts';
import type {
  DivisionalCode,
  DoshaRitualRecord,
  KundaliBundle,
  LanguageCode,
  MangalDoshaSchool,
  SevenPlanetId,
  VedicPlanetId,
} from '../engine/types.ts';
import {
  trAspectType,
  trAvastha,
  trAyanamsaName,
  trDignity,
  trDivisionalPurpose,
  trFunctionalNature,
  trNakshatra,
  trPlanet,
  trPlanetShort,
  trRashi,
  trStrength,
  trYogaCategory,
} from '../lib/i18n.ts';
import { DoshaRemedyCard } from './DoshaRemedyCard.tsx';
import { KundaliChartSVG, type ChartPlanetToken } from './KundaliChartSVG.tsx';
import { LiquidButton } from './ui/button.tsx';

interface VedicModuleProps {
  bundle: KundaliBundle;
  language: LanguageCode;
  view: 'basic' | 'planets' | 'divisionals' | 'strengths' | 'yogas';
  onChangeMangalSchool?: (school: MangalDoshaSchool) => void;
  onSaveDoshaRitual?: (doshaId: string, record: DoshaRitualRecord) => Promise<void> | void;
  userEmail?: string | null;
  isProfileSaved?: boolean;
}

export const VedicModules: React.FC<VedicModuleProps> = ({
  bundle,
  language,
  view,
  onChangeMangalSchool,
  onSaveDoshaRitual,
  userEmail,
  isProfileSaved,
}) => {
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);
  const [selectedDiv, setSelectedDiv] = useState<DivisionalCode>('D9');
  const [bavPlanet, setBavPlanet] = useState<SevenPlanetId>('Sun');
  const [strengthSubTab, setStrengthSubTab] = useState<'shadbala' | 'bhavabala' | 'ashtakavarga'>('shadbala');
  const [shadbalaRankSort, setShadbalaRankSort] = useState<'none' | 'asc' | 'desc'>('none');
  const [bhavabalaRankSort, setBhavabalaRankSort] = useState<'none' | 'asc' | 'desc'>('none');
  const [ashtakavargaTotalSort, setAshtakavargaTotalSort] = useState<'none' | 'desc' | 'asc'>('none');
  const [yogaFilter, setYogaFilter] = useState<'all' | 'present' | 'dosha'>('present');

  const isHi = language === 'hi';
  const ascSign = Math.floor(bundle.astro.ascendantSidereal / 30) % 12;
  const moonSign = bundle.vedicPlanets.find((p) => p.id === 'Moon')!.rashiIndex;
  const sunSign = bundle.vedicPlanets.find((p) => p.id === 'Sun')!.rashiIndex;

  const lagnaTokens: ChartPlanetToken[] = bundle.vedicPlanets.map((p) => ({
    id: p.id as VedicPlanetId,
    rashiIndex: p.rashiIndex,
    house: p.houseBhava,
    degree: p.degreeInRashi,
    siderealLongitude: p.siderealLongitude,
    nakshatraIndex: p.nakshatraIndex,
    pada: p.pada,
    dignity: p.dignity,
    isRetrograde: p.isRetrograde,
    isCombust: p.isCombust,
  }));

  const divTokens = (code: DivisionalCode): ChartPlanetToken[] => {
    const chart = bundle.divisionals[code];
    return (Object.keys(chart.planets) as VedicPlanetId[]).map((id) => {
      const natal = bundle.vedicPlanets.find((p) => p.id === id);
      return {
        id,
        rashiIndex: chart.planets[id].rashiIndex,
        degree: chart.planets[id].degree,
        nakshatraIndex: natal?.nakshatraIndex,
        pada: natal?.pada,
        isRetrograde: chart.planets[id].isRetrograde,
        isCombust: natal?.isCombust,
      };
    });
  };

  if (view === 'basic') {
    const { astro, input, btrHelper } = bundle;
    const housePlanets = selectedHouse
      ? bundle.vedicPlanets.filter((p) => p.houseWholeSign === selectedHouse)
      : [];

    return (
      <div className="space-y-4 sm:space-y-6">
        {/* Birth & Ephemeris Summary Strip */}
        <section className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
            <div>
              <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
                {input.name}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1 font-mono tabular-nums">
                {formatDisplayDate(input.birthDate)} · {input.birthTime} · {input.placeName} ({input.latitude.toFixed(4)}°, {input.longitude.toFixed(4)}°)
              </p>
            </div>
            <div className="text-right text-xs text-zinc-600 dark:text-zinc-400 font-mono tabular-nums">
              <div>
                {isHi ? 'अयनांश' : 'Ayanamsa'}: {trAyanamsaName(astro.ayanamsaName, language)} ({formatDMS(astro.ayanamsaDeg)})
              </div>
              <div>
                {isHi ? 'लग्न' : 'Lagna'}: {trRashi(ascSign, language)} {formatDMS(astro.ascendantSidereal % 30)} · {isHi ? 'दशम मध्य' : 'MC'}: {formatDMS(astro.mcSidereal, true)}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 pt-4 border-t border-zinc-900/10 dark:border-white/10 text-xs">
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'जूलियन दिवस (UT)' : 'Julian Day (UT / TT)'}</dt>
              <dd className="font-mono tabular-nums font-medium mt-0.5 text-zinc-900 dark:text-zinc-100">{astro.julianDayUT.toFixed(5)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'UTC / समय अंतर' : 'UTC / Offset'}</dt>
              <dd className="font-mono tabular-nums font-medium mt-0.5 text-zinc-900 dark:text-zinc-100">
                {astro.utcIso.slice(11, 19)} · {astro.localOffsetMinutes >= 0 ? '+' : ''}{(astro.localOffsetMinutes / 60).toFixed(2)}h
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'स्थानीय मध्य / नाक्षत्र समय' : 'LMT / LAST'}</dt>
              <dd className="font-mono tabular-nums font-medium mt-0.5 text-zinc-900 dark:text-zinc-100">
                {astro.lmtTimeStr} / {formatHoursHMS(astro.lastHours)}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'क्रांति / अयन दोलन' : 'Obliquity / Nutation'}</dt>
              <dd className="font-mono tabular-nums font-medium mt-0.5 text-zinc-900 dark:text-zinc-100">
                {astro.obliquityTrueDeg.toFixed(4)}° / {astro.nutationLongitudeArcsec.toFixed(2)}"
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'सूर्योदय / सूर्यास्त' : 'Sunrise / Sunset'}</dt>
              <dd className="font-mono tabular-nums font-medium mt-0.5 text-zinc-900 dark:text-zinc-100">
                {formatUtcToLocalTime(astro.sunriseUtc ? new Date(astro.sunriseUtc) : null, input.timezone, input.utcOffsetMinutes) ?? '—'} / {formatUtcToLocalTime(astro.sunsetUtc ? new Date(astro.sunsetUtc) : null, input.timezone, input.utcOffsetMinutes) ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'विंशोत्तरी दशा शेष' : 'Vimshottari Balance'}</dt>
              <dd className="font-mono tabular-nums font-medium mt-0.5 text-zinc-900 dark:text-zinc-100">
                {trPlanet(bundle.dashas.vimshottariBalance.lord, language)} {bundle.dashas.vimshottariBalance.years}{isHi ? 'व' : 'y'} {bundle.dashas.vimshottariBalance.months}{isHi ? 'मा' : 'm'} {bundle.dashas.vimshottariBalance.days}{isHi ? 'दि' : 'd'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Primary Quad Chart Grid */}
        <section className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6 2xl:gap-7">
            <KundaliChartSVG
              title={isHi ? 'लग्न कुंडली (D1)' : 'Lagna Chart (D1)'}
              subtitle={trRashi(ascSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={ascSign}
              planets={lagnaTokens}
              language={language}
              selectedHouse={selectedHouse}
              onSelectHouse={(h) => setSelectedHouse(selectedHouse === h ? null : h)}
            />
            <KundaliChartSVG
              title={isHi ? 'नवांश कुंडली (D9)' : 'Navamsha (D9)'}
              subtitle={trRashi(bundle.divisionals.D9.ascendantSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={bundle.divisionals.D9.ascendantSign}
              planets={divTokens('D9')}
              language={language}
            />
            <KundaliChartSVG
              title={isHi ? 'चंद्र कुंडली' : 'Chandra Kundali'}
              subtitle={trRashi(moonSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={moonSign}
              planets={lagnaTokens}
              language={language}
            />
            <KundaliChartSVG
              title={isHi ? 'भाव चलित' : 'Bhava Chalit'}
              subtitle={bundle.settings.houseSystem}
              style={bundle.settings.chartStyle}
              ascendantSign={ascSign}
              planets={lagnaTokens}
              language={language}
              useHouseOverride
            />
          </div>

          {selectedHouse !== null && (
            <div className="mt-5 p-4 rounded-2xl gg-glass-card flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <span className="font-semibold text-zinc-950 dark:text-white">
                  {isHi ? `भाव ${selectedHouse} विवरण` : `House ${selectedHouse} Inspector`}
                </span>
                <span className="mx-2 text-zinc-400 dark:text-zinc-500">·</span>
                <span>
                  {isHi ? 'राशि' : 'Sign'}: {trRashi((ascSign + selectedHouse - 1) % 12, language)} ({isHi ? 'स्वामी' : 'Lord'} {trPlanet(RASHIS[(ascSign + selectedHouse - 1) % 12].lord, language)})
                </span>
                <span className="mx-2 text-zinc-400 dark:text-zinc-500">·</span>
                <span className="font-mono tabular-nums">
                  {isHi ? 'भाव संधि' : 'Cusp'}: {formatDMS(bundle.cusps[selectedHouse - 1].siderealCusp, true)} · {isHi ? 'उपस्वामी' : 'Sub Lord'}: {trPlanet(bundle.cusps[selectedHouse - 1].subLord, language)}
                </span>
                <span className="mx-2 text-zinc-400 dark:text-zinc-500">·</span>
                <span>
                  {isHi ? 'स्थित ग्रह' : 'Occupants'}: {housePlanets.length > 0 ? housePlanets.map((p) => trPlanet(p.id, language)).join(', ') : (isHi ? 'रिक्त' : 'Empty')}
                </span>
              </div>
              <LiquidButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedHouse(null)}
              >
                {isHi ? 'चयन हटाएँ' : 'Clear Selection'}
              </LiquidButton>
            </div>
          )}
        </section>

        {/* Surya Kundali + Birth Time Rectification Helper */}
        <section className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 grid grid-cols-1 lg:grid-cols-3 2xl:grid-cols-[minmax(0,1.05fr)_minmax(0,2fr)] gap-4 sm:gap-6">
          <div>
            <KundaliChartSVG
              title={isHi ? 'सूर्य कुंडली' : 'Surya Kundali'}
              subtitle={trRashi(sunSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={sunSign}
              planets={lagnaTokens}
              language={language}
            />
          </div>
          <div className="lg:col-span-2 flex flex-col justify-between p-3.5 sm:p-5 rounded-[14px] sm:rounded-[16px] gg-glass-card">
            <div>
              <h3 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                {isHi ? 'जन्म समय शुद्धि बिंदु (बृहत् पाराशर अध्याय 3)' : 'Birth Time Rectification (BPHS Ch. 3 Verification Points)'}
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                {isHi
                  ? 'प्राणपद, कुंड और गुलिक संदिग्ध जन्म समय की गणितीय जांच के शास्त्रीय आधार हैं।'
                  : 'Pranapada, Kunda, and Gulika provide mathematical sanity checks when refining uncertain birth times.'}
              </p>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 text-xs">
                <div className="p-3.5 rounded-[14px] gg-data-well">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'प्राणपद लग्न' : 'Pranapada Lagna'}</dt>
                  <dd className="font-mono tabular-nums text-sm font-semibold mt-1 text-zinc-900 dark:text-zinc-100">
                    {trRashi(btrHelper.pranapadaSign, language)} {formatDMS(btrHelper.pranapadaDeg)}
                  </dd>
                </div>
                <div className="p-3.5 rounded-[14px] gg-data-well">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'कुंड (लग्न × 81)' : 'Kunda (Asc × 81)'}</dt>
                  <dd className="font-mono tabular-nums text-sm font-semibold mt-1 text-zinc-900 dark:text-zinc-100">
                    {trRashi(btrHelper.kundaSign, language)} {formatDMS(btrHelper.kundaDeg)}
                  </dd>
                </div>
                <div className="p-3.5 rounded-[14px] gg-data-well">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'गुलिक (मांदी)' : 'Gulika (Mandi)'}</dt>
                  <dd className="font-mono tabular-nums text-sm font-semibold mt-1 text-zinc-900 dark:text-zinc-100">
                    {trRashi(btrHelper.gulikaSign, language)} {formatDMS(btrHelper.gulikaDeg)}
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-zinc-800 dark:text-zinc-200 mt-4 leading-relaxed">
                {isHi
                  ? `प्राणपद (${trRashi(btrHelper.pranapadaSign, language)}) एवं कुंड (${trRashi(btrHelper.kundaSign, language)}) की गणना जन्म समय के शास्त्रीय सत्यापन हेतु प्रस्तुत है।`
                  : btrHelper.rectificationHint}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-zinc-900/10 dark:border-white/10 text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap gap-x-4 gap-y-1 font-mono tabular-nums">
              <span>{isHi ? 'चंद्रोदय' : 'Moonrise'}: {formatUtcToLocalTime(astro.moonriseUtc ? new Date(astro.moonriseUtc) : null, input.timezone, input.utcOffsetMinutes) ?? '—'}</span>
              <span>{isHi ? 'चंद्रास्त' : 'Moonset'}: {formatUtcToLocalTime(astro.moonsetUtc ? new Date(astro.moonsetUtc) : null, input.timezone, input.utcOffsetMinutes) ?? '—'}</span>
              <span>{isHi ? 'दिनमान' : 'Day Duration'}: {astro.dayDurationHours ? `${astro.dayDurationHours.toFixed(2)}h` : '—'}</span>
              <span>Delta-T: {astro.deltaTSeconds.toFixed(2)}s</span>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (view === 'planets') {
    return (
      <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        <div>
          <h2 className="font-serif text-lg sm:text-xl lg:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi ? 'ग्रह स्पष्ट, नक्षत्र, उपस्वामी एवं अवस्थाएँ' : 'Planetary Longitudes, Nakshatra, Sub-Lords & Avasthas'}
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            {isHi
              ? `पूर्ण खगोलीय शुद्धता · ${trAyanamsaName(bundle.astro.ayanamsaName, language)} (${formatDMS(bundle.astro.ayanamsaDeg)}) · ${bundle.settings.nodeMode === 'true' ? 'स्पष्ट राहु-केतु' : 'मध्यम राहु-केतु'}`
              : `Full internal double precision rounded at display · ${bundle.astro.ayanamsaName} (${formatDMS(bundle.astro.ayanamsaDeg)}) · ${bundle.settings.nodeMode === 'true' ? 'True Nodes' : 'Mean Nodes'}`}
          </p>
        </div>

        <div className="gg-data-well rounded-[14px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{isHi ? 'ग्रह' : 'Planet'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isHi ? 'राशि' : 'Sign (Rashi)'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isHi ? 'राशि अंश' : 'Deg in Sign'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isHi ? 'गति °/दिन' : 'Speed °/d'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isHi ? 'नक्षत्र / चरण' : 'Nakshatra / Pada'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isHi ? 'नक्षत्र / उप / उप-उप' : 'Star / Sub / SS'}</th>
                  <th className="py-2.5 px-3 font-semibold text-center">{isHi ? 'राशि / भाव' : 'Rashi H / Bhava'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isHi ? 'स्थिति एवं फलप्रदता' : 'Dignity & Status'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isHi ? 'अवस्था' : 'Avastha'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                <tr className="bg-zinc-50/80 dark:bg-white/[0.025]">
                  <td className="py-2.5 px-3 font-semibold text-zinc-950 dark:text-white">{isHi ? 'लग्न' : 'Ascendant'}</td>
                  <td className="py-2.5 px-3">{trRashi(ascSign, language)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatDMS(bundle.astro.ascendantSidereal % 30)}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">—</td>
                  <td className="py-2.5 px-3">{trPlanet(bundle.cusps[0].starLord, language)} {isHi ? 'नक्षत्र' : 'star'}</td>
                  <td className="py-2.5 px-3 font-mono">
                    {trPlanetShort(bundle.cusps[0].starLord, language)} / {trPlanetShort(bundle.cusps[0].subLord, language)} / {trPlanetShort(bundle.cusps[0].subSubLord, language)}
                  </td>
                  <td className="py-2.5 px-3 text-center font-mono">1 / 1</td>
                  <td className="py-2.5 px-3 text-zinc-500 dark:text-zinc-400">{isHi ? 'लग्न संधि' : 'Lagna Cusp'}</td>
                  <td className="py-2.5 px-3">—</td>
                </tr>
                {bundle.planets.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-100/70 dark:hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                      {trPlanet(p.id, language)}
                      {p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu' && (
                        <span className="ml-1.5 font-mono text-xs text-amber-700 dark:text-amber-400">
                          {isHi ? '[व]' : '[R]'}
                        </span>
                      )}
                      {p.isCombust && (
                        <span className="ml-1 font-mono text-xs text-red-700 dark:text-red-400">
                          {isHi ? '[अ]' : '[C]'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{trRashi(p.rashiIndex, language)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">{formatDMS(p.degreeInRashi)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.speedDegPerDay.toFixed(3)}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {trNakshatra(p.nakshatraIndex, language)} · {isHi ? `च.${p.pada}` : `P${p.pada}`}
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      {trPlanetShort(p.nakshatraLord, language)} / {trPlanetShort(p.subLord, language)} / {trPlanetShort(p.subSubLord, language)}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">{p.houseWholeSign} / {p.houseBhava}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={
                        p.dignity === 'Exalted' || p.dignity === 'Own Sign' || p.dignity === 'Moolatrikona'
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : p.dignity === 'Debilitated' || p.dignity === 'Great Enemy'
                          ? 'text-red-700 dark:text-red-400 font-medium'
                          : ''
                      }>
                        {trDignity(p.dignity, language)}
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400"> · {trFunctionalNature(p.functionalNature, language)}</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                      {trAvastha(p.baladiAvastha, language)} / {trAvastha(p.jagradadiAvastha, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 5-Fold Panchadha Maitri & Full Aspects */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div>
            <h3 className="font-serif text-xl font-semibold mb-3 text-zinc-950 dark:text-zinc-50">
              {isHi ? 'पंचधा मैत्री चक्र (संयुक्त ग्रह संबंध)' : 'Five-Fold Compound Friendship (Panchadha Maitri)'}
            </h3>
            <div className="gg-data-well rounded-[14px] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse">
                  <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-2 px-2 text-left">{isHi ? 'ग्रह' : 'Planet'}</th>
                      {SEVEN_PLANETS.map((q) => (
                        <th key={q} className="py-2 px-2 font-mono">{trPlanetShort(q, language)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                    {bundle.friendships.map((row) => (
                      <tr key={row.planet}>
                        <td className="py-2 px-2 text-left font-medium">{trPlanet(row.planet, language)}</td>
                        {SEVEN_PLANETS.map((q) => {
                          const rel = row.compound[q];
                          const shortEn = rel === 'Great Friend' ? 'GF' : rel === 'Friend' ? 'Fr' : rel === 'Neutral' ? 'Nu' : rel === 'Enemy' ? 'En' : 'GE';
                          const shortHi = rel === 'Great Friend' ? 'अमि' : rel === 'Friend' ? 'मि' : rel === 'Neutral' ? 'सम' : rel === 'Enemy' ? 'श' : 'अश';
                          return (
                            <td
                              key={q}
                              title={`${trPlanet(row.planet, language)} → ${trPlanet(q, language)}: ${trDignity(rel, language)}`}
                              className={`py-2 px-2 font-mono ${
                                row.planet === q
                                  ? 'text-zinc-400 dark:text-zinc-500'
                                  : shortEn === 'GF' || shortEn === 'Fr'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : shortEn === 'GE' || shortEn === 'En'
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {row.planet === q ? '—' : isHi ? shortHi : shortEn}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-serif text-xl font-semibold mb-3 text-zinc-950 dark:text-zinc-50">
              {isHi ? 'पूर्ण एवं विशेष पाराशरी ग्रह दृष्टि' : 'Full & Special Parashari Aspects (Graha Drishti)'}
            </h3>
            <div className="gg-data-well rounded-[14px] overflow-hidden">
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-zinc-100 dark:bg-[#1C1F24] sticky top-0 border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-2 px-3">{isHi ? 'दृष्टि ग्रह' : 'From Planet'}</th>
                      <th className="py-2 px-3">{isHi ? 'दृष्ट ग्रह' : 'Aspects Planet'}</th>
                      <th className="py-2 px-3 font-mono">{isHi ? 'भाव दृष्टि' : 'House Aspect'}</th>
                      <th className="py-2 px-3">{isHi ? 'प्रकार / बल' : 'Type / Strength'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                    {bundle.aspects
                      .filter((a) => a.strength === 100)
                      .map((a, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium">{trPlanet(a.from, language)}</td>
                          <td className="py-2 px-3">{trPlanet(a.to, language)}</td>
                          <td className="py-2 px-3 font-mono tabular-nums">{isHi ? `${a.houseDiff}वीं` : `${a.houseDiff}th`}</td>
                          <td className="py-2 px-3 text-zinc-500 dark:text-zinc-400">
                            {trAspectType(a.type, language)} ({a.strength}%)
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'divisionals') {
    const codes = Object.keys(DIVISIONAL_META) as DivisionalCode[];
    const activeChart = bundle.divisionals[selectedDiv];

    return (
      <div className="space-y-4 sm:space-y-6">
        <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3 sm:gap-4">
            <div>
              <h2 className="font-serif text-lg sm:text-xl lg:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
                {isHi ? 'षोडशवर्ग — सभी 16 वर्ग कुंडलियाँ (D1–D60)' : 'Shodashvarga — All 16 Divisional Charts (D1–D60)'}
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                {isHi
                  ? 'बृहत् पाराशर होरा शास्त्र अध्याय 6 के अनुसार शुद्ध वर्ग कुंडलियाँ।'
                  : `Parashari BPHS Chapter 6 harmonic divisions rendered in ${bundle.settings.chartStyle} Indian style.`}
              </p>
            </div>
          </div>

          {/* Focused Selected Divisional Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-3 2xl:grid-cols-[minmax(0,1.05fr)_minmax(0,2fr)] gap-4 sm:gap-6 pt-4 sm:pt-5 border-t border-zinc-900/10 dark:border-white/10">
            <div>
              <KundaliChartSVG
                title={`${activeChart.code} — ${isHi ? activeChart.hindiName : activeChart.name}`}
                subtitle={trRashi(activeChart.ascendantSign, language)}
                style={bundle.settings.chartStyle}
                ascendantSign={activeChart.ascendantSign}
                planets={divTokens(selectedDiv)}
                language={language}
              />
            </div>
            <div className="lg:col-span-2 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {codes.map((c) => (
                    <LiquidButton
                      key={c}
                      type="button"
                      size="sm"
                      active={selectedDiv === c}
                      variant={selectedDiv === c ? 'primary' : 'default'}
                      aria-pressed={selectedDiv === c}
                      onClick={() => setSelectedDiv(c)}
                      className="min-h-[32px] px-2.5 py-1 font-mono"
                    >
                      {c}
                    </LiquidButton>
                  ))}
                </div>
                <h3 className="font-serif text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                  {activeChart.code}: {isHi ? `${activeChart.hindiName} (${activeChart.name})` : `${activeChart.name} (${activeChart.hindiName})`}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 mb-4">
                  {trDivisionalPurpose(activeChart.code, activeChart.purpose, language)}
                </p>
                <div className="gg-data-well rounded-[14px] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                        <tr>
                          <th className="py-2 px-3">{isHi ? 'ग्रह' : 'Planet'}</th>
                          <th className="py-2 px-3">{isHi ? 'D1 राशि' : 'D1 Sign'}</th>
                          <th className="py-2 px-3">{isHi ? `${activeChart.code} राशि` : `${activeChart.code} Sign`}</th>
                          <th className="py-2 px-3 font-mono">{isHi ? 'भाव' : 'House'}</th>
                          <th className="py-2 px-3">{isHi ? 'वर्गोत्तम' : 'Vargottama'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                        {(Object.keys(activeChart.planets) as VedicPlanetId[]).map((pid) => {
                          const d1Sign = bundle.divisionals.D1.planets[pid].rashiIndex;
                          const dn = activeChart.planets[pid];
                          const isVargottama = d1Sign === dn.rashiIndex && activeChart.code !== 'D1';
                          return (
                            <tr key={pid}>
                              <td className="py-1.5 px-3 font-medium">{trPlanet(pid, language)}</td>
                              <td className="py-1.5 px-3 text-zinc-500 dark:text-zinc-400">{trRashi(d1Sign, language)}</td>
                              <td className="py-1.5 px-3 font-medium">{trRashi(dn.rashiIndex, language)}</td>
                              <td className="py-1.5 px-3 font-mono tabular-nums">{dn.house}</td>
                              <td className="py-1.5 px-3 text-emerald-700 dark:text-emerald-400 font-medium">
                                {isVargottama ? (isHi ? 'वर्गोत्तम' : 'Vargottama') : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full 16-Chart Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 2xl:gap-6">
          {codes.map((code) => {
            const c = bundle.divisionals[code];
            return (
              <div
                key={code}
                onClick={() => setSelectedDiv(code)}
                className={`p-3 sm:p-3.5 rounded-[14px] sm:rounded-[18px] cursor-pointer transition-all print-break-inside-avoid ${
                  selectedDiv === code
                    ? 'gg-glass-panel ring-1 ring-zinc-900/25 dark:ring-white/30'
                    : 'gg-glass-card hover:border-zinc-900/20 dark:hover:border-white/20'
                }`}
              >
                <KundaliChartSVG
                  title={`${c.code} · ${isHi ? c.hindiName : c.name}`}
                  subtitle={isHi ? RASHIS[c.ascendantSign].hi : RASHIS[c.ascendantSign].short}
                  style={bundle.settings.chartStyle}
                  ascendantSign={c.ascendantSign}
                  planets={divTokens(code)}
                  language={language}
                  size={250}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (view === 'strengths') {
    const subLabels: Record<'shadbala' | 'bhavabala' | 'ashtakavarga', string> = isHi
      ? { shadbala: 'षड्बल', bhavabala: 'भावबल', ashtakavarga: 'अष्टकवर्ग' }
      : { shadbala: 'Shadbala', bhavabala: 'Bhavabala', ashtakavarga: 'Ashtakavarga' };

    const toggleShadbalaSort = () =>
      setShadbalaRankSort((prev) => (prev === 'none' ? 'asc' : prev === 'asc' ? 'desc' : 'none'));
    const toggleBhavabalaSort = () =>
      setBhavabalaRankSort((prev) => (prev === 'none' ? 'asc' : prev === 'asc' ? 'desc' : 'none'));
    const toggleAshtakavargaSort = () =>
      setAshtakavargaTotalSort((prev) => (prev === 'none' ? 'desc' : prev === 'desc' ? 'asc' : 'none'));

    const sortedShadbala =
      shadbalaRankSort === 'none'
        ? bundle.shadbala
        : [...bundle.shadbala].sort((a, b) =>
            shadbalaRankSort === 'asc' ? a.rank - b.rank : b.rank - a.rank,
          );

    const sortedBhavabala =
      bhavabalaRankSort === 'none'
        ? bundle.bhavabala
        : [...bundle.bhavabala].sort((a, b) =>
            bhavabalaRankSort === 'asc' ? a.rank - b.rank : b.rank - a.rank,
          );

    const sortedBavPlanets = SEVEN_PLANETS.map((planet) => {
      const row = bundle.ashtakavarga.bhinnashtakavarga[planet];
      return { planet, row, total: row.reduce((a, b) => a + b, 0) };
    });
    if (ashtakavargaTotalSort !== 'none') {
      sortedBavPlanets.sort((a, b) =>
        ashtakavargaTotalSort === 'desc' ? b.total - a.total : a.total - b.total,
      );
    }

    const renderSortIcon = (dir: 'none' | 'asc' | 'desc') => {
      if (dir === 'asc') return <ArrowUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      if (dir === 'desc') return <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-60 shrink-0" aria-hidden="true" />;
    };

    const sortAriaValue = (dir: 'none' | 'asc' | 'desc'): 'none' | 'ascending' | 'descending' =>
      dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none';

    return (
      <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-serif text-lg sm:text-xl lg:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'षड्बल, भावबल एवं अष्टकवर्ग' : 'Shadbala, Bhavabala & Ashtakavarga'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
              {isHi
                ? 'बृहत् पाराशर (अध्याय 27 व 66–72) आधारित षड्बल एवं 337-बिंदु सर्वाष्टकवर्ग चक्र।'
                : 'Six-fold planetary strength (BPHS Ch. 27) and 337-bindu Sarvashtakavarga matrix (BPHS Ch. 66–72).'}
            </p>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10">
            {(['shadbala', 'bhavabala', 'ashtakavarga'] as const).map((t) => (
              <LiquidButton
                key={t}
                type="button"
                size="sm"
                active={strengthSubTab === t}
                variant={strengthSubTab === t ? 'primary' : 'ghost'}
                aria-pressed={strengthSubTab === t}
                onClick={() => setStrengthSubTab(t)}
              >
                {subLabels[t]}
              </LiquidButton>
            ))}
          </div>
        </div>

        {strengthSubTab === 'shadbala' && (
          <div className="gg-data-well rounded-[14px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse font-mono tabular-nums">
                <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 font-sans text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th className="py-2.5 px-3 text-left">{isHi ? 'ग्रह' : 'Planet'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'स्थान' : 'Sthana'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'दिग्बल' : 'Dig'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'कालबल' : 'Kala'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'चेष्टा' : 'Cheshta'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'नैसर्गिक' : 'Naisargika'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'दृग्बल' : 'Drik'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'कुल (षष्ट्यांश)' : 'Total (Virupa)'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'रूप / आवश्यक' : 'Rupas / Req'}</th>
                    <th className="py-2.5 px-3" aria-sort={sortAriaValue(shadbalaRankSort)}>
                      <button
                        type="button"
                        onClick={toggleShadbalaSort}
                        className={`ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 -my-0.5 -mr-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          shadbalaRankSort !== 'none'
                            ? 'bg-zinc-900/10 dark:bg-white/15 text-zinc-950 dark:text-white font-semibold'
                            : 'hover:bg-zinc-900/6 dark:hover:bg-white/10'
                        }`}
                        title={isHi ? 'क्रम से छाँटें' : 'Sort by Rank'}
                      >
                        <span>{isHi ? 'अनुपात / क्रम' : 'Ratio / Rank'}</span>
                        {renderSortIcon(shadbalaRankSort)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                  {sortedShadbala.map((s) => (
                    <tr key={s.planet} className="hover:bg-zinc-100/70 dark:hover:bg-white/[0.03]">
                      <td className="py-2.5 px-3 text-left font-sans font-semibold">{trPlanet(s.planet, language)}</td>
                      <td className="py-2.5 px-3">{s.sthanaBala.toFixed(1)}</td>
                      <td className="py-2.5 px-3">{s.digBala.toFixed(1)}</td>
                      <td className="py-2.5 px-3">{s.kalaBala.toFixed(1)}</td>
                      <td className="py-2.5 px-3">{s.cheshtaBala.toFixed(1)}</td>
                      <td className="py-2.5 px-3">{s.naisargikaBala.toFixed(1)}</td>
                      <td className="py-2.5 px-3">{s.drikBala.toFixed(1)}</td>
                      <td className="py-2.5 px-3 font-semibold">{s.totalShashtiamsas.toFixed(1)}</td>
                      <td className="py-2.5 px-3">{s.totalRupas.toFixed(2)} / {s.requiredRupas.toFixed(1)}</td>
                      <td className={`py-2.5 px-3 font-semibold ${s.isStrong ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                        {s.ratio.toFixed(2)}× · #{s.rank}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {strengthSubTab === 'bhavabala' && (
          <div className="gg-data-well rounded-[14px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse font-mono tabular-nums">
                <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 font-sans text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th className="py-2.5 px-3 text-left">{isHi ? 'भाव' : 'House'}</th>
                    <th className="py-2.5 px-3 text-left">{isHi ? 'राशि / स्वामी' : 'Sign / Lord'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'भावाधिपति' : 'Bhavadhipati'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'भाव दिग्बल' : 'Bhava Digbala'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'भाव दृष्टि' : 'Bhava Drishti'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'कुल विरूप' : 'Total Virupas'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'कुल रूप' : 'Total Rupas'}</th>
                    <th className="py-2.5 px-3" aria-sort={sortAriaValue(bhavabalaRankSort)}>
                      <button
                        type="button"
                        onClick={toggleBhavabalaSort}
                        className={`ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 -my-0.5 -mr-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          bhavabalaRankSort !== 'none'
                            ? 'bg-zinc-900/10 dark:bg-white/15 text-zinc-950 dark:text-white font-semibold'
                            : 'hover:bg-zinc-900/6 dark:hover:bg-white/10'
                        }`}
                        title={isHi ? 'क्रम से छाँटें' : 'Sort by Rank'}
                      >
                        <span>{isHi ? 'क्रम' : 'Rank'}</span>
                        {renderSortIcon(bhavabalaRankSort)}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                  {sortedBhavabala.map((b) => (
                    <tr key={b.house} className="hover:bg-zinc-100/70 dark:hover:bg-white/[0.03]">
                      <td className="py-2 px-3 text-left font-sans font-semibold">
                        {isHi ? `भाव ${b.house}` : `House ${b.house}`}
                      </td>
                      <td className="py-2 px-3 text-left font-sans">
                        {trRashi(b.sign, language)} ({trPlanet(b.lord, language)})
                      </td>
                      <td className="py-2 px-3">{b.bhavadhipatiBala.toFixed(1)}</td>
                      <td className="py-2 px-3">{b.bhavaDigBala.toFixed(1)}</td>
                      <td className="py-2 px-3">{b.bhavaDrishtiBala.toFixed(1)}</td>
                      <td className="py-2 px-3 font-semibold">{b.totalVirupas.toFixed(1)}</td>
                      <td className="py-2 px-3">{b.totalRupas.toFixed(2)}</td>
                      <td className="py-2 px-3 font-semibold">#{b.rank}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {strengthSubTab === 'ashtakavarga' && (
          <div className="space-y-5">
            <div className="gg-data-well rounded-[14px] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse font-mono tabular-nums">
                  <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-2.5 px-3 text-left font-sans">{isHi ? 'ग्रह / भिन्नाष्टक' : 'Planet / BAV'}</th>
                      {RASHIS.map((r) => <th key={r.index} className="py-2.5 px-2">{isHi ? r.hi : r.short}</th>)}
                      <th className="py-2.5 px-3 font-sans" aria-sort={sortAriaValue(ashtakavargaTotalSort)}>
                        <button
                          type="button"
                          onClick={toggleAshtakavargaSort}
                          className={`mx-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 -my-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                            ashtakavargaTotalSort !== 'none'
                              ? 'bg-zinc-900/10 dark:bg-white/15 text-zinc-950 dark:text-white font-semibold'
                              : 'hover:bg-zinc-900/6 dark:hover:bg-white/10'
                          }`}
                          title={isHi ? 'योग से छाँटें' : 'Sort by Total'}
                        >
                          <span>{isHi ? 'योग' : 'Total'}</span>
                          {renderSortIcon(ashtakavargaTotalSort)}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                    {sortedBavPlanets.map(({ planet: p, row, total }) => (
                      <tr key={p} onClick={() => setBavPlanet(p)} className={`cursor-pointer transition-colors ${bavPlanet === p ? 'bg-zinc-900/[0.06] dark:bg-white/[0.08]' : 'hover:bg-zinc-100/70 dark:hover:bg-white/[0.03]'}`}>
                        <td className="py-2 px-3 text-left font-sans font-medium">{trPlanet(p, language)}</td>
                        {row.map((val, idx) => (
                          <td key={idx} className={`py-2 px-2 ${val >= 5 ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : val <= 2 ? 'text-red-700 dark:text-red-400' : ''}`}>
                            {val}
                          </td>
                        ))}
                        <td className="py-2 px-3 font-semibold">{total}</td>
                      </tr>
                    ))}
                    <tr className="bg-zinc-100/90 dark:bg-white/[0.05] font-semibold">
                      <td className="py-2.5 px-3 text-left font-sans text-zinc-950 dark:text-white">
                        {isHi ? 'सर्वाष्टकवर्ग (SAV)' : 'Sarvashtakavarga (SAV)'}
                      </td>
                      {bundle.ashtakavarga.sarvashtakavarga.map((v, idx) => (
                        <td key={idx} className={`py-2.5 px-2 ${v >= 30 ? 'text-emerald-700 dark:text-emerald-400' : v < 25 ? 'text-red-700 dark:text-red-400' : ''}`}>
                          {v}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-zinc-950 dark:text-white">{bundle.ashtakavarga.savTotal}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="p-4 rounded-[16px] gg-glass-card">
              <h3 className="font-serif text-lg font-semibold mb-2 text-zinc-950 dark:text-zinc-50">
                {isHi
                  ? `${trPlanet(bavPlanet, language)} के लिए त्रिकोण एवं एकाधिपत्य शोधन (किसी ग्रह पंक्ति पर क्लिक करें)`
                  : `Shodhana Reductions for ${bavPlanet} (Click any planet row above)`}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono tabular-nums">
                <div>
                  <div className="font-sans font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isHi ? 'त्रिकोण शोधन' : 'Trikona Shodhana'}
                  </div>
                  <div className="flex flex-wrap gap-2 text-zinc-900 dark:text-zinc-100">
                    {bundle.ashtakavarga.trikonaShodhana[bavPlanet].map((v, idx) => (
                      <span key={idx}>{isHi ? RASHIS[idx].hi : RASHIS[idx].short}:{v}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-sans font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {isHi ? 'एकाधिपत्य शोधन' : 'Ekadhipatya Shodhana'}
                  </div>
                  <div className="flex flex-wrap gap-2 text-zinc-900 dark:text-zinc-100">
                    {bundle.ashtakavarga.ekadhipatyaShodhana[bavPlanet].map((v, idx) => (
                      <span key={idx}>{isHi ? RASHIS[idx].hi : RASHIS[idx].short}:{v}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Yogas & Doshas view
  const activeMangalSchool: MangalDoshaSchool = bundle.settings.mangalDoshaSchool ?? 'north';
  const filteredYogas = bundle.yogas.filter((y) => {
    if (yogaFilter === 'present') return y.present;
    if (yogaFilter === 'dosha') return y.category === 'Dosha';
    return true;
  });

  return (
    <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-serif text-lg sm:text-xl lg:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi ? 'शास्त्रीय योग, दोष भंग एवं स्थायी शांति उपाय' : 'Classical Yogas, Doshas & Shastric Remedies'}
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            {isHi
              ? 'सटीक निरयण अंश, केवल लग्न मंगल नियम, पूर्ण भंग परीक्षण एवं प्रत्येक सक्रिय दोष हेतु प्रामाणिक वैदिक उपाय।'
              : 'Calibrated using exact sidereal degrees, strict Lagna Mangal rules, Bhanga audits, and permanent Shastric remedies for every active Dosha.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {onChangeMangalSchool && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                {isHi ? 'मंगल परंपरा:' : 'Mangal Houses:'}
              </span>
              <div
                role="group"
                aria-label="Mangal Dosha house convention"
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10"
              >
                {([
                  ['north', isHi ? 'उत्तर · 1,4,7,8,12' : 'North · 1,4,7,8,12'],
                  ['south', isHi ? 'दक्षिण · 1,2,4,7,8,12' : 'South · 1,2,4,7,8,12'],
                ] as const).map(([schoolKey, label]) => (
                  <LiquidButton
                    key={schoolKey}
                    type="button"
                    size="sm"
                    active={activeMangalSchool === schoolKey}
                    variant={activeMangalSchool === schoolKey ? 'primary' : 'ghost'}
                    aria-pressed={activeMangalSchool === schoolKey}
                    onClick={() => onChangeMangalSchool(schoolKey)}
                    className="min-h-[30px] px-2.5 py-1 font-mono"
                  >
                    {label}
                  </LiquidButton>
                ))}
              </div>
            </div>
          )}

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10">
            {([
              ['present', `${isHi ? 'सक्रिय' : 'Active'} (${bundle.yogas.filter((y) => y.present).length})`],
              ['dosha', `${isHi ? 'दोष जांच' : 'Dosha Checks'} (${bundle.yogas.filter((y) => y.category === 'Dosha').length})`],
              ['all', `${isHi ? 'सभी' : 'All Checked'} (${bundle.yogas.length})`],
            ] as const).map(([key, label]) => (
              <LiquidButton
                key={key}
                type="button"
                size="sm"
                active={yogaFilter === key}
                variant={yogaFilter === key ? 'primary' : 'ghost'}
                aria-pressed={yogaFilter === key}
                onClick={() => setYogaFilter(key)}
              >
                {label}
              </LiquidButton>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3 sm:gap-4">
        {filteredYogas.map((y) => {
          const titleText = isHi && y.nameHi ? y.nameHi : y.name;
          const subtypeText = isHi && y.subtypeHi ? y.subtypeHi : y.subtype;
          const metricsText = isHi && y.metricsSummaryHi ? y.metricsSummaryHi : y.metricsSummary;
          const conditionsText = isHi && y.conditionsMetHi ? y.conditionsMetHi : y.conditionsMet;
          const interpText = isHi && y.interpretationHi ? y.interpretationHi : y.interpretation;
          const cancelsApplied = isHi && y.cancellationsAppliedHi ? y.cancellationsAppliedHi : y.cancellationsApplied;
          const cancelsChecked = isHi && y.cancellationsCheckedHi ? y.cancellationsCheckedHi : y.cancellationsChecked;

          return (
            <div key={y.id} className="p-3.5 sm:p-5 rounded-[14px] sm:rounded-[16px] gg-glass-card">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="font-serif text-lg font-semibold text-zinc-950 dark:text-zinc-50">{titleText}</h3>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">{trYogaCategory(y.category, language)}</span>
                  {subtypeText && (
                    <>
                      <span aria-hidden="true" className="text-xs text-zinc-400 dark:text-zinc-500">·</span>
                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{subtypeText}</span>
                    </>
                  )}
                </div>
                <div className="text-xs font-mono">
                  {y.present ? (
                    y.cancelled ? (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {isHi ? 'उपस्थित · दोष भंग (निरस्त)' : 'Present · Cancelled (Bhanga)'}
                      </span>
                    ) : y.subStatus === 'Partial' ? (
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        {isHi ? `आंशिक दोष · ${trStrength(y.strength, language)}` : `Partial (Anshik) · ${y.strength}`}
                      </span>
                    ) : y.category === 'Dosha' ? (
                      <span className="text-red-700 dark:text-red-400 font-semibold">
                        {isHi ? `सक्रिय दोष · ${trStrength(y.strength, language)}` : `Active Dosha · ${y.strength}`}
                      </span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {isHi ? `सक्रिय · ${trStrength(y.strength, language)} बल` : `Present · ${y.strength} Strength`}
                      </span>
                    )
                  ) : (
                    <span className="text-zinc-500 dark:text-zinc-400">{isHi ? 'निष्क्रिय / अनुपस्थित' : 'Not Formed'}</span>
                  )}
                </div>
              </div>

              {metricsText && (
                <div className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-1">
                  {metricsText}
                </div>
              )}

              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5">{conditionsText}</p>
              <p className="text-sm text-zinc-900 dark:text-zinc-100 mt-2 leading-relaxed max-w-3xl">{interpText}</p>

              {cancelsApplied && cancelsApplied.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-zinc-900/10 dark:border-white/10 text-xs">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {y.cancelled
                      ? isHi ? 'दोष भंग (परिहार लागू): ' : 'Bhanga (Cancellation Applied): '
                      : isHi ? 'शांतिदायक कारक: ' : 'Mitigating Factors Noted: '}
                  </span>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {cancelsApplied.join(' · ')}
                  </span>
                </div>
              )}

              {y.category === 'Dosha' &&
                (!cancelsApplied || cancelsApplied.length === 0) &&
                cancelsChecked &&
                cancelsChecked.length > 0 && (
                  <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="font-medium">
                      {isHi ? 'भंग परीक्षण (कोई अपवाद लागू नहीं): ' : 'Bhanga Audit (None Triggered): '}
                    </span>
                    {cancelsChecked.join(' · ')}
                  </div>
                )}

              {y.present && y.transitTiming && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl border border-amber-600/25 dark:border-amber-400/25 bg-amber-500/[0.06]">
                  <div>
                    <div className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      {isHi ? y.transitTiming.phaseEndLabelHi : y.transitTiming.phaseEndLabelEn}
                    </div>
                    <div className="text-sm font-mono tabular-nums font-semibold text-zinc-950 dark:text-zinc-50 mt-0.5">
                      {y.transitTiming.phaseEndDateTimeLocal}
                    </div>
                  </div>
                  {y.transitTiming.fullEndDateTimeLocal && (
                    <div>
                      <div className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        {isHi ? y.transitTiming.fullEndLabelHi : y.transitTiming.fullEndLabelEn}
                      </div>
                      <div className="text-sm font-mono tabular-nums font-semibold text-amber-800 dark:text-amber-300 mt-0.5">
                        {y.transitTiming.fullEndDateTimeLocal}
                      </div>
                    </div>
                  )}
                  {y.transitTiming.timezoneLabel && (
                    <div className="sm:col-span-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isHi
                        ? `सटीक वक्री-समायोजित शनि राशि निकास समय (${y.transitTiming.timezoneLabel})`
                        : `Retrograde-adjusted final sidereal Saturn ingress (${y.transitTiming.timezoneLabel})`}
                    </div>
                  )}
                </div>
              )}

              {/* Authentic Permanent Shastric Remedy + Ritual Checkpoint & Outcomes for Active Doshas */}
              {y.category === 'Dosha' && y.present && (
                <DoshaRemedyCard
                  dosha={y}
                  remedy={y.remedy}
                  cancelled={Boolean(y.cancelled)}
                  language={language}
                  ritualRecord={bundle.input.doshaRituals?.[y.id]}
                  onSaveRitual={onSaveDoshaRitual}
                  userEmail={userEmail}
                  isProfileSaved={isProfileSaved}
                />
              )}

              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-2.5 font-mono">
                {y.id} · {isHi ? 'स्रोत' : 'Source'}: {y.sourceRef}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
