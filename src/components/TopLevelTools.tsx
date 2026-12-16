import React, { useMemo, useState } from 'react';
import { CheckCircle2, Play, Search, Trash2, XCircle } from 'lucide-react';
import { formatDMS } from '../engine/astronomy.ts';
import { FEATURE_PARITY_MATRIX, KNOWLEDGE_BASE } from '../engine/knowledge.ts';
import { computeKundali } from '../engine/kundali.ts';
import { computeAshtakootaMatch } from '../engine/matchmaking.ts';
import { computePanchang } from '../engine/panchang.ts';
import { runValidationSuite, type ValidationReport } from '../engine/validation.ts';
import type {
  BirthInput,
  CalculationSettings,
  KundaliBundle,
  LanguageCode,
  MangalDoshaSchool,
} from '../engine/types.ts';
import type { SavedCloudProfile, SavedMatchRecord } from '../lib/firestoreStore.ts';
import {
  trHouse,
  trKarana,
  trKootaStatus,
  trMatchVerdict,
  trNakshatra,
  trNityaYoga,
  trPaksha,
  trPlanet,
  trRashi,
  trSadeSatiPhase,
  trTithi,
} from '../lib/i18n.ts';
import { DoshaRemedyCard } from './DoshaRemedyCard.tsx';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { LiveLocationInput, type ResolvedLocation } from './LiveLocationInput.tsx';
import { ModernDatePicker, ModernTimePicker } from './ModernDateTimePickers.tsx';

export type { SavedMatchRecord };

interface TopLevelToolsProps {
  section: 'matchmaking' | 'panchang' | 'knowledge' | 'validation';
  activeBundle: KundaliBundle;
  settings: CalculationSettings;
  language: LanguageCode;
  savedProfiles: SavedCloudProfile[];
  savedMatches: SavedMatchRecord[];
  userEmail: string | null;
  onSignIn: () => Promise<boolean>;
  onSaveMatch: (title: string, boy: BirthInput, girl: BirthInput, totalScore: number) => Promise<void>;
  onDeleteMatch: (id: string) => Promise<void>;
  onChangeMangalSchool?: (school: MangalDoshaSchool) => void;
}

export const TopLevelTools: React.FC<TopLevelToolsProps> = ({
  section,
  activeBundle,
  settings,
  language,
  savedProfiles,
  savedMatches,
  userEmail,
  onSignIn,
  onSaveMatch,
  onDeleteMatch,
  onChangeMangalSchool,
}) => {
  const isHi = language === 'hi';

  // Matchmaking state
  const [boy, setBoy] = useState<BirthInput>({
    name: 'Groom Chart',
    gender: 'male',
    birthDate: '1991-05-14',
    birthTime: '08:45:00',
    placeName: 'New Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  });
  const [girl, setGirl] = useState<BirthInput>({
    name: 'Bride Chart',
    gender: 'female',
    birthDate: '1993-09-21',
    birthTime: '17:15:00',
    placeName: 'Jaipur, India',
    latitude: 26.9124,
    longitude: 75.7873,
    timezone: 'Asia/Kolkata',
  });
  const [matchSavedMsg, setMatchSavedMsg] = useState<string | null>(null);

  // Panchang state (supports live place search + GPS coordinates)
  const [panDate, setPanDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [panLocation, setPanLocation] = useState<ResolvedLocation>({
    placeName: 'New Delhi, India',
    latitude: 28.6139,
    longitude: 77.209,
    timezone: 'Asia/Kolkata',
  });

  // Knowledge Base state
  const [kbQuery, setKbQuery] = useState('');
  const [kbTradition, setKbTradition] = useState<string>('All');

  // Validation suite state
  const [valReport, setValReport] = useState<ValidationReport | null>(null);
  const [valRunning, setValRunning] = useState(false);
  const [valTab, setValTab] = useState<'runner' | 'parity' | 'api'>('runner');

  const matchResult = useMemo(() => {
    if (section !== 'matchmaking') return null;
    const k1 = computeKundali(boy, settings);
    const k2 = computeKundali(girl, settings);
    return computeAshtakootaMatch(k1, k2);
  }, [section, boy, girl, settings]);

  const panchang = useMemo(() => {
    if (section !== 'panchang') return null;
    const activeMoon = activeBundle.vedicPlanets.find((p) => p.id === 'Moon')!.rashiIndex;
    return computePanchang(
      panDate,
      panLocation.placeName,
      panLocation.latitude,
      panLocation.longitude,
      panLocation.timezone,
      settings.ayanamsa,
      activeMoon,
    );
  }, [section, panDate, panLocation, settings.ayanamsa, activeBundle]);

  const handleRunValidation = () => {
    setValRunning(true);
    setTimeout(() => {
      const rep = runValidationSuite();
      setValReport(rep);
      setValRunning(false);
    }, 30);
  };

  if (section === 'matchmaking' && matchResult) {
    const hasAnyMatchRemedyOrBhanga =
      Boolean(matchResult.nadiDosha.remedy) ||
      Boolean(matchResult.bhakootDosha.remedy) ||
      Boolean(matchResult.mangalDosha.remedy) ||
      (matchResult.nadiDosha.present && matchResult.nadiDosha.cancelled) ||
      (matchResult.bhakootDosha.present && matchResult.bhakootDosha.cancelled);

    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E2DACB] dark:border-[#2D2924] pb-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold">
              {isHi ? 'कुंडली मिलान — अष्टकूट गुण मिलान (36 गुण)' : 'Kundali Matching — Ashtakoota Milan (36 Gunas)'}
            </h1>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
              {isHi
                ? 'शास्त्रीय नाड़ी, भकूट एवं मंगल दोष परिहार (भंग) तथा प्रामाणिक शांति उपाय सहित संपूर्ण अष्टकूट विश्लेषण।'
                : 'Full 8-Koota compatibility scoring with classical Nadi, Bhakoot, and Mangal Dosha cancellation logic and remedies.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onChangeMangalSchool && (
              <div
                role="group"
                aria-label="Mangal Dosha house convention"
                className="inline-flex p-1 rounded-md bg-[#EFE9DC] dark:bg-[#1E1B17]"
              >
                {([
                  ['north', isHi ? 'उत्तर · 1,4,7,8,12' : 'North · 1,4,7,8,12'],
                  ['south', isHi ? 'दक्षिण · 1,2,4,7,8,12' : 'South · 1,2,4,7,8,12'],
                ] as const).map(([schoolKey, label]) => (
                  <button
                    key={schoolKey}
                    type="button"
                    onClick={() => onChangeMangalSchool(schoolKey)}
                    className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded whitespace-nowrap transition-colors ${
                      (settings.mangalDoshaSchool ?? 'north') === schoolKey
                        ? 'bg-[#FBF9F5] dark:bg-[#2B2620] text-[#9A3412] dark:text-[#F59E0B]'
                        : 'text-[#6B6257] dark:text-[#A39A8E] hover:text-[#1C1917] dark:hover:text-[#F2EDE4]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={async () => {
                setMatchSavedMsg(null);
                try {
                  if (!userEmail) {
                    const ok = await onSignIn();
                    if (!ok) return;
                  }
                  await onSaveMatch(`${boy.name} & ${girl.name}`, boy, girl, matchResult.totalScore);
                  setMatchSavedMsg(
                    isHi ? 'मिलान रिपोर्ट Firebase क्लाउड में सहेजी गई।' : 'Matchmaking report saved to Firebase Firestore.',
                  );
                } catch (err) {
                  setMatchSavedMsg(err instanceof Error ? err.message : 'Unable to save matchmaking report.');
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white transition-colors whitespace-nowrap"
            >
              {!userEmail && <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0 bg-white rounded-full p-0.5" />}
              {userEmail
                ? isHi ? 'क्लाउड में सहेजें' : 'Save Report to Firestore'
                : isHi ? 'सहेजने के लिए Google साइन इन' : 'Sign in with Google to Save'}
            </button>
          </div>
        </div>

        {matchSavedMsg && <div className="text-xs text-[#9A3412] dark:text-[#F59E0B]">{matchSavedMsg}</div>}

        {/* Dual Partner Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { label: isHi ? 'पक्ष अ (वर / पुरुष)' : 'Partner A (Groom / Boy)', data: boy, setter: setBoy },
            { label: isHi ? 'पक्ष ब (वधू / स्त्री)' : 'Partner B (Bride / Girl)', data: girl, setter: setGirl },
          ].map(({ label, data, setter }) => (
            <div key={label} className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/40 dark:bg-[#1A1815] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-semibold">{label}</h3>
                {savedProfiles.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const p = savedProfiles.find((x) => x.id === e.target.value);
                      if (p) setter(p);
                    }}
                    className="text-xs px-2 py-1 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#141210]"
                  >
                    <option value="" disabled>{isHi ? 'सहेजी गई कुंडली चुनें...' : 'Load saved chart...'}</option>
                    {savedProfiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <input
                  type="text"
                  value={data.name}
                  onChange={(e) => setter({ ...data, name: e.target.value })}
                  className="px-2.5 py-1.5 rounded border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#141210]"
                  placeholder={isHi ? 'नाम' : 'Name'}
                />
                <ModernDatePicker
                  compact
                  value={data.birthDate}
                  onChange={(nextIso) => setter({ ...data, birthDate: nextIso })}
                  language={language}
                />
                <ModernTimePicker
                  compact
                  value={data.birthTime}
                  onChange={(nextTime) => setter({ ...data, birthTime: nextTime })}
                  language={language}
                />
              </div>
              <LiveLocationInput
                compact
                value={data.placeName}
                language={language}
                placeholder={isHi ? `जन्म स्थान (${data.placeName})...` : `Birthplace (${data.placeName})...`}
                onSelect={(loc) => {
                  setter({
                    ...data,
                    placeName: loc.placeName,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                    timezone: loc.timezone,
                  });
                }}
              />
              <div className="text-[11px] font-mono tabular-nums text-[#6B6257] dark:text-[#A39A8E] flex flex-wrap items-center gap-2">
                <span className="truncate max-w-[220px]">{data.placeName}</span>
                <span aria-hidden="true">·</span>
                <span>{data.latitude.toFixed(4)}°, {data.longitude.toFixed(4)}°</span>
                <span aria-hidden="true">·</span>
                <span>{data.timezone}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Overall Score Banner */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 border-y border-[#E2DACB] dark:border-[#2D2924] py-5">
          <div>
            <div className="text-xs text-[#6B6257] dark:text-[#A39A8E]">
              {isHi ? 'कुल अष्टकूट गुण' : 'Total Ashtakoota Score'}
            </div>
            <div className="font-mono tabular-nums text-3xl font-bold text-[#9A3412] dark:text-[#F59E0B] mt-1">
              {matchResult.totalScore} / 36
            </div>
            <div className="text-xs font-mono text-[#6B6257] dark:text-[#A39A8E]">
              {matchResult.percentage}% · {trMatchVerdict(matchResult.verdict, language)}
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold">{isHi ? 'नाड़ी दोष' : 'Nadi Dosha'}</div>
            <div className={matchResult.nadiDosha.present && !matchResult.nadiDosha.cancelled ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-[#15803D] dark:text-[#4ADE80]'}>
              {isHi ? matchResult.nadiDosha.reasonHi ?? matchResult.nadiDosha.reason : matchResult.nadiDosha.reason}
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold">{isHi ? 'भकूट दोष' : 'Bhakoot Dosha'}</div>
            <div className={matchResult.bhakootDosha.present && !matchResult.bhakootDosha.cancelled ? 'text-[#B91C1C] dark:text-[#F87171]' : 'text-[#15803D] dark:text-[#4ADE80]'}>
              {isHi ? matchResult.bhakootDosha.reasonHi ?? matchResult.bhakootDosha.reason : matchResult.bhakootDosha.reason}
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold">
              {isHi
                ? `मंगल दोष (${matchResult.mangalDosha.school === 'south' ? 'दक्षिण' : 'उत्तर'} लग्न)`
                : `Mangal Dosha (${matchResult.mangalDosha.school === 'south' ? 'South' : 'North'} Lagna)`}
            </div>
            <div className="font-mono text-[11px] text-[#6B6257] dark:text-[#A39A8E]">
              {isHi ? 'वर' : 'A'}:{' '}
              {matchResult.mangalDosha.boyManglik
                ? isHi ? 'सक्रिय' : 'Active'
                : matchResult.mangalDosha.boyCancelled
                ? isHi ? 'भंग' : 'Cancelled'
                : isHi ? 'नहीं' : 'None'}
              {' · '}
              {isHi ? 'वधू' : 'B'}:{' '}
              {matchResult.mangalDosha.girlManglik
                ? isHi ? 'सक्रिय' : 'Active'
                : matchResult.mangalDosha.girlCancelled
                ? isHi ? 'भंग' : 'Cancelled'
                : isHi ? 'नहीं' : 'None'}
              {matchResult.mangalDosha.paapSamyaBalanced
                ? isHi ? ' · पाप साम्य संतुलित' : ' · Paap Samya Balanced'
                : ''}
            </div>
            <div className={matchResult.mangalDosha.cancelled ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#B91C1C] dark:text-[#F87171]'}>
              {isHi
                ? matchResult.mangalDosha.cancellationReasonHi ?? matchResult.mangalDosha.cancellationReason
                : matchResult.mangalDosha.cancellationReason}
            </div>
          </div>
        </div>

        {/* 8 Koota Matrix */}
        <div className="overflow-x-auto border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
              <tr>
                <th className="py-2.5 px-3">{isHi ? 'कूट' : 'Koota'}</th>
                <th className="py-2.5 px-3">{isHi ? 'पक्ष अ (वर)' : 'Partner A'}</th>
                <th className="py-2.5 px-3">{isHi ? 'पक्ष ब (वधू)' : 'Partner B'}</th>
                <th className="py-2.5 px-3 text-right font-mono">{isHi ? 'प्राप्तांक' : 'Score'}</th>
                <th className="py-2.5 px-3">{isHi ? 'स्थिति' : 'Status'}</th>
                <th className="py-2.5 px-3">{isHi ? 'शास्त्रीय विवरण' : 'Classical Assessment'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
              {matchResult.kootas.map((k) => (
                <tr key={k.name}>
                  <td className="py-2.5 px-3 font-semibold">{isHi ? k.hindiName : `${k.name} (${k.hindiName})`}</td>
                  <td className="py-2.5 px-3">{isHi ? k.boyValueHi ?? k.boyValue : k.boyValue}</td>
                  <td className="py-2.5 px-3">{isHi ? k.girlValueHi ?? k.girlValue : k.girlValue}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {k.obtained} / {k.maxPoints}
                  </td>
                  <td className="py-2.5 px-3 font-mono">
                    <span
                      className={
                        k.status === 'Excellent' || k.status === 'Good'
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : k.status === 'Dosha'
                          ? 'text-[#B91C1C] dark:text-[#F87171]'
                          : 'text-[#B45309] dark:text-[#F59E0B]'
                      }
                    >
                      {trKootaStatus(k.status, language)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#6B6257] dark:text-[#A39A8E]">
                    {isHi ? k.noteHi ?? k.note : k.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary Note */}
        <p className="text-xs text-[#575047] dark:text-[#B8AFA3] leading-relaxed">
          {isHi ? matchResult.summaryHi ?? matchResult.summary : matchResult.summary}
        </p>

        {/* Active Matchmaking Dosha Remedies (Shastric 4-Pillar Protocol) */}
        {hasAnyMatchRemedyOrBhanga && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold">
              {isHi ? 'मिलान दोष शांति एवं स्थायी शास्त्रीय उपाय' : 'Matchmaking Dosha Remedies & Shastric Protocols'}
            </h2>
            <div className="space-y-4">
              {matchResult.nadiDosha.remedy && (
                <DoshaRemedyCard remedy={matchResult.nadiDosha.remedy} language={language} />
              )}
              {matchResult.nadiDosha.present && matchResult.nadiDosha.cancelled && !matchResult.nadiDosha.remedy && (
                <div className="p-3.5 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#141210]">
                  <div className="text-xs font-semibold mb-1">{isHi ? 'नाड़ी दोष परिहार' : 'Nadi Dosha Bhanga'}</div>
                  <DoshaRemedyCard cancelled language={language} />
                </div>
              )}

              {matchResult.bhakootDosha.remedy && (
                <DoshaRemedyCard remedy={matchResult.bhakootDosha.remedy} language={language} />
              )}
              {matchResult.bhakootDosha.present && matchResult.bhakootDosha.cancelled && !matchResult.bhakootDosha.remedy && (
                <div className="p-3.5 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#FBF9F5] dark:bg-[#141210]">
                  <div className="text-xs font-semibold mb-1">{isHi ? 'भकूट दोष परिहार' : 'Bhakoot Dosha Bhanga'}</div>
                  <DoshaRemedyCard cancelled language={language} />
                </div>
              )}

              {matchResult.mangalDosha.remedy && (
                <DoshaRemedyCard remedy={matchResult.mangalDosha.remedy} language={language} />
              )}
            </div>
          </div>
        )}

        {savedMatches.length > 0 && (
          <div>
            <h3 className="font-serif text-xl font-semibold mb-2">
              {isHi ? 'क्लाउड में सहेजे गए मिलान' : 'Saved Cloud Matchmaking History'}
            </h3>
            <div className="divide-y divide-[#E2DACB] dark:divide-[#2D2924] border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
              {savedMatches.map((m) => (
                <div key={m.id} className="p-3 flex items-center justify-between text-xs gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBoy(m.boy);
                      setGirl(m.girl);
                    }}
                    className="text-left flex-1 min-w-0 hover:underline"
                  >
                    <span className="font-semibold">{m.title}</span>
                    <span className="mx-2 text-[#8A8073]">·</span>
                    <span className="font-mono font-semibold text-[#9A3412] dark:text-[#F59E0B]">{m.totalScore} / 36</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMatch(m.id)}
                    aria-label="Delete saved match"
                    className="p-1 text-[#6B6257] hover:text-[#B91C1C]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (section === 'panchang' && panchang) {
    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2DACB] dark:border-[#2D2924] pb-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold">
              {isHi ? 'दैनिक वैदिक पंचांग, मुहूर्त एवं गोचर' : 'Daily Vedic Panchang, Muhurat & Transits'}
            </h1>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
              {isHi
                ? 'सूर्योदय-आधारित पंचांग अंग, समाप्ति समय, राहुकाल, अभिजीत मुहूर्त, साढ़ेसाती एवं ग्रह गोचर।'
                : 'Exact sunrise-anchored limbs, root-found transition end times, Rahu Kaal octants, Abhijit Muhurat, and live Gochara.'}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2.5 text-xs w-full lg:w-auto">
            <ModernDatePicker
              compact
              value={panDate}
              onChange={setPanDate}
              language={language}
              className="w-full sm:w-40 shrink-0"
            />
            <div className="w-full sm:w-auto sm:min-w-[300px] flex-1 min-w-0">
              <LiveLocationInput
                compact
                value={panLocation.placeName}
                language={language}
                placeholder={isHi ? `पंचांग स्थान (${panLocation.placeName})...` : `Panchang city (${panLocation.placeName})...`}
                onSelect={(loc) => setPanLocation(loc)}
              />
              <div className="text-[11px] font-mono tabular-nums text-[#6B6257] dark:text-[#A39A8E] mt-1">
                {panLocation.placeName} · {panLocation.latitude.toFixed(4)}°, {panLocation.longitude.toFixed(4)}° · {panLocation.timezone}
              </div>
            </div>
          </div>
        </div>

        {/* Five Limbs (Panch-Anga) */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'वार' : 'Vara (Weekday)'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">{isHi ? panchang.vara.hindiName : panchang.vara.name}</dd>
            <div className="text-[#6B6257] dark:text-[#A39A8E] mt-0.5">
              {isHi ? `स्वामी: ${trPlanet(panchang.vara.lord, language)}` : `${panchang.vara.hindiName} · Lord ${panchang.vara.lord}`}
            </div>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">
              {isHi ? `तिथि (${trPaksha(panchang.tithi.paksha, language)})` : `Tithi (${panchang.tithi.paksha})`}
            </dt>
            <dd className="font-serif text-xl font-semibold mt-1">{trTithi(panchang.tithi.name, language)}</dd>
            <div className="font-mono tabular-nums text-[#6B6257] dark:text-[#A39A8E] mt-0.5">
              {isHi ? 'समाप्ति:' : 'Ends:'} {panchang.tithi.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')} ({panchang.tithi.percentElapsed}%)
            </div>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'नक्षत्र' : 'Nakshatra'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">
              {trNakshatra(panchang.nakshatra.name, language)} {isHi ? `पद ${panchang.nakshatra.pada}` : `P${panchang.nakshatra.pada}`}
            </dd>
            <div className="font-mono tabular-nums text-[#6B6257] dark:text-[#A39A8E] mt-0.5">
              {isHi ? 'समाप्ति:' : 'Ends:'} {panchang.nakshatra.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')} · {trPlanet(panchang.nakshatra.lord, language)}
            </div>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'नित्य योग' : 'Nitya Yoga'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">{trNityaYoga(panchang.yoga.name, language)}</dd>
            <div className="font-mono tabular-nums text-[#6B6257] dark:text-[#A39A8E] mt-0.5">
              {isHi ? 'समाप्ति:' : 'Ends:'} {panchang.yoga.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')}
            </div>
          </div>
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815]">
            <dt className="text-[#6B6257] dark:text-[#A39A8E]">{isHi ? 'करण एवं राशि' : 'Karana & Rashi'}</dt>
            <dd className="font-serif text-xl font-semibold mt-1">{trKarana(panchang.karana.name, language)}</dd>
            <div className="text-[#6B6257] dark:text-[#A39A8E] mt-0.5">
              {isHi
                ? `चंद्र: ${trRashi(panchang.moonRashi, language)} · सूर्य: ${trRashi(panchang.sunRashi, language)}`
                : `Moon: ${panchang.moonRashi} · Sun: ${panchang.sunRashi}`}
            </div>
          </div>
        </dl>

        {/* Muhurat & Inauspicious Windows */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] space-y-3 text-xs">
            <h3 className="font-serif text-xl font-semibold">
              {isHi ? 'सूर्य/चंद्र समय एवं मुहूर्त चक्र' : 'Solar/Lunar Timings & Muhurat Windows'}
            </h3>
            <dl className="grid grid-cols-2 gap-3 font-mono tabular-nums">
              <div><dt className="font-sans text-[#6B6257]">{isHi ? 'सूर्योदय / सूर्यास्त' : 'Sunrise / Sunset'}</dt><dd className="mt-0.5">{panchang.sunriseLocal ?? '—'} / {panchang.sunsetLocal ?? '—'}</dd></div>
              <div><dt className="font-sans text-[#6B6257]">{isHi ? 'चंद्रोदय / चंद्रास्त' : 'Moonrise / Moonset'}</dt><dd className="mt-0.5">{panchang.moonriseLocal ?? '—'} / {panchang.moonsetLocal ?? '—'}</dd></div>
              <div><dt className="font-sans text-[#15803D] dark:text-[#4ADE80]">{isHi ? 'अभिजीत मुहूर्त' : 'Abhijit Muhurat'}</dt><dd className="mt-0.5">{panchang.abhijitMuhurat?.start} – {panchang.abhijitMuhurat?.end}</dd></div>
              <div><dt className="font-sans text-[#15803D] dark:text-[#4ADE80]">{isHi ? 'ब्रह्म मुहूर्त' : 'Brahma Muhurat'}</dt><dd className="mt-0.5">{panchang.brahmaMuhurat?.start} – {panchang.brahmaMuhurat?.end}</dd></div>
              <div><dt className="font-sans text-[#B91C1C] dark:text-[#F87171]">{isHi ? 'राहुकाल' : 'Rahu Kaal'}</dt><dd className="mt-0.5">{panchang.rahuKaal.start} – {panchang.rahuKaal.end}</dd></div>
              <div><dt className="font-sans text-[#B45309] dark:text-[#F59E0B]">{isHi ? 'यमगंड / गुलिक काल' : 'Yamaganda / Gulika'}</dt><dd className="mt-0.5">{panchang.yamaganda.start} / {panchang.gulikaKaal.start}</dd></div>
            </dl>
          </div>

          {panchang.sadeSati && (
            <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/40 dark:bg-[#1A1815] space-y-2 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-xl font-semibold">
                  {isHi ? 'शनि साढ़ेसाती एवं ढैय्या स्थिति' : 'Sade Sati & Dhaiya Status'}
                </h3>
                <span className={`font-mono font-semibold ${panchang.sadeSati.active ? 'text-[#B45309] dark:text-[#F59E0B]' : 'text-[#15803D] dark:text-[#4ADE80]'}`}>
                  {trSadeSatiPhase(panchang.sadeSati.phase, language)}
                </span>
              </div>
              <div className="font-mono text-[#6B6257] dark:text-[#A39A8E]">
                {isHi
                  ? `सक्रिय कुंडली (${activeBundle.input.name}): जन्म चंद्र ${trRashi(panchang.sadeSati.natalMoonRashi, language)} · गोचर शनि ${trRashi(panchang.sadeSati.transitSaturnRashi, language)} (चंद्र से भाव ${panchang.sadeSati.houseFromMoon})`
                  : `Active Chart (${activeBundle.input.name}): Natal Moon ${panchang.sadeSati.natalMoonRashi} · Transit Saturn ${panchang.sadeSati.transitSaturnRashi} (House ${panchang.sadeSati.houseFromMoon} from Moon)`}
              </div>
              <p className="text-sm text-[#1C1917] dark:text-[#E5DFD5] leading-relaxed pt-1">
                {isHi ? panchang.sadeSati.descriptionHi ?? panchang.sadeSati.description : panchang.sadeSati.description}
              </p>
            </div>
          )}
        </div>

        {/* Live Gochara Transits */}
        <div>
          <h3 className="font-serif text-xl font-semibold mb-3">
            {isHi ? `${panchang.dateIso} का ग्रह गोचर (Gochara)` : `Planetary Transits (Gochara) on ${panchang.dateIso}`}
          </h3>
          <div className="overflow-x-auto border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
                <tr>
                  <th className="py-2 px-3">{isHi ? 'ग्रह' : 'Planet'}</th>
                  <th className="py-2 px-3">{isHi ? 'गोचर राशि' : 'Transit Rashi'}</th>
                  <th className="py-2 px-3 text-right font-mono">{isHi ? 'अंश' : 'Degree'}</th>
                  <th className="py-2 px-3">{isHi ? 'नक्षत्र / पद' : 'Nakshatra / Pada'}</th>
                  <th className="py-2 px-3 font-mono">{isHi ? 'गति' : 'Motion'}</th>
                  <th className="py-2 px-3 font-mono">{isHi ? 'जन्म चंद्र से भाव' : 'House from Natal Moon'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
                {panchang.transits.map((t) => {
                  const natalMoonIdx = activeBundle.vedicPlanets.find((p) => p.id === 'Moon')!.rashiIndex;
                  const hMoon = ((t.rashiIndex - natalMoonIdx + 12) % 12) + 1;
                  return (
                    <tr key={t.id}>
                      <td className="py-2 px-3 font-semibold">{trPlanet(t.id, language)}</td>
                      <td className="py-2 px-3">{trRashi(t.rashiIndex, language)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">{formatDMS(t.degreeInRashi)}</td>
                      <td className="py-2 px-3">
                        {trNakshatra(t.nakshatraIndex, language)} · {isHi ? `पद ${t.pada}` : `P${t.pada}`}
                      </td>
                      <td className="py-2 px-3 font-mono">
                        {t.isRetrograde ? (isHi ? 'वक्री' : 'Retrograde') : (isHi ? 'मार्गी' : 'Direct')} ({t.speedDegPerDay.toFixed(3)}°/d)
                      </td>
                      <td className="py-2 px-3 font-mono">{trHouse(hMoon, language)}</td>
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

  if (section === 'knowledge') {
    const traditions = ['All', ...Array.from(new Set(KNOWLEDGE_BASE.map((k) => k.tradition)))];
    const filtered = KNOWLEDGE_BASE.filter((item) => {
      const matchTrad = kbTradition === 'All' || item.tradition === kbTradition;
      const q = kbQuery.trim().toLowerCase();
      const matchQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.sourceText.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.keyRules.some((r) => r.toLowerCase().includes(q));
      return matchTrad && matchQ;
    });

    return (
      <div className="space-y-6">
        <div className="border-b border-[#E2DACB] dark:border-[#2D2924] pb-4">
          <h1 className="font-serif text-3xl font-semibold">
            {isHi ? 'शास्त्रीय ज्योतिष ज्ञानकोश एवं गणितीय सूत्र' : 'Classical Astrology Knowledge Base & Algorithm Register'}
          </h1>
          <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
            {isHi
              ? 'संस्कृत ज्योतिष ग्रंथों के संदर्भ, गणितीय सूत्र और पंचांग गणना सिद्धांत।'
              : 'Public-domain Sanskrit treatise attribution, mathematical formulas, and open-source ephemeris licensing register.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-auto flex-1 min-w-0 sm:min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#8A8073]" />
            <input
              type="text"
              placeholder={isHi ? 'बृहत् पाराशर, जैमिनी, केपी, लाल किताब, ताजिक, षड्बल खोजें...' : 'Search BPHS, Jaimini, KP, Lal Kitab, Tajika, Shadbala, VSOP87...'}
              value={kbQuery}
              onChange={(e) => setKbQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {traditions.map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => setKbTradition(tr)}
                className={`px-3 py-1.5 text-xs rounded-md border whitespace-nowrap ${
                  kbTradition === tr
                    ? 'bg-[#9A3412] dark:bg-[#D97706] text-white border-[#9A3412] dark:border-[#D97706]'
                    : 'border-[#D8CEBC] dark:border-[#342E27] text-[#575047] dark:text-[#B8AFA3]'
                }`}
              >
                {tr === 'All' && isHi ? 'सभी' : tr}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#E2DACB] dark:divide-[#2D2924] border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
          {filtered.map((art) => (
            <article key={art.id} className="p-5 bg-[#FBF9F5] dark:bg-[#141210] space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs text-[#9A3412] dark:text-[#F59E0B] font-medium">
                    {art.tradition} · {art.sourceText}
                  </div>
                  <h2 className="font-serif text-xl font-semibold mt-0.5">{art.title}</h2>
                </div>
                <span className="text-xs font-mono text-[#6B6257] dark:text-[#A39A8E]">{art.id}</span>
              </div>
              <p className="text-sm text-[#1C1917] dark:text-[#E5DFD5] leading-relaxed max-w-3xl">{art.summary}</p>
              <ul className="list-disc pl-5 text-xs text-[#575047] dark:text-[#B8AFA3] space-y-1 max-w-3xl">
                {art.keyRules.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
              {art.formulas && (
                <div className="p-2.5 rounded bg-[#F3EFE6] dark:bg-[#1A1815] font-mono text-[11px] text-[#1C1917] dark:text-[#F2EDE4]">
                  {art.formulas}
                </div>
              )}
              <div className="text-[11px] text-[#7C7163] dark:text-[#8F867A] pt-1">
                {isHi ? 'ग्रंथकार / काल:' : 'Attribution:'} {art.authorEra} · {isHi ? 'स्रोत:' : 'License:'} {art.licensing}
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // Validation, Parity Matrix & API Documentation Workbench
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DACB] dark:border-[#2D2924] pb-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold">
            {isHi ? 'गणितीय शुद्धता सत्यापन एवं तकनीकी विवरण' : 'Reference Accuracy Validation & Architecture Register'}
          </h1>
          <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-1">
            {isHi
              ? '1,038-परीक्षण सत्यापन सूट चलाएँ, फीचर मैट्रिक्स देखें और REST API विवरण पढ़ें।'
              : 'Execute the 1,038-case deterministic regression suite, inspect the feature parity matrix, and review REST endpoints.'}
          </p>
        </div>
        <div className="inline-flex p-1 rounded-md bg-[#EFE9DC] dark:bg-[#1E1B17]">
          {([
            ['runner', isHi ? '1,038-परीक्षण सत्यापन' : '1,038-Case Validation Runner'],
            ['parity', isHi ? 'फीचर मैट्रिक्स' : 'Feature Parity Matrix'],
            ['api', isHi ? 'REST API एवं गाइड' : 'REST API & User Guide'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setValTab(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                valTab === key
                  ? 'bg-[#FBF9F5] dark:bg-[#2B2620] text-[#1C1917] dark:text-[#F2EDE4]'
                  : 'text-[#6B6257] dark:text-[#A39A8E]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {valTab === 'runner' && (
        <div className="space-y-6">
          <div className="p-5 rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/50 dark:bg-[#1A1815] flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl text-xs text-[#575047] dark:text-[#B8AFA3] leading-relaxed">
              {isHi
                ? 'यह सूट 1,038 निर्धारित परीक्षण चलाता है — जिनमें J2000 पंचांग शुद्धता, लाहिड़ी/केपी/रमन अयनांश, ऐतिहासिक समय क्षेत्र, अष्टकवर्ग 337-बिंदु नियम, केपी 249, 36-गुण मिलान, और कैलिब्रेटेड दोष भंग नियम शामिल हैं।'
                : 'Runs 1,038 reproducible test cases covering JPL/Swiss Ephemeris J2000.0 anchors, Lahiri/KP/Raman/Sayana ayanamsas, historical IANA DST time zones, leap years, midnight births, Rashi/Nakshatra/Varga boundaries, high-latitude polar fallback, Ashtakavarga 337-bindu invariance, KP 249 continuity, 36-Guna Matchmaking, calibrated Dosha Bhanga, and Panchang.'}
            </div>
            <button
              type="button"
              disabled={valRunning}
              onClick={handleRunValidation}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#9A3412] dark:bg-[#D97706] text-white whitespace-nowrap disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {valRunning
                ? isHi ? '1,038 परीक्षण चल रहे हैं...' : 'Executing 1,038 Cases...'
                : isHi ? '1,038-परीक्षण सूट चलाएँ' : 'Run 1,038-Case Validation Suite'}
            </button>
          </div>

          {valReport && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
                  <dt className="text-[#6B6257]">{isHi ? 'कुल परीक्षण' : 'Total Cases Executed'}</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold mt-1">{valReport.totalCases}</dd>
                </div>
                <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
                  <dt className="text-[#6B6257]">{isHi ? 'उत्तीर्ण / असफल' : 'Passed / Failed'}</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold mt-1 text-[#15803D] dark:text-[#4ADE80]">
                    {valReport.passedCases} / {valReport.failedCases}
                  </dd>
                </div>
                <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
                  <dt className="text-[#6B6257]">{isHi ? 'शुद्धता दर' : 'Verified Pass Rate'}</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold mt-1">{valReport.passRatePct}%</dd>
                </div>
                <div className="p-4 rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
                  <dt className="text-[#6B6257]">{isHi ? 'गणना समय' : 'Execution Time'}</dt>
                  <dd className="font-mono tabular-nums text-2xl font-bold mt-1">{valReport.durationMs} ms</dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
                {valReport.categorySummary.map((cat) => (
                  <div key={cat.category} className="p-3 rounded border border-[#E2DACB] dark:border-[#2D2924]">
                    <div className="font-medium truncate" title={cat.category}>{cat.category}</div>
                    <div className="font-mono tabular-nums mt-1 text-[#15803D] dark:text-[#4ADE80]">
                      {cat.passed} / {cat.total} PASS
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto border border-[#E2DACB] dark:border-[#2D2924] rounded-md max-h-[460px] overflow-y-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] sticky top-0 border-b border-[#E2DACB] dark:border-[#2D2924]">
                    <tr>
                      <th className="py-2 px-3">{isHi ? 'केस आईडी' : 'Case'}</th>
                      <th className="py-2 px-3">{isHi ? 'इनपुट पैरामीटर' : 'Input Parameters'}</th>
                      <th className="py-2 px-3">{isHi ? 'संदर्भ मान' : 'Reference Output'}</th>
                      <th className="py-2 px-3">{isHi ? 'ऐप परिणाम' : 'Application Output'}</th>
                      <th className="py-2 px-3 font-mono">{isHi ? 'अंतर' : 'Difference'}</th>
                      <th className="py-2 px-3">{isHi ? 'टिप्पणी' : 'Error Reason'}</th>
                      <th className="py-2 px-3">{isHi ? 'स्थिति' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
                    {valReport.sampleRows.map((row) => (
                      <tr key={row.caseId}>
                        <td className="py-2 px-3 font-mono whitespace-nowrap">{row.caseId}</td>
                        <td className="py-2 px-3">{row.inputParameters}</td>
                        <td className="py-2 px-3 font-mono">{row.referenceOutput}</td>
                        <td className="py-2 px-3 font-mono">{row.applicationOutput}</td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap">{row.difference}</td>
                        <td className="py-2 px-3 text-[#6B6257] dark:text-[#A39A8E]">{row.errorReason}</td>
                        <td className="py-2 px-3 font-mono whitespace-nowrap">
                          {row.status === 'PASS' ? (
                            <span className="inline-flex items-center gap-1 text-[#15803D] dark:text-[#4ADE80] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#B91C1C] dark:text-[#F87171] font-semibold">
                              <XCircle className="w-3.5 h-3.5" /> FAIL
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] leading-relaxed">
                <strong>{isHi ? 'कार्यक्षेत्र विवरण:' : 'Scope Disclosure:'}</strong> {valReport.disclaimer}
              </p>
            </div>
          )}
        </div>
      )}

      {valTab === 'parity' && (
        <div className="overflow-x-auto border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#F3EFE6] dark:bg-[#1A1815] border-b border-[#E2DACB] dark:border-[#2D2924]">
              <tr>
                <th className="py-2.5 px-3">{isHi ? 'मॉड्यूल' : 'Module'}</th>
                <th className="py-2.5 px-3">{isHi ? 'विशेषता' : 'Feature'}</th>
                <th className="py-2.5 px-3">{isHi ? 'सत्यापन स्थिति' : 'Verification Status'}</th>
                <th className="py-2.5 px-3">{isHi ? 'तकनीकी विवरण' : 'Engineering Notes'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#26221D]">
              {FEATURE_PARITY_MATRIX.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 px-3 font-semibold whitespace-nowrap">{row.module}</td>
                  <td className="py-2.5 px-3">{row.feature}</td>
                  <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                    <span
                      className={
                        row.status === 'Implemented & Verified'
                          ? 'text-[#15803D] dark:text-[#4ADE80]'
                          : row.status === 'Implemented (Documented Convention)'
                          ? 'text-[#B45309] dark:text-[#F59E0B]'
                          : 'text-[#6B6257] dark:text-[#A39A8E]'
                      }
                    >
                      {row.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#6B6257] dark:text-[#A39A8E]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {valTab === 'api' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="p-5 rounded-md border border-[#E2DACB] dark:border-[#2D2924] space-y-3">
            <h3 className="font-serif text-xl font-semibold">{isHi ? 'REST API एंडपॉइंट्स' : 'REST API Endpoints'}</h3>
            <ul className="space-y-2 font-mono">
              <li><strong>POST /api/calc/kundali</strong> — Full natal ephemeris, 16 Vargas, Shadbala, Ashtakavarga, Dashas, KP, Lal Kitab, Jaimini & Rules</li>
              <li><strong>POST /api/calc/varshaphal</strong> — Exact Solar Return & Tajika annual horoscope</li>
              <li><strong>POST /api/calc/horary</strong> — KP Horary (1–249) Placidus cusp & verdict solver</li>
              <li><strong>POST /api/calc/match</strong> — 36-Guna Ashtakoota Milan & Dosha cancellation</li>
              <li><strong>POST /api/calc/panchang</strong> — Sunrise Panchang, Muhurat & Gochara transits</li>
              <li><strong>GET /api/calc/validate</strong> — Executes 1,038-case validation suite</li>
              <li><strong>GET /api/location/reverse</strong> — Server-side Google Maps Geocoding v4 + Time Zone API proxy for live GPS detection</li>
              <li><strong>GET /api/location/timezone</strong> — Server-side Google Maps Time Zone API proxy for IANA timezone resolution</li>
              <li><strong>POST /api/predictions/explain</strong> — Optional server-side rule summarizer</li>
            </ul>
          </div>
          <div className="p-5 rounded-md border border-[#E2DACB] dark:border-[#2D2924] space-y-3 leading-relaxed text-[#575047] dark:text-[#B8AFA3]">
            <h3 className="font-serif text-xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
              {isHi ? 'उपयोगकर्ता मार्गदर्शिका' : 'User & Administrator Notes'}
            </h3>
            <p><strong>1. {isHi ? 'जन्म स्थान व लाइव GPS:' : 'Live Birthplace & GPS Lookup:'}</strong> {isHi ? 'नई कुंडली या मिलान/पंचांग में किसी भी शहर/गाँव को खोजें या लाइव GPS से अक्षांश, देशांतर व समय-क्षेत्र स्वतः भरें।' : 'Click New Chart (or open Matchmaking / Panchang) to search any city, town, or village via Google Maps Places API (New) or detect your current location via Live GPS with automatic coordinates and IANA timezone resolution.'}</p>
            <p><strong>2. {isHi ? 'Firebase क्लाउड सिंक:' : 'Firebase Firestore Sync:'}</strong> {isHi ? 'Google से साइन इन करके अपनी कुंडलियाँ, मिलान रिपोर्ट और वर्कशीट सुरक्षित रखें।' : 'Sign in with Google inside the New Chart drawer to sync saved Kundalis, matchmaking reports, custom studio worksheets, and calculation preferences in real time across devices via Firebase Firestore.'}</p>
            <p><strong>3. {isHi ? 'भाषा व चार्ट शैली:' : 'Switching Conventions:'}</strong> {isHi ? 'ऊपरी पट्टी से उत्तर/दक्षिण/पूर्व भारतीय चार्ट, अयनांश, हिन्दी/अंग्रेज़ी भाषा और लाइट/डार्क थीम तुरंत बदलें।' : 'Use the workspace utility bar to switch between North, South, and East Indian layouts, Ayanamsas (Lahiri, KP Old/New/Khullar, Raman, Sayana), English/Hindi, and Light/Dark themes in real time.'}</p>
            <p><strong>4. {isHi ? 'पीडीएफ जन्म पत्रिका:' : 'Direct PDF Janma Patrika:'}</strong> {isHi ? 'बाईं सूची से "प्रिंट / पीडीएफ रिपोर्ट" चुनें और "पीडीएफ डाउनलोड करें" पर क्लिक कर संपूर्ण जन्म पत्रिका सहेजें।' : 'Navigate to Print / PDF Dossier in the left sidebar and click Download PDF to save a multi-page archival Janma Patrika with charts, Dashas, Doshas, and Shastric remedies.'}</p>
          </div>
        </div>
      )}
    </div>
  );
};
