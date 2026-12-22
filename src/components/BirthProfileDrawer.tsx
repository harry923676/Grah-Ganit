import React, { useMemo, useState } from 'react';
import { Download, RotateCcw, Search, Trash2, Upload, X } from 'lucide-react';
import { formatDisplayDate } from '../engine/astronomy.ts';
import { AYANAMSA_OPTIONS } from '../engine/constants.ts';
import type {
  AyanamsaId,
  BirthInput,
  CalculationSettings,
  HouseSystemId,
  LanguageCode,
  MangalDoshaSchool,
} from '../engine/types.ts';
import type { SavedCloudProfile } from '../lib/firestoreStore.ts';
import type { DeletedCloudProfile } from '../lib/workspaceStorage.ts';
import { trAyanamsaName } from '../lib/i18n.ts';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { LiveLocationInput } from './LiveLocationInput.tsx';
import { ModernDateTimePicker } from './ModernDateTimePickers.tsx';
import { LiquidButton, liquidbuttonVariants } from './ui/button.tsx';
import { cn } from '../lib/utils.ts';

export type { SavedCloudProfile };

interface BirthProfileDrawerProps {
  open: boolean;
  initialTab?: 'form' | 'cloud';
  onClose: () => void;
  activeInput: BirthInput;
  settings: CalculationSettings;
  onApplyBirth: (input: BirthInput, settings: CalculationSettings) => void;
  userEmail: string | null;
  onSignIn: () => Promise<boolean>;
  onSignOut: () => void;
  savedProfiles: SavedCloudProfile[];
  deletedProfiles?: DeletedCloudProfile[];
  loadingProfiles: boolean;
  onSaveProfile: (input: BirthInput, existingId?: string) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onRestoreDeletedProfile?: (profile: DeletedCloudProfile) => Promise<void>;
  onImportProfiles: (items: BirthInput[]) => Promise<void>;
  language: LanguageCode;
}

export const BirthProfileDrawer: React.FC<BirthProfileDrawerProps> = ({
  open,
  initialTab = 'form',
  onClose,
  activeInput,
  settings,
  onApplyBirth,
  userEmail,
  onSignIn,
  onSignOut,
  savedProfiles,
  deletedProfiles = [],
  loadingProfiles,
  onSaveProfile,
  onDeleteProfile,
  onRestoreDeletedProfile,
  onImportProfiles,
  language,
}) => {
  const isHi = language === 'hi';
  const [form, setForm] = useState<BirthInput>(activeInput);
  const [localSettings, setLocalSettings] = useState<CalculationSettings>(settings);
  const [profileSearch, setProfileSearch] = useState('');
  const [useManualOffset, setUseManualOffset] = useState(activeInput.utcOffsetMinutes != null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<'form' | 'cloud'>(initialTab);

  React.useEffect(() => {
    if (open) {
      setForm(activeInput);
      setLocalSettings(settings);
      setUseManualOffset(activeInput.utcOffsetMinutes != null);
      setTab(initialTab);
      setConfirmDeleteId(null);
      setFeedback(null);
    }
  }, [open, activeInput, settings, initialTab]);

  const filteredProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    if (!q) return savedProfiles;
    return savedProfiles.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.placeName.toLowerCase().includes(q) ||
        (p.tags || '').toLowerCase().includes(q),
    );
  }, [savedProfiles, profileSearch]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: BirthInput = {
      ...form,
      birthTime: form.birthTime.length === 5 ? `${form.birthTime}:00` : form.birthTime,
      utcOffsetMinutes: useManualOffset ? Number(form.utcOffsetMinutes ?? 330) : null,
    };
    onApplyBirth(cleaned, localSettings);
    onClose();
  };

  const handleCloudSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      if (!userEmail) {
        const signedIn = await onSignIn();
        if (!signedIn) return;
      }
      const cleaned: BirthInput = {
        ...form,
        birthTime: form.birthTime.length === 5 ? `${form.birthTime}:00` : form.birthTime,
        utcOffsetMinutes: useManualOffset ? Number(form.utcOffsetMinutes ?? 330) : null,
      };
      await onSaveProfile(cleaned, form.id);
      onApplyBirth(cleaned, localSettings);
      setFeedback(isHi ? 'Firebase क्लाउड में सहेजा गया।' : 'Saved to Firebase Firestore.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const payload = savedProfiles.length > 0 ? savedProfiles : [form];
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profiles: payload }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'grahaganita-kundali-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed?.profiles) ? parsed.profiles : Array.isArray(parsed) ? parsed : [];
      if (list.length === 0) {
        setFeedback(isHi ? 'JSON फ़ाइल में कोई मान्य कुंडली नहीं मिली।' : 'No valid profiles found in JSON file.');
        return;
      }
      if (userEmail) {
        await onImportProfiles(list);
        setFeedback(
          isHi ? `${list.length} कुंडली क्लाउड में आयात की गईं।` : `Imported ${list.length} profile(s) into Firebase Firestore.`,
        );
      } else {
        onApplyBirth(list[0], localSettings);
        setFeedback(
          isHi
            ? 'JSON से पहली कुंडली लोड हो गई (सभी को सहेजने के लिए Google से साइन इन करें)।'
            : 'Loaded first profile from JSON (sign in with Google to save all to Firestore).',
        );
      }
    } catch {
      setFeedback(isHi ? 'अमान्य JSON फ़ाइल प्रारूप।' : 'Invalid JSON file format.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/28 dark:bg-black/48 backdrop-blur-md no-print">
      <div className="w-full max-w-xl h-full pt-safe pb-safe gg-glass-overlay sm:rounded-l-[28px] flex flex-col overflow-hidden text-zinc-900 dark:text-zinc-100">
        <div className="flex items-center justify-between px-3.5 sm:px-6 py-3 sm:py-4 border-b border-zinc-900/10 dark:border-white/10">
          <div className="min-w-0 pr-2">
            <h2 className="font-serif text-lg sm:text-2xl font-semibold text-zinc-950 dark:text-zinc-50 truncate">
              {isHi ? 'जन्म विवरण एवं क्लाउड कुंडली' : 'Birth Details & Cloud Library'}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 truncate">
              {userEmail
                ? isHi
                  ? `${userEmail} से साइन इन · लाइव क्लाउड सिंक`
                  : `Signed in as ${userEmail} · Real-time Firestore sync`
                : isHi
                ? 'अतिथि मोड · क्लाउड सिंक के लिए Google साइन इन करें'
                : 'Guest workspace · Sign in with Google for Firestore sync'}
            </p>
          </div>
          <LiquidButton
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close drawer'}
            className="h-10 w-10 shrink-0"
          >
            <X className="w-5 h-5" />
          </LiquidButton>
        </div>

        {/* Segmented Tab Bar */}
        <div className="px-3.5 sm:px-6 pt-2.5 sm:pt-4 pb-2 flex items-center justify-between gap-2 sm:gap-3 overflow-x-auto">
          <div className="inline-flex items-center gap-1.5 p-1 rounded-lg bg-zinc-200/50 dark:bg-white/[0.05]">
            <LiquidButton
              type="button"
              size="sm"
              active={tab === 'form'}
              variant={tab === 'form' ? 'primary' : 'ghost'}
              aria-pressed={tab === 'form'}
              onClick={() => setTab('form')}
              className="min-h-[34px]"
            >
              {isHi ? 'जन्म विवरण व सेटिंग्स' : 'Birth Details & Settings'}
            </LiquidButton>
            <LiquidButton
              type="button"
              size="sm"
              active={tab === 'cloud'}
              variant={tab === 'cloud' ? 'primary' : 'ghost'}
              aria-pressed={tab === 'cloud'}
              onClick={() => setTab('cloud')}
              className="min-h-[34px]"
            >
              {isHi ? `सहेजी गई कुंडलियाँ (${savedProfiles.length})` : `Saved Charts (${savedProfiles.length})`}
            </LiquidButton>
          </div>

          {userEmail ? (
            <LiquidButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={onSignOut}
              className="min-h-[34px] shrink-0"
            >
              {isHi ? 'साइन आउट' : 'Sign Out'}
            </LiquidButton>
          ) : (
            <LiquidButton
              type="button"
              variant="default"
              size="sm"
              onClick={() => { void onSignIn(); }}
              className="min-h-[34px] shrink-0"
            >
              <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0" />
              <span>{isHi ? 'Google साइन इन' : 'Google Sign In'}</span>
            </LiquidButton>
          )}
        </div>

        {feedback && (
          <div className="mx-3.5 sm:mx-6 mt-2 px-3 py-2 text-xs rounded-xl gg-glass-card text-zinc-900 dark:text-zinc-100">
            {feedback}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-3 sm:py-4">
          {tab === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'पूरा नाम' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'लिंग' : 'Gender'}
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as BirthInput['gender'] })}
                    className="w-full px-3 py-2 text-sm rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  >
                    <option value="unspecified">{isHi ? 'अनिर्दिष्ट' : 'Unspecified'}</option>
                    <option value="male">{isHi ? 'पुरुष' : 'Male'}</option>
                    <option value="female">{isHi ? 'स्त्री' : 'Female'}</option>
                    <option value="other">{isHi ? 'अन्य' : 'Other'}</option>
                  </select>
                </div>
              </div>

              <div>
                <ModernDateTimePicker
                  label={
                    isHi
                      ? 'जन्म तिथि एवं समय (DD:MMM:YYYY | HH : MM : SS AM/PM)'
                      : 'Birth Date & Time (DD:MMM:YYYY | HH : MM : SS AM/PM)'
                  }
                  dateValue={form.birthDate}
                  timeValue={form.birthTime}
                  onChange={(nextIso, nextTime) =>
                    setForm({ ...form, birthDate: nextIso, birthTime: nextTime })
                  }
                  language={language}
                />
              </div>

              {/* Live Birthplace Search + GPS Detection */}
              <LiveLocationInput
                label={isHi ? 'जन्म स्थान खोज एवं लाइव GPS' : 'Live Birthplace Search & GPS Detection'}
                value={form.placeName}
                language={language}
                placeholder={isHi ? 'किसी भी गाँव, शहर, अस्पताल, पता या स्थान को खोजें...' : 'Search any village, city, hospital, address, or landmark...'}
                onSelect={(loc) => {
                  setForm({
                    ...form,
                    placeName: loc.placeName,
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                    timezone: loc.timezone,
                    utcOffsetMinutes: null,
                  });
                  setUseManualOffset(false);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'स्थान का नाम' : 'Place Label'}
                  </label>
                  <input
                    type="text"
                    value={form.placeName}
                    onChange={(e) => setForm({ ...form, placeName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'अक्षांश (+उ / -द)' : 'Latitude (+N / -S)'}
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min={-89.9}
                    max={89.9}
                    required
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'देशांतर (+पू / -प)' : 'Longitude (+E / -W)'}
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min={-180}
                    max={180}
                    required
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'समय क्षेत्र (IANA Time Zone)' : 'IANA Time Zone (Auto Historical DST)'}
                  </label>
                  <input
                    type="text"
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    <input
                      type="checkbox"
                      checked={useManualOffset}
                      onChange={(e) => setUseManualOffset(e.target.checked)}
                    />
                    {isHi ? 'मैनुअल UTC अंतर (मिनट)' : 'Manual UTC Offset (min)'}
                  </label>
                  <input
                    type="number"
                    disabled={!useManualOffset}
                    placeholder="e.g. 330 for IST +5:30"
                    value={form.utcOffsetMinutes ?? 330}
                    onChange={(e) => setForm({ ...form, utcOffsetMinutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-900/10 dark:border-white/10">
                <h3 className="font-serif text-base font-semibold text-zinc-950 dark:text-zinc-50 mb-3">
                  {isHi ? 'गणना प्रणाली पैरामीटर' : 'Calculation Engine Parameters'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      {isHi ? 'अयनांश' : 'Ayanamsa'}
                    </label>
                    <select
                      value={localSettings.ayanamsa}
                      onChange={(e) => setLocalSettings({ ...localSettings, ayanamsa: e.target.value as AyanamsaId })}
                      className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                    >
                      {AYANAMSA_OPTIONS.map((a) => (
                        <option key={a.id} value={a.id}>{trAyanamsaName(a.label, language)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      {isHi ? 'भाव विभाजन प्रणाली' : 'House Division'}
                    </label>
                    <select
                      value={localSettings.houseSystem}
                      onChange={(e) => setLocalSettings({ ...localSettings, houseSystem: e.target.value as HouseSystemId })}
                      className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="placidus">{isHi ? 'प्लैसिडस (केपी मानक)' : 'Placidus (KP Standard)'}</option>
                      <option value="sripati">{isHi ? 'श्रीपति / भाव चलित' : 'Sripati / Porphyry (Bhava Chalit)'}</option>
                      <option value="equal">{isHi ? 'समान भाव (Equal)' : 'Equal House'}</option>
                      <option value="whole_sign">{isHi ? 'संपूर्ण राशि (Whole Sign)' : 'Whole Sign (Rashi)'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      {isHi ? 'राहु / केतु गणना विधि' : 'Lunar Nodes (Rahu / Ketu)'}
                    </label>
                    <select
                      value={localSettings.nodeMode}
                      onChange={(e) => setLocalSettings({ ...localSettings, nodeMode: e.target.value as 'true' | 'mean' })}
                      className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="true">{isHi ? 'स्पष्ट राहु-केतु (True Node)' : 'True Node (Apparent — AstroSage Default)'}</option>
                      <option value="mean">{isHi ? 'मध्यम राहु-केतु (Mean Node)' : 'Mean Node (Meeus Eq. 47.7)'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      {isHi ? 'दशा वर्ष अवधि' : 'Dasha Year Length'}
                    </label>
                    <select
                      value={localSettings.dashaYearDays}
                      onChange={(e) => setLocalSettings({ ...localSettings, dashaYearDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                    >
                      <option value={365.25}>{isHi ? '365.25 दिन (मानक जूलियन वर्ष)' : '365.25 days (Standard Julian/Gregorian)'}</option>
                      <option value={365.242199}>{isHi ? '365.2422 दिन (सौर वर्ष)' : '365.2422 days (Tropical Solar Year)'}</option>
                      <option value={360}>{isHi ? '360.00 दिन (सावन वर्ष)' : '360.00 days (Savana Year)'}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                      {isHi ? 'मंगल (कुज) दोष भाव परंपरा (शुद्ध लग्न आधारित)' : 'Mangal (Kuja) Dosha House Convention (Strict Lagna)'}
                    </label>
                    <select
                      value={localSettings.mangalDoshaSchool ?? 'north'}
                      onChange={(e) =>
                        setLocalSettings({
                          ...localSettings,
                          mangalDoshaSchool: e.target.value as MangalDoshaSchool,
                        })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                    >
                      <option value="north">
                        {isHi ? 'उत्तर भारतीय मानक — भाव 1, 4, 7, 8, 12 (डिफ़ॉल्ट)' : 'North Indian Standard — Houses 1, 4, 7, 8, 12 (Default)'}
                      </option>
                      <option value="south">
                        {isHi ? 'दक्षिण भारतीय मानक — भाव 1, 2, 4, 7, 8, 12' : 'South Indian Standard — Houses 1, 2, 4, 7, 8, 12'}
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'टैग (अल्पविराम से अलग)' : 'Tags (comma separated)'}
                  </label>
                  <input
                    type="text"
                    placeholder={isHi ? 'परिवार, परामर्श, शोध' : 'Client, Family, Research'}
                    value={form.tags || ''}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                    {isHi ? 'टिप्पणी' : 'Notes'}
                  </label>
                  <input
                    type="text"
                    placeholder={isHi ? 'जन्म समय स्रोत या नोट' : 'Birth time source or case memo'}
                    value={form.notes || ''}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-zinc-900/10 dark:border-white/10">
                <LiquidButton
                  type="submit"
                  variant="primary"
                  size="default"
                  className="font-semibold"
                >
                  {isHi ? 'कुंडली गणना करें' : 'Calculate Chart'}
                </LiquidButton>
                <LiquidButton
                  type="button"
                  variant="default"
                  size="default"
                  disabled={saving}
                  onClick={handleCloudSave}
                >
                  {saving
                    ? isHi ? 'सहेजा जा रहा है...' : 'Saving...'
                    : form.id
                    ? isHi ? 'क्लाउड में अपडेट करें' : 'Update in Firestore'
                    : isHi ? 'क्लाउड में सहेजें' : 'Save to Firestore'}
                </LiquidButton>
                {form.id && (
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm({ ...form, id: undefined, name: `${form.name} (Copy)` })}
                  >
                    {isHi ? 'नई प्रति बनाएँ' : 'Detach as New Copy'}
                  </LiquidButton>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:w-auto flex-1 min-w-0 sm:min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-zinc-500 dark:text-zinc-400" />
                  <input
                    type="text"
                    placeholder={isHi ? 'नाम, स्थान या टैग से कुंडली खोजें...' : 'Filter saved charts by name, place, or tag...'}
                    value={profileSearch}
                    onChange={(e) => setProfileSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl gg-glass-input text-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <LiquidButton
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={handleExport}
                    className="min-h-[36px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isHi ? 'निर्यात' : 'Export'}</span>
                  </LiquidButton>
                  <label
                    className={cn(
                      liquidbuttonVariants({ variant: 'default', size: 'sm' }),
                      'liquid-glass-shadow liquid-glass-backdrop min-h-[36px] cursor-pointer',
                    )}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isHi ? 'आयात' : 'Import'}</span>
                    <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
                  </label>
                </div>
              </div>

              {!userEmail ? (
                <div className="p-6 text-center rounded-[18px] gg-glass-card">
                  <p className="font-serif text-lg font-semibold text-zinc-950 dark:text-zinc-50 mb-1">
                    {isHi ? 'Firebase क्लाउड कुंडली संग्रह' : 'Firebase Cloud Kundali Library'}
                  </p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-4 max-w-sm mx-auto">
                    {isHi
                      ? 'अपनी कुंडलियों को सुरक्षित रखने, खोजने और सभी उपकरणों पर सिंक करने के लिए Google से साइन इन करें।'
                      : 'Sign in with Google to save, search, organize, and sync your horoscope profiles in real time with Firebase Firestore.'}
                  </p>
                  <LiquidButton
                    type="button"
                    variant="default"
                    size="default"
                    onClick={() => { void onSignIn(); }}
                    className="font-semibold"
                  >
                    <GoogleLogoSVG className="w-4 h-4 shrink-0" />
                    <span>{isHi ? 'Google से साइन इन करें' : 'Sign in with Google'}</span>
                  </LiquidButton>
                </div>
              ) : loadingProfiles ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((k) => (
                    <div key={k} className="h-16 rounded-[14px] bg-zinc-200/60 dark:bg-white/[0.06] animate-pulse" />
                  ))}
                </div>
              ) : filteredProfiles.length === 0 ? (
                <div className="p-6 text-center rounded-[18px] gg-glass-card">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mb-1">{isHi ? 'अभी कोई कुंडली सहेजी नहीं गई है' : 'No saved Kundalis yet'}</p>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mb-3">
                    {isHi
                      ? 'पहले टैब में जन्म विवरण भरें और "क्लाउड में सहेजें" पर क्लिक करें।'
                      : 'Enter birth details in the first tab and click “Save to Firestore”.'}
                  </p>
                  <LiquidButton
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => setTab('form')}
                  >
                    {isHi ? 'पहली कुंडली बनाएँ' : 'Create First Chart'}
                  </LiquidButton>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredProfiles.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-[16px] gg-glass-card flex items-center justify-between gap-3 hover:bg-white/75 dark:hover:bg-white/[0.08] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onApplyBirth(p, {
                            ...localSettings,
                            ayanamsa: (p.ayanamsa as AyanamsaId) || localSettings.ayanamsa,
                            houseSystem: (p.houseSystem as HouseSystemId) || localSettings.houseSystem,
                            nodeMode: p.nodeMode === 'mean' ? 'mean' : 'true',
                          });
                          onClose();
                        }}
                        className="text-left flex-1 min-w-0"
                      >
                        <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-zinc-600 dark:text-zinc-400 font-mono tabular-nums mt-0.5 truncate">
                          {formatDisplayDate(p.birthDate)} {p.birthTime} · {p.placeName}
                        </div>
                        {p.tags && (
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                            {p.tags}
                          </div>
                        )}
                      </button>
                      {confirmDeleteId === p.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <LiquidButton
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={deletingId === p.id}
                            onClick={async () => {
                              setDeletingId(p.id);
                              try {
                                await onDeleteProfile(p.id);
                                setConfirmDeleteId(null);
                                setFeedback(
                                  isHi
                                    ? `"${p.name}" हटाई गई (नीचे हाल ही में हटाई गई सूची से पुनर्स्थापित करें)।`
                                    : `Deleted "${p.name}". You can restore it from Recently Deleted below.`,
                                );
                              } catch (err) {
                                setFeedback(err instanceof Error ? err.message : 'Unable to delete profile.');
                              } finally {
                                setDeletingId(null);
                              }
                            }}
                            className="min-h-[34px] px-2.5 text-xs"
                          >
                            {deletingId === p.id
                              ? isHi
                                ? 'हटा रहे...'
                                : 'Deleting...'
                              : isHi
                              ? 'हटाएँ'
                              : 'Confirm'}
                          </LiquidButton>
                          <LiquidButton
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[34px] px-2 text-xs"
                          >
                            {isHi ? 'रद्द करें' : 'Cancel'}
                          </LiquidButton>
                        </div>
                      ) : (
                        <LiquidButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setConfirmDeleteId(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="h-9 w-9 text-zinc-500 hover:text-red-700 dark:text-zinc-400 dark:hover:text-red-400 shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </LiquidButton>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {userEmail && deletedProfiles.length > 0 && onRestoreDeletedProfile && (
                <div className="pt-3 border-t border-zinc-900/10 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {isHi
                        ? `हाल ही में हटाई गई कुंडलियाँ (${deletedProfiles.length})`
                        : `Recently Deleted (${deletedProfiles.length})`}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isHi ? 'ब्राउज़र पुनर्प्राप्ति' : 'Device recovery'}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {deletedProfiles.map((dp) => (
                      <div
                        key={`deleted-${dp.id}-${dp.deletedAt}`}
                        className="p-3 rounded-[14px] gg-glass-card flex items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {dp.name}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums truncate">
                            {formatDisplayDate(dp.birthDate)} {dp.birthTime} · {dp.placeName}
                          </div>
                        </div>
                        <LiquidButton
                          type="button"
                          variant="default"
                          size="sm"
                          disabled={restoringId === dp.id}
                          onClick={async () => {
                            setRestoringId(dp.id);
                            setFeedback(null);
                            try {
                              await onRestoreDeletedProfile(dp);
                              setFeedback(
                                isHi
                                  ? `"${dp.name}" क्लाउड में पुनर्स्थापित की गई।`
                                  : `Restored "${dp.name}" to Firebase Firestore.`,
                              );
                            } catch (err) {
                              setFeedback(err instanceof Error ? err.message : 'Unable to restore profile.');
                            } finally {
                              setRestoringId(null);
                            }
                          }}
                          className="min-h-[36px] px-2.5 text-xs shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>
                            {restoringId === dp.id
                              ? isHi
                                ? 'पुनर्स्थापना...'
                                : 'Restoring...'
                              : isHi
                              ? 'पुनर्स्थापित करें'
                              : 'Restore'}
                          </span>
                        </LiquidButton>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
