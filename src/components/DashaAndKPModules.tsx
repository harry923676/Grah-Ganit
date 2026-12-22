import React, { useMemo, useState } from 'react';
import { ChevronRight, RefreshCw } from 'lucide-react';
import { formatDisplayDate, formatDMS } from '../engine/astronomy.ts';
import { RASHIS } from '../engine/constants.ts';
import {
  expandAshtottariChildren,
  expandCharChildren,
  expandVimshottariChildren,
  expandYoginiChildren,
} from '../engine/dasha.ts';
import { computeKPHorary, computeKPRulingPlanets } from '../engine/kp.ts';
import type { DashaNode, KundaliBundle, LanguageCode, VedicPlanetId } from '../engine/types.ts';
import {
  trDashaLevelNum,
  trDashaSystem,
  trHoraryVerdict,
  trPlanet,
  trPlanetShort,
  trRashi,
} from '../lib/i18n.ts';
import { KundaliChartSVG, type ChartPlanetToken } from './KundaliChartSVG.tsx';
import { LiquidButton } from './ui/button.tsx';

interface DashaAndKPProps {
  bundle: KundaliBundle;
  language: LanguageCode;
  mode: 'dasha' | 'kp';
}

const YOGINI_HI: Record<string, string> = {
  Mangala: 'मंगला',
  Pingala: 'पिंगला',
  Dhanya: 'धान्या',
  Bhramari: 'भ्रामरी',
  Bhadrika: 'भद्रिका',
  Ulka: 'उल्का',
  Siddha: 'सिद्धा',
  Sankata: 'संकटा',
};

function trDashaLord(lord: string, system: 'Vimshottari' | 'Yogini' | 'Ashtottari' | 'Char', lang: LanguageCode): string {
  if (lang !== 'hi') return lord;
  if (system === 'Char') return trRashi(lord, lang);
  if (system === 'Yogini') {
    const match = /^([A-Za-z]+)\s*\(([A-Za-z]+)\)$/.exec(lord);
    if (match) {
      return `${YOGINI_HI[match[1]] ?? match[1]} (${trPlanet(match[2], lang)})`;
    }
    return YOGINI_HI[lord] ?? trPlanet(lord, lang);
  }
  return trPlanet(lord, lang);
}

function trDashaLordShort(lord: string, system: 'Vimshottari' | 'Yogini' | 'Ashtottari' | 'Char', lang: LanguageCode): string {
  if (lang !== 'hi') return lord.slice(0, 2);
  if (system === 'Char') return trRashi(lord, lang);
  if (system === 'Yogini') {
    const first = lord.split(' ')[0];
    return YOGINI_HI[first] ?? first;
  }
  return trPlanetShort(lord, lang);
}

export const DashaAndKPModules: React.FC<DashaAndKPProps> = ({ bundle, language, mode }) => {
  const isHi = language === 'hi';

  // Dasha state
  const [dashaSystem, setDashaSystem] = useState<'Vimshottari' | 'Yogini' | 'Ashtottari' | 'Char'>('Vimshottari');
  const [drillPath, setDrillPath] = useState<DashaNode[]>([]);

  // KP state
  const [kpTab, setKpTab] = useState<'cusps' | 'significators' | 'ruling' | 'horary'>('cusps');
  const [rpTick, setRpTick] = useState(() => new Date());
  const [horaryNum, setHoraryNum] = useState<number>(108);
  const [horaryTimeIso, setHoraryTimeIso] = useState<string>(() => new Date().toISOString());

  // Reset drill path when chart or system changes
  React.useEffect(() => {
    setDrillPath([]);
  }, [dashaSystem, bundle.astro.utcIso, bundle.settings.ayanamsa]);

  const currentNodes = useMemo((): DashaNode[] => {
    if (drillPath.length === 0) {
      if (dashaSystem === 'Vimshottari') return bundle.dashas.vimshottariMahadashas;
      if (dashaSystem === 'Yogini') return bundle.dashas.yoginiMahadashas;
      if (dashaSystem === 'Ashtottari') return bundle.dashas.ashtottariMahadashas;
      return bundle.dashas.charMahadashas;
    }
    const last = drillPath[drillPath.length - 1];
    if (dashaSystem === 'Vimshottari') return expandVimshottariChildren(last);
    if (dashaSystem === 'Yogini') return expandYoginiChildren(last);
    if (dashaSystem === 'Ashtottari') return expandAshtottariChildren(last);
    return expandCharChildren(last);
  }, [bundle, dashaSystem, drillPath]);

  const liveRP = useMemo(
    () => computeKPRulingPlanets(rpTick, bundle.input.latitude, bundle.input.longitude, bundle.settings.ayanamsa),
    [rpTick, bundle.input.latitude, bundle.input.longitude, bundle.settings.ayanamsa],
  );

  const horaryResult = useMemo(
    () =>
      computeKPHorary(
        horaryNum,
        new Date(horaryTimeIso),
        bundle.input.latitude,
        bundle.input.longitude,
        bundle.settings.ayanamsa === 'sayana' ? 'kp_old' : bundle.settings.ayanamsa,
        bundle.settings.nodeMode,
      ),
    [horaryNum, horaryTimeIso, bundle.input.latitude, bundle.input.longitude, bundle.settings.ayanamsa, bundle.settings.nodeMode],
  );

  if (mode === 'dasha') {
    const maxLevel = dashaSystem === 'Vimshottari' ? 5 : 2;
    const currentLevel = (drillPath.length + 1) as 1 | 2 | 3 | 4 | 5;
    const bal = bundle.dashas.vimshottariBalance;

    return (
      <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div>
            <h2 className="font-serif text-lg sm:text-xl lg:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'दशा प्रणाली (5-स्तरीय विश्लेषण)' : 'Dasha Systems — Interactive Multi-Level Explorer'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 font-mono tabular-nums">
              {isHi
                ? `जन्म शेष दशा: ${trPlanet(bal.lord, language)} ${bal.years}व ${bal.months}मा ${bal.days}दि (${bal.percentRemaining}%) · वर्ष मान: ${bundle.settings.dashaYearDays} दिन`
                : `Birth Balance: ${bal.lord} ${bal.years}y ${bal.months}m ${bal.days}d (${bal.percentRemaining}%) · Year Length: ${bundle.settings.dashaYearDays} days`}
            </p>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10">
            {(['Vimshottari', 'Yogini', 'Ashtottari', 'Char'] as const).map((sys) => (
              <LiquidButton
                key={sys}
                type="button"
                size="sm"
                active={dashaSystem === sys}
                variant={dashaSystem === sys ? 'primary' : 'ghost'}
                aria-pressed={dashaSystem === sys}
                onClick={() => setDashaSystem(sys)}
              >
                {trDashaSystem(sys, language)}
              </LiquidButton>
            ))}
          </div>
        </div>

        {dashaSystem === 'Ashtottari' && (
          <div className="px-4 py-2.5 text-xs rounded-2xl gg-glass-card text-zinc-700 dark:text-zinc-300">
            {isHi ? 'अष्टोत्तरी प्रयोज्यता जाँच:' : 'Ashtottari Applicability Check:'} {bundle.dashas.ashtottariReason}
          </div>
        )}

        {/* Drill-Down Breadcrumbs */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs pb-3 border-b border-zinc-900/10 dark:border-white/10">
          <LiquidButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDrillPath([])}
            className="min-h-[28px] px-2 py-0.5 font-semibold"
          >
            {trDashaSystem(dashaSystem, language)} {isHi ? 'महादशा' : 'Mahadasha'}
          </LiquidButton>
          {drillPath.map((node, idx) => (
            <React.Fragment key={`${node.level}-${node.lord}`}>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
              <LiquidButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDrillPath(drillPath.slice(0, idx + 1))}
                className="min-h-[28px] px-2 py-0.5 font-medium"
              >
                {trDashaLord(node.lord, dashaSystem, language)} ({trDashaLevelNum(node.level, language)})
              </LiquidButton>
            </React.Fragment>
          ))}
          <span className="w-full sm:w-auto sm:ml-auto text-zinc-500 dark:text-zinc-400">
            {isHi
              ? `स्तर ${currentLevel} (${trDashaLevelNum(currentLevel, language)})`
              : `Showing Level ${currentLevel} (${trDashaLevelNum(currentLevel, language)})`}
            {currentLevel < maxLevel
              ? isHi ? ' · विस्तृत स्तर खोलने के लिए किसी पंक्ति पर क्लिक करें' : ' · Click any row to drill deeper'
              : isHi ? ' · सूक्ष्मतम प्राण स्तर पूर्ण' : ' · Deepest Prana level reached'}
          </span>
        </div>

        <div className="gg-data-well rounded-[14px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="py-2.5 px-3">
                    {trDashaLevelNum(currentLevel, language)} {isHi ? 'स्वामी' : 'Lord'}
                  </th>
                  <th className="py-2.5 px-3 font-mono">{isHi ? 'प्रारंभ तिथि' : 'Start Date'}</th>
                  <th className="py-2.5 px-3 font-mono">{isHi ? 'समाप्ति तिथि' : 'End Date'}</th>
                  <th className="py-2.5 px-3 font-mono text-right">{isHi ? 'अवधि' : 'Duration'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'स्थिति' : 'Status'}</th>
                  {currentLevel < maxLevel && <th className="py-2.5 px-3 text-right">{isHi ? 'अगला स्तर' : 'Drill Down'}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                {currentNodes.map((n, idx) => {
                  const durLabel =
                    n.durationDays >= 365
                      ? `${(n.durationDays / bundle.settings.dashaYearDays).toFixed(2)} ${isHi ? 'वर्ष' : 'yrs'}`
                      : n.durationDays >= 30
                      ? `${(n.durationDays / 30.4375).toFixed(1)} ${isHi ? 'माह' : 'mos'}`
                      : `${n.durationDays.toFixed(1)} ${isHi ? 'दिन' : 'days'}`;
                  return (
                    <tr
                      key={`${n.lord}-${n.startDate}-${idx}`}
                      onClick={() => {
                        if (currentLevel < maxLevel) {
                          setDrillPath([...drillPath, n]);
                        }
                      }}
                      className={`${
                        currentLevel < maxLevel ? 'cursor-pointer hover:bg-zinc-100/75 dark:hover:bg-white/[0.04]' : ''
                      } ${n.isCurrent ? 'bg-zinc-900/[0.05] dark:bg-white/[0.07] font-semibold' : ''}`}
                    >
                      <td className="py-2.5 px-3 text-zinc-950 dark:text-zinc-50">
                        {drillPath.length > 0
                          ? `${drillPath.map((p) => trDashaLordShort(p.lord, dashaSystem, language)).join('-')} / `
                          : ''}
                        {trDashaLord(n.lord, dashaSystem, language)}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">{formatDisplayDate(n.startDate)}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">{formatDisplayDate(n.endDate)}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-right">{durLabel}</td>
                      <td className="py-2.5 px-3">
                        {n.isCurrent ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{isHi ? 'वर्तमान सक्रिय' : 'Active Today'}</span>
                        ) : (
                          <span className="text-zinc-500 dark:text-zinc-400">{isHi ? 'निर्धारित' : 'Scheduled'}</span>
                        )}
                      </td>
                      {currentLevel < maxLevel && (
                        <td className="py-2.5 px-3 text-right text-zinc-700 dark:text-zinc-300 font-medium">
                          {isHi
                            ? `${trDashaLevelNum(currentLevel + 1, language).split(' ')[0]} खोलें →`
                            : `Open ${trDashaLevelNum(currentLevel + 1, language).split(' ')[0]} →`}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // KP System Mode
  const kpAscSign = Math.floor(bundle.kp.cusps[0].siderealCusp / 30) % 12;
  const kpTokens: ChartPlanetToken[] = bundle.vedicPlanets.map((p) => ({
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

  const horaryTokens: ChartPlanetToken[] = horaryResult.planets.map((p) => ({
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

  return (
    <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-serif text-lg sm:text-xl lg:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi ? 'कृष्णमूर्ति पद्धति (KP) एवं 1–249 प्रश्न कुंडली' : 'Krishnamurti Paddhati (KP) System & 1–249 Horary'}
          </h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            {isHi
              ? 'प्लैसिडस भाव संधि, नक्षत्र/उप/उप-उप स्वामी, ABCD कार्येश (Significators), नक्षत्र नाड़ी, शासक ग्रह और प्रश्न 1–249।'
              : 'Placidus Bhava Cusps, Star/Sub/Sub-Sub Lords, ABCD Significators, Nakshatra Nadi, Ruling Planets, and Prashna 1–249.'}
          </p>
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10">
          {([
            ['cusps', isHi ? 'केपी भाव संधि व चार्ट' : 'KP Cusps & Chart'],
            ['significators', isHi ? 'कार्येश एवं नाड़ी' : 'Significators & Nadi'],
            ['ruling', isHi ? 'शासक ग्रह (RP)' : 'Ruling Planets'],
            ['horary', isHi ? 'केपी प्रश्न (1–249)' : 'KP Horary (1–249)'],
          ] as const).map(([key, label]) => (
            <LiquidButton
              key={key}
              type="button"
              size="sm"
              active={kpTab === key}
              variant={kpTab === key ? 'primary' : 'ghost'}
              aria-pressed={kpTab === key}
              onClick={() => setKpTab(key)}
            >
              {label}
            </LiquidButton>
          ))}
        </div>
      </div>

      {kpTab === 'cusps' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 2xl:grid-cols-[minmax(0,1.05fr)_minmax(0,2fr)] gap-6">
          <div>
            <KundaliChartSVG
              title={isHi ? 'केपी भाव चलित (प्लैसिडस)' : 'KP Bhava Chalit (Placidus)'}
              subtitle={trRashi(kpAscSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={kpAscSign}
              planets={kpTokens}
              language={language}
              useHouseOverride
            />
          </div>
          <div className="xl:col-span-2 gg-data-well rounded-[14px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th className="py-2.5 px-3">{isHi ? 'भाव संधि' : 'Cusp'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'राशि' : 'Sign'}</th>
                    <th className="py-2.5 px-3 text-right font-mono">{isHi ? 'अंश' : 'Degree'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'राशि स्वामी' : 'Sign Lord'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'नक्षत्र स्वामी' : 'Star Lord'}</th>
                    <th className="py-2.5 px-3 font-semibold text-zinc-950 dark:text-white">{isHi ? 'उपस्वामी' : 'Sub Lord'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'उप-उप स्वामी' : 'Sub-Sub'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                  {bundle.kp.cusps.map((c) => (
                    <tr key={c.house}>
                      <td className="py-2 px-3 font-mono font-semibold">{isHi ? `भाव ${c.house}` : `House ${c.house}`}</td>
                      <td className="py-2 px-3">{trRashi(c.rashiIndex, language)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatDMS(c.degreeInRashi)}</td>
                      <td className="py-2 px-3">{trPlanet(c.signLord, language)}</td>
                      <td className="py-2 px-3">{trPlanet(c.starLord, language)}</td>
                      <td className="py-2 px-3 font-semibold text-zinc-950 dark:text-white">{trPlanet(c.subLord, language)}</td>
                      <td className="py-2 px-3 text-zinc-500 dark:text-zinc-400">{trPlanet(c.subSubLord, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {kpTab === 'significators' && (
        <div className="space-y-6">
          <div>
            <h3 className="font-serif text-xl font-semibold mb-2 text-zinc-950 dark:text-zinc-50">
              {isHi ? 'ग्रह कार्येश (ABCD) एवं नक्षत्र नाड़ी निर्देशांक' : 'Planet Significators (ABCD) & Nakshatra Nadi Coordinates'}
            </h3>
            <div className="gg-data-well rounded-[14px] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-2.5 px-3">{isHi ? 'ग्रह' : 'Planet'}</th>
                      <th className="py-2.5 px-3">{isHi ? 'नक्षत्र / उप / उप-उप' : 'Star / Sub / SS'}</th>
                      <th className="py-2.5 px-3 font-mono">{isHi ? 'A (नक्षत्र स्थित)' : 'A (Star Occ)'}</th>
                      <th className="py-2.5 px-3 font-mono">{isHi ? 'B (ग्रह स्थित)' : 'B (Pl Occ)'}</th>
                      <th className="py-2.5 px-3 font-mono">{isHi ? 'C (नक्षत्र स्वामित्व)' : 'C (Star Own)'}</th>
                      <th className="py-2.5 px-3 font-mono">{isHi ? 'D (ग्रह स्वामित्व)' : 'D (Pl Own)'}</th>
                      <th className="py-2.5 px-3 font-mono">{isHi ? 'संयुक्त केपी भाव' : 'Combined KP'}</th>
                      <th className="py-2.5 px-3 font-mono">{isHi ? 'नक्षत्र नाड़ी' : 'Nakshatra Nadi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                    {bundle.kp.planetSignificators.map((ps) => (
                      <tr key={ps.planet}>
                        <td className="py-2 px-3 font-semibold">{trPlanet(ps.planet, language)}</td>
                        <td className="py-2 px-3 font-mono">
                          {trPlanetShort(ps.starLord, language)} / {trPlanetShort(ps.subLord, language)} / {trPlanetShort(ps.subSubLord, language)}
                        </td>
                        <td className="py-2 px-3 font-mono">{ps.levelA.join(', ') || '—'}</td>
                        <td className="py-2 px-3 font-mono">{ps.levelB.join(', ') || '—'}</td>
                        <td className="py-2 px-3 font-mono">{ps.levelC.join(', ') || '—'}</td>
                        <td className="py-2 px-3 font-mono">{ps.levelD.join(', ') || '—'}</td>
                        <td className="py-2 px-3 font-mono font-semibold text-zinc-950 dark:text-white">{ps.combinedHouses.join(', ')}</td>
                        <td className="py-2 px-3 font-mono text-zinc-500 dark:text-zinc-400">{ps.nadiCoords}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-serif text-xl font-semibold mb-2 text-zinc-950 dark:text-zinc-50">
              {isHi ? 'भाव कार्येश (स्तर 1–4)' : 'House Significators (Levels 1–4)'}
            </h3>
            <div className="gg-data-well rounded-[14px] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-2.5 px-3">{isHi ? 'भाव' : 'House'}</th>
                      <th className="py-2.5 px-3">{isHi ? 'भाव उपस्वामी' : 'Cusp Sub Lord'}</th>
                      <th className="py-2.5 px-3">{isHi ? 'स्तर 1 (स्थित ग्रह नक्षत्र)' : 'L1 (Star of Occ)'}</th>
                      <th className="py-2.5 px-3">{isHi ? 'स्तर 2 (भाव स्थित ग्रह)' : 'L2 (Occupants)'}</th>
                      <th className="py-2.5 px-3">{isHi ? 'स्तर 3 (भावेश नक्षत्र)' : 'L3 (Star of Lord)'}</th>
                      <th className="py-2.5 px-3">{isHi ? 'स्तर 4 (भावेश)' : 'L4 (Lord)'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                    {bundle.kp.houseSignificators.map((hs) => (
                      <tr key={hs.house}>
                        <td className="py-2 px-3 font-mono font-semibold">{isHi ? `भाव ${hs.house}` : `House ${hs.house}`}</td>
                        <td className="py-2 px-3 font-semibold text-zinc-950 dark:text-white">{trPlanet(hs.cuspSubLord, language)}</td>
                        <td className="py-2 px-3">{hs.level1.map((p) => trPlanet(p, language)).join(', ') || '—'}</td>
                        <td className="py-2 px-3">{hs.level2.map((p) => trPlanet(p, language)).join(', ') || '—'}</td>
                        <td className="py-2 px-3">{hs.level3.map((p) => trPlanet(p, language)).join(', ') || '—'}</td>
                        <td className="py-2 px-3">{hs.level4.map((p) => trPlanet(p, language)).join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {kpTab === 'ruling' && (
        <div className="p-3.5 sm:p-5 rounded-[14px] sm:rounded-[16px] gg-glass-card space-y-3.5 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                {isHi ? 'तत्काल केपी शासक ग्रह (Ruling Planets)' : 'Live KP Ruling Planets (Moment of Judgment)'}
              </h3>
              <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                {isHi
                  ? `${bundle.input.placeName} के लिए ${liveRP.timestampUtc.replace('T', ' ').slice(0, 19)} UTC पर गणना`
                  : `Calculated for ${bundle.input.placeName} at ${liveRP.timestampUtc.replace('T', ' ').slice(0, 19)} UTC`}
              </p>
            </div>
            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => setRpTick(new Date())}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isHi ? 'अभी ताज़ा करें' : 'Refresh Now'}</span>
            </LiquidButton>
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3.5 rounded-[14px] gg-data-well">
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'वार स्वामी' : 'Day Lord (Vara)'}</dt>
              <dd className="text-sm font-semibold mt-1 text-zinc-950 dark:text-zinc-50">{trPlanet(liveRP.dayLord, language)}</dd>
            </div>
            <div className="p-3.5 rounded-[14px] gg-data-well">
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'लग्न राशि / नक्षत्र / उप' : 'Lagna Sign / Star / Sub'}</dt>
              <dd className="text-sm font-semibold mt-1 text-zinc-950 dark:text-zinc-50">
                {trPlanet(liveRP.lagnaSignLord, language)} / {trPlanet(liveRP.lagnaStarLord, language)} / {trPlanet(liveRP.lagnaSubLord, language)}
              </dd>
            </div>
            <div className="p-3.5 rounded-[14px] gg-data-well">
              <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'चंद्र राशि / नक्षत्र / उप' : 'Moon Sign / Star / Sub'}</dt>
              <dd className="text-sm font-semibold mt-1 text-zinc-950 dark:text-zinc-50">
                {trPlanet(liveRP.moonSignLord, language)} / {trPlanet(liveRP.moonStarLord, language)} / {trPlanet(liveRP.moonSubLord, language)}
              </dd>
            </div>
            <div className="p-3.5 rounded-[14px] gg-data-well ring-1 ring-zinc-900/20 dark:ring-white/20">
              <dt className="text-zinc-900 dark:text-zinc-100 font-semibold">{isHi ? 'प्रबल शासक ग्रह' : 'Ranked Strong RPs'}</dt>
              <dd className="text-sm font-semibold mt-1 text-zinc-950 dark:text-zinc-50">
                {liveRP.strongRulingPlanets.map((p) => trPlanet(p, language)).join(' · ')}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {kpTab === 'horary' && (
        <div className="space-y-6">
          <div className="p-4 rounded-[16px] gg-glass-card flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                {isHi ? 'केपी प्रश्न संख्या (1–249)' : 'KP Horary Number (1–249)'}
              </label>
              <input
                type="number"
                min={1}
                max={249}
                value={horaryNum}
                onChange={(e) => setHoraryNum(Math.max(1, Math.min(249, Number(e.target.value) || 1)))}
                className="w-32 px-3 py-2 text-sm font-mono tabular-nums rounded-xl gg-glass-input"
              />
            </div>
            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => setHoraryTimeIso(new Date().toISOString())}
            >
              {isHi ? 'प्रश्न समय अद्यतन करें' : 'Update Judgment Moment'}
            </LiquidButton>
            <div className="text-xs text-zinc-600 dark:text-zinc-400 font-mono tabular-nums">
              {isHi
                ? `प्रश्न लग्न #${horaryResult.horaryNumber}: ${trRashi(horaryResult.rashiName, language)} ${formatDMS(horaryResult.ascendantSidereal % 30)} · राशि/नक्षत्र/उप: ${trPlanet(horaryResult.signLord, language)}/${trPlanet(horaryResult.starLord, language)}/${trPlanet(horaryResult.subLord, language)}`
                : `Horary Lagna #${horaryResult.horaryNumber}: ${horaryResult.rashiName} ${formatDMS(horaryResult.ascendantSidereal % 30)} · Sign/Star/Sub: ${horaryResult.signLord}/${horaryResult.starLord}/${horaryResult.subLord}`}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 2xl:grid-cols-[minmax(0,1.05fr)_minmax(0,2fr)] gap-6">
            <div>
              <KundaliChartSVG
                title={isHi ? `केपी प्रश्न कुंडली #${horaryResult.horaryNumber}` : `KP Horary #${horaryResult.horaryNumber}`}
                subtitle={trRashi(horaryResult.rashiName, language)}
                style={bundle.settings.chartStyle}
                ascendantSign={Math.floor(horaryResult.ascendantSidereal / 30) % 12}
                planets={horaryTokens}
                language={language}
                useHouseOverride
              />
            </div>
            <div className="xl:col-span-2 gg-data-well rounded-[14px] overflow-hidden divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
              {horaryResult.eventVerdicts.map((ev) => (
                <div key={ev.topic} className="p-3.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                      {ev.topic} ({isHi ? `भाव ${ev.primaryCusp}` : `Cusp ${ev.primaryCusp}`})
                    </span>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        ev.verdict === 'Promised'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : ev.verdict === 'Weak / Negated'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {trHoraryVerdict(ev.verdict, language)}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">{ev.rationale}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
