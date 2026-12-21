import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  HandHeart,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatDisplayDate, getDeviceLocalDateIso } from '../engine/astronomy.ts';
import type {
  DoshaRemedy,
  DoshaRitualRecord,
  LanguageCode,
  YogaDoshaItem,
} from '../engine/types.ts';
import { buildDoshaPostRitualSummary } from '../lib/doshaRitualUtils.ts';
import { UI_STRINGS } from '../lib/i18n.ts';
import { ModernDatePicker } from './ModernDateTimePickers.tsx';
import { LiquidButton } from './ui/button.tsx';

interface DoshaRemedyCardProps {
  dosha?: YogaDoshaItem;
  remedy?: DoshaRemedy;
  cancelled?: boolean;
  language: LanguageCode;
  ritualRecord?: DoshaRitualRecord;
  onSaveRitual?: (doshaId: string, record: DoshaRitualRecord) => Promise<void> | void;
  userEmail?: string | null;
  isProfileSaved?: boolean;
  /** Render in light-paper manuscript styling (for PDF / Print dossier). */
  printLight?: boolean;
}

export const DoshaRemedyCard: React.FC<DoshaRemedyCardProps> = ({
  dosha,
  remedy,
  cancelled,
  language,
  ritualRecord,
  onSaveRitual,
  userEmail,
  isProfileSaved,
  printLight = false,
}) => {
  const t = UI_STRINGS[language];
  const isHi = language === 'hi';

  const [performed, setPerformed] = useState<boolean>(ritualRecord?.performed ?? false);
  const [performedDate, setPerformedDate] = useState<string>(
    ritualRecord?.performedDate || getDeviceLocalDateIso(),
  );
  const [remarks, setRemarks] = useState<string>(ritualRecord?.remarks ?? '');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [showRemedyOnBhanga, setShowRemedyOnBhanga] = useState(false);

  useEffect(() => {
    setPerformed(ritualRecord?.performed ?? false);
    setPerformedDate(ritualRecord?.performedDate || getDeviceLocalDateIso());
    setRemarks(ritualRecord?.remarks ?? '');
    setSaveNotice(null);
  }, [ritualRecord?.performed, ritualRecord?.performedDate, ritualRecord?.remarks, dosha?.id]);

  const effectiveRemedy = remedy ?? dosha?.remedy;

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

  const handleTogglePerformed = () => {
    const nextPerformed = !performed;
    setPerformed(nextPerformed);
    if (nextPerformed && !performedDate) {
      setPerformedDate(getDeviceLocalDateIso());
    }
    setSaveNotice(null);
  };

  const handleSaveCheckpoint = async () => {
    if (!dosha || !onSaveRitual) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      await onSaveRitual(dosha.id, {
        performed,
        performedDate: performed ? performedDate || getDeviceLocalDateIso() : '',
        remarks: remarks.trim().slice(0, 1000),
        updatedAt: new Date().toISOString(),
      });
      setSaveNotice(
        userEmail
          ? isHi
            ? 'कुंडली विवरण (लोकल एवं क्लाउड Firestore) में सहेजा गया।'
            : 'Saved in Kundali profile (Local Storage & Firestore Cloud).'
          : isHi
            ? 'लोकल कुंडली में सहेजा गया (क्लाउड सिंक हेतु Google साइन इन करें)।'
            : 'Saved in local Kundali storage (sign in with Google to sync to Firestore).',
      );
    } catch (err) {
      setSaveNotice(err instanceof Error ? err.message : 'Failed to save ritual record.');
    } finally {
      setSaving(false);
    }
  };

  const draftRitual: DoshaRitualRecord = {
    performed,
    performedDate,
    remarks,
    updatedAt: ritualRecord?.updatedAt ?? new Date().toISOString(),
  };

  const generatedOutcome =
    dosha && performed ? buildDoshaPostRitualSummary(dosha, draftRitual, language) : null;

  // In Print mode: keep Bhanga reassurance clean plus any recorded ritual summary
  if (printLight && cancelled && !performed) {
    return (
      <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] px-3.5 py-2 text-xs text-[#15803D]">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>{t.bhangaReassurance}</span>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3">
      {cancelled && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
            printLight
              ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]'
              : 'border-emerald-600/25 dark:border-emerald-400/25 bg-emerald-600/8 dark:bg-emerald-400/10 text-emerald-700 dark:text-emerald-400'
          }`}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t.bhangaReassurance}</span>
          </div>
          {!printLight && effectiveRemedy && (
            <button
              type="button"
              onClick={() => setShowRemedyOnBhanga((v) => !v)}
              className="underline underline-offset-2 font-medium cursor-pointer min-h-[32px] px-1"
            >
              {showRemedyOnBhanga
                ? isHi
                  ? 'ऐच्छिक शांति विधि छिपाएँ'
                  : 'Hide Optional Shanti Protocol'
                : isHi
                  ? 'ऐच्छिक शांति विधि देखें'
                  : 'View Optional Shanti Protocol'}
            </button>
          )}
        </div>
      )}

      {effectiveRemedy && (!cancelled || showRemedyOnBhanga) && (
        <div className={surfaceCls}>
          <div
            className={`px-3.5 py-2.5 border-b ${cellBorderCls} flex flex-wrap items-center justify-between gap-2 ${
              printLight ? 'bg-[#F4F4F5]' : 'bg-white/35 dark:bg-white/[0.03]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${accentCls}`} />
              <span className={`text-xs font-semibold uppercase tracking-wider ${accentCls}`}>
                {t.remedyHeader}
              </span>
            </div>
            <span className={`text-xs font-medium ${mutedCls}`}>
              {isHi ? effectiveRemedy.titleHi : effectiveRemedy.titleEn}
            </span>
          </div>

          <div className={`grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x ${cellBorderCls}`}>
            <div className={`p-3.5 space-y-1.5 border-b ${cellBorderCls}`}>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Flame className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
                <span>{t.pujaLabel}</span>
              </div>
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                {isHi ? effectiveRemedy.permanentPujaHi : effectiveRemedy.permanentPujaEn}
              </p>
            </div>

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
                {effectiveRemedy.vedicMantraDevanagari}
              </div>
              {!isHi && (
                <p className={`text-xs italic ${mutedCls}`}>
                  {effectiveRemedy.vedicMantraTranslit}
                </p>
              )}
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                {isHi ? effectiveRemedy.japaCountHi : effectiveRemedy.japaCountEn}
              </p>
            </div>

            <div className="p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <HandHeart className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
                <span>{t.daanLabel}</span>
              </div>
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                {isHi ? effectiveRemedy.daanCharityHi : effectiveRemedy.daanCharityEn}
              </p>
            </div>

            <div className="p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Compass className={`w-3.5 h-3.5 shrink-0 ${mutedCls}`} />
                <span>{t.niyamaLabel}</span>
              </div>
              <p className={`text-xs leading-relaxed ${mutedCls}`}>
                {isHi ? effectiveRemedy.lifestyleNiyamaHi : effectiveRemedy.lifestyleNiyamaEn}
              </p>
            </div>
          </div>

          <div
            className={`px-3.5 py-2 border-t ${cellBorderCls} text-xs ${mutedCls} flex flex-wrap items-center justify-between gap-2 ${
              printLight ? 'bg-[#F8F8FA]' : 'bg-white/25 dark:bg-white/[0.02]'
            }`}
          >
            <span>
              <strong>{t.scriptureLabel}:</strong>{' '}
              {isHi ? effectiveRemedy.scriptureRefHi : effectiveRemedy.scriptureRefEn}
            </span>
          </div>
        </div>
      )}

      {/* Interactive Ritual Checkpoint & Remarks Panel (Saved Inside Kundali Profile) */}
      {!printLight && dosha && onSaveRitual && (
        <div className="rounded-[14px] border border-zinc-900/12 dark:border-white/12 bg-white/35 dark:bg-white/[0.03] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={performed}
              onClick={handleTogglePerformed}
              className="min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <span
                className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                  performed
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-zinc-400 dark:border-zinc-500 bg-white/70 dark:bg-zinc-900/50 group-hover:border-zinc-700'
                }`}
              >
                {performed && <CheckCircle2 className="w-3.5 h-3.5" />}
              </span>
              <span>
                <span className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 block leading-tight">
                  {isHi ? 'शांति / उपाय अनुष्ठान संपन्न चिह्न (Checkpoint)' : 'Ritual / Shanti Performed Checkpoint'}
                </span>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isHi
                    ? 'यदि आपने इस दोष का उपाय किया है तो तिथि व टिप्पणी अपनी कुंडली में दर्ज करें।'
                    : 'Check if you completed a Vedic remedy or puja to log it in your Kundali profile.'}
                </span>
              </span>
            </button>

            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              {ritualRecord?.performed
                ? isProfileSaved && userEmail
                  ? isHi
                    ? `क्लाउड सहेजा (${formatDisplayDate(ritualRecord.performedDate)})`
                    : `Cloud Saved (${formatDisplayDate(ritualRecord.performedDate)})`
                  : isHi
                    ? `लोकल सहेजा (${formatDisplayDate(ritualRecord.performedDate)})`
                    : `Local Saved (${formatDisplayDate(ritualRecord.performedDate)})`
                : isHi
                  ? 'अभी दर्ज नहीं'
                  : 'Not Logged Yet'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-start">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                {isHi ? 'अनुष्ठान तिथि (DD:MMM:YYYY)' : 'Performed Date (DD:MMM:YYYY)'}
              </label>
              <ModernDatePicker
                compact
                value={performedDate || getDeviceLocalDateIso()}
                onChange={(nextIso) => {
                  setPerformedDate(nextIso);
                  setSaveNotice(null);
                }}
                language={language}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                {isHi ? 'टिप्पणी / विवरण (मंदिर, पूजा विधि, संकल्प आदि)' : 'Remarks / Notes (Temple, Acharya, Sankalpa, Puja performed)'}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={1000}
                  value={remarks}
                  onChange={(e) => {
                    setRemarks(e.target.value);
                    setSaveNotice(null);
                  }}
                  placeholder={
                    isHi
                      ? 'जैसे: उज्जैन में भात पूजा संपन्न, मंगलवार हनुमान चालीसा...'
                      : 'e.g., Rudrabhishek at Trimbakeshwar / Tuesday Hanuman Puja...'
                  }
                  className="gg-glass-input flex-1 min-h-[44px] sm:min-h-[38px] px-3 text-xs"
                />
                <LiquidButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={saving}
                  onClick={() => {
                    void handleSaveCheckpoint();
                  }}
                  className="min-h-[44px] sm:min-h-[38px] px-3.5 shrink-0 font-semibold"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {saving
                      ? isHi
                        ? 'सहेज रहा है...'
                        : 'Saving...'
                      : isHi
                        ? 'कुंडली में सहेजें'
                        : 'Save to Kundali'}
                  </span>
                </LiquidButton>
              </div>
            </div>
          </div>

          {saveNotice && (
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {saveNotice}
            </div>
          )}
        </div>
      )}

      {/* Auto-Generated Authentic Post-Ritual Outcomes Panel */}
      {generatedOutcome && (
        <div
          className={`rounded-[14px] border p-3.5 space-y-2 ${
            printLight
              ? 'border-[#15803D]/35 bg-[#F0FDF4] text-[#14532D]'
              : 'border-emerald-600/30 dark:border-emerald-400/30 bg-emerald-500/[0.08] text-zinc-900 dark:text-zinc-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{generatedOutcome.headline}</span>
            </div>
            <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
              {generatedOutcome.reliefFocus}
            </span>
          </div>

          <div className="text-xs text-zinc-600 dark:text-zinc-300">
            {generatedOutcome.statusNote}
          </div>

          {remarks.trim() && (
            <div className="text-xs px-2.5 py-1.5 rounded-lg bg-white/50 dark:bg-black/20 border border-emerald-600/20">
              <strong>{isHi ? 'दर्ज टिप्पणी:' : 'Recorded Remarks:'}</strong> {remarks.trim()}
            </div>
          )}

          <div className="space-y-1 pt-0.5">
            <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              {isHi
                ? 'शास्त्रीय ग्रंथों के अनुसार जीवन एवं कुंडली में संभावित सकारात्मक परिवर्तन:'
                : 'Authentic Expected Life & Chart Outcomes (Post-Ritual Shastric Assessment):'}
            </div>
            <ul className="space-y-1.5 text-xs text-zinc-800 dark:text-zinc-200 list-disc pl-4 leading-relaxed">
              {generatedOutcome.outcomes.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1 border-t border-emerald-600/15">
            <strong>{t.scriptureLabel}:</strong> {generatedOutcome.scriptureRef}
          </div>
        </div>
      )}
    </div>
  );
};
