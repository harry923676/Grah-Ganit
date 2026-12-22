import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Play, Search, Trash2, XCircle } from 'lucide-react';
import { formatDisplayDate, formatDMS, getDeviceLocalDateIso } from '../engine/astronomy.ts';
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
  PlannedRitualRecord,
  PlannedRitualStatus,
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
import {
  loadMatchmakingState,
  loadPanchangDate,
  loadPanchangLocation,
  saveMatchmakingState,
  savePanchangLocation,
} from '../lib/workspaceStorage.ts';
import { AuspiciousDayFinder } from './AuspiciousDayFinder.tsx';
import { DoshaRemedyCard } from './DoshaRemedyCard.tsx';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { LiveLocationInput, type ResolvedLocation } from './LiveLocationInput.tsx';
import { ModernDatePicker, ModernTimePicker } from './ModernDateTimePickers.tsx';
import { LiquidButton } from './ui/button.tsx';

export type { SavedMatchRecord };

interface TopLevelToolsProps {
  section: 'matchmaking' | 'panchang' | 'knowledge' | 'validation';
  activeBundle: KundaliBundle;
  settings: CalculationSettings;
  language: LanguageCode;
  savedProfiles: SavedCloudProfile[];
  savedMatches: SavedMatchRecord[];
  plannedRituals: PlannedRitualRecord[];
  userEmail: string | null;
  onSignIn: () => Promise<boolean>;
  onSaveMatch: (title: string, boy: BirthInput, girl: BirthInput, totalScore: number) => Promise<void>;
  onDeleteMatch: (id: string) => Promise<void>;
  onSavePlannedRitual: (
    record: Omit<PlannedRitualRecord, 'id' | 'updatedAt'> & { id?: string },
  ) => Promise<void>;
  onUpdatePlannedRitualStatus: (
    ritualId: string,
    status: PlannedRitualStatus,
    performedDate: string,
    notes: string,
  ) => Promise<void>;
  onDeletePlannedRitual: (ritualId: string) => Promise<void>;
  onChangeMangalSchool?: (school: MangalDoshaSchool) => void;
}

export const TopLevelTools: React.FC<TopLevelToolsProps> = ({
  section,
  activeBundle,
  settings,
  language,
  savedProfiles,
  savedMatches,
  plannedRituals,
  userEmail,
  onSignIn,
  onSaveMatch,
  onDeleteMatch,
  onSavePlannedRitual,
  onUpdatePlannedRitualStatus,
  onDeletePlannedRitual,
  onChangeMangalSchool,
}) => {
  const isHi = language === 'hi';

  // Matchmaking state (persisted across refreshes)
  const [boy, setBoy] = useState<BirthInput>(() => loadMatchmakingState().boy);
  const [girl, setGirl] = useState<BirthInput>(() => loadMatchmakingState().girl);
  const [matchSavedMsg, setMatchSavedMsg] = useState<string | null>(null);

  // Panchang state (always opens on device local today; location persists across refreshes)
  const [selectedPanDate, setSelectedPanDate] = useState<string | null>(() => {
    loadPanchangDate();
    return null;
  });
  const [panLocation, setPanLocation] = useState<ResolvedLocation>(() => loadPanchangLocation());
  const [panchangTab, setPanchangTab] = useState<'daily' | 'finder' | 'planned'>('daily');
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const deviceTodayIso = getDeviceLocalDateIso(new Date(nowTick));
  const panDate = selectedPanDate ?? deviceTodayIso;
  const isPanchangToday = panDate === deviceTodayIso;

  useEffect(() => {
    saveMatchmakingState(boy, girl);
  }, [boy, girl]);

  useEffect(() => {
    savePanchangLocation(panLocation);
  }, [panLocation]);

  // Auto-refresh today's Panchang every 30 seconds and on app resume so expired limbs and midnight rollover sync immediately
  useEffect(() => {
    if (section !== 'panchang') return;
    const refreshNow = () => setNowTick(Date.now());
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!isPanchangToday) {
      return () => {
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }
    const syncId = window.setTimeout(refreshNow, 0);
    const intervalId = window.setInterval(refreshNow, 30_000);
    return () => {
      window.clearTimeout(syncId);
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [section, isPanchangToday]);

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
      isPanchangToday ? new Date(nowTick) : undefined,
    );
  }, [section, panDate, panLocation, settings.ayanamsa, activeBundle, isPanchangToday, nowTick]);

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
      <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 sm:gap-4 border-b border-zinc-900/10 dark:border-white/10 pb-3.5 sm:pb-4">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'कुंडली मिलान — अष्टकूट गुण मिलान (36 गुण)' : 'Kundali Matching — Ashtakoota Milan (36 Gunas)'}
            </h1>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
              {isHi
                ? 'शास्त्रीय नाड़ी, भकूट एवं मंगल दोष परिहार (भंग) तथा प्रामाणिक शांति उपाय सहित संपूर्ण अष्टकूट विश्लेषण।'
                : 'Full 8-Koota compatibility scoring with classical Nadi, Bhakoot, and Mangal Dosha cancellation logic and remedies.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {onChangeMangalSchool && (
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
                    active={(settings.mangalDoshaSchool ?? 'north') === schoolKey}
                    variant={(settings.mangalDoshaSchool ?? 'north') === schoolKey ? 'primary' : 'ghost'}
                    aria-pressed={(settings.mangalDoshaSchool ?? 'north') === schoolKey}
                    onClick={() => onChangeMangalSchool(schoolKey)}
                    className="min-h-[30px] px-2.5 py-1 font-mono"
                  >
                    {label}
                  </LiquidButton>
                ))}
              </div>
            )}
            <LiquidButton
              type="button"
              variant="primary"
              size="default"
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
              className="font-semibold"
            >
              {!userEmail && <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0 bg-white rounded-full p-0.5" />}
              <span>
                {userEmail
                  ? isHi ? 'क्लाउड में सहेजें' : 'Save Report to Firestore'
                  : isHi ? 'सहेजने के लिए Google साइन इन' : 'Sign in with Google to Save'}
              </span>
            </LiquidButton>
          </div>
        </div>

        {matchSavedMsg && <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{matchSavedMsg}</div>}

        {/* Dual Partner Inputs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 2xl:gap-6">
          {[
            { label: isHi ? 'पक्ष अ (वर / पुरुष)' : 'Partner A (Groom / Boy)', data: boy, setter: setBoy },
            { label: isHi ? 'पक्ष ब (वधू / स्त्री)' : 'Partner B (Bride / Girl)', data: girl, setter: setGirl },
          ].map(({ label, data, setter }) => (
            <div key={label} className="p-4 sm:p-5 rounded-[16px] gg-glass-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-semibold text-zinc-950 dark:text-zinc-50">{label}</h3>
                {savedProfiles.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const p = savedProfiles.find((x) => x.id === e.target.value);
                      if (p) setter(p);
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-xl gg-glass-input"
                  >
                    <option value="" disabled>{isHi ? 'सहेजी गई कुंडली चुनें...' : 'Load saved chart...'}</option>
                    {savedProfiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <input
                  type="text"
                  value={data.name}
                  onChange={(e) => setter({ ...data, name: e.target.value })}
                  className="px-2.5 py-1.5 rounded-xl gg-glass-input flex-1 min-w-[140px]"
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
                placeholder={isHi ? `गाँव, शहर या पता (${data.placeName})...` : `Search village, city, hospital (${data.placeName})...`}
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
              <div className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-2">
                <span className="truncate max-w-[220px] xl:max-w-[340px]">{data.placeName}</span>
                <span aria-hidden="true">·</span>
                <span>{data.latitude.toFixed(4)}°, {data.longitude.toFixed(4)}°</span>
                <span aria-hidden="true">·</span>
                <span>{data.timezone}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Overall Score Banner */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 sm:gap-4 p-3.5 sm:p-5 rounded-[14px] sm:rounded-[16px] gg-glass-card">
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {isHi ? 'कुल अष्टकूट गुण' : 'Total Ashtakoota Score'}
            </div>
            <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-white mt-1">
              {matchResult.totalScore} / 36
            </div>
            <div className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
              {matchResult.percentage}% · {trMatchVerdict(matchResult.verdict, language)}
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold text-zinc-950 dark:text-zinc-50">{isHi ? 'नाड़ी दोष' : 'Nadi Dosha'}</div>
            <div className={matchResult.nadiDosha.present && !matchResult.nadiDosha.cancelled ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}>
              {isHi ? matchResult.nadiDosha.reasonHi ?? matchResult.nadiDosha.reason : matchResult.nadiDosha.reason}
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold text-zinc-950 dark:text-zinc-50">{isHi ? 'भकूट दोष' : 'Bhakoot Dosha'}</div>
            <div className={matchResult.bhakootDosha.present && !matchResult.bhakootDosha.cancelled ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'}>
              {isHi ? matchResult.bhakootDosha.reasonHi ?? matchResult.bhakootDosha.reason : matchResult.bhakootDosha.reason}
            </div>
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi
                ? `मंगल दोष (${matchResult.mangalDosha.school === 'south' ? 'दक्षिण' : 'उत्तर'} लग्न)`
                : `Mangal Dosha (${matchResult.mangalDosha.school === 'south' ? 'South' : 'North'} Lagna)`}
            </div>
            <div className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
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
            <div className={matchResult.mangalDosha.cancelled ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>
              {isHi
                ? matchResult.mangalDosha.cancellationReasonHi ?? matchResult.mangalDosha.cancellationReason
                : matchResult.mangalDosha.cancellationReason}
            </div>
          </div>
        </div>

        {/* 8 Koota Matrix */}
        <div className="gg-data-well rounded-[14px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="py-2.5 px-3">{isHi ? 'कूट' : 'Koota'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'पक्ष अ (वर)' : 'Partner A'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'पक्ष ब (वधू)' : 'Partner B'}</th>
                  <th className="py-2.5 px-3 text-right font-mono">{isHi ? 'प्राप्तांक' : 'Score'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'स्थिति' : 'Status'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'शास्त्रीय विवरण' : 'Classical Assessment'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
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
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : k.status === 'Dosha'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }
                      >
                        {trKootaStatus(k.status, language)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">
                      {isHi ? k.noteHi ?? k.note : k.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Summary Note */}
        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
          {isHi ? matchResult.summaryHi ?? matchResult.summary : matchResult.summary}
        </p>

        {/* Active Matchmaking Dosha Remedies (Shastric 4-Pillar Protocol) */}
        {hasAnyMatchRemedyOrBhanga && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'मिलान दोष शांति एवं स्थायी शास्त्रीय उपाय' : 'Matchmaking Dosha Remedies & Shastric Protocols'}
            </h2>
            <div className="space-y-4">
              {matchResult.nadiDosha.remedy && (
                <DoshaRemedyCard remedy={matchResult.nadiDosha.remedy} language={language} />
              )}
              {matchResult.nadiDosha.present && matchResult.nadiDosha.cancelled && !matchResult.nadiDosha.remedy && (
                <div className="p-4 rounded-[16px] gg-glass-card">
                  <div className="text-xs font-semibold mb-1">{isHi ? 'नाड़ी दोष परिहार' : 'Nadi Dosha Bhanga'}</div>
                  <DoshaRemedyCard cancelled language={language} />
                </div>
              )}

              {matchResult.bhakootDosha.remedy && (
                <DoshaRemedyCard remedy={matchResult.bhakootDosha.remedy} language={language} />
              )}
              {matchResult.bhakootDosha.present && matchResult.bhakootDosha.cancelled && !matchResult.bhakootDosha.remedy && (
                <div className="p-4 rounded-[16px] gg-glass-card">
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
            <h3 className="font-serif text-xl font-semibold mb-2 text-zinc-950 dark:text-zinc-50">
              {isHi ? 'क्लाउड में सहेजे गए मिलान' : 'Saved Cloud Matchmaking History'}
            </h3>
            <div className="gg-data-well rounded-[14px] overflow-hidden divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
              {savedMatches.map((m) => (
                <div key={m.id} className="p-3 flex items-center justify-between text-xs gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBoy(m.boy);
                      setGirl(m.girl);
                    }}
                    className="text-left flex-1 min-w-0 hover:underline cursor-pointer"
                  >
                    <span className="font-semibold text-zinc-950 dark:text-zinc-50">{m.title}</span>
                    <span className="mx-2 text-zinc-400 dark:text-zinc-500">·</span>
                    <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{m.totalScore} / 36</span>
                  </button>
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => onDeleteMatch(m.id)}
                    aria-label="Delete saved match"
                    className="h-9 w-9 text-zinc-500 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </LiquidButton>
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
      <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 border-b border-zinc-900/10 dark:border-white/10 pb-3.5 sm:pb-4">
          <div>
            <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'दैनिक वैदिक पंचांग, मुहूर्त एवं गोचर' : 'Daily Vedic Panchang, Muhurat & Transits'}
            </h1>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                {isHi
                  ? 'सक्रिय तिथि, नक्षत्र, योग, करण व राशि परिवर्तन समय, राहुकाल, अभिजीत मुहूर्त एवं गोचर।'
                  : 'Running Tithi, Nakshatra, Yoga, Karana & Rashi transition times, Rahu Kaal, Abhijit Muhurat, and Gochara.'}
              </span>
              {panchang.evaluatedAtLocal && (
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-medium text-zinc-700 dark:text-zinc-200">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      panchang.evaluationMode === 'live'
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-zinc-400'
                    }`}
                    aria-hidden="true"
                  />
                  {panchang.evaluationMode === 'live'
                    ? isHi
                      ? `लाइव · ${panchang.evaluatedAtLocal}`
                      : `Live · ${panchang.evaluatedAtLocal}`
                    : isHi
                      ? `सूर्योदय · ${panchang.evaluatedAtLocal}`
                      : `Sunrise · ${panchang.evaluatedAtLocal}`}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2.5 text-xs w-full lg:w-auto">
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <ModernDatePicker
                compact
                value={panDate}
                onChange={(nextIso) => {
                  const todayNow = getDeviceLocalDateIso();
                  setSelectedPanDate(nextIso === todayNow ? null : nextIso);
                }}
                language={language}
                className="flex-1 sm:flex-none shrink-0"
              />
              {!isPanchangToday && (
                <LiquidButton
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setNowTick(Date.now());
                    setSelectedPanDate(null);
                  }}
                  className="min-h-[36px] px-3 font-semibold shrink-0"
                >
                  {isHi ? 'आज' : 'Today'}
                </LiquidButton>
              )}
            </div>
            <div className="w-full sm:w-auto sm:min-w-[300px] flex-1 min-w-0">
              <LiveLocationInput
                compact
                value={panLocation.placeName}
                language={language}
                placeholder={isHi ? `गाँव, शहर, पता या स्थान (${panLocation.placeName})...` : `Search village, city, address (${panLocation.placeName})...`}
                onSelect={(loc) => setPanLocation(loc)}
              />
              <div className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-1">
                {panLocation.placeName} · {panLocation.latitude.toFixed(4)}°, {panLocation.longitude.toFixed(4)}° · {panLocation.timezone}
              </div>
            </div>
          </div>
        </div>

        {/* Panchang Segmented Mode Switcher */}
        <div
          role="tablist"
          aria-label={isHi ? 'पंचांग अनुभाग' : 'Panchang tools'}
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10"
        >
          {([
            ['daily', isHi ? 'दैनिक पंचांग एवं गोचर' : 'Daily Panchang'],
            ['finder', isHi ? 'शुभ मुहूर्त व होरा खोजक' : 'Auspicious Day Finder'],
            [
              'planned',
              plannedRituals.length > 0
                ? isHi
                  ? `सहेजे गए अनुष्ठान (${plannedRituals.length})`
                  : `Planned Rituals (${plannedRituals.length})`
                : isHi
                  ? 'सहेजे गए अनुष्ठान'
                  : 'Planned Rituals',
            ],
          ] as const).map(([tabKey, label]) => (
            <LiquidButton
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={panchangTab === tabKey}
              size="sm"
              active={panchangTab === tabKey}
              variant={panchangTab === tabKey ? 'primary' : 'ghost'}
              onClick={() => setPanchangTab(tabKey)}
              className="min-h-[40px] px-3.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {label}
            </LiquidButton>
          ))}
        </div>

        {panchangTab !== 'daily' ? (
          <AuspiciousDayFinder
            mode={panchangTab}
            startDateIso={panDate}
            placeName={panLocation.placeName}
            latitude={panLocation.latitude}
            longitude={panLocation.longitude}
            timezone={panLocation.timezone}
            ayanamsa={settings.ayanamsa}
            activeBundle={activeBundle}
            language={language}
            userEmail={userEmail}
            plannedRituals={plannedRituals}
            onSignIn={onSignIn}
            onSavePlannedRitual={onSavePlannedRitual}
            onUpdatePlannedRitualStatus={onUpdatePlannedRitualStatus}
            onDeletePlannedRitual={onDeletePlannedRitual}
          />
        ) : (
          <>
            {/* Five Limbs (Panch-Anga) */}
        <dl className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-4 2xl:gap-5 text-xs">
          <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'वार' : 'Vara (Weekday)'}</dt>
            <dd className="font-serif text-base sm:text-xl font-semibold mt-1 text-zinc-950 dark:text-zinc-50">{isHi ? panchang.vara.hindiName : panchang.vara.name}</dd>
            <div className="text-zinc-500 dark:text-zinc-400 mt-1">
              {isHi ? `स्वामी: ${trPlanet(panchang.vara.lord, language)}` : `${panchang.vara.hindiName} · Lord ${panchang.vara.lord}`}
            </div>
          </div>
          <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
            <dt className="text-zinc-500 dark:text-zinc-400">
              {isHi ? `तिथि (${trPaksha(panchang.tithi.paksha, language)})` : `Tithi (${panchang.tithi.paksha})`}
            </dt>
            <dd className="font-serif text-base sm:text-xl font-semibold mt-1 text-zinc-950 dark:text-zinc-50">{trTithi(panchang.tithi.name, language)}</dd>
            <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
              <div>
                {isHi ? 'समाप्ति:' : 'Ends:'}{' '}
                {panchang.tithi.endDateTimeLocal ?? panchang.tithi.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')}{' '}
                ({panchang.tithi.percentElapsed}%)
              </div>
              {panchang.tithi.nextName && (
                <div className="font-sans text-zinc-700 dark:text-zinc-300 mt-0.5">
                  {isHi ? 'अगली:' : 'Next:'} {trTithi(panchang.tithi.nextName, language)}
                </div>
              )}
            </div>
          </div>
          <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'नक्षत्र' : 'Nakshatra'}</dt>
            <dd className="font-serif text-base sm:text-xl font-semibold mt-1 text-zinc-950 dark:text-zinc-50">
              {trNakshatra(panchang.nakshatra.name, language)} {isHi ? `पद ${panchang.nakshatra.pada}` : `P${panchang.nakshatra.pada}`}
            </dd>
            <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
              <div>
                {isHi ? 'समाप्ति:' : 'Ends:'}{' '}
                {panchang.nakshatra.endDateTimeLocal ?? panchang.nakshatra.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')}{' '}
                · {trPlanet(panchang.nakshatra.lord, language)}
              </div>
              {panchang.nakshatra.nextName && (
                <div className="font-sans text-zinc-700 dark:text-zinc-300 mt-0.5">
                  {isHi ? 'अगला:' : 'Next:'} {trNakshatra(panchang.nakshatra.nextName, language)}
                </div>
              )}
            </div>
          </div>
          <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'नित्य योग' : 'Nitya Yoga'}</dt>
            <dd className="font-serif text-base sm:text-xl font-semibold mt-1 text-zinc-950 dark:text-zinc-50">{trNityaYoga(panchang.yoga.name, language)}</dd>
            <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
              <div>
                {isHi ? 'समाप्ति:' : 'Ends:'}{' '}
                {panchang.yoga.endDateTimeLocal ?? panchang.yoga.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')}
              </div>
              {panchang.yoga.nextName && (
                <div className="font-sans text-zinc-700 dark:text-zinc-300 mt-0.5">
                  {isHi ? 'अगला:' : 'Next:'} {trNityaYoga(panchang.yoga.nextName, language)}
                </div>
              )}
            </div>
          </div>
          <div className="col-span-2 lg:col-span-1 p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
            <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'करण एवं राशि' : 'Karana & Rashi'}</dt>
            <dd className="font-serif text-base sm:text-xl font-semibold mt-1 text-zinc-950 dark:text-zinc-50">{trKarana(panchang.karana.name, language)}</dd>
            <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
              <div>
                {isHi ? 'समाप्ति:' : 'Ends:'}{' '}
                {panchang.karana.endDateTimeLocal ?? panchang.karana.endTimeLocal ?? (isHi ? 'अगला दिन' : 'Next day')}
              </div>
              {panchang.karana.nextName && (
                <div className="font-sans text-zinc-700 dark:text-zinc-300 mt-0.5">
                  {isHi ? 'अगला:' : 'Next:'} {trKarana(panchang.karana.nextName, language)}
                </div>
              )}
            </div>
            <div className="mt-2 pt-2 border-t border-zinc-900/10 dark:border-white/10 space-y-1.5 text-[11px] leading-snug">
              <div>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {isHi ? 'चंद्र:' : 'Moon:'}{' '}
                  {trRashi(panchang.moonRashiTransition?.current ?? panchang.moonRashi, language)}
                </span>
                {panchang.moonRashiTransition?.next && (
                  <span className="text-zinc-500 dark:text-zinc-400">
                    {' '}→ {trRashi(panchang.moonRashiTransition.next, language)}
                  </span>
                )}
                {panchang.moonRashiTransition?.endDateTimeLocal && (
                  <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {isHi ? 'तक:' : 'Ends:'} {panchang.moonRashiTransition.endDateTimeLocal}
                  </div>
                )}
              </div>
              <div>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {isHi ? 'सूर्य:' : 'Sun:'}{' '}
                  {trRashi(panchang.sunRashiTransition?.current ?? panchang.sunRashi, language)}
                </span>
                {panchang.sunRashiTransition?.next && (
                  <span className="text-zinc-500 dark:text-zinc-400">
                    {' '}→ {trRashi(panchang.sunRashiTransition.next, language)}
                  </span>
                )}
                {panchang.sunRashiTransition?.endDateTimeLocal && (
                  <div className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {isHi ? 'तक:' : 'Ends:'} {panchang.sunRashiTransition.endDateTimeLocal}
                  </div>
                )}
              </div>
            </div>
          </div>
        </dl>

        {/* Muhurat & Inauspicious Windows */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 2xl:gap-6">
          <div className="p-4 sm:p-5 rounded-[16px] gg-glass-card space-y-3 text-xs">
            <h3 className="font-serif text-xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'सूर्य/चंद्र समय एवं मुहूर्त चक्र' : 'Solar/Lunar Timings & Muhurat Windows'}
            </h3>
            <dl className="grid grid-cols-2 gap-3 font-mono tabular-nums">
              <div><dt className="font-sans text-zinc-500 dark:text-zinc-400">{isHi ? 'सूर्योदय / सूर्यास्त' : 'Sunrise / Sunset'}</dt><dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">{panchang.sunriseLocal ?? '—'} / {panchang.sunsetLocal ?? '—'}</dd></div>
              <div><dt className="font-sans text-zinc-500 dark:text-zinc-400">{isHi ? 'चंद्रोदय / चंद्रास्त' : 'Moonrise / Moonset'}</dt><dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">{panchang.moonriseLocal ?? '—'} / {panchang.moonsetLocal ?? '—'}</dd></div>
              <div><dt className="font-sans text-emerald-700 dark:text-emerald-400">{isHi ? 'अभिजीत मुहूर्त' : 'Abhijit Muhurat'}</dt><dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">{panchang.abhijitMuhurat?.start} – {panchang.abhijitMuhurat?.end}</dd></div>
              <div><dt className="font-sans text-emerald-700 dark:text-emerald-400">{isHi ? 'ब्रह्म मुहूर्त' : 'Brahma Muhurat'}</dt><dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">{panchang.brahmaMuhurat?.start} – {panchang.brahmaMuhurat?.end}</dd></div>
              <div><dt className="font-sans text-red-700 dark:text-red-400">{isHi ? 'राहुकाल' : 'Rahu Kaal'}</dt><dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">{panchang.rahuKaal.start} – {panchang.rahuKaal.end}</dd></div>
              <div><dt className="font-sans text-amber-700 dark:text-amber-400">{isHi ? 'यमगंड / गुलिक काल' : 'Yamaganda / Gulika'}</dt><dd className="mt-0.5 text-zinc-900 dark:text-zinc-100">{panchang.yamaganda.start} / {panchang.gulikaKaal.start}</dd></div>
            </dl>
          </div>

          {panchang.sadeSati && (
            <div className="p-4 sm:p-5 rounded-[16px] gg-glass-card space-y-2 text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                  {isHi ? 'शनि साढ़ेसाती एवं ढैय्या स्थिति' : 'Sade Sati & Dhaiya Status'}
                </h3>
                <span className={`font-mono font-semibold ${panchang.sadeSati.active ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                  {trSadeSatiPhase(panchang.sadeSati.phase, language)}
                </span>
              </div>
              <div className="font-mono text-zinc-500 dark:text-zinc-400">
                {isHi
                  ? `सक्रिय कुंडली (${activeBundle.input.name}): जन्म चंद्र ${trRashi(panchang.sadeSati.natalMoonRashi, language)} · गोचर शनि ${trRashi(panchang.sadeSati.transitSaturnRashi, language)} (चंद्र से भाव ${panchang.sadeSati.houseFromMoon})`
                  : `Active Chart (${activeBundle.input.name}): Natal Moon ${panchang.sadeSati.natalMoonRashi} · Transit Saturn ${panchang.sadeSati.transitSaturnRashi} (House ${panchang.sadeSati.houseFromMoon} from Moon)`}
              </div>
              <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed pt-1">
                {isHi ? panchang.sadeSati.descriptionHi ?? panchang.sadeSati.description : panchang.sadeSati.description}
              </p>
            </div>
          )}
        </div>

        {/* Live Gochara Transits */}
        <div>
          <h3 className="font-serif text-xl font-semibold mb-3 text-zinc-950 dark:text-zinc-50">
            {isHi ? `${formatDisplayDate(panchang.dateIso)} का ग्रह गोचर (Gochara)` : `Planetary Transits (Gochara) on ${formatDisplayDate(panchang.dateIso)}`}
          </h3>
          <div className="gg-data-well rounded-[14px] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th className="py-2.5 px-3">{isHi ? 'ग्रह' : 'Planet'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'गोचर राशि' : 'Transit Rashi'}</th>
                    <th className="py-2.5 px-3 text-right font-mono">{isHi ? 'अंश' : 'Degree'}</th>
                    <th className="py-2.5 px-3">{isHi ? 'नक्षत्र / पद' : 'Nakshatra / Pada'}</th>
                    <th className="py-2.5 px-3 font-mono">{isHi ? 'गति' : 'Motion'}</th>
                    <th className="py-2.5 px-3 font-mono">{isHi ? 'जन्म चंद्र से भाव' : 'House from Natal Moon'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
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
          </>
        )}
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
      <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
        <div className="border-b border-zinc-900/10 dark:border-white/10 pb-3.5 sm:pb-4">
          <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi ? 'शास्त्रीय ज्योतिष ज्ञानकोश एवं गणितीय सूत्र' : 'Classical Astrology Knowledge Base & Algorithm Register'}
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            {isHi
              ? 'संस्कृत ज्योतिष ग्रंथों के संदर्भ, गणितीय सूत्र और पंचांग गणना सिद्धांत।'
              : 'Public-domain Sanskrit treatise attribution, mathematical formulas, and open-source ephemeris licensing register.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-auto flex-1 min-w-0 sm:min-w-[240px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-zinc-400 dark:text-zinc-500" />
            <input
              type="text"
              placeholder={isHi ? 'बृहत् पाराशर, जैमिनी, केपी, लाल किताब, ताजिक, षड्बल खोजें...' : 'Search BPHS, Jaimini, KP, Lal Kitab, Tajika, Shadbala, VSOP87...'}
              value={kbQuery}
              onChange={(e) => setKbQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl gg-glass-input"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {traditions.map((tr) => (
              <LiquidButton
                key={tr}
                type="button"
                size="sm"
                active={kbTradition === tr}
                variant={kbTradition === tr ? 'primary' : 'default'}
                aria-pressed={kbTradition === tr}
                onClick={() => setKbTradition(tr)}
              >
                {tr === 'All' && isHi ? 'सभी' : tr}
              </LiquidButton>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3.5 sm:gap-4">
          {filtered.map((art) => (
            <article key={art.id} className="p-5 rounded-[16px] gg-glass-card space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">
                    {art.tradition} · {art.sourceText}
                  </div>
                  <h2 className="font-serif text-xl font-semibold mt-0.5 text-zinc-950 dark:text-zinc-50">{art.title}</h2>
                </div>
                <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">{art.id}</span>
              </div>
              <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed max-w-3xl">{art.summary}</p>
              <ul className="list-disc pl-5 text-xs text-zinc-600 dark:text-zinc-400 space-y-1 max-w-3xl">
                {art.keyRules.map((r, i) => <li key={i}>{r}</li>)}
              </ul>
              {art.formulas && (
                <div className="p-3 rounded-xl gg-data-well font-mono text-xs text-zinc-900 dark:text-zinc-100">
                  {art.formulas}
                </div>
              )}
              <div className="text-xs text-zinc-500 dark:text-zinc-400 pt-1">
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
    <div className="gg-glass-panel rounded-[16px] sm:rounded-[22px] p-3.5 sm:p-5 lg:p-6 space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b border-zinc-900/10 dark:border-white/10 pb-3.5 sm:pb-4">
        <div>
          <h1 className="font-serif text-xl sm:text-2xl lg:text-3xl font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi ? 'गणितीय शुद्धता सत्यापन एवं तकनीकी विवरण' : 'Reference Accuracy Validation & Architecture Register'}
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
            {isHi
              ? '1,038-परीक्षण सत्यापन सूट चलाएँ, फीचर मैट्रिक्स देखें और REST API विवरण पढ़ें।'
              : 'Execute the 1,038-case deterministic regression suite, inspect the feature parity matrix, and review REST endpoints.'}
          </p>
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10">
          {([
            ['runner', isHi ? '1,038-परीक्षण सत्यापन' : '1,038-Case Validation Runner'],
            ['parity', isHi ? 'फीचर मैट्रिक्स' : 'Feature Parity Matrix'],
            ['api', isHi ? 'REST API एवं गाइड' : 'REST API & User Guide'],
          ] as const).map(([key, label]) => (
            <LiquidButton
              key={key}
              type="button"
              size="sm"
              active={valTab === key}
              variant={valTab === key ? 'primary' : 'ghost'}
              aria-pressed={valTab === key}
              onClick={() => setValTab(key)}
            >
              {label}
            </LiquidButton>
          ))}
        </div>
      </div>

      {valTab === 'runner' && (
        <div className="space-y-6">
          <div className="p-5 rounded-[16px] gg-glass-card flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {isHi
                ? 'यह सूट 1,038 निर्धारित परीक्षण चलाता है — जिनमें J2000 पंचांग शुद्धता, लाहिड़ी/केपी/रमन अयनांश, ऐतिहासिक समय क्षेत्र, अष्टकवर्ग 337-बिंदु नियम, केपी 249, 36-गुण मिलान, और कैलिब्रेटेड दोष भंग नियम शामिल हैं।'
                : 'Runs 1,038 reproducible test cases covering JPL/Swiss Ephemeris J2000.0 anchors, Lahiri/KP/Raman/Sayana ayanamsas, historical IANA DST time zones, leap years, midnight births, Rashi/Nakshatra/Varga boundaries, high-latitude polar fallback, Ashtakavarga 337-bindu invariance, KP 249 continuity, 36-Guna Matchmaking, calibrated Dosha Bhanga, and Panchang.'}
            </div>
            <LiquidButton
              type="button"
              variant="primary"
              size="default"
              disabled={valRunning}
              onClick={handleRunValidation}
              className="font-semibold"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {valRunning
                  ? isHi ? '1,038 परीक्षण चल रहे हैं...' : 'Executing 1,038 Cases...'
                  : isHi ? '1,038-परीक्षण सूट चलाएँ' : 'Run 1,038-Case Validation Suite'}
              </span>
            </LiquidButton>
          </div>

          {valReport && (
            <div className="space-y-6">
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4 text-xs">
                <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'कुल परीक्षण' : 'Total Cases Executed'}</dt>
                  <dd className="font-mono tabular-nums text-xl sm:text-2xl font-bold mt-1 text-zinc-950 dark:text-zinc-50">{valReport.totalCases}</dd>
                </div>
                <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'उत्तीर्ण / असफल' : 'Passed / Failed'}</dt>
                  <dd className="font-mono tabular-nums text-xl sm:text-2xl font-bold mt-1 text-emerald-700 dark:text-emerald-400">
                    {valReport.passedCases} / {valReport.failedCases}
                  </dd>
                </div>
                <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'शुद्धता दर' : 'Verified Pass Rate'}</dt>
                  <dd className="font-mono tabular-nums text-xl sm:text-2xl font-bold mt-1 text-zinc-950 dark:text-zinc-50">{valReport.passRatePct}%</dd>
                </div>
                <div className="p-3 sm:p-4 rounded-[14px] sm:rounded-[16px] gg-glass-card">
                  <dt className="text-zinc-500 dark:text-zinc-400">{isHi ? 'गणना समय' : 'Execution Time'}</dt>
                  <dd className="font-mono tabular-nums text-xl sm:text-2xl font-bold mt-1 text-zinc-950 dark:text-zinc-50">{valReport.durationMs} ms</dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 2xl:gap-4 text-xs">
                {valReport.categorySummary.map((cat) => (
                  <div key={cat.category} className="p-3 rounded-[14px] gg-glass-card">
                    <div className="font-medium truncate text-zinc-900 dark:text-zinc-100" title={cat.category}>{cat.category}</div>
                    <div className="font-mono tabular-nums mt-1 text-emerald-700 dark:text-emerald-400">
                      {cat.passed} / {cat.total} PASS
                    </div>
                  </div>
                ))}
              </div>

              <div className="gg-data-well rounded-[14px] overflow-hidden">
                <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-zinc-100 dark:bg-[#1C1F24] sticky top-0 border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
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
                    <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                      {valReport.sampleRows.map((row) => (
                        <tr key={row.caseId}>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">{row.caseId}</td>
                          <td className="py-2 px-3">{row.inputParameters}</td>
                          <td className="py-2 px-3 font-mono">{row.referenceOutput}</td>
                          <td className="py-2 px-3 font-mono">{row.applicationOutput}</td>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">{row.difference}</td>
                          <td className="py-2 px-3 text-zinc-500 dark:text-zinc-400">{row.errorReason}</td>
                          <td className="py-2 px-3 font-mono whitespace-nowrap">
                            {row.status === 'PASS' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                                <XCircle className="w-3.5 h-3.5" /> FAIL
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                <strong>{isHi ? 'कार्यक्षेत्र विवरण:' : 'Scope Disclosure:'}</strong> {valReport.disclaimer}
              </p>
            </div>
          )}
        </div>
      )}

      {valTab === 'parity' && (
        <div className="gg-data-well rounded-[14px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-zinc-100/90 dark:bg-white/[0.04] border-b border-zinc-200 dark:border-white/10 text-zinc-600 dark:text-zinc-300">
                <tr>
                  <th className="py-2.5 px-3">{isHi ? 'मॉड्यूल' : 'Module'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'विशेषता' : 'Feature'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'सत्यापन स्थिति' : 'Verification Status'}</th>
                  <th className="py-2.5 px-3">{isHi ? 'तकनीकी विवरण' : 'Engineering Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/75 dark:divide-white/[0.07]">
                {FEATURE_PARITY_MATRIX.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3 font-semibold whitespace-nowrap">{row.module}</td>
                    <td className="py-2.5 px-3">{row.feature}</td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <span
                        className={
                          row.status === 'Implemented & Verified'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : row.status === 'Implemented (Documented Convention)'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {valTab === 'api' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <div className="p-3.5 sm:p-5 rounded-[14px] sm:rounded-[16px] gg-glass-card space-y-3">
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50">{isHi ? 'REST API एंडपॉइंट्स' : 'REST API Endpoints'}</h3>
            <ul className="space-y-2 font-mono text-zinc-700 dark:text-zinc-300 break-words">
              <li><strong className="text-zinc-950 dark:text-white">POST /api/calc/kundali</strong> — Full natal ephemeris, 16 Vargas, Shadbala, Ashtakavarga, Dashas, KP, Lal Kitab, Jaimini & Rules</li>
              <li><strong className="text-zinc-950 dark:text-white">POST /api/calc/varshaphal</strong> — Exact Solar Return & Tajika annual horoscope</li>
              <li><strong className="text-zinc-950 dark:text-white">POST /api/calc/horary</strong> — KP Horary (1–249) Placidus cusp & verdict solver</li>
              <li><strong className="text-zinc-950 dark:text-white">POST /api/calc/match</strong> — 36-Guna Ashtakoota Milan & Dosha cancellation</li>
              <li><strong className="text-zinc-950 dark:text-white">POST /api/calc/panchang</strong> — Sunrise Panchang, Muhurat & Gochara transits</li>
              <li><strong className="text-zinc-950 dark:text-white">GET /api/calc/validate</strong> — Executes 1,038-case validation suite</li>
              <li><strong className="text-zinc-950 dark:text-white">POST /api/location/autocomplete</strong> — Server-side Google Maps Places API (New) Autocomplete proxy covering all villages, addresses, landmarks & cities</li>
              <li><strong className="text-zinc-950 dark:text-white">GET /api/location/place & POST /api/location/search</strong> — Place Details (New), Text Search (New), and Geocoding fallback with IANA Time Zone resolution</li>
              <li><strong className="text-zinc-950 dark:text-white">GET /api/location/reverse</strong> — Server-side Google Maps Geocoding v4 + Time Zone API proxy for live GPS detection</li>
              <li><strong className="text-zinc-950 dark:text-white">GET /api/location/timezone</strong> — Server-side Google Maps Time Zone API proxy for IANA timezone resolution</li>
              <li><strong className="text-zinc-950 dark:text-white">POST /api/predictions/explain</strong> — Optional server-side rule summarizer</li>
            </ul>
          </div>
          <div className="p-3.5 sm:p-5 rounded-[14px] sm:rounded-[16px] gg-glass-card space-y-3 leading-relaxed text-zinc-600 dark:text-zinc-400">
            <h3 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'उपयोगकर्ता मार्गदर्शिका' : 'User & Administrator Notes'}
            </h3>
            <p><strong className="text-zinc-900 dark:text-zinc-100">1. {isHi ? 'जन्म स्थान व लाइव GPS:' : 'Live Birthplace & GPS Lookup:'}</strong> {isHi ? 'नई कुंडली या मिलान/पंचांग में किसी भी गाँव, शहर, अस्पताल, पते या स्थल को Google Maps से खोजें या लाइव GPS से अक्षांश, देशांतर व समय-क्षेत्र स्वतः भरें।' : 'Click New Chart (or open Matchmaking / Panchang) to search any village, city, hospital, street address, or landmark via Google Maps Places API (New) & Geocoding (India prioritized, worldwide coverage) or detect your current location via Live GPS with automatic coordinates and IANA timezone resolution.'}</p>
            <p><strong className="text-zinc-900 dark:text-zinc-100">2. {isHi ? 'Firebase क्लाउड सिंक:' : 'Firebase Firestore Sync:'}</strong> {isHi ? 'Google से साइन इन करके अपनी कुंडलियाँ, मिलान रिपोर्ट और वर्कशीट सुरक्षित रखें।' : 'Sign in with Google inside the New Chart drawer to sync saved Kundalis, matchmaking reports, custom studio worksheets, and calculation preferences in real time across devices via Firebase Firestore.'}</p>
            <p><strong className="text-zinc-900 dark:text-zinc-100">3. {isHi ? 'भाषा व चार्ट शैली:' : 'Switching Conventions:'}</strong> {isHi ? 'ऊपरी पट्टी से उत्तर/दक्षिण/पूर्व भारतीय चार्ट, अयनांश, हिन्दी/अंग्रेज़ी भाषा और लाइट/डार्क थीम तुरंत बदलें।' : 'Use the workspace utility bar to switch between North, South, and East Indian layouts, Ayanamsas (Lahiri, KP Old/New/Khullar, Raman, Sayana), English/Hindi, and Light/Dark themes in real time.'}</p>
            <p><strong className="text-zinc-900 dark:text-zinc-100">4. {isHi ? 'पीडीएफ जन्म पत्रिका:' : 'Direct PDF Janma Patrika:'}</strong> {isHi ? 'बाईं सूची से "प्रिंट / पीडीएफ रिपोर्ट" चुनें और "पीडीएफ डाउनलोड करें" पर क्लिक कर संपूर्ण जन्म पत्रिका सहेजें।' : 'Navigate to Print / PDF Dossier in the left sidebar and click Download PDF to save a multi-page archival Janma Patrika with charts, Dashas, Doshas, and Shastric remedies.'}</p>
          </div>
        </div>
      )}
    </div>
  );
};
