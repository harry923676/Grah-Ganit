import { DEFAULT_BIRTH_INPUT, DEFAULT_SETTINGS } from '../engine/kundali.ts';
import { getDeviceLocalDateIso } from '../engine/astronomy.ts';
import type {
  AyanamsaId,
  BirthInput,
  CalculationSettings,
  ChartStyle,
  HouseSystemId,
  LanguageCode,
  MangalDoshaSchool,
  NodeMode,
  PlannedRitualRecord,
} from '../engine/types.ts';
import { sanitizeDoshaRituals } from './doshaRitualUtils.ts';
import type { SavedCloudProfile } from './firestoreStore.ts';
import type { ResolvedLocation } from '../components/LiveLocationInput.tsx';

export type TopSectionId = 'kundali' | 'matchmaking' | 'panchang' | 'knowledge' | 'validation';

export type KundaliModuleId =
  | 'overview'
  | 'basic'
  | 'planets'
  | 'divisionals'
  | 'strengths'
  | 'yogas'
  | 'dasha'
  | 'kp'
  | 'lalkitab'
  | 'jaimini'
  | 'varshaphal'
  | 'predictions'
  | 'worksheet'
  | 'compare'
  | 'print';

export interface GlassSettings {
  blur: number;
  opacity: number;
  saturation: number;
  tint: string;
  edge: number;
}

export const DEFAULT_GLASS_SETTINGS: GlassSettings = {
  blur: 28,
  opacity: 0.28,
  saturation: 1.7,
  tint: '#ffffff',
  edge: 0.85,
};

function clampGlass(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function normalizeGlassSettings(v: Partial<GlassSettings>): GlassSettings {
  return {
    blur: clampGlass(v.blur ?? DEFAULT_GLASS_SETTINGS.blur, 0, 40, DEFAULT_GLASS_SETTINGS.blur),
    opacity: clampGlass(v.opacity ?? DEFAULT_GLASS_SETTINGS.opacity, 0.08, 0.9, DEFAULT_GLASS_SETTINGS.opacity),
    saturation: clampGlass(v.saturation ?? DEFAULT_GLASS_SETTINGS.saturation, 0.5, 2, DEFAULT_GLASS_SETTINGS.saturation),
    edge: clampGlass(v.edge ?? DEFAULT_GLASS_SETTINGS.edge, 0, 1, DEFAULT_GLASS_SETTINGS.edge),
    tint: /^#[0-9a-f]{6}$/i.test(v.tint ?? '') ? v.tint! : DEFAULT_GLASS_SETTINGS.tint,
  };
}

const STORAGE_KEYS = {
  topSection: 'grahaganita.workspace.topSection.v1',
  kundaliModule: 'grahaganita.workspace.kundaliModule.v1',
  birthInput: 'grahaganita.workspace.birthInput.v1',
  settings: 'grahaganita.workspace.settings.v1',
  language: 'grahaganita.workspace.language.v1',
  theme: 'grahaganita.workspace.theme.v1',
  desktopSidebar: 'grahaganita.workspace.desktopSidebar.v1',
  glass: 'grahaganita.workspace.glass.v2',
  panDate: 'grahaganita.workspace.panchangDate.v1',
  panLocation: 'grahaganita.workspace.panchangLocation.v1',
  matchmaking: 'grahaganita.workspace.matchmaking.v1',
  compareInput: 'grahaganita.workspace.compareInput.v1',
  plannedRituals: 'grahaganita.workspace.plannedRituals.v1',
} as const;

const VALID_TOP_SECTIONS = new Set<TopSectionId>([
  'kundali',
  'matchmaking',
  'panchang',
  'knowledge',
  'validation',
]);

const VALID_KUNDALI_MODULES = new Set<KundaliModuleId>([
  'overview',
  'basic',
  'planets',
  'divisionals',
  'strengths',
  'yogas',
  'dasha',
  'kp',
  'lalkitab',
  'jaimini',
  'varshaphal',
  'predictions',
  'worksheet',
  'compare',
  'print',
]);

const VALID_AYANAMSAS = new Set<AyanamsaId>([
  'lahiri',
  'lahiri_mean',
  'kp_old',
  'kp_new',
  'kp_khullar',
  'raman',
  'sayana',
]);

const VALID_HOUSE_SYSTEMS = new Set<HouseSystemId>([
  'placidus',
  'sripati',
  'equal',
  'whole_sign',
]);

const VALID_NODE_MODES = new Set<NodeMode>(['true', 'mean']);
const VALID_CHART_STYLES = new Set<ChartStyle>(['north', 'south', 'east']);
const VALID_MANGAL_SCHOOLS = new Set<MangalDoshaSchool>(['north', 'south']);

export const DEFAULT_MATCH_BOY: BirthInput = {
  name: 'Groom Chart',
  gender: 'male',
  birthDate: '1991-05-14',
  birthTime: '08:45:00',
  placeName: 'New Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
};

export const DEFAULT_MATCH_GIRL: BirthInput = {
  name: 'Bride Chart',
  gender: 'female',
  birthDate: '1993-09-21',
  birthTime: '17:15:00',
  placeName: 'Jaipur, India',
  latitude: 26.9124,
  longitude: 75.7873,
  timezone: 'Asia/Kolkata',
};

export const DEFAULT_PANCHANG_LOCATION: ResolvedLocation = {
  placeName: 'New Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
};

export const DEFAULT_COMPARE_INPUT: BirthInput = {
  name: 'Comparison Chart (Partner / Transit)',
  gender: 'unspecified',
  birthDate: '1994-11-22',
  birthTime: '14:20:00',
  placeName: 'Mumbai, India',
  latitude: 19.076,
  longitude: 72.8777,
  timezone: 'Asia/Kolkata',
};

function readRawJson(key: string): unknown {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

function writeRawJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

function sanitizeBirthInput(raw: unknown, fallback: BirthInput): BirthInput {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const lat = Number(obj.latitude);
  const lng = Number(obj.longitude);
  const name = typeof obj.name === 'string' && obj.name.trim().length > 0 ? obj.name : fallback.name;
  const birthDate =
    typeof obj.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.birthDate)
      ? obj.birthDate
      : fallback.birthDate;
  const birthTime =
    typeof obj.birthTime === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(obj.birthTime)
      ? obj.birthTime.length === 5
        ? `${obj.birthTime}:00`
        : obj.birthTime
      : fallback.birthTime;
  const placeName =
    typeof obj.placeName === 'string' && obj.placeName.trim().length > 0
      ? obj.placeName
      : fallback.placeName;
  const timezone =
    typeof obj.timezone === 'string' && obj.timezone.trim().length > 0
      ? obj.timezone
      : fallback.timezone;

  if (!Number.isFinite(lat) || lat < -89.99 || lat > 89.99) return fallback;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return fallback;

  const gender: BirthInput['gender'] =
    obj.gender === 'male' || obj.gender === 'female' || obj.gender === 'other' || obj.gender === 'unspecified'
      ? obj.gender
      : fallback.gender;

  return {
    id: typeof obj.id === 'string' && obj.id.length > 0 ? obj.id : undefined,
    name,
    gender,
    birthDate,
    birthTime,
    placeName,
    latitude: lat,
    longitude: lng,
    timezone,
    utcOffsetMinutes:
      obj.utcOffsetMinutes === null || obj.utcOffsetMinutes === undefined
        ? null
        : Number.isFinite(Number(obj.utcOffsetMinutes))
          ? Number(obj.utcOffsetMinutes)
          : null,
    notes: typeof obj.notes === 'string' ? obj.notes : undefined,
    tags: typeof obj.tags === 'string' ? obj.tags : undefined,
    isPrimary: typeof obj.isPrimary === 'boolean' ? obj.isPrimary : undefined,
    doshaRituals: sanitizeDoshaRituals(obj.doshaRituals),
  };
}

function sanitizeLocation(raw: unknown, fallback: ResolvedLocation): ResolvedLocation {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;
  const lat = Number(obj.latitude);
  const lng = Number(obj.longitude);
  const placeName =
    typeof obj.placeName === 'string' && obj.placeName.trim().length > 0
      ? obj.placeName
      : fallback.placeName;
  const timezone =
    typeof obj.timezone === 'string' && obj.timezone.trim().length > 0
      ? obj.timezone
      : fallback.timezone;

  if (!Number.isFinite(lat) || lat < -89.99 || lat > 89.99) return fallback;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return fallback;

  return { placeName, latitude: lat, longitude: lng, timezone };
}

export function loadTopSection(): TopSectionId {
  const val = readRawJson(STORAGE_KEYS.topSection);
  return typeof val === 'string' && VALID_TOP_SECTIONS.has(val as TopSectionId)
    ? (val as TopSectionId)
    : 'kundali';
}

export function saveTopSection(section: TopSectionId): void {
  writeRawJson(STORAGE_KEYS.topSection, section);
}

export function loadKundaliModule(): KundaliModuleId {
  const val = readRawJson(STORAGE_KEYS.kundaliModule);
  return typeof val === 'string' && VALID_KUNDALI_MODULES.has(val as KundaliModuleId)
    ? (val as KundaliModuleId)
    : 'overview';
}

export function saveKundaliModule(mod: KundaliModuleId): void {
  writeRawJson(STORAGE_KEYS.kundaliModule, mod);
}

export function loadBirthInput(): BirthInput {
  return sanitizeBirthInput(readRawJson(STORAGE_KEYS.birthInput), DEFAULT_BIRTH_INPUT);
}

export function saveBirthInput(input: BirthInput): void {
  writeRawJson(STORAGE_KEYS.birthInput, input);
}

export function loadCalcSettings(): CalculationSettings {
  const raw = readRawJson(STORAGE_KEYS.settings);
  if (!raw || typeof raw !== 'object') return DEFAULT_SETTINGS;
  const obj = raw as Record<string, unknown>;
  const dashaYearDays = Number(obj.dashaYearDays);

  return {
    ayanamsa: VALID_AYANAMSAS.has(obj.ayanamsa as AyanamsaId)
      ? (obj.ayanamsa as AyanamsaId)
      : DEFAULT_SETTINGS.ayanamsa,
    houseSystem: VALID_HOUSE_SYSTEMS.has(obj.houseSystem as HouseSystemId)
      ? (obj.houseSystem as HouseSystemId)
      : DEFAULT_SETTINGS.houseSystem,
    nodeMode: VALID_NODE_MODES.has(obj.nodeMode as NodeMode)
      ? (obj.nodeMode as NodeMode)
      : DEFAULT_SETTINGS.nodeMode,
    dashaYearDays:
      Number.isFinite(dashaYearDays) && dashaYearDays >= 350 && dashaYearDays <= 370
        ? dashaYearDays
        : DEFAULT_SETTINGS.dashaYearDays,
    chartStyle: VALID_CHART_STYLES.has(obj.chartStyle as ChartStyle)
      ? (obj.chartStyle as ChartStyle)
      : DEFAULT_SETTINGS.chartStyle,
    mangalDoshaSchool: VALID_MANGAL_SCHOOLS.has(obj.mangalDoshaSchool as MangalDoshaSchool)
      ? (obj.mangalDoshaSchool as MangalDoshaSchool)
      : DEFAULT_SETTINGS.mangalDoshaSchool,
  };
}

export function saveCalcSettings(settings: CalculationSettings): void {
  writeRawJson(STORAGE_KEYS.settings, settings);
}

export function loadLanguage(): LanguageCode {
  const val = readRawJson(STORAGE_KEYS.language);
  return val === 'hi' || val === 'en' ? val : 'en';
}

export function saveLanguage(lang: LanguageCode): void {
  writeRawJson(STORAGE_KEYS.language, lang);
}

export function loadTheme(): 'light' | 'dark' {
  const val = readRawJson(STORAGE_KEYS.theme);
  return val === 'dark' || val === 'light' ? val : 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  writeRawJson(STORAGE_KEYS.theme, theme);
}

export function loadDesktopSidebarOpen(): boolean {
  const val = readRawJson(STORAGE_KEYS.desktopSidebar);
  return typeof val === 'boolean' ? val : true;
}

export function saveDesktopSidebarOpen(open: boolean): void {
  writeRawJson(STORAGE_KEYS.desktopSidebar, open);
}

export function loadGlassSettings(): GlassSettings {
  const raw = readRawJson(STORAGE_KEYS.glass);
  if (!raw || typeof raw !== 'object') return DEFAULT_GLASS_SETTINGS;
  return normalizeGlassSettings(raw as Partial<GlassSettings>);
}

export function saveGlassSettings(settings: GlassSettings): void {
  writeRawJson(STORAGE_KEYS.glass, normalizeGlassSettings(settings));
}

export function loadPanchangDate(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEYS.panDate);
    }
  } catch {
    // Ignore storage removal errors
  }
  return getDeviceLocalDateIso();
}

export function savePanchangDate(_dateIso: string): void {
  // Intentionally no-op: Panchang always opens on the device's current local date.
}

export function loadPanchangLocation(): ResolvedLocation {
  return sanitizeLocation(readRawJson(STORAGE_KEYS.panLocation), DEFAULT_PANCHANG_LOCATION);
}

export function savePanchangLocation(loc: ResolvedLocation): void {
  writeRawJson(STORAGE_KEYS.panLocation, loc);
}

export function loadMatchmakingState(): { boy: BirthInput; girl: BirthInput } {
  const raw = readRawJson(STORAGE_KEYS.matchmaking);
  if (!raw || typeof raw !== 'object') {
    return { boy: DEFAULT_MATCH_BOY, girl: DEFAULT_MATCH_GIRL };
  }
  const obj = raw as Record<string, unknown>;
  return {
    boy: sanitizeBirthInput(obj.boy, DEFAULT_MATCH_BOY),
    girl: sanitizeBirthInput(obj.girl, DEFAULT_MATCH_GIRL),
  };
}

export function saveMatchmakingState(boy: BirthInput, girl: BirthInput): void {
  writeRawJson(STORAGE_KEYS.matchmaking, { boy, girl });
}

export function loadCompareInput(): BirthInput {
  return sanitizeBirthInput(readRawJson(STORAGE_KEYS.compareInput), DEFAULT_COMPARE_INPUT);
}

export function saveCompareInput(input: BirthInput): void {
  writeRawJson(STORAGE_KEYS.compareInput, input);
}

export function loadPlannedRitualsLocal(): PlannedRitualRecord[] {
  const raw = readRawJson(STORAGE_KEYS.plannedRituals);
  if (!Array.isArray(raw)) return [];
  const validCategories = new Set(['debt_relief', 'health', 'wealth', 'career', 'wisdom', 'spiritual']);
  const out: PlannedRitualRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || typeof obj.ritualKey !== 'string' || typeof obj.scheduledDate !== 'string') {
      continue;
    }
    out.push({
      id: obj.id,
      ritualKey: obj.ritualKey,
      scheduledDate: obj.scheduledDate,
      titleEn: typeof obj.titleEn === 'string' ? obj.titleEn : 'Auspicious Ritual',
      titleHi: typeof obj.titleHi === 'string' ? obj.titleHi : 'शुभ अनुष्ठान',
      category: validCategories.has(String(obj.category))
        ? (obj.category as PlannedRitualRecord['category'])
        : 'spiritual',
      ritualWindowLocal: typeof obj.ritualWindowLocal === 'string' ? obj.ritualWindowLocal : '',
      targetHora: typeof obj.targetHora === 'string' ? (obj.targetHora as PlannedRitualRecord['targetHora']) : 'Multiple',
      status: obj.status === 'performed' ? 'performed' : 'planned',
      performedDate: typeof obj.performedDate === 'string' ? obj.performedDate : '',
      notes: typeof obj.notes === 'string' ? obj.notes.slice(0, 1000) : '',
      profileId: typeof obj.profileId === 'string' && obj.profileId ? obj.profileId : undefined,
      profileName: typeof obj.profileName === 'string' && obj.profileName ? obj.profileName : undefined,
      updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
    });
  }
  return out.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}

export function savePlannedRitualsLocal(items: PlannedRitualRecord[]): void {
  writeRawJson(STORAGE_KEYS.plannedRituals, items.slice(0, 100));
}

export interface DeletedCloudProfile extends SavedCloudProfile {
  deletedAt: string;
}

const CLOUD_CACHE_PREFIX = 'grahaganita.cloudCache.profiles.v1.';
const DELETED_TRASH_PREFIX = 'grahaganita.deletedProfiles.trash.v1.';

function sanitizeCachedCloudProfile(raw: unknown): SavedCloudProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id) return null;
  const base = sanitizeBirthInput(obj, DEFAULT_BIRTH_INPUT);
  return {
    ...base,
    id: obj.id,
    ayanamsa: VALID_AYANAMSAS.has(obj.ayanamsa as AyanamsaId)
      ? (obj.ayanamsa as AyanamsaId)
      : 'lahiri',
    houseSystem: VALID_HOUSE_SYSTEMS.has(obj.houseSystem as HouseSystemId)
      ? (obj.houseSystem as HouseSystemId)
      : 'placidus',
    nodeMode: obj.nodeMode === 'mean' ? 'mean' : 'true',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function loadCachedCloudProfiles(uid: string): SavedCloudProfile[] {
  if (!uid) return [];
  const raw = readRawJson(`${CLOUD_CACHE_PREFIX}${uid}`);
  if (!Array.isArray(raw)) return [];
  return raw
    .map(sanitizeCachedCloudProfile)
    .filter((item): item is SavedCloudProfile => item !== null)
    .slice(0, 50);
}

export function saveCachedCloudProfiles(uid: string, items: SavedCloudProfile[]): void {
  if (!uid) return;
  writeRawJson(`${CLOUD_CACHE_PREFIX}${uid}`, items.slice(0, 50));
}

export function loadDeletedCloudProfiles(uid: string): DeletedCloudProfile[] {
  if (!uid) return [];
  const raw = readRawJson(`${DELETED_TRASH_PREFIX}${uid}`);
  if (!Array.isArray(raw)) return [];
  const out: DeletedCloudProfile[] = [];
  for (const entry of raw) {
    const base = sanitizeCachedCloudProfile(entry);
    if (!base) continue;
    const deletedAt =
      typeof (entry as Record<string, unknown>)?.deletedAt === 'string'
        ? String((entry as Record<string, unknown>).deletedAt)
        : new Date().toISOString();
    out.push({ ...base, deletedAt });
  }
  return out.slice(0, 25);
}

export function pushDeletedCloudProfile(uid: string, item: SavedCloudProfile): DeletedCloudProfile[] {
  if (!uid) return [];
  const existing = loadDeletedCloudProfiles(uid).filter((d) => d.id !== item.id);
  const next: DeletedCloudProfile[] = [
    { ...item, deletedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, 25);
  writeRawJson(`${DELETED_TRASH_PREFIX}${uid}`, next);
  return next;
}

export function removeDeletedCloudProfile(uid: string, id: string): DeletedCloudProfile[] {
  if (!uid) return [];
  const next = loadDeletedCloudProfiles(uid).filter((d) => d.id !== id);
  writeRawJson(`${DELETED_TRASH_PREFIX}${uid}`, next);
  return next;
}


