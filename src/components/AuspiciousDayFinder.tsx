import React, { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatDisplayDate, getDeviceLocalDateIso } from '../engine/astronomy.ts';
import { scanAuspiciousDays } from '../engine/auspiciousFinder.ts';
import type {
  AuspiciousDayCandidate,
  AuspiciousGoalCategory,
  AuspiciousRitualGuide,
  AyanamsaId,
  KundaliBundle,
  LanguageCode,
  PlannedRitualRecord,
  PlannedRitualStatus,
  SevenPlanetId,
} from '../engine/types.ts';
import { trNakshatra, trPlanet, trRashi } from '../lib/i18n.ts';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { ModernDatePicker } from './ModernDateTimePickers.tsx';
import { LiquidButton } from './ui/button.tsx';

interface AuspiciousDayFinderProps {
  mode: 'finder' | 'planned';
  startDateIso: string;
  placeName: string;
  latitude: number;
  longitude: number;
  timezone: string;
  ayanamsa: AyanamsaId;
  activeBundle: KundaliBundle;
  language: LanguageCode;
  userEmail: string | null;
  plannedRituals: PlannedRitualRecord[];
  onSignIn: () => Promise<boolean>;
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
}

const GOAL_META: Record<
  AuspiciousGoalCategory | 'all',
  { en: string; hi: string }
> = {
  all: { en: 'All Alignments', hi: 'सभी शुभ योग' },
  debt_relief: { en: 'Debt Relief', hi: 'ऋण मुक्ति' },
  health: { en: 'Health & Recovery', hi: 'स्वास्थ्य एवं आरोग्य' },
  wealth: { en: 'Wealth & Prosperity', hi: 'धन एवं समृद्धि' },
  career: { en: 'Career & Obstacles', hi: 'करियर एवं बाधा निवारण' },
  wisdom: { en: 'Wisdom & Studies', hi: 'विद्या एवं विवेक' },
  spiritual: { en: 'Spiritual Liberation', hi: 'आध्यात्मिक साधना' },
};

const HORA_FILTER_OPTIONS: Array<{ value: SevenPlanetId | 'all'; en: string; hi: string }> = [
  { value: 'all', en: 'Any Hora', hi: 'कोई भी होरा' },
  { value: 'Mars', en: 'Mars (Mangal)', hi: 'मंगल होरा' },
  { value: 'Jupiter', en: 'Jupiter (Guru)', hi: 'गुरु होरा' },
  { value: 'Sun', en: 'Sun (Surya)', hi: 'सूर्य होरा' },
  { value: 'Moon', en: 'Moon (Chandra)', hi: 'चंद्र होरा' },
  { value: 'Venus', en: 'Venus (Shukra)', hi: 'शुक्र होरा' },
  { value: 'Mercury', en: 'Mercury (Budha)', hi: 'बुध होरा' },
  { value: 'Saturn', en: 'Saturn (Shani)', hi: 'शनि होरा' },
];

export const AuspiciousDayFinder: React.FC<AuspiciousDayFinderProps> = ({
  mode,
  startDateIso,
  placeName,
  latitude,
  longitude,
  timezone,
  ayanamsa,
  activeBundle,
  language,
  userEmail,
  plannedRituals,
  onSignIn,
  onSavePlannedRitual,
  onUpdatePlannedRitualStatus,
  onDeletePlannedRitual,
}) => {
  const isHi = language === 'hi';

  const [horizonDays, setHorizonDays] = useState<30 | 60 | 90>(60);
  const [goalFilter, setGoalFilter] = useState<AuspiciousGoalCategory | 'all'>('all');
  const [horaFilter, setHoraFilter] = useState<SevenPlanetId | 'all'>('all');
  const [onlyKundaliFavorable, setOnlyKundaliFavorable] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
  const [showFullHoraGrid, setShowFullHoraGrid] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Notes editor draft map for Planned Rituals view
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [perfDateDrafts, setPerfDateDrafts] = useState<Record<string, string>>({});

  const natalMoon = activeBundle.vedicPlanets.find((p) => p.id === 'Moon');

  const allCandidates = useMemo(() => {
    return scanAuspiciousDays({
      startDateIso,
      horizonDays,
      latitude,
      longitude,
      timezone,
      ayanamsa,
      natalMoonRashiIndex: natalMoon?.rashiIndex,
      natalMoonNakshatraIndex: natalMoon?.nakshatraIndex,
    });
  }, [
    startDateIso,
    horizonDays,
    latitude,
    longitude,
    timezone,
    ayanamsa,
    natalMoon?.rashiIndex,
    natalMoon?.nakshatraIndex,
  ]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCandidates.filter((item) => {
      if (goalFilter !== 'all' && !item.categories.includes(goalFilter)) return false;
      if (horaFilter !== 'all') {
        const hasHora = item.bestRitualWindows.some((w) => w.horaPlanet === horaFilter);
        if (!hasHora) return false;
      }
      if (onlyKundaliFavorable && item.kundaliMatch) {
        if (item.kundaliMatch.verdict === 'Caution' || item.kundaliMatch.verdict === 'Mixed / Remedial') {
          return false;
        }
      }
      if (q) {
        const blob = [
          item.dateDisplay,
          item.titleEn,
          item.titleHi,
          item.subtitleEn,
          item.subtitleHi,
          item.keySnap.nakshatraName,
          item.keySnap.tithiName,
          item.keySnap.yogaName,
          ...item.yogaLabelsEn,
          ...item.yogaLabelsHi,
        ]
          .join(' ')
          .toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [allCandidates, goalFilter, horaFilter, onlyKundaliFavorable, searchQuery]);

  const activeCandidate: AuspiciousDayCandidate | null = useMemo(() => {
    if (filteredCandidates.length === 0) return null;
    if (selectedCandidateId) {
      const found = filteredCandidates.find((c) => c.id === selectedCandidateId);
      if (found) return found;
    }
    return filteredCandidates[0];
  }, [filteredCandidates, selectedCandidateId]);

  const plannedByKey = useMemo(() => {
    const map = new Map<string, PlannedRitualRecord>();
    for (const r of plannedRituals) {
      map.set(r.ritualKey, r);
    }
    return map;
  }, [plannedRituals]);

  const handleSaveRitualFromCandidate = async (
    candidate: AuspiciousDayCandidate,
    ritual?: AuspiciousRitualGuide,
  ) => {
    const ritualKey = ritual
      ? `${candidate.dateIso}_${ritual.category}_${ritual.targetHora}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120)
      : candidate.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);

    const existing = plannedByKey.get(ritualKey);
    const chosenWin = ritual
      ? candidate.bestRitualWindows.find((w) => w.horaPlanet === ritual.targetHora) ?? candidate.bestRitualWindows[0]
      : candidate.bestRitualWindows[0];

    const windowLabel = chosenWin
      ? `${candidate.dateDisplay} · ${chosenWin.startDisplay12h}–${chosenWin.endDisplay12h} (${chosenWin.horaPlanet} Hora)`
      : `${candidate.dateDisplay} · ${candidate.sunriseLocal}`;

    setSavingKey(ritualKey);
    setFeedbackMsg(null);
    try {
      await onSavePlannedRitual({
        id: existing?.id,
        ritualKey,
        scheduledDate: candidate.dateIso,
        titleEn: ritual ? `${ritual.titleEn} · ${candidate.titleEn}` : candidate.titleEn,
        titleHi: ritual ? `${ritual.titleHi} · ${candidate.titleHi}` : candidate.titleHi,
        category: ritual?.category ?? candidate.categories[0] ?? 'spiritual',
        ritualWindowLocal: windowLabel.slice(0, 160),
        targetHora: chosenWin?.horaPlanet ?? 'Multiple',
        status: existing?.status ?? 'planned',
        performedDate: existing?.performedDate ?? '',
        notes: existing?.notes ?? '',
        profileId: activeBundle.input.id || undefined,
        profileName: activeBundle.input.name || undefined,
      });
      setFeedbackMsg(
        userEmail
          ? isHi
            ? 'शुभ अनुष्ठान आपकी प्रोफ़ाइल (Firestore) में सहेजा गया।'
            : 'Planned ritual saved to your profile in Firestore.'
          : isHi
            ? 'अनुष्ठान स्थानीय रूप से सहेजा गया (क्लाउड सिंक हेतु Google साइन इन करें)।'
            : 'Ritual saved locally. Sign in with Google to sync across devices.',
      );
    } catch (err) {
      setFeedbackMsg(err instanceof Error ? err.message : 'Unable to save planned ritual.');
    } finally {
      setSavingKey(null);
    }
  };

  if (mode === 'planned') {
    const plannedCount = plannedRituals.filter((r) => r.status === 'planned').length;
    const performedCount = plannedRituals.filter((r) => r.status === 'performed').length;

    return (
      <div className="space-y-4 sm:space-y-5">
        {/* Top Summary & Cloud Sync Notice */}
        <div className="p-4 sm:p-5 rounded-[16px] gg-glass-card flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi ? 'सहेजे गए आगामी शुभ अनुष्ठान एवं संकल्प' : 'Saved Planned Rituals & Sankalpa Tracker'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {isHi
                ? `सक्रिय कुंडली: ${activeBundle.input.name} · स्थान: ${placeName}`
                : `Active Chart: ${activeBundle.input.name} · Panchang Location: ${placeName}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
              <span>{isHi ? 'कुल' : 'Total'}: <strong>{plannedRituals.length}</strong></span>
              <span className="mx-2 text-zinc-400">·</span>
              <span>{isHi ? 'नियोजित' : 'Planned'}: <strong>{plannedCount}</strong></span>
              <span className="mx-2 text-zinc-400">·</span>
              <span className="text-emerald-700 dark:text-emerald-400">
                {isHi ? 'संपन्न' : 'Performed'}: <strong>{performedCount}</strong>
              </span>
            </div>

            {!userEmail && (
              <LiquidButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  void onSignIn();
                }}
                className="min-h-[40px] px-3.5 font-semibold"
              >
                <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0 bg-white rounded-full p-0.5" />
                <span>{isHi ? 'क्लाउड सिंक के लिए साइन इन' : 'Sign in to Sync'}</span>
              </LiquidButton>
            )}
          </div>
        </div>

        {feedbackMsg && (
          <div className="px-4 py-2.5 rounded-xl gg-data-well text-xs font-medium text-zinc-800 dark:text-zinc-200">
            {feedbackMsg}
          </div>
        )}

        {plannedRituals.length === 0 ? (
          <div className="p-8 rounded-[16px] gg-glass-card text-center space-y-2">
            <CalendarClock className="w-7 h-7 mx-auto text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
            <div className="font-serif text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              {isHi ? 'अभी कोई अनुष्ठान सहेजा नहीं गया है' : 'No planned rituals saved yet'}
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
              {isHi
                ? '“शुभ मुहूर्त खोजक” टैब में किसी भी विशेष योग या होरा अनुष्ठान को चुनें और “प्रोफ़ाइल में सहेजें” पर क्लिक करें।'
                : 'Open the Auspicious Day Finder tab, choose any upcoming Samyoga and Hora window, and click Save to Planned Rituals.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {plannedRituals.map((item) => {
              const isDone = item.status === 'performed';
              const notesVal = notesDrafts[item.id] ?? item.notes;
              const perfVal = perfDateDrafts[item.id] ?? (item.performedDate || item.scheduledDate);
              const catMeta = GOAL_META[item.category] ?? GOAL_META.spiritual;

              return (
                <div key={item.id} className="p-4 sm:p-5 rounded-[16px] gg-glass-card space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{formatDisplayDate(item.scheduledDate)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans">{isHi ? catMeta.hi : catMeta.en}</span>
                        {item.profileName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans">{item.profileName}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50 leading-snug">
                        {isHi ? item.titleHi : item.titleEn}
                      </h3>
                      <div className="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 pt-0.5">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-zinc-500" aria-hidden="true" />
                        <span>{item.ritualWindowLocal}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <LiquidButton
                        type="button"
                        size="sm"
                        variant={isDone ? 'primary' : 'default'}
                        onClick={() => {
                          const nextStatus: PlannedRitualStatus = isDone ? 'planned' : 'performed';
                          const nextDate = nextStatus === 'performed' ? (perfVal || getDeviceLocalDateIso()) : '';
                          void onUpdatePlannedRitualStatus(item.id, nextStatus, nextDate, notesVal);
                        }}
                        className="min-h-[44px] px-3.5 font-semibold"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {isDone
                            ? isHi ? 'संपन्न ✓' : 'Performed'
                            : isHi ? 'संपन्न चिह्नित करें' : 'Mark Performed'}
                        </span>
                      </LiquidButton>

                      <LiquidButton
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={isHi ? 'हटाएँ' : 'Remove planned ritual'}
                        onClick={() => {
                          void onDeletePlannedRitual(item.id);
                        }}
                        className="h-[44px] w-[44px] text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </LiquidButton>
                    </div>
                  </div>

                  {/* Remarks & Performed Date row */}
                  <div className="pt-2 border-t border-zinc-900/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
                    {isDone && (
                      <div className="shrink-0">
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                          {isHi ? 'संपन्न तिथि' : 'Date Performed'}
                        </div>
                        <ModernDatePicker
                          compact
                          value={perfVal}
                          language={language}
                          onChange={(nextIso) => {
                            setPerfDateDrafts((p) => ({ ...p, [item.id]: nextIso }));
                            void onUpdatePlannedRitualStatus(item.id, 'performed', nextIso, notesVal);
                          }}
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <label className="block text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                        {isHi ? 'व्यक्तिगत संकल्प / अनुभव टिप्पणी' : 'Personal Sankalpa & Outcome Remarks'}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={notesVal}
                          maxLength={1000}
                          onChange={(e) =>
                            setNotesDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder={
                            isHi
                              ? 'उदा. प्रातः 12:20 पर हनुमान मंदिर में लड्डू प्रसाद अर्पित किया...'
                              : 'e.g. Prepared red potli and distributed prasad during Mangal Hora...'
                          }
                          className="flex-1 min-w-0 px-3 py-2 min-h-[44px] rounded-xl gg-glass-input text-xs"
                        />
                        <LiquidButton
                          type="button"
                          size="sm"
                          variant="default"
                          onClick={() => {
                            void onUpdatePlannedRitualStatus(
                              item.id,
                              item.status,
                              isDone ? perfVal : '',
                              notesVal,
                            );
                            setFeedbackMsg(isHi ? 'टिप्पणी सहेजी गई।' : 'Remarks saved.');
                          }}
                          className="min-h-[44px] px-3.5 shrink-0 font-semibold"
                        >
                          {isHi ? 'सहेजें' : 'Save Note'}
                        </LiquidButton>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------------- FINDER MODE ----------------

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Control & Filter Console */}
      <div className="p-4 sm:p-5 rounded-[16px] gg-glass-card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
              {isHi
                ? 'आगामी शुभ मुहूर्त, होरा एवं विशिष्ट योग खोजक'
                : 'Upcoming Auspicious Day, Samyoga & Hora Finder'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
              {isHi
                ? `${formatDisplayDate(startDateIso)} से आगामी ${horizonDays} दिनों में नक्षत्र, तिथि, योग, राशि एवं ग्रह होरा संयोग · स्थान: ${placeName}`
                : `Scanning ${horizonDays} days from ${formatDisplayDate(startDateIso)} for Nakshatra, Tithi, Rashi, Nitya Yoga & Planetary Hora intersections in ${placeName}`}
            </p>
          </div>

          {/* Horizon Selector (30 / 60 / 90 days) */}
          <div
            role="group"
            aria-label={isHi ? 'खोज अवधि' : 'Scan horizon'}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-900/[0.06] dark:bg-white/[0.06] border border-zinc-900/10 dark:border-white/10"
          >
            {([30, 60, 90] as const).map((days) => (
              <LiquidButton
                key={days}
                type="button"
                size="sm"
                active={horizonDays === days}
                variant={horizonDays === days ? 'primary' : 'ghost'}
                onClick={() => setHorizonDays(days)}
                className="min-h-[38px] px-3 font-mono tabular-nums whitespace-nowrap"
              >
                {isHi ? `${days} दिन` : `${days} Days`}
              </LiquidButton>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(GOAL_META) as Array<AuspiciousGoalCategory | 'all'>).map((cat) => (
            <LiquidButton
              key={cat}
              type="button"
              size="sm"
              active={goalFilter === cat}
              variant={goalFilter === cat ? 'primary' : 'default'}
              onClick={() => setGoalFilter(cat)}
              className="min-h-[40px] px-3 whitespace-nowrap shrink-0"
            >
              {isHi ? GOAL_META[cat].hi : GOAL_META[cat].en}
            </LiquidButton>
          ))}
        </div>

        {/* Secondary Filters: Search, Hora, Kundali Tara/Chandra Filter */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isHi
                  ? 'अश्विनी, पुष्य, मोक्षदा एकादशी, अमृत सिद्धि, शिव योग खोजें...'
                  : 'Search Ashwini, Pushya, Mokshada Ekadashi, Amrit Siddhi, Shiva Yoga...'
              }
              className="w-full pl-9 pr-3 py-2 min-h-[42px] rounded-xl gg-glass-input text-xs"
            />
          </div>

          <select
            aria-label={isHi ? 'ग्रह होरा फ़िल्टर' : 'Filter by Planetary Hora'}
            value={horaFilter}
            onChange={(e) => setHoraFilter(e.target.value as SevenPlanetId | 'all')}
            className="px-3 py-2 min-h-[42px] rounded-xl gg-glass-input text-xs font-medium"
          >
            {HORA_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {isHi ? opt.hi : opt.en}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-pressed={onlyKundaliFavorable}
            onClick={() => setOnlyKundaliFavorable((v) => !v)}
            className={`px-3.5 py-2 min-h-[42px] rounded-xl border text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              onlyKundaliFavorable
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 border-transparent'
                : 'border-zinc-900/12 dark:border-white/14 bg-white/50 dark:bg-white/[0.06] text-zinc-800 dark:text-zinc-200 hover:bg-white/75 dark:hover:bg-white/[0.12]'
            }`}
          >
            {isHi
              ? `केवल ${activeBundle.input.name} हेतु शुभ (तारा + चंद्र)`
              : `Favorable for ${activeBundle.input.name}`}
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="px-4 py-2.5 rounded-xl gg-data-well text-xs font-medium text-zinc-800 dark:text-zinc-200">
          {feedbackMsg}
        </div>
      )}

      {/* Results Area: Asymmetric Split Console on lg+ */}
      {filteredCandidates.length === 0 ? (
        <div className="p-8 rounded-[16px] gg-glass-card text-center space-y-3">
          <div className="font-serif text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            {isHi
              ? 'चयनित फ़िल्टर के अनुसार कोई शुभ संयोग नहीं मिला'
              : 'No auspicious alignments matched your active filters'}
          </div>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {isHi
              ? 'अवधि को 90 दिन तक बढ़ाएँ या होरा/कुंडली फ़िल्टर रीसेट करें।'
              : 'Expand the scan horizon to 90 days or reset the Hora or Kundali filter.'}
          </p>
          <div className="flex justify-center gap-2">
            {horizonDays < 90 && (
              <LiquidButton type="button" variant="primary" size="sm" onClick={() => setHorizonDays(90)} className="min-h-[40px] px-4">
                {isHi ? '90 दिन स्कैन करें' : 'Scan 90 Days'}
              </LiquidButton>
            )}
            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                setGoalFilter('all');
                setHoraFilter('all');
                setOnlyKundaliFavorable(false);
                setSearchQuery('');
              }}
              className="min-h-[40px] px-4"
            >
              {isHi ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
            </LiquidButton>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] 2xl:grid-cols-[400px_minmax(0,1fr)] gap-4 sm:gap-5 2xl:gap-6 items-start">
          {/* Left Master List */}
          <div className="gg-data-well rounded-[16px] overflow-hidden divide-y divide-zinc-200/75 dark:divide-white/[0.08] lg:max-h-[820px] lg:overflow-y-auto">
            <div className="px-4 py-2.5 bg-zinc-100/80 dark:bg-white/[0.04] text-[11px] font-mono tabular-nums text-zinc-600 dark:text-zinc-400 flex items-center justify-between">
              <span>
                {isHi ? `${filteredCandidates.length} शुभ दिन प्राप्त` : `${filteredCandidates.length} Alignments Found`}
              </span>
              <span>{horizonDays}d</span>
            </div>

            {filteredCandidates.map((cand) => {
              const isSelected = activeCandidate?.id === cand.id;
              const topWin = cand.bestRitualWindows[0];
              const matchColor =
                cand.kundaliMatch?.verdict === 'Highly Favorable'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : cand.kundaliMatch?.verdict === 'Caution'
                    ? 'text-rose-700 dark:text-rose-400'
                    : cand.kundaliMatch?.verdict === 'Mixed / Remedial'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-sky-700 dark:text-sky-400';

              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    setSelectedCandidateId(cand.id);
                    setShowFullHoraGrid(false);
                  }}
                  className={`w-full text-left p-3.5 sm:p-4 transition cursor-pointer space-y-1.5 min-h-[68px] ${
                    isSelected
                      ? 'bg-zinc-900/[0.07] dark:bg-white/[0.11]'
                      : 'hover:bg-zinc-900/[0.03] dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    <span>
                      {cand.dateDisplay} · {isHi ? cand.varaHi : cand.varaName}
                    </span>
                    {cand.keySnap.isKharmas && (
                      <span className="text-amber-700 dark:text-amber-400 font-sans">
                        {isHi ? 'खरमास' : 'Kharmas'}
                      </span>
                    )}
                  </div>

                  <div className="font-serif text-base font-semibold text-zinc-950 dark:text-zinc-50 leading-snug">
                    {isHi ? cand.titleHi : cand.titleEn}
                  </div>

                  <div className="text-[11.5px] text-zinc-600 dark:text-zinc-400 leading-snug">
                    {(isHi ? cand.yogaLabelsHi : cand.yogaLabelsEn).slice(0, 3).join(' · ')}
                  </div>

                  {topWin && (
                    <div className="text-[11px] font-mono tabular-nums text-zinc-700 dark:text-zinc-300 pt-0.5">
                      {trPlanet(topWin.horaPlanet, language)} {isHi ? 'होरा' : 'Hora'} · {topWin.startDisplay12h} – {topWin.endDisplay12h}
                    </div>
                  )}

                  {cand.kundaliMatch && (
                    <div className={`text-[11px] font-medium ${matchColor}`}>
                      {isHi ? cand.kundaliMatch.verdictHi : `Chart Match: ${cand.kundaliMatch.verdict}`}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Detailed Classical Muhurat Brief */}
          {activeCandidate && (
            <div className="p-4 sm:p-6 rounded-[16px] gg-glass-card space-y-6">
              {/* Detail Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-900/10 dark:border-white/10 pb-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {activeCandidate.dateDisplay} · {isHi ? activeCandidate.varaHi : activeCandidate.varaName} ·{' '}
                    {isHi ? `सूर्योदय ${activeCandidate.sunriseLocal}` : `Sunrise ${activeCandidate.sunriseLocal}`} ·{' '}
                    {isHi ? `सूर्यास्त ${activeCandidate.sunsetLocal}` : `Sunset ${activeCandidate.sunsetLocal}`}
                  </div>
                  <h3 className="font-serif text-2xl sm:text-[26px] font-semibold text-zinc-950 dark:text-zinc-50 leading-tight text-balance">
                    {isHi ? activeCandidate.titleHi : activeCandidate.titleEn}
                  </h3>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300">
                    {isHi ? activeCandidate.subtitleHi : activeCandidate.subtitleEn}
                  </p>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    {(isHi ? activeCandidate.yogaLabelsHi : activeCandidate.yogaLabelsEn).join(' · ')}
                  </div>
                </div>

                {(() => {
                  const wholeKey = activeCandidate.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
                  const isSaved = plannedByKey.has(wholeKey);
                  return (
                    <LiquidButton
                      type="button"
                      variant={isSaved ? 'default' : 'primary'}
                      size="sm"
                      disabled={savingKey === wholeKey}
                      onClick={() => {
                        void handleSaveRitualFromCandidate(activeCandidate);
                      }}
                      className="min-h-[44px] px-4 font-semibold shrink-0"
                    >
                      {isSaved ? (
                        <BookmarkCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <BookmarkPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {savingKey === wholeKey
                          ? isHi ? 'सहेज रहे हैं…' : 'Saving…'
                          : isSaved
                            ? isHi ? 'प्रोफ़ाइल में सहेजा गया' : 'Saved to Planned'
                            : isHi ? 'प्रोफ़ाइल में सहेजें' : 'Save to Planned Rituals'}
                      </span>
                    </LiquidButton>
                  );
                })()}
              </div>

              {/* Active Kundali Personalization Strip (Tara & Chandra Bala) */}
              {activeCandidate.kundaliMatch && (
                <div className="p-3.5 sm:p-4 rounded-xl gg-data-well space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {isHi
                        ? `सक्रिय कुंडली मिलान (${activeBundle.input.name})`
                        : `Active Kundali Compatibility (${activeBundle.input.name})`}
                    </span>
                    <span
                      className={`font-semibold ${
                        activeCandidate.kundaliMatch.verdict === 'Highly Favorable'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : activeCandidate.kundaliMatch.verdict === 'Caution'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isHi ? activeCandidate.kundaliMatch.verdictHi : activeCandidate.kundaliMatch.verdict}
                    </span>
                  </div>
                  <div className="text-zinc-600 dark:text-zinc-400">
                    {isHi ? activeCandidate.kundaliMatch.summaryHi : activeCandidate.kundaliMatch.summaryEn}
                  </div>
                </div>
              )}

              {/* Exact Time Frame Strip */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                    <span>
                      {isHi ? 'अनुष्ठान करने का सटीक समय (लक्षित ग्रह होरा)' : 'Exact Time Frame for Performing Rituals'}
                    </span>
                  </h4>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {isHi ? `राहुकाल: ${activeCandidate.rahuKaal.start}–${activeCandidate.rahuKaal.end}` : `Rahu Kaal: ${activeCandidate.rahuKaal.start}–${activeCandidate.rahuKaal.end}`}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
                  {activeCandidate.bestRitualWindows.map((win, idx) => (
                    <div key={`${win.horaPlanet}_${idx}`} className="p-3.5 rounded-xl gg-data-well space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                          {trPlanet(win.horaPlanet, language)} {isHi ? 'होरा' : 'Hora'} · {win.isDayHora ? (isHi ? 'दिन' : 'Day') : (isHi ? 'रात्रि' : 'Night')}
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                          {win.durationMinutes} {isHi ? 'मिनट' : 'min'}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-base font-bold text-zinc-950 dark:text-white">
                        {win.startDisplay12h} – {win.endDisplay12h}
                      </div>
                      <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                        {win.dateDisplay} · {win.startLocal} – {win.endLocal}
                      </div>
                      <div className="text-[11.5px] text-zinc-600 dark:text-zinc-400 leading-snug pt-0.5">
                        {isHi ? win.overlapRuleHi : win.overlapRuleEn}
                      </div>
                      <div className={win.rahuKaalClear ? 'text-[11px] text-emerald-700 dark:text-emerald-400' : 'text-[11px] text-amber-700 dark:text-amber-400'}>
                        {isHi ? win.rahuKaalNoteHi : win.rahuKaalNoteEn}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Toggle full 24-Hora Cycle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowFullHoraGrid((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:underline cursor-pointer min-h-[36px]"
                  >
                    {showFullHoraGrid ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    <span>
                      {showFullHoraGrid
                        ? isHi ? 'संपूर्ण 24 होरा चक्र छिपाएँ' : 'Hide full 24-Hora timetable'
                        : isHi ? 'इस दिन का संपूर्ण 24 होरा चक्र देखें' : 'View full 24-Hora timetable for this date'}
                    </span>
                  </button>

                  {showFullHoraGrid && (
                    <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 2xl:grid-cols-8 gap-2 sm:gap-2.5 text-[11px]">
                      {activeCandidate.horas.map((h) => (
                        <div key={h.index} className="p-2 rounded-lg gg-data-well space-y-0.5 font-mono tabular-nums">
                          <div className="flex items-center justify-between text-zinc-800 dark:text-zinc-200 font-semibold">
                            <span>#{h.index} {trPlanet(h.planet, language)}</span>
                            <span className="font-sans font-normal text-zinc-500">
                              {h.isDay ? (isHi ? 'दिन' : 'Day') : (isHi ? 'रात्रि' : 'Night')}
                            </span>
                          </div>
                          <div className="text-zinc-600 dark:text-zinc-400">
                            {h.startDisplay12h}–{h.endDisplay12h}
                          </div>
                          {h.overlapsRahuKaal && (
                            <div className="font-sans text-[10px] text-rose-700 dark:text-rose-400">
                              {isHi ? `राहुकाल आंशिक · शुद्ध: ${h.cleanDurationMinutes}m` : `Rahu Kaal overlap · clean ${h.cleanDurationMinutes}m`}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 01. Important Facts & Astrological Significance */}
              <div className="space-y-3 border-t border-zinc-900/10 dark:border-white/10 pt-5">
                <h4 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                  {isHi ? '01. महत्वपूर्ण तथ्य एवं ज्योतिषीय महत्व' : '01. Important Facts & Astrological Significance'}
                </h4>
                <dl className="divide-y divide-zinc-200/70 dark:divide-white/[0.08] text-xs sm:text-[13px]">
                  {activeCandidate.significanceFacts.map((fact, idx) => (
                    <div key={idx} className="py-2.5 grid grid-cols-1 sm:grid-cols-[220px_minmax(0,1fr)] gap-1 sm:gap-4">
                      <dt className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {isHi ? fact.labelHi : fact.labelEn}
                      </dt>
                      <dd className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        {isHi ? fact.detailHi : fact.detailEn}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* 02. Rituals to Perform */}
              <div className="space-y-3 border-t border-zinc-900/10 dark:border-white/10 pt-5">
                <h4 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50">
                  {isHi ? '02. करने योग्य शास्त्रीय अनुष्ठान एवं विधि' : '02. Rituals to Perform (Goal-Specific Guide)'}
                </h4>

                <div className="space-y-3">
                  {activeCandidate.rituals.map((ritual, idx) => {
                    const rKey = `${activeCandidate.dateIso}_${ritual.category}_${ritual.targetHora}`
                      .replace(/[^a-zA-Z0-9_-]/g, '_')
                      .slice(0, 120);
                    const isSaved = plannedByKey.has(rKey);

                    return (
                      <div key={ritual.id} className="p-4 rounded-xl gg-data-well space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm sm:text-[15px] text-zinc-950 dark:text-zinc-50">
                              {idx + 1}. {isHi ? ritual.titleHi : ritual.titleEn}
                            </div>
                            <div className="text-zinc-600 dark:text-zinc-300 font-medium mt-0.5">
                              {isHi ? ritual.timingInstructionHi : ritual.timingInstructionEn}
                            </div>
                          </div>

                          <LiquidButton
                            type="button"
                            size="sm"
                            variant={isSaved ? 'default' : 'primary'}
                            disabled={savingKey === rKey}
                            onClick={() => {
                              void handleSaveRitualFromCandidate(activeCandidate, ritual);
                            }}
                            className="min-h-[40px] px-3 shrink-0 font-medium"
                          >
                            {isSaved ? (
                              <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            ) : (
                              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {isSaved
                                ? isHi ? 'नियोजित ✓' : 'Planned ✓'
                                : isHi ? 'इसे चुनें' : 'Plan This'}
                            </span>
                          </LiquidButton>
                        </div>

                        <ol className="list-decimal pl-5 space-y-1.5 text-zinc-700 dark:text-zinc-300 leading-relaxed">
                          {(isHi ? ritual.stepsHi : ritual.stepsEn).map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 03. Expected Outcomes & Advantages */}
              <div className="space-y-2.5 border-t border-zinc-900/10 dark:border-white/10 pt-5">
                <h4 className="font-serif text-lg sm:text-xl font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                  <span>{isHi ? '03. संभावित लाभ एवं जीवन फल (Outcomes)' : '03. Outcomes & Advantages'}</span>
                </h4>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {(isHi ? activeCandidate.outcomesHi : activeCandidate.outcomesEn).map((out, oIdx) => (
                    <li key={oIdx}>{out}</li>
                  ))}
                </ul>
              </div>

              {/* Reference Snapshot Footer */}
              <div className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 border-t border-zinc-900/10 dark:border-white/10 pt-3 flex flex-wrap gap-x-3 gap-y-1">
                <span>
                  {isHi ? 'नक्षत्र' : 'Nakshatra'}: {trNakshatra(activeCandidate.keySnap.nakshatraIndex, language)} ({activeCandidate.keySnap.nakshatraDeity})
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isHi ? 'चंद्र' : 'Moon'}: {trRashi(activeCandidate.keySnap.moonRashiIndex, language)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isHi ? 'सूर्य' : 'Sun'}: {trRashi(activeCandidate.keySnap.sunRashiIndex, language)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isHi ? 'मूलांक' : 'Date Root'}: {activeCandidate.keySnap.numerologyRoot} ({trPlanet(activeCandidate.keySnap.numerologyPlanet, language)})
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
