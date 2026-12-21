import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AuspiciousGoalCategory,
  AyanamsaId,
  BirthInput,
  CalculationSettings,
  ChartStyle,
  DoshaRitualRecord,
  HouseSystemId,
  LanguageCode,
  PlannedRitualRecord,
  PlannedRitualStatus,
  SevenPlanetId,
} from '../engine/types.ts';
import { sanitizeDoshaRituals } from './doshaRitualUtils.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';

// Blueprint-synchronized validation constants (matching firebase-blueprint.json & firestore.rules)
const VALID_AYANAMSAS = new Set<AyanamsaId>([
  'lahiri',
  'lahiri_mean',
  'kp_old',
  'kp_new',
  'kp_khullar',
  'raman',
  'sayana',
]);
const VALID_HOUSE_SYSTEMS = new Set<HouseSystemId>(['placidus', 'sripati', 'equal', 'whole_sign']);
const VALID_CHART_STYLES = new Set<ChartStyle>(['north', 'south', 'east']);
const VALID_WIDGETS = new Set([
  'D1',
  'D9',
  'D10',
  'CHANDRA',
  'BHAVA',
  'PLANETS',
  'DASHAS',
  'KP_CUSPS',
  'SAV',
  'MARRIAGE_TIMING',
]);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}:\d{2}$/;

export interface UserPreferencesDoc {
  defaultChartStyle: ChartStyle;
  defaultAyanamsa: AyanamsaId;
  defaultLanguage: LanguageCode;
  defaultTheme: 'light' | 'dark';
  nodeMode: 'true' | 'mean';
  dashaYearDays: number;
}

export interface SavedCloudProfile extends BirthInput {
  id: string;
  ayanamsa?: AyanamsaId;
  houseSystem?: HouseSystemId;
  nodeMode?: 'true' | 'mean';
  updatedAt?: string;
}

export interface SavedMatchRecord {
  id: string;
  title: string;
  totalScore: number;
  notes: string;
  createdAt: string;
  boy: BirthInput;
  girl: BirthInput;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function normalizeTimeStr(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return `${trimmed}:00`;
  if (TIME_PATTERN.test(trimmed)) return trimmed;
  return '12:00:00';
}

function normalizeDateStr(raw: string): string {
  const trimmed = raw.trim();
  return DATE_PATTERN.test(trimmed) ? trimmed : '1990-01-01';
}

function clampCoord(val: number, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Number(n.toFixed(6))));
}

function normalizeDashaYearDays(val: number): number {
  if (val === 360 || val === 365.25 || val === 365.242199) return val;
  if (Math.abs(val - 365.2422) < 0.001) return 365.242199;
  return 365.25;
}

function sanitizeBirthFields(input: BirthInput) {
  const name = (input.name || 'Untitled Chart').trim().slice(0, 120) || 'Untitled Chart';
  const gender = ['male', 'female', 'other', 'unspecified'].includes(input.gender)
    ? input.gender
    : 'unspecified';
  const birthDate = normalizeDateStr(input.birthDate);
  const birthTime = normalizeTimeStr(input.birthTime);
  const placeName = (input.placeName || 'New Delhi, India').trim().slice(0, 160) || 'New Delhi, India';
  const latitude = clampCoord(input.latitude, -89.9, 89.9, 28.6139);
  const longitude = clampCoord(input.longitude, -180, 180, 77.209);
  const timezone = (input.timezone || 'Asia/Kolkata').trim().slice(0, 80) || 'Asia/Kolkata';
  const rawOffset =
    input.utcOffsetMinutes === null || input.utcOffsetMinutes === undefined
      ? null
      : Number(input.utcOffsetMinutes);
  const utcOffsetMinutes =
    rawOffset !== null && Number.isFinite(rawOffset) && Math.abs(rawOffset) <= 840 ? rawOffset : null;
  const notes = (input.notes || '').slice(0, 2000);
  const tags = (input.tags || '').slice(0, 200);
  const doshaRituals = sanitizeDoshaRituals(input.doshaRituals);

  return {
    name,
    gender,
    birthDate,
    birthTime,
    placeName,
    latitude,
    longitude,
    timezone,
    utcOffsetMinutes,
    notes,
    tags,
    ...(doshaRituals ? { doshaRituals } : {}),
  };
}

// ---------- USER ACCOUNT & PREFERENCES ----------

// In-flight deduplication so concurrent callers (e.g. handleSignIn + onAuthStateChanged)
// share one atomic transaction and never race two create/setDoc calls on users/{uid}.
const inFlightEnsureAccount = new Map<string, Promise<UserPreferencesDoc>>();

export function ensureUserAccount(
  user: User,
  defaults: UserPreferencesDoc,
): Promise<UserPreferencesDoc> {
  const existingPromise = inFlightEnsureAccount.get(user.uid);
  if (existingPromise) return existingPromise;

  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  const task = (async (): Promise<UserPreferencesDoc> => {
    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          const safeDefaults: UserPreferencesDoc = {
            defaultChartStyle: VALID_CHART_STYLES.has(defaults.defaultChartStyle)
              ? defaults.defaultChartStyle
              : 'north',
            defaultAyanamsa: VALID_AYANAMSAS.has(defaults.defaultAyanamsa)
              ? defaults.defaultAyanamsa
              : 'lahiri',
            defaultLanguage: defaults.defaultLanguage === 'hi' ? 'hi' : 'en',
            defaultTheme: defaults.defaultTheme === 'dark' ? 'dark' : 'light',
            nodeMode: defaults.nodeMode === 'mean' ? 'mean' : 'true',
            dashaYearDays: normalizeDashaYearDays(defaults.dashaYearDays),
          };
          tx.set(ref, {
            ownerId: user.uid,
            email: (user.email || '').slice(0, 254),
            displayName: (user.displayName || '').slice(0, 120),
            ...safeDefaults,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return safeDefaults;
        }

        const data = snap.data();
        const nextEmail = (user.email || '').slice(0, 254);
        const nextName = (user.displayName || '').slice(0, 120);
        if (data.email !== nextEmail || data.displayName !== nextName) {
          tx.update(ref, {
            email: nextEmail,
            displayName: nextName,
            updatedAt: serverTimestamp(),
          });
        }

        return {
          defaultChartStyle: VALID_CHART_STYLES.has(data.defaultChartStyle)
            ? data.defaultChartStyle
            : defaults.defaultChartStyle,
          defaultAyanamsa: VALID_AYANAMSAS.has(data.defaultAyanamsa)
            ? data.defaultAyanamsa
            : defaults.defaultAyanamsa,
          defaultLanguage: data.defaultLanguage === 'hi' ? 'hi' : 'en',
          defaultTheme: data.defaultTheme === 'dark' ? 'dark' : 'light',
          nodeMode: data.nodeMode === 'mean' ? 'mean' : 'true',
          dashaYearDays: normalizeDashaYearDays(Number(data.dashaYearDays) || 365.25),
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    } finally {
      inFlightEnsureAccount.delete(user.uid);
    }
  })();

  inFlightEnsureAccount.set(user.uid, task);
  return task;
}

export async function saveUserPreferences(uid: string, prefs: UserPreferencesDoc): Promise<void> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      defaultChartStyle: VALID_CHART_STYLES.has(prefs.defaultChartStyle) ? prefs.defaultChartStyle : 'north',
      defaultAyanamsa: VALID_AYANAMSAS.has(prefs.defaultAyanamsa) ? prefs.defaultAyanamsa : 'lahiri',
      defaultLanguage: prefs.defaultLanguage === 'hi' ? 'hi' : 'en',
      defaultTheme: prefs.defaultTheme === 'dark' ? 'dark' : 'light',
      nodeMode: prefs.nodeMode === 'mean' ? 'mean' : 'true',
      dashaYearDays: normalizeDashaYearDays(prefs.dashaYearDays),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

// ---------- SAVED KUNDALI PROFILES ----------

export function subscribeProfiles(
  uid: string,
  onData: (profiles: SavedCloudProfile[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/profiles`;
  const q = query(
    collection(db, 'users', uid, 'profiles'),
    where('ownerId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedCloudProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? 'Untitled'),
          gender: (data.gender as BirthInput['gender']) ?? 'unspecified',
          birthDate: String(data.birthDate ?? '1990-01-01'),
          birthTime: String(data.birthTime ?? '12:00:00'),
          placeName: String(data.placeName ?? 'New Delhi, India'),
          latitude: Number(data.latitude ?? 28.6139),
          longitude: Number(data.longitude ?? 77.209),
          timezone: String(data.timezone ?? 'Asia/Kolkata'),
          utcOffsetMinutes: data.utcOffsetMinutes === undefined ? null : (data.utcOffsetMinutes as number | null),
          ayanamsa: (data.ayanamsa as AyanamsaId) ?? 'lahiri',
          houseSystem: (data.houseSystem as HouseSystemId) ?? 'placidus',
          nodeMode: data.nodeMode === 'mean' ? 'mean' : 'true',
          notes: String(data.notes ?? ''),
          tags: String(data.tags ?? ''),
          doshaRituals: sanitizeDoshaRituals(data.doshaRituals),
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function saveKundaliProfile(
  uid: string,
  input: BirthInput,
  settings: CalculationSettings,
  existingId?: string,
): Promise<string> {
  const fields = sanitizeBirthFields(input);
  const ayanamsa = VALID_AYANAMSAS.has(settings.ayanamsa) ? settings.ayanamsa : 'lahiri';
  const houseSystem = VALID_HOUSE_SYSTEMS.has(settings.houseSystem) ? settings.houseSystem : 'placidus';
  const nodeMode = settings.nodeMode === 'mean' ? 'mean' : 'true';

  if (existingId && /^[a-zA-Z0-9_-]{1,128}$/.test(existingId)) {
    const path = `users/${uid}/profiles/${existingId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'profiles', existingId), {
        ...fields,
        ayanamsa,
        houseSystem,
        nodeMode,
        updatedAt: serverTimestamp(),
      });
      return existingId;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const colPath = `users/${uid}/profiles`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'profiles'), {
      ownerId: uid,
      ...fields,
      ayanamsa,
      houseSystem,
      nodeMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function saveDoshaRitualsToProfile(
  uid: string,
  profileId: string,
  rituals: Record<string, DoshaRitualRecord>,
): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}`;
  const clean = sanitizeDoshaRituals(rituals) ?? {};
  try {
    await updateDoc(doc(db, 'users', uid, 'profiles', profileId), {
      doshaRituals: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteKundaliProfile(uid: string, profileId: string): Promise<void> {
  const path = `users/${uid}/profiles/${profileId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'profiles', profileId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importKundaliProfiles(
  uid: string,
  items: BirthInput[],
  settings: CalculationSettings,
): Promise<number> {
  let count = 0;
  for (const raw of items.slice(0, 50)) {
    await saveKundaliProfile(uid, raw, settings);
    count++;
  }
  return count;
}

// ---------- SAVED MATCHMAKING REPORTS ----------

export function subscribeMatches(
  uid: string,
  onData: (matches: SavedMatchRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/matches`;
  const q = query(
    collection(db, 'users', uid, 'matches'),
    where('ownerId', '==', uid),
    limit(50),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedMatchRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title ?? 'Match Report'),
          totalScore: Number(data.totalScore ?? 0),
          notes: String(data.notes ?? ''),
          createdAt: timestampToIso(data.createdAt),
          boy: {
            name: String(data.boyName ?? 'Partner A'),
            gender: 'male',
            birthDate: String(data.boyBirthDate ?? '1991-05-14'),
            birthTime: String(data.boyBirthTime ?? '08:45:00'),
            placeName: String(data.boyPlaceName ?? 'New Delhi, India'),
            latitude: Number(data.boyLatitude ?? 28.6139),
            longitude: Number(data.boyLongitude ?? 77.209),
            timezone: String(data.boyTimezone ?? 'Asia/Kolkata'),
          },
          girl: {
            name: String(data.girlName ?? 'Partner B'),
            gender: 'female',
            birthDate: String(data.girlBirthDate ?? '1993-09-21'),
            birthTime: String(data.girlBirthTime ?? '17:15:00'),
            placeName: String(data.girlPlaceName ?? 'Jaipur, India'),
            latitude: Number(data.girlLatitude ?? 26.9124),
            longitude: Number(data.girlLongitude ?? 75.7873),
            timezone: String(data.girlTimezone ?? 'Asia/Kolkata'),
          },
        };
      });
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function saveMatchReport(
  uid: string,
  title: string,
  boy: BirthInput,
  girl: BirthInput,
  totalScore: number,
  notes = '',
): Promise<string> {
  const b = sanitizeBirthFields(boy);
  const g = sanitizeBirthFields(girl);
  const safeScore = Math.max(0, Math.min(36, Number.isFinite(totalScore) ? Number(totalScore.toFixed(2)) : 0));
  const path = `users/${uid}/matches`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'matches'), {
      ownerId: uid,
      title: (title || `${b.name} & ${g.name}`).trim().slice(0, 140) || 'Matchmaking Report',
      boyName: b.name,
      boyBirthDate: b.birthDate,
      boyBirthTime: b.birthTime,
      boyPlaceName: b.placeName,
      boyLatitude: b.latitude,
      boyLongitude: b.longitude,
      boyTimezone: b.timezone,
      girlName: g.name,
      girlBirthDate: g.birthDate,
      girlBirthTime: g.birthTime,
      girlPlaceName: g.placeName,
      girlLatitude: g.latitude,
      girlLongitude: g.longitude,
      girlTimezone: g.timezone,
      totalScore: safeScore,
      notes: notes.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMatchReport(uid: string, matchId: string): Promise<void> {
  const path = `users/${uid}/matches/${matchId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'matches', matchId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- CUSTOM STUDIO WORKSHEETS ----------

export function subscribeDefaultWorksheet(
  uid: string,
  onData: (widgets: string[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/worksheets/default`;
  const ref = doc(db, 'users', uid, 'worksheets', 'default');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const list = snap.data().layoutWidgets;
        if (Array.isArray(list) && list.length > 0) {
          onData(list.filter((w): w is string => typeof w === 'string' && VALID_WIDGETS.has(w)));
        }
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function saveWorksheetLayout(
  uid: string,
  title: string,
  widgets: string[],
): Promise<void> {
  const safeWidgets = widgets.filter((w) => VALID_WIDGETS.has(w)).slice(0, 12);
  const finalWidgets = safeWidgets.length > 0 ? safeWidgets : ['D1', 'D9', 'PLANETS', 'DASHAS'];
  const safeTitle = (title || 'Default Astrology Worksheet').trim().slice(0, 100) || 'Default Astrology Worksheet';
  const path = `users/${uid}/worksheets/default`;
  const ref = doc(db, 'users', uid, 'worksheets', 'default');
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          ownerId: uid,
          title: safeTitle,
          layoutWidgets: finalWidgets,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          title: safeTitle,
          layoutWidgets: finalWidgets,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- PLANNED AUSPICIOUS RITUALS ----------

const VALID_RITUAL_CATEGORIES = new Set<AuspiciousGoalCategory>([
  'debt_relief',
  'health',
  'wealth',
  'career',
  'wisdom',
  'spiritual',
]);

const VALID_TARGET_HORAS = new Set<SevenPlanetId | 'Multiple'>([
  'Sun',
  'Moon',
  'Mars',
  'Mercury',
  'Jupiter',
  'Venus',
  'Saturn',
  'Multiple',
]);

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizePlannedRitualPayload(record: Omit<PlannedRitualRecord, 'id' | 'updatedAt'> & { id?: string }) {
  const rawKey = (record.ritualKey || 'ritual').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const ritualKey = rawKey.length > 0 ? rawKey : 'ritual';
  const scheduledDate = DATE_PATTERN.test(record.scheduledDate) ? record.scheduledDate : '2026-12-20';
  const titleEn = (record.titleEn || 'Auspicious Ritual').trim().slice(0, 180) || 'Auspicious Ritual';
  const titleHi = (record.titleHi || titleEn).trim().slice(0, 180) || titleEn;
  const category = VALID_RITUAL_CATEGORIES.has(record.category) ? record.category : 'spiritual';
  const ritualWindowLocal =
    (record.ritualWindowLocal || scheduledDate).trim().slice(0, 160) || scheduledDate;
  const targetHora = VALID_TARGET_HORAS.has(record.targetHora) ? record.targetHora : 'Multiple';
  const status: PlannedRitualStatus = record.status === 'performed' ? 'performed' : 'planned';
  const rawPerfDate = (record.performedDate || '').trim();
  const performedDate = rawPerfDate === '' || !DATE_PATTERN.test(rawPerfDate) ? '' : rawPerfDate;
  const notes = (record.notes || '').slice(0, 1000);
  const rawProfileId = (record.profileId || '').trim();
  const profileId = rawProfileId && VALID_ID_RE.test(rawProfileId) ? rawProfileId : '';
  const profileName = (record.profileName || '').trim().slice(0, 120);

  return {
    ritualKey,
    scheduledDate,
    titleEn,
    titleHi,
    category,
    ritualWindowLocal,
    targetHora,
    status,
    performedDate,
    notes,
    ...(profileId ? { profileId } : {}),
    ...(profileName ? { profileName } : {}),
  };
}

export function subscribePlannedRituals(
  uid: string,
  onData: (items: PlannedRitualRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/plannedRituals`;
  const q = query(
    collection(db, 'users', uid, 'plannedRituals'),
    where('ownerId', '==', uid),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PlannedRitualRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ritualKey: String(data.ritualKey ?? d.id),
          scheduledDate: String(data.scheduledDate ?? '2026-12-20'),
          titleEn: String(data.titleEn ?? 'Auspicious Ritual'),
          titleHi: String(data.titleHi ?? 'शुभ अनुष्ठान'),
          category: VALID_RITUAL_CATEGORIES.has(data.category as AuspiciousGoalCategory)
            ? (data.category as AuspiciousGoalCategory)
            : 'spiritual',
          ritualWindowLocal: String(data.ritualWindowLocal ?? ''),
          targetHora: VALID_TARGET_HORAS.has(data.targetHora as SevenPlanetId | 'Multiple')
            ? (data.targetHora as SevenPlanetId | 'Multiple')
            : 'Multiple',
          status: data.status === 'performed' ? 'performed' : 'planned',
          performedDate: String(data.performedDate ?? ''),
          notes: String(data.notes ?? ''),
          profileId: typeof data.profileId === 'string' && data.profileId ? data.profileId : undefined,
          profileName: typeof data.profileName === 'string' && data.profileName ? data.profileName : undefined,
          updatedAt: timestampToIso(data.updatedAt),
        };
      });
      items.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    },
  );
}

export async function savePlannedRitual(
  uid: string,
  record: Omit<PlannedRitualRecord, 'id' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const payload = sanitizePlannedRitualPayload(record);
  const existingId = record.id && VALID_ID_RE.test(record.id) ? record.id : undefined;

  if (existingId) {
    const path = `users/${uid}/plannedRituals/${existingId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'plannedRituals', existingId), {
        scheduledDate: payload.scheduledDate,
        ritualWindowLocal: payload.ritualWindowLocal,
        targetHora: payload.targetHora,
        ...(payload.profileId ? { profileId: payload.profileId } : {}),
        ...(payload.profileName ? { profileName: payload.profileName } : {}),
        status: payload.status,
        performedDate: payload.performedDate,
        notes: payload.notes,
        updatedAt: serverTimestamp(),
      });
      return existingId;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  const colPath = `users/${uid}/plannedRituals`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'plannedRituals'), {
      ownerId: uid,
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, colPath);
  }
}

export async function updatePlannedRitualStatus(
  uid: string,
  ritualId: string,
  status: PlannedRitualStatus,
  performedDate: string,
  notes: string,
): Promise<void> {
  const path = `users/${uid}/plannedRituals/${ritualId}`;
  const safeStatus: PlannedRitualStatus = status === 'performed' ? 'performed' : 'planned';
  const safePerfDate = DATE_PATTERN.test(performedDate) ? performedDate : '';
  const safeNotes = (notes || '').slice(0, 1000);
  try {
    await updateDoc(doc(db, 'users', uid, 'plannedRituals', ritualId), {
      status: safeStatus,
      performedDate: safeStatus === 'performed' ? safePerfDate : '',
      notes: safeNotes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlannedRitual(uid: string, ritualId: string): Promise<void> {
  const path = `users/${uid}/plannedRituals/${ritualId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plannedRituals', ritualId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

