import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Printer, Sparkles } from 'lucide-react';
import { formatDMS } from '../engine/astronomy.ts';
import { RASHIS } from '../engine/constants.ts';
import { computeKundali } from '../engine/kundali.ts';
import { computeLalKitab } from '../engine/lalkitab.ts';
import { computeVarshaphal } from '../engine/varshaphal.ts';
import type { BirthInput, KundaliBundle, LanguageCode, VedicPlanetId } from '../engine/types.ts';
import {
  UI_STRINGS,
  trAvastha,
  trAyanamsaName,
  trCharaKaraka,
  trDignity,
  trLalKitabStatus,
  trNakshatra,
  trPlanet,
  trPlanetShort,
  trPolarity,
  trPredCategory,
  trRashi,
  trStrength,
  trYogaCategory,
} from '../lib/i18n.ts';
import { exportPatrikaPdf, printDossierViaIframe } from '../lib/pdfExport.ts';
import { apiUrl } from '../lib/platform.ts';
import type { SavedCloudProfile } from './BirthProfileDrawer.tsx';
import { DoshaRemedyCard } from './DoshaRemedyCard.tsx';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { KundaliChartSVG, type ChartPlanetToken } from './KundaliChartSVG.tsx';
import { ModernDatePicker, ModernTimePicker } from './ModernDateTimePickers.tsx';

interface SpecializedProps {
  bundle: KundaliBundle;
  language: LanguageCode;
  mode: 'lalkitab' | 'jaimini' | 'varshaphal' | 'predictions' | 'worksheet' | 'compare' | 'print';
  savedProfiles: SavedCloudProfile[];
  userEmail: string | null;
  worksheetWidgets: string[];
  onSignIn: () => Promise<boolean>;
  onSaveWorksheet: (title: string, widgets: string[]) => Promise<void>;
}

const ALL_WORKSHEET_WIDGETS = [
  { id: 'D1', en: 'Lagna Chart (D1)', hi: 'लग्न कुंडली (D1)' },
  { id: 'D9', en: 'Navamsha (D9)', hi: 'नवमांश (D9)' },
  { id: 'D10', en: 'Dashamsha (D10)', hi: 'दशमांश (D10)' },
  { id: 'CHANDRA', en: 'Chandra Kundali', hi: 'चंद्र कुंडली' },
  { id: 'BHAVA', en: 'Bhava Chalit', hi: 'भाव चलित' },
  { id: 'PLANETS', en: 'Planetary Longitudes Table', hi: 'ग्रह स्थिति सारणी' },
  { id: 'DASHAS', en: 'Vimshottari Mahadashas', hi: 'विंशोत्तरी महादशा' },
  { id: 'KP_CUSPS', en: 'KP Placidus Cusps', hi: 'केपी भाव संधि (Cusps)' },
  { id: 'SAV', en: 'Sarvashtakavarga Summary', hi: 'सर्वाष्टकवर्ग सारांश' },
];

export const SpecializedModules: React.FC<SpecializedProps> = ({
  bundle,
  language,
  mode,
  savedProfiles,
  userEmail,
  worksheetWidgets,
  onSignIn,
  onSaveWorksheet,
}) => {
  const isHi = language === 'hi';
  const t = UI_STRINGS[language];
  const birthYear = Number(bundle.input.birthDate.slice(0, 4)) || 1990;
  const [targetYear, setTargetYear] = useState<number>(new Date().getFullYear());
  const [predCategory, setPredCategory] = useState<string>('All');
  const [aiExplanation, setAiExplanation] = useState<{ text: string; disclaimer: string } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Worksheet builder state
  const [wsTitle, setWsTitle] = useState('Default Astrologer Worksheet');
  const [widgets, setWidgets] = useState<string[]>(worksheetWidgets);
  const [wsMessage, setWsMessage] = useState<string | null>(null);

  // PDF / Print dossier state
  const dossierRef = useRef<HTMLDivElement>(null);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfSuccess, setPdfSuccess] = useState<string | null>(null);

  useEffect(() => {
    setWidgets(worksheetWidgets);
  }, [worksheetWidgets]);

  // Chart comparison state (compare active bundle against another profile or custom date)
  const [compareInput, setCompareInput] = useState<BirthInput>({
    name: 'Comparison Chart (Partner / Transit)',
    gender: 'unspecified',
    birthDate: '1994-11-22',
    birthTime: '14:20:00',
    placeName: 'Mumbai, India',
    latitude: 19.076,
    longitude: 72.8777,
    timezone: 'Asia/Kolkata',
  });

  const lkData = useMemo(
    () => computeLalKitab(bundle.vedicPlanets, birthYear, targetYear),
    [bundle.vedicPlanets, birthYear, targetYear],
  );

  const varshData = useMemo(
    () => computeVarshaphal(bundle.input, bundle.settings, bundle.astro, bundle.vedicPlanets, targetYear),
    [bundle, targetYear],
  );

  const compareBundle = useMemo(
    () => (mode === 'compare' ? computeKundali(compareInput, bundle.settings) : null),
    [mode, compareInput, bundle.settings],
  );

  const ascSign = Math.floor(bundle.astro.ascendantSidereal / 30) % 12;

  const handleExplainWithAI = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch(apiUrl('/api/predictions/explain'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nativeName: bundle.input.name,
          language,
          chartHeader: `Ascendant ${RASHIS[ascSign].en}, Moon ${bundle.vedicPlanets.find((p) => p.id === 'Moon')?.rashiName}, Ayanamsa ${bundle.astro.ayanamsaName}`,
          rulesSummary: bundle.predictions,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to explain rules right now.');
      setAiExplanation({ text: data.explanation, disclaimer: data.disclaimer });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI explainer.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!dossierRef.current) return;
    setPdfError(null);
    setPdfSuccess(null);
    setPdfProgress(t.generatingPdf);
    try {
      const pages = Array.from(dossierRef.current.querySelectorAll<HTMLElement>('.patrika-page'));
      const safeName = (bundle.input.name || 'Kundali')
        .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Kundali';
      const filename = `${safeName}_Janma_Patrika_${language}.pdf`;
      await exportPatrikaPdf(pages, filename, (current, total) => {
        setPdfProgress(
          isHi
            ? `पृष्ठ ${current} / ${total} तैयार हो रहा है…`
            : `Rendering page ${current} of ${total}…`,
        );
      });
      setPdfSuccess(
        isHi
          ? `जन्म पत्रिका पीडीएफ (${filename}) सफलतापूर्वक डाउनलोड हो गई।`
          : `Janma Patrika PDF (${filename}) downloaded successfully.`,
      );
    } catch (err) {
      setPdfError(
        err instanceof Error
          ? err.message
          : isHi
          ? 'पीडीएफ बनाने में त्रुटि आई। कृपया पुनः प्रयास करें।'
          : 'Unable to generate PDF right now. Please try again.',
      );
    } finally {
      setPdfProgress(null);
    }
  };

  const handlePrintDossier = () => {
    if (!dossierRef.current) return;
    setPdfError(null);
    setPdfSuccess(null);
    const title = isHi
      ? `${bundle.input.name} — ग्रहगणित जन्म पत्रिका`
      : `${bundle.input.name} — GrahaGanita Janma Patrika`;
    const ok = printDossierViaIframe(dossierRef.current, title);
    if (!ok) {
      setPdfError(
        isHi
          ? 'इस ब्राउज़र विंडो में सीधा प्रिंट अवरुद्ध है। कृपया "पीडीएफ डाउनलोड करें" बटन का उपयोग करें।'
          : 'Direct browser print is restricted in this embedded frame. Use "Download PDF" to save and print your Janma Patrika.',
      );
    }
  };

  if (mode === 'lalkitab') {
    const lkNatalTokens: ChartPlanetToken[] = (Object.keys(lkData.natalHouses) as VedicPlanetId[]).map((id) => {
      const natal = bundle.vedicPlanets.find((p) => p.id === id);
      return {
        id,
        rashiIndex: lkData.natalHouses[id] - 1,
        house: lkData.natalHouses[id],
        degree: natal?.degreeInRashi,
        nakshatraIndex: natal?.nakshatraIndex,
        pada: natal?.pada,
        isRetrograde: natal?.isRetrograde,
        isCombust: natal?.isCombust,
      };
    });
    const lkVarshTokens: ChartPlanetToken[] = (Object.keys(lkData.varshaphalHouses) as VedicPlanetId[]).map((id) => {
      const natal = bundle.vedicPlanets.find((p) => p.id === id);
      return {
        id,
        rashiIndex: lkData.varshaphalHouses[id] - 1,
        house: lkData.varshaphalHouses[id],
        degree: natal?.degreeInRashi,
        nakshatraIndex: natal?.nakshatraIndex,
        pada: natal?.pada,
        isRetrograde: natal?.isRetrograde,
        isCombust: natal?.isCombust,
      };
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              {isHi ? 'लाल किताब कुंडली, वर्षफल एवं कर्म ऋण' : 'Lal Kitab Kundali, Varshphal & Karmic Rinas'}
            </h2>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
              {isHi
                ? 'कालपुरुष लग्न (प्रथम भाव = मेष), वार्षिक वर्षफल चक्र, ऋण विश्लेषण और पारंपरिक लाल किताब उपाय।'
                : 'Kalapurusha House-1=Aries chart, annual Varshphal progression table, karmic debt checks, and traditional remedies.'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="lk-year" className="text-[#6B6257] dark:text-[#A39A8E]">
              {isHi ? 'वर्षफल वर्ष:' : 'Varshphal Year:'}
            </label>
            <input
              id="lk-year"
              type="number"
              min={birthYear}
              max={birthYear + 119}
              value={targetYear}
              onChange={(e) => setTargetYear(Number(e.target.value) || birthYear)}
              className="w-24 px-2.5 py-1.5 font-mono rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
            />
            <span className="font-mono text-[#9A3412] dark:text-[#F59E0B]">
              {isHi ? `आयु वर्ष #${lkData.varshaphalAge}` : `Age Year #${lkData.varshaphalAge}`}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <KundaliChartSVG
            title={isHi ? 'लाल किताब जन्म कुंडली' : 'Lal Kitab Natal Kundali'}
            subtitle={isHi ? 'कालपुरुष (भाव 1 = मेष)' : 'Kalapurusha (H1=Ar)'}
            style="north"
            ascendantSign={0}
            planets={lkNatalTokens}
            language={language}
            useHouseOverride
          />
          <KundaliChartSVG
            title={isHi ? `लाल किताब वर्षफल (${lkData.varshaphalYear})` : `Lal Kitab Varshphal (${lkData.varshaphalYear})`}
            subtitle={isHi ? `चालू वर्ष ${lkData.varshaphalAge}` : `Running Year ${lkData.varshaphalAge}`}
            style="north"
            ascendantSign={0}
            planets={lkVarshTokens}
            language={language}
            useHouseOverride
          />
        </div>

        <div>
          <h3 className="font-serif text-xl font-semibold mb-3">
            {isHi ? 'लाल किताब ऋण (कर्म ऋण परीक्षण)' : 'Karmic Debts (Lal Kitab Rinas)'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {lkData.debts.map((d) => (
              <div key={d.name} className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#141210]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-sm">{d.name}</span>
                  <span className={`text-xs font-mono ${d.present ? 'text-[#B91C1C] dark:text-[#F87171] font-semibold' : 'text-[#15803D] dark:text-[#4ADE80]'}`}>
                    {d.present ? (isHi ? 'संकेतित / सक्रिय' : 'Indicated') : (isHi ? 'दोष मुक्त' : 'Clear')}
                  </span>
                </div>
                <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">{d.indicators}</p>
                {d.present && (
                  <p className="text-xs text-[#1C1917] dark:text-[#E5DFD5] mt-2">
                    <span className="font-semibold">{isHi ? 'पारंपरिक उपाय:' : 'Traditional Remedy:'}</span> {d.remedy}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="font-serif text-xl font-semibold mb-3">
            {isHi ? 'भावानुसार ग्रह फल एवं लाल किताब उपाय' : 'House-Based Planetary Readings & Remedies'}
          </h3>
          <div className="divide-y divide-[#E2DACB] dark:divide-[#2D2924] border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
            {lkData.planetRows.map((row) => (
              <div key={row.planet} className="p-3.5 text-xs space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-sm">
                    {trPlanet(row.planet, language)} —{' '}
                    {isHi
                      ? `जन्म भाव ${row.house} → वर्षफल भाव ${lkData.varshaphalHouses[row.planet]}`
                      : `Natal House ${row.house} → Varshphal House ${lkData.varshaphalHouses[row.planet]}`}
                  </span>
                  <span className="font-mono text-[#6B6257] dark:text-[#A39A8E]">
                    {trLalKitabStatus(row.status, language)}{' '}
                    {row.dormant ? (isHi ? '· सोया (सुप्त)' : '· Soya (Dormant)') : (isHi ? '· जाग्रत' : '· Active')}
                  </span>
                </div>
                <p className="text-[#575047] dark:text-[#B8AFA3]">{row.prediction}</p>
                <p className="text-[#1C1917] dark:text-[#E5DFD5]">
                  <span className="font-semibold text-[#9A3412] dark:text-[#F59E0B]">{isHi ? 'उपाय:' : 'Upay:'}</span> {row.remedy}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'jaimini') {
    const j = bundle.jaimini;
    return (
      <div className="space-y-6">
        <div>
          <h2 className="font-serif text-2xl font-semibold">
            {isHi ? 'जैमिनी सूत्र — चर कारक, कारकांश एवं आरूढ़ पद' : 'Jaimini Sutras — Chara Karakas, Karakamsha & Arudhas'}
          </h2>
          <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
            {isHi
              ? 'सप्त चर कारक अंश क्रम, नवमांश कारकांश/स्वांश, आरूढ़ लग्न (AL), उपपद लग्न (UL) और राशि दृष्टि।'
              : '7-Karaka degree hierarchy, D9 Karakamsha/Swamsha, Arudha Lagna (AL), Upapada Lagna (UL), and Rashi Drishti.'}
          </p>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'आत्मकारक (AK)' : 'Atmakaraka (AK)'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1 text-[#9A3412] dark:text-[#F59E0B]">{trPlanet(j.atmakaraka, language)}</dd>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'कारकांश / स्वांश' : 'Karakamsha / Swamsha'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">{trRashi(j.karakamshaSign, language)}</dd>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'आरूढ़ लग्न (AL)' : 'Arudha Lagna (AL)'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">{trRashi(j.arudhaLagna, language)}</dd>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'उपपद लग्न (UL)' : 'Upapada Lagna (UL)'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">{trRashi(j.upapadaLagna, language)}</dd>
          </div>
        </dl>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="font-serif text-xl font-semibold mb-2">{isHi ? 'सप्त चर कारक' : 'Seven Chara Karakas'}</h3>
            <div className="border border-[#E2DACB] dark:border-[#2D2924] rounded-md overflow-hidden">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
                  <tr>
                    <th className="py-2 px-3">{isHi ? 'कारक' : 'Karaka'}</th>
                    <th className="py-2 px-3">{isHi ? 'ग्रह' : 'Planet'}</th>
                    <th className="py-2 px-3">{isHi ? 'राशि' : 'Sign'}</th>
                    <th className="py-2 px-3 text-right font-mono">{isHi ? 'राशि अंश' : 'Degree in Sign'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
                  {j.charaKarakas.map((ck) => (
                    <tr key={ck.karaka}>
                      <td className="py-2 px-3 font-medium">{ck.karaka} · {trCharaKaraka(ck.karaka, ck.fullName, language)}</td>
                      <td className="py-2 px-3 font-semibold">{trPlanet(ck.planet, language)}</td>
                      <td className="py-2 px-3">{trRashi(ck.rashi, language)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatDMS(ck.degreeInRashi)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-serif text-xl font-semibold mb-2">{isHi ? 'द्वादश भाव आरूढ़ (A1–A12)' : 'Twelve Bhava Arudhas (A1–A12)'}</h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {j.bhavaArudhas.map((ba) => (
                <div key={ba.house} className="p-2.5 rounded border border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#141210]">
                  <div className="font-mono text-[#9A3412] dark:text-[#F59E0B] font-semibold">{ba.code}</div>
                  <div className="mt-0.5 font-medium">{trRashi(ba.signName, language)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-serif text-xl font-semibold mb-2">{isHi ? 'जैमिनी राशि दृष्टि' : 'Jaimini Rashi Drishti (Sign-to-Sign Aspects)'}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
            {j.rashiAspects.map((ra) => (
              <div key={ra.signIndex} className="p-2.5 rounded border border-[#E2DACB] dark:border-[#2D2924]">
                <span className="font-semibold">{trRashi(ra.signName, language)}</span>
                <span className="text-[#6B6257] dark:text-[#A39A8E]"> → {ra.aspectsSigns.map((s) => trRashi(s, language)).join(', ')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'varshaphal') {
    const varshTokens: ChartPlanetToken[] = varshData.planets.map((p) => ({
      id: p.id as VedicPlanetId,
      rashiIndex: p.rashiIndex,
      degree: p.degreeInRashi,
      siderealLongitude: p.siderealLongitude,
      nakshatraIndex: p.nakshatraIndex,
      pada: p.pada,
      dignity: p.dignity,
      isRetrograde: p.isRetrograde,
      isCombust: p.isCombust,
    }));

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              {isHi ? 'वर्षफल एवं ताजिक वार्षिक कुंडली' : 'Varshaphal & Tajika Annual Horoscope'}
            </h2>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1 font-mono tabular-nums">
              {isHi
                ? `सूर्य प्रवेश (Solar Return): ${varshData.solarReturnLocal} (UTC ${varshData.solarReturnUtc.slice(0, 19)}) · पूर्ण आयु: ${varshData.age}`
                : `Exact Solar Return: ${varshData.solarReturnLocal} (UTC ${varshData.solarReturnUtc.slice(0, 19)}) · Completed Age: ${varshData.age}`}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="tajika-year" className="text-[#6B6257] dark:text-[#A39A8E]">
              {isHi ? 'लक्ष्य वर्ष:' : 'Target Year:'}
            </label>
            <input
              id="tajika-year"
              type="number"
              min={birthYear}
              max={birthYear + 110}
              value={targetYear}
              onChange={(e) => setTargetYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-24 px-2.5 py-1.5 font-mono rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div>
            <KundaliChartSVG
              title={isHi ? `वर्ष कुंडली (${varshData.targetYear})` : `Varsha Kundali (${varshData.targetYear})`}
              subtitle={
                isHi
                  ? `मुंथा: ${trRashi(varshData.munthaSign, language)} (भाव ${varshData.munthaHouse})`
                  : `Muntha: ${RASHIS[varshData.munthaSign].short} (H${varshData.munthaHouse})`
              }
              style={bundle.settings.chartStyle}
              ascendantSign={varshData.varshaLagnaSign}
              planets={varshTokens}
              language={language}
            />
          </div>
          <div className="lg:col-span-2 space-y-4">
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
                <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'वर्ष लग्न' : 'Varsha Lagna'}</dt>
                <dd className="font-semibold text-sm mt-1">{trRashi(varshData.varshaLagnaSign, language)} ({formatDMS(varshData.varshaLagnaDeg)})</dd>
              </div>
              <div className="p-3 rounded border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
                <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'मुंथा स्थिति' : 'Muntha Placement'}</dt>
                <dd className="font-semibold text-sm mt-1">
                  {trRashi(varshData.munthaSign, language)} · {isHi ? `भाव ${varshData.munthaHouse}` : `House ${varshData.munthaHouse}`}
                </dd>
              </div>
              <div className="p-3 rounded border border-[#9A3412]/40 dark:border-[#D97706]/40 bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
                <dt className="text-[#9A3412] dark:text-[#F59E0B]">{isHi ? 'वर्षेश (वर्ष स्वामी)' : 'Varshesh (Year Lord)'}</dt>
                <dd className="font-semibold text-sm mt-1">{trPlanet(varshData.varshesh, language)}</dd>
              </div>
            </dl>

            <div className="p-3.5 rounded-md border border-[#E2DACB] dark:border-[#2D2924] text-xs">
              <div className="font-semibold mb-1.5">{isHi ? 'पंचाधिकारी (पाँच मुख्य अधिकारी ग्रह)' : 'Panchadhikari (Five Office Bearers)'}</div>
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[#575047] dark:text-[#B8AFA3]">
                <span>{isHi ? 'मुंथा स्वामी:' : 'Muntha Lord:'} <strong>{trPlanet(varshData.panchadhikari.munthaLord, language)}</strong></span>
                <span>{isHi ? 'जन्म लग्नेश:' : 'Birth Lagna Lord:'} <strong>{trPlanet(varshData.panchadhikari.birthLagnaLord, language)}</strong></span>
                <span>{isHi ? 'वर्ष लग्नेश:' : 'Varsha Lagna Lord:'} <strong>{trPlanet(varshData.panchadhikari.varshaLagnaLord, language)}</strong></span>
                <span>{isHi ? 'त्रिराशि पति:' : 'Tri-Rashi Pati:'} <strong>{trPlanet(varshData.panchadhikari.triRashiPati, language)}</strong></span>
                <span>{isHi ? 'दिन/रात्रि पति:' : 'Din/Ratri Pati:'} <strong>{trPlanet(varshData.panchadhikari.dinRatriPati, language)}</strong></span>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
                  <tr>
                    <th className="py-2 px-3">{isHi ? 'मुद्दा दशा स्वामी' : 'Mudda Dasha Lord'}</th>
                    <th className="py-2 px-3 font-mono">{isHi ? 'प्रारंभ तिथि' : 'Start Date'}</th>
                    <th className="py-2 px-3 font-mono">{isHi ? 'समाप्ति तिथि' : 'End Date'}</th>
                    <th className="py-2 px-3 font-mono text-right">{isHi ? 'दिन' : 'Days'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
                  {varshData.muddaDasha.map((m) => (
                    <tr key={m.lord}>
                      <td className="py-1.5 px-3 font-medium">{trPlanet(m.lord, language)}</td>
                      <td className="py-1.5 px-3 font-mono tabular-nums">{m.startDate}</td>
                      <td className="py-1.5 px-3 font-mono tabular-nums">{m.endDate}</td>
                      <td className="py-1.5 px-3 font-mono tabular-nums text-right">{m.days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <h3 className="font-serif text-xl font-semibold mb-2">{isHi ? 'ताजिक सहम (वार्षिक संवेदनशील बिंदु)' : 'Tajika Sahams (Annual Sensitive Points)'}</h3>
            <div className="border border-[#E2DACB] dark:border-[#2D2924] rounded-md overflow-hidden">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
                  <tr>
                    <th className="py-2 px-3">{isHi ? 'सहम' : 'Saham'}</th>
                    <th className="py-2 px-3">{isHi ? 'राशि' : 'Sign'}</th>
                    <th className="py-2 px-3 text-right font-mono">{isHi ? 'अंश' : 'Degree'}</th>
                    <th className="py-2 px-3 text-center font-mono">{isHi ? 'भाव' : 'House'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
                  {varshData.sahams.map((s) => (
                    <tr key={s.sanskrit}>
                      <td className="py-1.5 px-3 font-medium">{s.sanskrit} ({s.name})</td>
                      <td className="py-1.5 px-3">{trRashi(s.rashi, language)}</td>
                      <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatDMS(s.degree)}</td>
                      <td className="py-1.5 px-3 text-center font-mono">{s.house}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="font-serif text-xl font-semibold mb-2">{isHi ? 'सक्रिय ताजिक योग (इत्थसाल एवं ईशराफ)' : 'Active Tajika Yogas (Ithasala & Easarpha)'}</h3>
            <div className="divide-y divide-[#E2DACB] dark:divide-[#2D2924] border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
              {varshData.tajikaYogas.length === 0 ? (
                <div className="p-4 text-xs text-[#6B6257]">
                  {isHi ? 'सूर्य प्रवेश के समय कोई निकट-अंशीय ताजिक योग सक्रिय नहीं है।' : 'No tight orb Tajika planetary aspects active at Solar Return.'}
                </div>
              ) : (
                varshData.tajikaYogas.map((ty, idx) => (
                  <div key={idx} className="p-3 text-xs">
                    <div className="flex items-baseline justify-between">
                      <span className="font-semibold">{ty.name} ({ty.planets})</span>
                      <span className={`font-mono ${ty.nature === 'Favorable' ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#B45309] dark:text-[#F59E0B]'}`}>
                        {isHi ? `अंतर ${ty.orbDeg}° · ${ty.nature === 'Favorable' ? 'शुभ' : 'चुनौतीपूर्ण'}` : `Orb ${ty.orbDeg}° · ${ty.nature}`}
                      </span>
                    </div>
                    <p className="text-[#6B6257] dark:text-[#A39A8E] mt-1">{ty.description}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'predictions') {
    const categories = ['All', ...Array.from(new Set(bundle.predictions.map((p) => p.category)))];
    const visibleRules =
      predCategory === 'All'
        ? bundle.predictions
        : bundle.predictions.filter((p) => p.category === predCategory);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              {isHi ? 'नियम-आधारित शास्त्रीय जीवन फलादेश' : 'Deterministic Rule-Based Life Predictions'}
            </h2>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1 max-w-2xl">
              {isHi
                ? 'प्रत्येक फलादेश आपकी गणना की गई कुंडली के वास्तविक घटकों (भावेश, ग्रह बल, षड्बल, अष्टकवर्ग, वर्ग कुंडली, केपी उपस्वामी व दशा) से शास्त्रीय प्रमाण सहित प्राप्त होता है।'
                : 'Every reading below is triggered strictly from calculated Kundali parameters (house lords, dignities, Shadbala, Ashtakavarga, Vargas, KP Sub Lords, and Dashas) with classical scripture attribution.'}
            </p>
          </div>
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleExplainWithAI}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border border-[#9A3412] dark:border-[#D97706] text-[#9A3412] dark:text-[#F59E0B] hover:bg-[#9A3412]/10 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {aiLoading ? (isHi ? 'व्याख्या तैयार हो रही है...' : 'Synthesizing Rules...') : t.explainAi}
          </button>
        </div>

        {aiError && (
          <div className="p-3.5 text-xs rounded-md border border-[#B91C1C]/40 bg-[#B91C1C]/5 text-[#B91C1C] dark:text-[#F87171]">
            {aiError}
          </div>
        )}

        {aiExplanation && (
          <div className="p-5 rounded-md border border-[#D8CEBC] dark:border-[#3A342C] bg-[#F3EFE6]/70 dark:bg-[#1B1814] space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-[#9A3412] dark:text-[#F59E0B]">
                {isHi ? 'आपके कुंडली नियमों का सरल भाषा सारांश' : 'Plain-Language Synthesis of Your Deterministic Rules'}
              </h3>
              <button
                type="button"
                onClick={() => setAiExplanation(null)}
                className="text-xs text-[#6B6257] hover:underline"
              >
                {isHi ? 'बंद करें' : 'Dismiss'}
              </button>
            </div>
            <div className="text-sm leading-relaxed text-[#1C1917] dark:text-[#E5DFD5] whitespace-pre-line max-w-3xl">
              {aiExplanation.text}
            </div>
            <p className="text-[11px] text-[#6B6257] dark:text-[#A39A8E] pt-2 border-t border-[#E2DACB] dark:border-[#2D2924]">
              {aiExplanation.disclaimer}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setPredCategory(cat)}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap ${
                predCategory === cat
                  ? 'bg-[#9A3412] dark:bg-[#D97706] text-white border-[#9A3412] dark:border-[#D97706]'
                  : 'border-[#D8CEBC] dark:border-[#342E27] text-[#575047] dark:text-[#B8AFA3] hover:bg-[#F3EFE6] dark:hover:bg-[#1E1B17]'
              }`}
            >
              {trPredCategory(cat, language)}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[#E2DACB] dark:divide-[#2D2924] border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
          {visibleRules.map((rule) => (
            <article key={rule.ruleId} className="p-5 bg-[#FBF9F5] dark:bg-[#141210] space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs text-[#9A3412] dark:text-[#F59E0B] font-medium">{trPredCategory(rule.category, language)}</span>
                  <span className="mx-2 text-[#8A8073]">·</span>
                  <span className="text-xs font-mono text-[#6B6257] dark:text-[#A39A8E]">{rule.ruleId}</span>
                  <h3 className="font-serif text-xl font-semibold text-[#1C1917] dark:text-[#F2EDE4] mt-0.5">
                    {isHi ? trPredCategory(rule.category, language) : rule.title}
                  </h3>
                </div>
                <div className="text-xs font-mono text-[#6B6257] dark:text-[#A39A8E]">
                  <span
                    className={
                      rule.polarity === 'Supportive'
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : rule.polarity === 'Cautionary'
                        ? 'text-[#B91C1C] dark:text-[#F87171]'
                        : ''
                    }
                  >
                    {trPolarity(rule.polarity, language)}
                  </span>
                  {!isHi && <span> · {rule.timePeriod}</span>}
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#1C1917] dark:text-[#E5DFD5] max-w-3xl">
                {isHi ? rule.interpretationHi : rule.interpretationEn}
              </p>

              <div className="pt-2 border-t border-[#EFE9DC] dark:border-[#25211C] text-xs text-[#6B6257] dark:text-[#A39A8E] space-y-1">
                {!isHi && (
                  <>
                    <div><strong>Calculated Trigger:</strong> {rule.conditionsSummary}</div>
                    <div><strong>Exceptions Evaluated:</strong> {rule.exceptionsChecked}</div>
                  </>
                )}
                <div><strong>{isHi ? 'शास्त्रीय संदर्भ:' : 'Classical Reference:'}</strong> {rule.sourceRef}</div>
              </div>
            </article>
          ))}
        </div>

        <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] italic">{t.disclaimerNote}</p>
      </div>
    );
  }

  if (mode === 'worksheet') {
    const toggleWidget = (id: string) => {
      setWidgets((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    };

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

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#E2DACB] dark:border-[#2D2924]">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              {isHi ? 'कस्टम ज्योतिष वर्कशीट' : 'Customizable Astrologer Worksheet'}
            </h2>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
              {isHi
                ? 'एक ही स्क्रीन पर अपनी पसंद के चार्ट व सारणियाँ चुनें और उन्हें Firebase क्लाउड में सहेजें।'
                : 'Toggle the panels you read simultaneously on one screen and save your custom layout to Firebase Firestore.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={wsTitle}
              onChange={(e) => setWsTitle(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
            />
            <button
              type="button"
              onClick={async () => {
                setWsMessage(null);
                try {
                  if (!userEmail) {
                    const ok = await onSignIn();
                    if (!ok) return;
                  }
                  await onSaveWorksheet(wsTitle, widgets);
                  setWsMessage(isHi ? 'वर्कशीट लेआउट क्लाउड में सहेजा गया।' : 'Worksheet layout saved to Firebase Firestore.');
                } catch (err) {
                  setWsMessage(err instanceof Error ? err.message : 'Unable to save worksheet layout.');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white transition-colors whitespace-nowrap"
            >
              {!userEmail && <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0 bg-white rounded-full p-0.5" />}
              {userEmail ? (isHi ? 'लेआउट सहेजें' : 'Save Layout') : (isHi ? 'सहेजने के लिए Google साइन इन' : 'Sign in with Google to Save')}
            </button>
          </div>
        </div>

        {wsMessage && <div className="text-xs text-[#9A3412] dark:text-[#F59E0B]">{wsMessage}</div>}

        <div className="flex flex-wrap gap-2">
          {ALL_WORKSHEET_WIDGETS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => toggleWidget(w.id)}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap ${
                widgets.includes(w.id)
                  ? 'border-[#9A3412] dark:border-[#D97706] bg-[#9A3412]/10 text-[#9A3412] dark:text-[#F59E0B] font-medium'
                  : 'border-[#D8CEBC] dark:border-[#342E27] text-[#6B6257] dark:text-[#A39A8E]'
              }`}
            >
              {widgets.includes(w.id) ? '✓ ' : '+ '}{isHi ? w.hi : w.en}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {widgets.includes('D1') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <KundaliChartSVG title={t.lagnaChart} style={bundle.settings.chartStyle} ascendantSign={ascSign} planets={lagnaTokens} language={language} />
            </div>
          )}
          {widgets.includes('D9') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <KundaliChartSVG
                title={t.navamshaChart}
                style={bundle.settings.chartStyle}
                ascendantSign={bundle.divisionals.D9.ascendantSign}
                planets={(Object.keys(bundle.divisionals.D9.planets) as VedicPlanetId[]).map((id) => {
                  const natal = bundle.vedicPlanets.find((p) => p.id === id);
                  return {
                    id,
                    rashiIndex: bundle.divisionals.D9.planets[id].rashiIndex,
                    degree: bundle.divisionals.D9.planets[id].degree,
                    nakshatraIndex: natal?.nakshatraIndex,
                    pada: natal?.pada,
                    isRetrograde: bundle.divisionals.D9.planets[id].isRetrograde,
                    isCombust: natal?.isCombust,
                  };
                })}
                language={language}
              />
            </div>
          )}
          {widgets.includes('D10') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <KundaliChartSVG
                title={isHi ? 'दशमांश (D10)' : 'Dashamsha (D10)'}
                style={bundle.settings.chartStyle}
                ascendantSign={bundle.divisionals.D10.ascendantSign}
                planets={(Object.keys(bundle.divisionals.D10.planets) as VedicPlanetId[]).map((id) => {
                  const natal = bundle.vedicPlanets.find((p) => p.id === id);
                  return {
                    id,
                    rashiIndex: bundle.divisionals.D10.planets[id].rashiIndex,
                    degree: bundle.divisionals.D10.planets[id].degree,
                    nakshatraIndex: natal?.nakshatraIndex,
                    pada: natal?.pada,
                    isRetrograde: bundle.divisionals.D10.planets[id].isRetrograde,
                    isCombust: natal?.isCombust,
                  };
                })}
                language={language}
              />
            </div>
          )}
          {widgets.includes('CHANDRA') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <KundaliChartSVG
                title={t.chandraChart}
                style={bundle.settings.chartStyle}
                ascendantSign={bundle.vedicPlanets.find((p) => p.id === 'Moon')!.rashiIndex}
                planets={lagnaTokens}
                language={language}
              />
            </div>
          )}
          {widgets.includes('BHAVA') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <KundaliChartSVG title={t.bhavaChalit} style={bundle.settings.chartStyle} ascendantSign={ascSign} planets={lagnaTokens} language={language} useHouseOverride />
            </div>
          )}
          {widgets.includes('PLANETS') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] overflow-x-auto">
              <h3 className="font-serif text-lg font-semibold mb-2">{isHi ? 'ग्रह स्थिति (अंश)' : 'Planetary Longitudes'}</h3>
              <table className="w-full text-xs font-mono tabular-nums">
                <tbody>
                  {bundle.vedicPlanets.map((p) => (
                    <tr key={p.id} className="border-t border-[#EFE9DC] dark:border-[#25211C]">
                      <td className="py-1 font-sans font-medium">{trPlanet(p.id, language)}</td>
                      <td className="py-1 font-sans">{trRashi(p.rashiIndex, language)}</td>
                      <td className="py-1 text-right">{formatDMS(p.degreeInRashi)}</td>
                      <td className="py-1 text-right font-sans text-[#6B6257]">
                        {trNakshatra(p.nakshatraIndex, language)} {isHi ? `पद ${p.pada}` : `P${p.pada}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {widgets.includes('DASHAS') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <h3 className="font-serif text-lg font-semibold mb-2">{isHi ? 'विंशोत्तरी महादशा' : 'Vimshottari Mahadashas'}</h3>
              <table className="w-full text-xs font-mono tabular-nums">
                <tbody>
                  {bundle.dashas.vimshottariMahadashas.map((d) => (
                    <tr key={d.lord} className={`border-t border-[#EFE9DC] dark:border-[#25211C] ${d.isCurrent ? 'text-[#9A3412] dark:text-[#F59E0B] font-semibold' : ''}`}>
                      <td className="py-1 font-sans">{trPlanet(d.lord, language)}</td>
                      <td className="py-1">{d.startDate}</td>
                      <td className="py-1 text-right">{d.endDate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {widgets.includes('KP_CUSPS') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <h3 className="font-serif text-lg font-semibold mb-2">{isHi ? 'केपी भाव उपस्वामी' : 'KP Cusp Sub Lords'}</h3>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                {bundle.kp.cusps.map((c) => (
                  <div key={c.house} className="p-1.5 border border-[#EFE9DC] dark:border-[#25211C] rounded">
                    {isHi ? `भाव ${c.house}` : `H${c.house}`}: {trPlanetShort(c.signLord, language)}/{trPlanetShort(c.starLord, language)}/
                    <strong className="text-[#9A3412] dark:text-[#F59E0B]">{trPlanetShort(c.subLord, language)}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
          {widgets.includes('SAV') && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
              <h3 className="font-serif text-lg font-semibold mb-2">
                {isHi ? `सर्वाष्टकवर्ग (${bundle.ashtakavarga.savTotal} बिंदु)` : `Sarvashtakavarga (${bundle.ashtakavarga.savTotal} Bindus)`}
              </h3>
              <div className="grid grid-cols-4 gap-2 text-xs font-mono tabular-nums">
                {bundle.ashtakavarga.sarvashtakavarga.map((v, idx) => (
                  <div key={idx} className="p-1.5 border border-[#EFE9DC] dark:border-[#25211C] rounded flex justify-between">
                    <span>{isHi ? RASHIS[idx].hi : RASHIS[idx].short}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'compare' && compareBundle) {
    const cAsc = Math.floor(compareBundle.astro.ascendantSidereal / 30) % 12;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#E2DACB] dark:border-[#2D2924]">
          <div>
            <h2 className="font-serif text-2xl font-semibold">
              {isHi ? 'द्वि-कुंडली तुलनात्मक अध्ययन' : 'Side-by-Side Chart Comparison'}
            </h2>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
              {isHi
                ? 'सक्रिय कुंडली और किसी भी सहेजी गई या कस्टम कुंडली के बीच लग्न, ग्रह स्थिति और भाव संबंध की तुलना करें।'
                : 'Compare planetary placements, Ascendants, and Nakshatras between the active Kundali and any saved or custom chart.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {savedProfiles.length > 0 && (
              <select
                onChange={(e) => {
                  const found = savedProfiles.find((p) => p.id === e.target.value);
                  if (found) setCompareInput(found);
                }}
                defaultValue=""
                className="px-2.5 py-1.5 rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
              >
                <option value="" disabled>{isHi ? 'सहेजी गई कुंडली चुनें...' : 'Load Saved Profile...'}</option>
                {savedProfiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.birthDate})</option>
                ))}
              </select>
            )}
            <ModernDatePicker
              compact
              value={compareInput.birthDate}
              onChange={(nextIso) => setCompareInput({ ...compareInput, birthDate: nextIso })}
              language={language}
              className="w-36"
            />
            <ModernTimePicker
              compact
              value={compareInput.birthTime}
              onChange={(nextTime) => setCompareInput({ ...compareInput, birthTime: nextTime })}
              language={language}
              className="w-36"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <KundaliChartSVG
            title={isHi ? `कुंडली अ: ${bundle.input.name}` : `Chart A: ${bundle.input.name}`}
            subtitle={`${bundle.input.birthDate} · ${trRashi(ascSign, language)}`}
            style={bundle.settings.chartStyle}
            ascendantSign={ascSign}
            planets={bundle.vedicPlanets.map((p) => ({
              id: p.id as VedicPlanetId,
              rashiIndex: p.rashiIndex,
              degree: p.degreeInRashi,
              siderealLongitude: p.siderealLongitude,
              nakshatraIndex: p.nakshatraIndex,
              pada: p.pada,
              dignity: p.dignity,
              isRetrograde: p.isRetrograde,
              isCombust: p.isCombust,
            }))}
            language={language}
          />
          <KundaliChartSVG
            title={isHi ? `कुंडली ब: ${compareBundle.input.name}` : `Chart B: ${compareBundle.input.name}`}
            subtitle={`${compareBundle.input.birthDate} · ${trRashi(cAsc, language)}`}
            style={bundle.settings.chartStyle}
            ascendantSign={cAsc}
            planets={compareBundle.vedicPlanets.map((p) => ({
              id: p.id as VedicPlanetId,
              rashiIndex: p.rashiIndex,
              degree: p.degreeInRashi,
              siderealLongitude: p.siderealLongitude,
              nakshatraIndex: p.nakshatraIndex,
              pada: p.pada,
              dignity: p.dignity,
              isRetrograde: p.isRetrograde,
              isCombust: p.isCombust,
            }))}
            language={language}
          />
        </div>

        <div className="overflow-x-auto border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
              <tr>
                <th className="py-2 px-3">{isHi ? 'ग्रह' : 'Planet'}</th>
                <th className="py-2 px-3">{isHi ? 'कुंडली अ राशि व अंश' : 'Chart A Sign & Deg'}</th>
                <th className="py-2 px-3">{isHi ? 'कुंडली ब राशि व अंश' : 'Chart B Sign & Deg'}</th>
                <th className="py-2 px-3 font-mono">{isHi ? 'अ लग्न से ब का भाव' : 'B’s House in A’s Lagna'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
              {bundle.vedicPlanets.map((pA, idx) => {
                const pB = compareBundle.vedicPlanets[idx];
                const houseInA = ((pB.rashiIndex - ascSign + 12) % 12) + 1;
                return (
                  <tr key={pA.id}>
                    <td className="py-2 px-3 font-semibold">{trPlanet(pA.id, language)}</td>
                    <td className="py-2 px-3 font-mono tabular-nums">{trRashi(pA.rashiIndex, language)} {formatDMS(pA.degreeInRashi)}</td>
                    <td className="py-2 px-3 font-mono tabular-nums">{trRashi(pB.rashiIndex, language)} {formatDMS(pB.degreeInRashi)}</td>
                    <td className="py-2 px-3 font-mono">{isHi ? `भाव ${houseInA}` : `House ${houseInA}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Complete Janma Patrika PDF Dossier & Iframe-Safe Print View
  const moonP = bundle.vedicPlanets.find((p) => p.id === 'Moon')!;
  const lagnaTokens: ChartPlanetToken[] = bundle.vedicPlanets.map((p) => ({
    id: p.id as VedicPlanetId,
    rashiIndex: p.rashiIndex,
    house: p.houseBhava,
    degree: p.degreeInRashi,
    isRetrograde: p.isRetrograde,
  }));
  const presentYogas = bundle.yogas.filter((y) => y.category !== 'Dosha' && y.present);
  const presentDoshas = bundle.yogas.filter((y) => y.category === 'Dosha' && y.present);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print pb-4 border-b border-[#E2DACB] dark:border-[#2D2924]">
        <div>
          <h2 className="font-serif text-2xl font-semibold">
            {isHi ? 'संपूर्ण जन्म पत्रिका एवं पीडीएफ रिपोर्ट' : 'Complete Janma Patrika & PDF Dossier'}
          </h2>
          <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
            {isHi
              ? 'चार्ट, ग्रह स्थिति, विंशोत्तरी दशा, सक्रिय योग-दोष, शास्त्रीय उपाय और फलादेश सहित A4 पीडीएफ सीधे डाउनलोड या प्रिंट करें।'
              : 'Direct A4 PDF download and print-ready manuscript containing charts, planetary ephemeris, Dashas, active Doshas, Shastric remedies, and classical predictions.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={Boolean(pdfProgress)}
            onClick={() => { void handleDownloadPdf(); }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {pdfProgress ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {pdfProgress || t.downloadPdf}
          </button>
          <button
            type="button"
            disabled={Boolean(pdfProgress)}
            onClick={handlePrintDossier}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#342E27] text-[#1C1917] dark:text-[#F2EDE4] hover:bg-[#EFE9DC] dark:hover:bg-[#221E1A] transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <Printer className="w-4 h-4" />
            {t.printNow}
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="no-print p-3.5 text-xs rounded-md border border-[#B91C1C]/40 bg-[#B91C1C]/5 text-[#B91C1C] dark:text-[#F87171]">
          {pdfError}
        </div>
      )}
      {pdfSuccess && (
        <div className="no-print p-3.5 text-xs rounded-md border border-[#15803D]/35 bg-[#15803D]/5 text-[#15803D] dark:text-[#4ADE80]">
          {pdfSuccess}
        </div>
      )}

      {/* Archival White-Paper Multi-Page Manuscript (Always crisp dark charcoal ink on light archival paper for PDF fidelity) */}
      <div
        ref={dossierRef}
        className="rounded-md border border-[#D8CEBC] bg-white text-[#1C1917] divide-y divide-[#E2DACB] overflow-hidden"
      >
        {/* PAGE 1: Header, Metadata & 4 Core Charts */}
        <section className="patrika-page bg-white text-[#1C1917] p-6 sm:p-8 space-y-6">
          <div className="text-center border-b border-[#E2DACB] pb-4">
            <div className="text-[11px] font-mono tracking-[0.16em] uppercase text-[#9A3412] font-semibold">
              {isHi ? 'ग्रहगणित संपूर्ण जन्म पत्रिका' : 'GRAHAGANITA COMPLETE JANMA PATRIKA'}
            </div>
            <h1 className="font-serif text-3xl font-bold mt-1 text-[#1C1917]">{bundle.input.name}</h1>
            <p className="text-xs font-mono mt-1.5 text-[#575047]">
              {bundle.input.birthDate} · {bundle.input.birthTime} · {bundle.input.placeName} ({bundle.input.latitude.toFixed(4)}°, {bundle.input.longitude.toFixed(4)}°)
            </p>
          </div>

          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-[#E2DACB] rounded-md p-3.5 bg-[#FAF8F3]">
            <div>
              <dt className="text-[#6B6257]">{isHi ? 'लग्न (उदय राशि)' : 'Ascendant (Lagna)'}</dt>
              <dd className="font-semibold text-[#1C1917] mt-0.5">
                {trRashi(ascSign, language)} · {formatDMS(bundle.astro.ascendantSidereal % 30)}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B6257]">{isHi ? 'जन्म राशि (चंद्र)' : 'Moon Sign (Rashi)'}</dt>
              <dd className="font-semibold text-[#1C1917] mt-0.5">{trRashi(moonP.rashiIndex, language)}</dd>
            </div>
            <div>
              <dt className="text-[#6B6257]">{isHi ? 'जन्म नक्षत्र व पद' : 'Birth Nakshatra'}</dt>
              <dd className="font-semibold text-[#1C1917] mt-0.5">
                {trNakshatra(moonP.nakshatraIndex, language)} · {isHi ? `पद ${moonP.pada}` : `Pada ${moonP.pada}`}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B6257]">{isHi ? 'अयनांश' : 'Ayanamsa'}</dt>
              <dd className="font-semibold text-[#1C1917] mt-0.5">
                {trAyanamsaName(bundle.astro.ayanamsaName, language)} ({formatDMS(bundle.astro.ayanamsaDeg)})
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <KundaliChartSVG
              title={t.lagnaChart}
              subtitle={trRashi(ascSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={ascSign}
              planets={lagnaTokens}
              language={language}
              forceLight
            />
            <KundaliChartSVG
              title={t.navamshaChart}
              subtitle={trRashi(bundle.divisionals.D9.ascendantSign, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={bundle.divisionals.D9.ascendantSign}
              planets={(Object.keys(bundle.divisionals.D9.planets) as VedicPlanetId[]).map((id) => ({
                id,
                rashiIndex: bundle.divisionals.D9.planets[id].rashiIndex,
              }))}
              language={language}
              forceLight
            />
            <KundaliChartSVG
              title={t.chandraChart}
              subtitle={trRashi(moonP.rashiIndex, language)}
              style={bundle.settings.chartStyle}
              ascendantSign={moonP.rashiIndex}
              planets={lagnaTokens}
              language={language}
              forceLight
            />
            <KundaliChartSVG
              title={t.bhavaChalit}
              subtitle={bundle.settings.houseSystem.toUpperCase()}
              style={bundle.settings.chartStyle}
              ascendantSign={ascSign}
              planets={lagnaTokens}
              language={language}
              useHouseOverride
              forceLight
            />
          </div>
        </section>

        {/* PAGE 2: Planetary Ephemeris & Vimshottari Mahadasha Schedule */}
        <section className="patrika-page bg-white text-[#1C1917] p-6 sm:p-8 space-y-6">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1C1917] mb-3">
              {isHi ? 'ग्रह स्पष्ट, नक्षत्र एवं बलाबल सारणी' : 'Planetary Ephemeris, Nakshatra & Dignities'}
            </h3>
            <table className="w-full text-xs border-collapse border border-[#E2DACB]">
              <thead className="bg-[#F3EFE6] text-[#1C1917]">
                <tr>
                  <th className="py-2 px-2.5 text-left border-b border-[#E2DACB]">{isHi ? 'ग्रह' : 'Planet'}</th>
                  <th className="py-2 px-2.5 text-left border-b border-[#E2DACB]">{isHi ? 'राशि' : 'Sign'}</th>
                  <th className="py-2 px-2.5 text-right border-b border-[#E2DACB] font-mono">{isHi ? 'अंश' : 'Degree'}</th>
                  <th className="py-2 px-2.5 text-center border-b border-[#E2DACB] font-mono">{isHi ? 'भाव' : 'House'}</th>
                  <th className="py-2 px-2.5 text-left border-b border-[#E2DACB]">{isHi ? 'नक्षत्र / पद' : 'Nakshatra'}</th>
                  <th className="py-2 px-2.5 text-left border-b border-[#E2DACB]">{isHi ? 'उपस्वामी' : 'Sub Lord'}</th>
                  <th className="py-2 px-2.5 text-left border-b border-[#E2DACB]">{isHi ? 'अवस्था / बल' : 'Dignity'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC]">
                {bundle.vedicPlanets.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 px-2.5 font-semibold text-[#1C1917]">
                      {trPlanet(p.id, language)}
                      {p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? (isHi ? ' (व)' : ' (R)') : ''}
                      {p.isCombust ? (isHi ? ' · अस्त' : ' · C') : ''}
                    </td>
                    <td className="py-2 px-2.5">{trRashi(p.rashiIndex, language)}</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">{formatDMS(p.degreeInRashi)}</td>
                    <td className="py-2 px-2.5 text-center font-mono">{p.houseWholeSign}</td>
                    <td className="py-2 px-2.5">
                      {trNakshatra(p.nakshatraIndex, language)} · {isHi ? `पद ${p.pada}` : `P${p.pada}`}
                    </td>
                    <td className="py-2 px-2.5">{trPlanet(p.subLord, language)}</td>
                    <td className="py-2 px-2.5">
                      {trDignity(p.dignity, language)} · {trAvastha(p.baladiAvastha, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                {isHi ? 'विंशोत्तरी महादशा चक्र' : 'Vimshottari Mahadasha Schedule'}
              </h3>
              <span className="text-xs font-mono text-[#575047]">
                {isHi
                  ? `जन्म शेष दशा: ${trPlanet(bundle.dashas.vimshottariBalance.lord, language)} ${bundle.dashas.vimshottariBalance.years}व ${bundle.dashas.vimshottariBalance.months}मा ${bundle.dashas.vimshottariBalance.days}दि`
                  : `Birth Balance: ${bundle.dashas.vimshottariBalance.lord} ${bundle.dashas.vimshottariBalance.years}y ${bundle.dashas.vimshottariBalance.months}m ${bundle.dashas.vimshottariBalance.days}d`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 text-xs font-mono tabular-nums">
              {bundle.dashas.vimshottariMahadashas.map((d) => (
                <div
                  key={d.lord}
                  className={`p-2.5 border rounded ${
                    d.isCurrent ? 'border-[#9A3412] bg-[#FAF4EC]' : 'border-[#E2DACB] bg-white'
                  }`}
                >
                  <div className="font-sans font-semibold text-[#1C1917] flex items-center justify-between">
                    <span>{trPlanet(d.lord, language)}</span>
                    {d.isCurrent && (
                      <span className="text-[10px] font-mono text-[#9A3412]">
                        {isHi ? 'वर्तमान' : 'ACTIVE'}
                      </span>
                    )}
                  </div>
                  <div className="text-[#575047] mt-0.5">{d.startDate} → {d.endDate}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PAGE 3: Active Yogas, Calibrated Dosha Audit & Permanent Shastric Remedies */}
        <section className="patrika-page bg-white text-[#1C1917] p-6 sm:p-8 space-y-6">
          <div>
            <h3 className="font-serif text-xl font-semibold text-[#1C1917] mb-2.5">
              {isHi ? 'कुंडली में सक्रिय शुभ योग' : 'Active Classical Yogas'}
            </h3>
            {presentYogas.length === 0 ? (
              <p className="text-xs text-[#6B6257]">
                {isHi
                  ? 'मानक प्रमुख राजयोग सक्रिय नहीं हैं; विस्तृत ग्रह फलादेश अगले पृष्ठ पर देखें।'
                  : 'No headline classical Raj/Mahapurusha Yogas detected; see house-lord analysis on the next page.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {presentYogas.map((y) => (
                  <div key={y.id} className="p-3 rounded border border-[#E2DACB] bg-[#FAF8F3] text-xs space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif font-semibold text-sm text-[#1C1917]">
                        {isHi ? y.nameHi ?? y.name : y.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#15803D] font-semibold">
                        {trYogaCategory(y.category, language)} · {trStrength(y.strength, language)}
                      </span>
                    </div>
                    <p className="text-[#575047] leading-relaxed">
                      {isHi ? y.interpretationHi ?? y.interpretation : y.interpretation}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
              {isHi ? 'दोष परीक्षण एवं स्थायी शास्त्रीय शांति उपाय' : 'Calibrated Dosha Audit & Authentic Shastric Remedies'}
            </h3>
            {presentDoshas.length === 0 ? (
              <div className="p-4 rounded border border-[#15803D]/30 bg-[#F3FAF5] text-xs text-[#15803D]">
                {isHi
                  ? 'इस जन्म कुंडली में कोई प्रमुख दोष (मंगल, कालसर्प, केमद्रुम, पितृ, ग्रहण, शापित, गुरु-चांडाल या गंडमूल) सक्रिय नहीं पाया गया है। किसी विशेष दोष शांति अनुष्ठान की आवश्यकता नहीं है।'
                  : 'No major classical Doshas (Mangal, Kaal Sarp, Kemadruma, Pitra, Grahan, Shrapit, Guru-Chandal, or Gandmool) are active in this natal chart. No remedial ritual is required.'}
              </div>
            ) : (
              <div className="space-y-4">
                {presentDoshas.map((d) => (
                  <div key={d.id} className="p-4 rounded border border-[#E2DACB] bg-white space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-serif text-base font-semibold text-[#1C1917]">
                          {isHi ? d.nameHi ?? d.name : d.name}
                        </span>
                        {(isHi ? d.subtypeHi ?? d.subtype : d.subtype) && (
                          <span className="ml-2 text-xs font-mono text-[#9A3412]">
                            — {isHi ? d.subtypeHi ?? d.subtype : d.subtype}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-mono font-semibold ${
                          d.cancelled
                            ? 'text-[#15803D]'
                            : d.subStatus === 'Partial'
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {d.cancelled ? t.cancelledBhanga : d.subStatus === 'Partial' ? t.partialAnshik : t.active}
                      </span>
                    </div>
                    <p className="text-xs text-[#575047] leading-relaxed">
                      {isHi ? d.interpretationHi ?? d.interpretation : d.interpretation}
                    </p>
                    {(isHi ? d.metricsSummaryHi ?? d.metricsSummary : d.metricsSummary) && (
                      <div className="text-[11px] font-mono text-[#6B6257]">
                        {isHi ? d.metricsSummaryHi ?? d.metricsSummary : d.metricsSummary}
                      </div>
                    )}
                    <DoshaRemedyCard
                      remedy={d.remedy}
                      cancelled={Boolean(d.cancelled)}
                      language={language}
                      printLight
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* PAGE 4: Deterministic Classical Life Predictions & Disclaimer */}
        <section className="patrika-page bg-white text-[#1C1917] p-6 sm:p-8 space-y-4">
          <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
            {isHi ? 'प्रमुख शास्त्रीय जीवन फलादेश' : 'Key Deterministic Classical Life Readings'}
          </h3>
          <div className="divide-y divide-[#EFE9DC] border-t border-b border-[#E2DACB]">
            {bundle.predictions.slice(0, 8).map((r) => (
              <div key={r.ruleId} className="py-3 text-xs space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[#1C1917]">
                    {trPredCategory(r.category, language)}
                    {!isHi ? `: ${r.title}` : ''}
                  </span>
                  <span className="font-mono text-[11px] text-[#6B6257]">{trPolarity(r.polarity, language)}</span>
                </div>
                <p className="leading-relaxed text-[#2C2621]">
                  {isHi ? r.interpretationHi : r.interpretationEn}
                </p>
                <div className="text-[10px] text-[#7C7163]">
                  {isHi ? 'संदर्भ:' : 'Reference:'} {r.sourceRef}
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#6B6257] italic pt-2">
            {t.disclaimerNote}
          </p>
        </section>
      </div>
    </div>
  );
};
