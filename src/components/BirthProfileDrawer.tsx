import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2, Upload, X } from 'lucide-react';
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
import { trAyanamsaName } from '../lib/i18n.ts';
import { GoogleLogoSVG } from './GoogleAuthControl.tsx';
import { LiveLocationInput } from './LiveLocationInput.tsx';
import { ModernDatePicker, ModernTimePicker } from './ModernDateTimePickers.tsx';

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
  loadingProfiles: boolean;
  onSaveProfile: (input: BirthInput, existingId?: string) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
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
  loadingProfiles,
  onSaveProfile,
  onDeleteProfile,
  onImportProfiles,
  language,
}) => {
  const isHi = language === 'hi';
  const [form, setForm] = useState<BirthInput>(activeInput);
  const [localSettings, setLocalSettings] = useState<CalculationSettings>(settings);
  const [profileSearch, setProfileSearch] = useState('');
  const [useManualOffset, setUseManualOffset] = useState(activeInput.utcOffsetMinutes != null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [tab, setTab] = useState<'form' | 'cloud'>(initialTab);

  React.useEffect(() => {
    if (open) {
      setForm(activeInput);
      setLocalSettings(settings);
      setUseManualOffset(activeInput.utcOffsetMinutes != null);
      setTab(initialTab);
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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px] no-print">
      <div className="w-full max-w-xl h-full pt-safe pb-safe bg-[#FBF9F5] dark:bg-[#141210] border-l border-[#E2DACB] dark:border-[#2D2924] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-[#E2DACB] dark:border-[#2D2924]">
          <div className="min-w-0 pr-2">
            <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4] truncate">
              {isHi ? 'जन्म विवरण एवं क्लाउड कुंडली' : 'Birth Details & Cloud Library'}
            </h2>
            <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-0.5 truncate">
              {userEmail
                ? isHi
                  ? `${userEmail} से साइन इन · लाइव क्लाउड सिंक`
                  : `Signed in as ${userEmail} · Real-time Firestore sync`
                : isHi
                ? 'अतिथि मोड · क्लाउड सिंक के लिए Google साइन इन करें'
                : 'Guest workspace · Sign in with Google for Firestore sync'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isHi ? 'बंद करें' : 'Close drawer'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center p-2 text-[#6B6257] hover:text-[#1C1917] dark:text-[#A39A8E] dark:hover:text-[#F2EDE4] rounded-md shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="px-4 sm:px-6 pt-3 sm:pt-4 pb-2 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="inline-flex p-1 rounded-md bg-[#EFE9DC] dark:bg-[#1E1B17]">
            <button
              type="button"
              onClick={() => setTab('form')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                tab === 'form'
                  ? 'bg-[#FBF9F5] dark:bg-[#2B2620] text-[#1C1917] dark:text-[#F2EDE4]'
                  : 'text-[#6B6257] dark:text-[#A39A8E]'
              }`}
            >
              {isHi ? 'जन्म विवरण व सेटिंग्स' : 'Birth Details & Settings'}
            </button>
            <button
              type="button"
              onClick={() => setTab('cloud')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                tab === 'cloud'
                  ? 'bg-[#FBF9F5] dark:bg-[#2B2620] text-[#1C1917] dark:text-[#F2EDE4]'
                  : 'text-[#6B6257] dark:text-[#A39A8E]'
              }`}
            >
              {isHi ? `सहेजी गई कुंडलियाँ (${savedProfiles.length})` : `Saved Charts (${savedProfiles.length})`}
            </button>
          </div>

          {userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-medium text-[#9A3412] dark:text-[#F59E0B] hover:underline whitespace-nowrap"
            >
              {isHi ? 'साइन आउट' : 'Sign Out'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { void onSignIn(); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#3A342C] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4] hover:bg-[#EFE9DC] dark:hover:bg-[#221E1A] whitespace-nowrap"
            >
              <GoogleLogoSVG className="w-3.5 h-3.5 shrink-0" />
              {isHi ? 'Google साइन इन' : 'Google Sign In'}
            </button>
          )}
        </div>

        {feedback && (
          <div className="mx-6 mt-2 px-3 py-2 text-xs rounded-md bg-[#F3EFE6] dark:bg-[#1F1C18] border border-[#D8CEBC] dark:border-[#3A342C] text-[#1C1917] dark:text-[#F2EDE4]">
            {feedback}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {tab === 'form' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                    {isHi ? 'पूरा नाम' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                    {isHi ? 'लिंग' : 'Gender'}
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as BirthInput['gender'] })}
                    className="w-full px-3 py-2 text-sm rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4]"
                  >
                    <option value="unspecified">{isHi ? 'अनिर्दिष्ट' : 'Unspecified'}</option>
                    <option value="male">{isHi ? 'पुरुष' : 'Male'}</option>
                    <option value="female">{isHi ? 'स्त्री' : 'Female'}</option>
                    <option value="other">{isHi ? 'अन्य' : 'Other'}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ModernDatePicker
                  label={isHi ? 'जन्म तिथि' : 'Birth Date'}
                  value={form.birthDate}
                  onChange={(nextIso) => setForm({ ...form, birthDate: nextIso })}
                  language={language}
                />
                <ModernTimePicker
                  label={isHi ? 'जन्म समय (HH:MM:SS)' : 'Birth Time (HH:MM:SS)'}
                  value={form.birthTime}
                  onChange={(nextTime) => setForm({ ...form, birthTime: nextTime })}
                  language={language}
                />
              </div>

              {/* Live Birthplace Search + GPS Detection */}
              <LiveLocationInput
                label={isHi ? 'जन्म स्थान खोज एवं लाइव GPS' : 'Live Birthplace Search & GPS Detection'}
                value={form.placeName}
                language={language}
                placeholder={isHi ? 'किसी भी शहर, कस्बे या गाँव को खोजें...' : 'Search any city, town, or village worldwide...'}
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
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                    {isHi ? 'स्थान का नाम' : 'Place Label'}
                  </label>
                  <input
                    type="text"
                    value={form.placeName}
                    onChange={(e) => setForm({ ...form, placeName: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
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
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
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
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                    {isHi ? 'समय क्षेत्र (IANA Time Zone)' : 'IANA Time Zone (Auto Historical DST)'}
                  </label>
                  <input
                    type="text"
                    value={form.timezone}
                    onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-2 text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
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
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815] disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2DACB] dark:border-[#2D2924]">
                <h3 className="font-serif text-base font-semibold text-[#1C1917] dark:text-[#F2EDE4] mb-3">
                  {isHi ? 'गणना प्रणाली पैरामीटर' : 'Calculation Engine Parameters'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                      {isHi ? 'अयनांश' : 'Ayanamsa'}
                    </label>
                    <select
                      value={localSettings.ayanamsa}
                      onChange={(e) => setLocalSettings({ ...localSettings, ayanamsa: e.target.value as AyanamsaId })}
                      className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                    >
                      {AYANAMSA_OPTIONS.map((a) => (
                        <option key={a.id} value={a.id}>{trAyanamsaName(a.label, language)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                      {isHi ? 'भाव विभाजन प्रणाली' : 'House Division'}
                    </label>
                    <select
                      value={localSettings.houseSystem}
                      onChange={(e) => setLocalSettings({ ...localSettings, houseSystem: e.target.value as HouseSystemId })}
                      className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                    >
                      <option value="placidus">{isHi ? 'प्लैसिडस (केपी मानक)' : 'Placidus (KP Standard)'}</option>
                      <option value="sripati">{isHi ? 'श्रीपति / भाव चलित' : 'Sripati / Porphyry (Bhava Chalit)'}</option>
                      <option value="equal">{isHi ? 'समान भाव (Equal)' : 'Equal House'}</option>
                      <option value="whole_sign">{isHi ? 'संपूर्ण राशि (Whole Sign)' : 'Whole Sign (Rashi)'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                      {isHi ? 'राहु / केतु गणना विधि' : 'Lunar Nodes (Rahu / Ketu)'}
                    </label>
                    <select
                      value={localSettings.nodeMode}
                      onChange={(e) => setLocalSettings({ ...localSettings, nodeMode: e.target.value as 'true' | 'mean' })}
                      className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                    >
                      <option value="true">{isHi ? 'स्पष्ट राहु-केतु (True Node)' : 'True Node (Apparent — AstroSage Default)'}</option>
                      <option value="mean">{isHi ? 'मध्यम राहु-केतु (Mean Node)' : 'Mean Node (Meeus Eq. 47.7)'}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                      {isHi ? 'दशा वर्ष अवधि' : 'Dasha Year Length'}
                    </label>
                    <select
                      value={localSettings.dashaYearDays}
                      onChange={(e) => setLocalSettings({ ...localSettings, dashaYearDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                    >
                      <option value={365.25}>{isHi ? '365.25 दिन (मानक जूलियन वर्ष)' : '365.25 days (Standard Julian/Gregorian)'}</option>
                      <option value={365.242199}>{isHi ? '365.2422 दिन (सौर वर्ष)' : '365.2422 days (Tropical Solar Year)'}</option>
                      <option value={360}>{isHi ? '360.00 दिन (सावन वर्ष)' : '360.00 days (Savana Year)'}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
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
                      className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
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
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                    {isHi ? 'टैग (अल्पविराम से अलग)' : 'Tags (comma separated)'}
                  </label>
                  <input
                    type="text"
                    placeholder={isHi ? 'परिवार, परामर्श, शोध' : 'Client, Family, Research'}
                    value={form.tags || ''}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
                    {isHi ? 'टिप्पणी' : 'Notes'}
                  </label>
                  <input
                    type="text"
                    placeholder={isHi ? 'जन्म समय स्रोत या नोट' : 'Birth time source or case memo'}
                    value={form.notes || ''}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#E2DACB] dark:border-[#2D2924]">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white transition-colors whitespace-nowrap"
                >
                  {isHi ? 'कुंडली गणना करें' : 'Calculate Chart'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleCloudSave}
                  className="px-4 py-2 text-xs font-medium rounded-md border border-[#9A3412] dark:border-[#D97706] text-[#9A3412] dark:text-[#F59E0B] hover:bg-[#9A3412]/10 transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  {saving
                    ? isHi ? 'सहेजा जा रहा है...' : 'Saving...'
                    : form.id
                    ? isHi ? 'क्लाउड में अपडेट करें' : 'Update in Firestore'
                    : isHi ? 'क्लाउड में सहेजें' : 'Save to Firestore'}
                </button>
                {form.id && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, id: undefined, name: `${form.name} (Copy)` })}
                    className="text-xs text-[#6B6257] dark:text-[#A39A8E] hover:underline whitespace-nowrap"
                  >
                    {isHi ? 'नई प्रति बनाएँ' : 'Detach as New Copy'}
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative w-full sm:w-auto flex-1 min-w-0 sm:min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#8A8073]" />
                  <input
                    type="text"
                    placeholder={isHi ? 'नाम, स्थान या टैग से कुंडली खोजें...' : 'Filter saved charts by name, place, or tag...'}
                    value={profileSearch}
                    onChange={(e) => setProfileSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#342E27] hover:bg-[#EFE9DC] dark:hover:bg-[#221E1A] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isHi ? 'निर्यात' : 'Export'}
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#D8CEBC] dark:border-[#342E27] hover:bg-[#EFE9DC] dark:hover:bg-[#221E1A] cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    {isHi ? 'आयात' : 'Import'}
                    <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
                  </label>
                </div>
              </div>

              {!userEmail ? (
                <div className="p-6 text-center rounded-md border border-[#E2DACB] dark:border-[#2D2924] bg-[#F3EFE6]/60 dark:bg-[#1A1815]">
                  <p className="font-serif text-lg font-semibold mb-1">
                    {isHi ? 'Firebase क्लाउड कुंडली संग्रह' : 'Firebase Cloud Kundali Library'}
                  </p>
                  <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mb-4 max-w-sm mx-auto">
                    {isHi
                      ? 'अपनी कुंडलियों को सुरक्षित रखने, खोजने और सभी उपकरणों पर सिंक करने के लिए Google से साइन इन करें।'
                      : 'Sign in with Google to save, search, organize, and sync your horoscope profiles in real time with Firebase Firestore.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => { void onSignIn(); }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md border border-[#D8CEBC] dark:border-[#3A342C] bg-white dark:bg-[#1B1815] text-[#1C1917] dark:text-[#F2EDE4] hover:bg-[#EFE9DC] dark:hover:bg-[#24201B]"
                  >
                    <GoogleLogoSVG className="w-4 h-4 shrink-0" />
                    {isHi ? 'Google से साइन इन करें' : 'Sign in with Google'}
                  </button>
                </div>
              ) : loadingProfiles ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((k) => (
                    <div key={k} className="h-16 rounded-md bg-[#EFE9DC] dark:bg-[#221E1A] animate-pulse" />
                  ))}
                </div>
              ) : filteredProfiles.length === 0 ? (
                <div className="p-6 text-center rounded-md border border-[#E2DACB] dark:border-[#2D2924]">
                  <p className="text-sm font-medium mb-1">{isHi ? 'अभी कोई कुंडली सहेजी नहीं गई है' : 'No saved Kundalis yet'}</p>
                  <p className="text-xs text-[#6B6257] dark:text-[#A39A8E] mb-3">
                    {isHi
                      ? 'पहले टैब में जन्म विवरण भरें और "क्लाउड में सहेजें" पर क्लिक करें।'
                      : 'Enter birth details in the first tab and click “Save to Firestore”.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('form')}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#9A3412] dark:border-[#D97706] text-[#9A3412] dark:text-[#F59E0B]"
                  >
                    {isHi ? 'पहली कुंडली बनाएँ' : 'Create First Chart'}
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E2DACB] dark:divide-[#2D2924] border border-[#E2DACB] dark:border-[#2D2924] rounded-md">
                  {filteredProfiles.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 flex items-center justify-between gap-3 hover:bg-[#F3EFE6]/70 dark:hover:bg-[#1D1A16]"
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
                        <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F2EDE4] truncate">
                          {p.name}
                        </div>
                        <div className="text-xs text-[#6B6257] dark:text-[#A39A8E] font-mono tabular-nums mt-0.5 truncate">
                          {p.birthDate} {p.birthTime} · {p.placeName}
                        </div>
                        {p.tags && (
                          <div className="text-[11px] text-[#9A3412] dark:text-[#F59E0B] mt-0.5 truncate">
                            {p.tags}
                          </div>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(p.id)}
                        aria-label={`Delete ${p.name}`}
                        className="p-2 text-[#6B6257] hover:text-[#B91C1C] dark:text-[#A39A8E] dark:hover:text-[#F87171]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
