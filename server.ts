import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createMatch,
  createProfile,
  deleteMatch,
  deleteProfile,
  deleteWorksheet,
  getOrCreateUser,
  getPreferences,
  listMatches,
  listProfiles,
  listWorksheets,
  savePreferences,
  updateProfile,
  upsertWorksheet,
  type ProfileInput,
} from './src/db/repository.ts';
import { computeKundali, DEFAULT_SETTINGS } from './src/engine/kundali.ts';
import { computeVarshaphal } from './src/engine/varshaphal.ts';
import { computeKPHorary } from './src/engine/kp.ts';
import { computeAshtakootaMatch } from './src/engine/matchmaking.ts';
import { computePanchang } from './src/engine/panchang.ts';
import { runValidationSuite } from './src/engine/validation.ts';
import type { AyanamsaId, BirthInput, CalculationSettings } from './src/engine/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Lightweight in-memory sliding-window rate limiter per IP
function createRateLimiter(maxReq: number, windowMs: number) {
  const buckets = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const recent = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
    if (recent.length >= maxReq) {
      res.status(429).json({ error: 'Too many requests. Please pause briefly and try again.' });
      return;
    }
    recent.push(now);
    buckets.set(key, recent);
    next();
  };
}

// Allow Capacitor Android APK (https://localhost) and PWA origins to call stateless /api/* endpoints cleanly
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const apiLimiter = createRateLimiter(120, 60_000);
const aiLimiter = createRateLimiter(20, 60_000);
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  const mapsConfigured = Boolean(process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY);
  res.json({ ok: true, service: 'grahaganita', authBridge: true, mapsConfigured });
});

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const VALID_AYANAMSAS = new Set<AyanamsaId>([
  'lahiri',
  'lahiri_mean',
  'kp_old',
  'kp_new',
  'kp_khullar',
  'raman',
  'sayana',
]);

const VALID_HOUSE_SYSTEMS = new Set(['placidus', 'equal', 'whole_sign', 'sripati']);

function sanitizeSettings(raw: unknown): CalculationSettings {
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const ayanamsa = typeof s.ayanamsa === 'string' && VALID_AYANAMSAS.has(s.ayanamsa as AyanamsaId)
    ? (s.ayanamsa as AyanamsaId)
    : DEFAULT_SETTINGS.ayanamsa;
  const houseSystem = typeof s.houseSystem === 'string' && VALID_HOUSE_SYSTEMS.has(s.houseSystem)
    ? (s.houseSystem as CalculationSettings['houseSystem'])
    : DEFAULT_SETTINGS.houseSystem;
  const nodeMode = s.nodeMode === 'mean' ? 'mean' : 'true';
  const dashaYearDays = s.dashaYearDays === 360 || s.dashaYearDays === 365.24219 || s.dashaYearDays === 365.25
    ? s.dashaYearDays
    : DEFAULT_SETTINGS.dashaYearDays;
  const chartStyle = s.chartStyle === 'south' || s.chartStyle === 'east' ? s.chartStyle : 'north';
  return { ayanamsa, houseSystem, nodeMode, dashaYearDays, chartStyle };
}

// Strict input validator for Birth / Kundali profile payloads
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

function validateProfileBody(body: unknown): { ok: true; data: ProfileInput } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request body.' };
  const b = body as Record<string, unknown>;
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 120) : '';
  const birthDate = typeof b.birthDate === 'string' ? b.birthDate.trim() : '';
  const rawTime = typeof b.birthTime === 'string' ? b.birthTime.trim() : '';
  const placeName = typeof b.placeName === 'string' ? b.placeName.trim().slice(0, 160) : '';
  const timezone = typeof b.timezone === 'string' ? b.timezone.trim().slice(0, 80) : 'Asia/Kolkata';
  const latitude = Number(b.latitude);
  const longitude = Number(b.longitude);

  if (!name) return { ok: false, error: 'Profile name is required.' };
  if (!DATE_RE.test(birthDate)) return { ok: false, error: 'Birth date must use YYYY-MM-DD format.' };
  if (!TIME_RE.test(rawTime)) return { ok: false, error: 'Birth time must use HH:mm or HH:mm:ss format.' };
  const birthTime = rawTime.length === 5 ? `${rawTime}:00` : rawTime;
  if (!Number.isFinite(latitude) || latitude < -89.9 || latitude > 89.9) {
    return { ok: false, error: 'Latitude must be between -89.9 and 89.9.' };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, error: 'Longitude must be between -180 and 180.' };
  }

  const genderRaw = typeof b.gender === 'string' ? b.gender : 'unspecified';
  const gender = ['male', 'female', 'other', 'unspecified'].includes(genderRaw) ? genderRaw : 'unspecified';

  const utcOffsetMinutes =
    b.utcOffsetMinutes === null || b.utcOffsetMinutes === undefined || b.utcOffsetMinutes === ''
      ? null
      : Number(b.utcOffsetMinutes);

  const ayanamsa = typeof b.ayanamsa === 'string' && VALID_AYANAMSAS.has(b.ayanamsa as AyanamsaId)
    ? b.ayanamsa
    : 'lahiri';
  const houseSystem = typeof b.houseSystem === 'string' && VALID_HOUSE_SYSTEMS.has(b.houseSystem)
    ? b.houseSystem
    : 'placidus';

  return {
    ok: true,
    data: {
      name,
      gender,
      birthDate,
      birthTime,
      placeName: placeName || 'Custom Location',
      latitude,
      longitude,
      timezone,
      utcOffsetMinutes:
        utcOffsetMinutes !== null && Number.isFinite(utcOffsetMinutes) && Math.abs(utcOffsetMinutes) <= 840
          ? utcOffsetMinutes
          : null,
      ayanamsa,
      houseSystem,
      nodeMode: b.nodeMode === 'mean' ? 'mean' : 'true',
      notes: typeof b.notes === 'string' ? b.notes.slice(0, 2000) : '',
      tags: typeof b.tags === 'string' ? b.tags.slice(0, 200) : '',
      isPrimary: Boolean(b.isPrimary),
    },
  };
}

// ---------- AUTHENTICATED CLOUD SQL ENDPOINTS ----------

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      typeof req.user!.name === 'string' ? req.user!.name : '',
    );
    const preferences = await getPreferences(user.id);
    res.json({ user, preferences });
  } catch (error: unknown) {
    console.error('GET /api/me error:', error);
    res.status(500).json({ error: 'Unable to load account.' });
  }
});

app.get('/api/profiles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const profiles = await listProfiles(user.id);
    res.json({ profiles });
  } catch (error: unknown) {
    console.error('GET /api/profiles error:', error);
    res.status(500).json({ error: 'Unable to fetch profiles.' });
  }
});

app.post('/api/profiles', requireAuth, async (req: AuthRequest, res) => {
  const parsed = validateProfileBody(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const profile = await createProfile(user.id, parsed.data);
    res.status(201).json({ profile });
  } catch (error: unknown) {
    console.error('POST /api/profiles error:', error);
    res.status(500).json({ error: 'Unable to create profile.' });
  }
});

app.put('/api/profiles/:id', requireAuth, async (req: AuthRequest, res) => {
  const profileId = Number(req.params.id);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    res.status(400).json({ error: 'Invalid profile ID.' });
    return;
  }
  const parsed = validateProfileBody(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const updated = await updateProfile(user.id, profileId, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ profile: updated });
  } catch (error: unknown) {
    console.error('PUT /api/profiles/:id error:', error);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

app.delete('/api/profiles/:id', requireAuth, async (req: AuthRequest, res) => {
  const profileId = Number(req.params.id);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    res.status(400).json({ error: 'Invalid profile ID.' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const deleted = await deleteProfile(user.id, profileId);
    if (!deleted) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ deleted: true, id: profileId });
  } catch (error: unknown) {
    console.error('DELETE /api/profiles/:id error:', error);
    res.status(500).json({ error: 'Unable to delete profile.' });
  }
});

app.post('/api/profiles/import', requireAuth, async (req: AuthRequest, res) => {
  const items = Array.isArray(req.body?.profiles) ? req.body.profiles.slice(0, 50) : null;
  if (!items) {
    res.status(400).json({ error: 'Expected { profiles: [...] } JSON array.' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const imported = [];
    for (const raw of items) {
      const parsed = validateProfileBody(raw);
      if (parsed.ok) {
        const created = await createProfile(user.id, parsed.data);
        imported.push(created);
      }
    }
    res.status(201).json({ importedCount: imported.length, profiles: imported });
  } catch (error: unknown) {
    console.error('POST /api/profiles/import error:', error);
    res.status(500).json({ error: 'Unable to import profiles.' });
  }
});

app.get('/api/matches', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const matches = await listMatches(user.id);
    res.json({ matches });
  } catch (error: unknown) {
    console.error('GET /api/matches error:', error);
    res.status(500).json({ error: 'Unable to fetch matches.' });
  }
});

app.post('/api/matches', requireAuth, async (req: AuthRequest, res) => {
  const { title, boyPayload, girlPayload, totalScore, notes } = req.body ?? {};
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    !boyPayload ||
    typeof boyPayload !== 'object' ||
    !girlPayload ||
    typeof girlPayload !== 'object' ||
    !Number.isFinite(Number(totalScore))
  ) {
    res.status(400).json({ error: 'Invalid matchmaking report payload.' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const match = await createMatch(
      user.id,
      title.trim().slice(0, 140),
      boyPayload,
      girlPayload,
      Number(totalScore),
      typeof notes === 'string' ? notes.slice(0, 1000) : '',
    );
    res.status(201).json({ match });
  } catch (error: unknown) {
    console.error('POST /api/matches error:', error);
    res.status(500).json({ error: 'Unable to save match.' });
  }
});

app.delete('/api/matches/:id', requireAuth, async (req: AuthRequest, res) => {
  const matchId = Number(req.params.id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    res.status(400).json({ error: 'Invalid match ID.' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const deleted = await deleteMatch(user.id, matchId);
    if (!deleted) {
      res.status(404).json({ error: 'Match report not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('DELETE /api/matches/:id error:', error);
    res.status(500).json({ error: 'Unable to delete match.' });
  }
});

app.get('/api/worksheets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const items = await listWorksheets(user.id);
    res.json({ worksheets: items });
  } catch (error: unknown) {
    console.error('GET /api/worksheets error:', error);
    res.status(500).json({ error: 'Unable to load worksheets.' });
  }
});

app.post('/api/worksheets', requireAuth, async (req: AuthRequest, res) => {
  const { id, title, layoutJson } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim() || !Array.isArray(layoutJson)) {
    res.status(400).json({ error: 'Worksheet requires a title and widget list.' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const saved = await upsertWorksheet(
      user.id,
      title.trim().slice(0, 100),
      layoutJson.slice(0, 12),
      typeof id === 'number' && Number.isInteger(id) ? id : undefined,
    );
    res.status(201).json({ worksheet: saved });
  } catch (error: unknown) {
    console.error('POST /api/worksheets error:', error);
    res.status(500).json({ error: 'Unable to save worksheet.' });
  }
});

app.delete('/api/worksheets/:id', requireAuth, async (req: AuthRequest, res) => {
  const worksheetId = Number(req.params.id);
  if (!Number.isInteger(worksheetId) || worksheetId <= 0) {
    res.status(400).json({ error: 'Invalid worksheet ID.' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const deleted = await deleteWorksheet(user.id, worksheetId);
    if (!deleted) {
      res.status(404).json({ error: 'Worksheet not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (error: unknown) {
    console.error('DELETE /api/worksheets/:id error:', error);
    res.status(500).json({ error: 'Unable to delete worksheet.' });
  }
});

app.put('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const b = req.body ?? {};
    const saved = await savePreferences(user.id, {
      defaultChartStyle: ['north', 'south', 'east'].includes(b.defaultChartStyle) ? b.defaultChartStyle : 'north',
      defaultAyanamsa: typeof b.defaultAyanamsa === 'string' && VALID_AYANAMSAS.has(b.defaultAyanamsa as AyanamsaId)
        ? b.defaultAyanamsa
        : 'lahiri',
      defaultLanguage: b.defaultLanguage === 'hi' ? 'hi' : 'en',
      defaultTheme: b.defaultTheme === 'dark' ? 'dark' : 'light',
      nodeMode: b.nodeMode === 'mean' ? 'mean' : 'true',
      dashaYearDays: b.dashaYearDays === 360 || b.dashaYearDays === 365.24219 || b.dashaYearDays === 365.25
        ? Number(b.dashaYearDays)
        : 365.25,
    });
    res.json({ preferences: saved });
  } catch (error: unknown) {
    console.error('PUT /api/preferences error:', error);
    res.status(500).json({ error: 'Unable to save preferences.' });
  }
});

// ---------- STATELESS DETERMINISTIC ASTROLOGY API ENDPOINTS ----------

app.post('/api/calc/kundali', (req, res) => {
  const parsed = validateProfileBody(req.body?.input ?? req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const settings = sanitizeSettings(req.body?.settings);
  const input: BirthInput = {
    ...parsed.data,
    gender: parsed.data.gender as BirthInput['gender'],
  };
  const bundle = computeKundali(input, settings);
  res.json(bundle);
});

app.post('/api/calc/varshaphal', (req, res) => {
  const parsed = validateProfileBody(req.body?.input);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const rawYear = Number(req.body?.targetYear);
  const targetYear = Number.isInteger(rawYear) && rawYear >= 1800 && rawYear <= 2200
    ? rawYear
    : new Date().getFullYear();
  const settings = sanitizeSettings(req.body?.settings);
  const input: BirthInput = { ...parsed.data, gender: parsed.data.gender as BirthInput['gender'] };
  const natal = computeKundali(input, settings);
  const varsh = computeVarshaphal(input, settings, natal.astro, natal.vedicPlanets, targetYear);
  res.json(varsh);
});

app.post('/api/calc/horary', (req, res) => {
  const rawNum = Number(req.body?.horaryNumber ?? 1);
  if (!Number.isInteger(rawNum) || rawNum < 1 || rawNum > 249) {
    res.status(400).json({ error: 'KP Horary number must be an integer between 1 and 249.' });
    return;
  }
  const latitude = Number(req.body?.latitude ?? 28.6139);
  const longitude = Number(req.body?.longitude ?? 77.209);
  if (!Number.isFinite(latitude) || latitude < -89.9 || latitude > 89.9 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    res.status(400).json({ error: 'Coordinates out of range.' });
    return;
  }
  const ayanamsa = typeof req.body?.ayanamsa === 'string' && VALID_AYANAMSAS.has(req.body.ayanamsa as AyanamsaId)
    ? (req.body.ayanamsa as AyanamsaId)
    : 'kp_old';
  const utcDate = req.body?.utcIso ? new Date(req.body.utcIso) : new Date();
  if (Number.isNaN(utcDate.getTime())) {
    res.status(400).json({ error: 'Invalid timestamp.' });
    return;
  }
  const result = computeKPHorary(rawNum, utcDate, latitude, longitude, ayanamsa);
  res.json(result);
});

app.post('/api/calc/match', (req, res) => {
  const p1 = validateProfileBody(req.body?.boy);
  if (!p1.ok) {
    res.status(400).json({ error: `Boy details: ${p1.error}` });
    return;
  }
  const p2 = validateProfileBody(req.body?.girl);
  if (!p2.ok) {
    res.status(400).json({ error: `Girl details: ${p2.error}` });
    return;
  }
  const settings = sanitizeSettings(req.body?.settings);
  const k1 = computeKundali({ ...p1.data, gender: 'male' }, settings);
  const k2 = computeKundali({ ...p2.data, gender: 'female' }, settings);
  res.json(computeAshtakootaMatch(k1, k2));
});

app.post('/api/calc/panchang', (req, res) => {
  const dateIso = typeof req.body?.dateIso === 'string' && DATE_RE.test(req.body.dateIso)
    ? req.body.dateIso
    : new Date().toISOString().slice(0, 10);
  const latitude = Number(req.body?.latitude ?? 28.6139);
  const longitude = Number(req.body?.longitude ?? 77.209);
  if (!Number.isFinite(latitude) || latitude < -89.9 || latitude > 89.9 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    res.status(400).json({ error: 'Coordinates out of range.' });
    return;
  }
  const placeName = typeof req.body?.placeName === 'string' ? req.body.placeName.slice(0, 100) : 'New Delhi';
  const timezone = typeof req.body?.timezone === 'string' ? req.body.timezone.slice(0, 80) : 'Asia/Kolkata';
  const ayanamsa = typeof req.body?.ayanamsa === 'string' && VALID_AYANAMSAS.has(req.body.ayanamsa as AyanamsaId)
    ? (req.body.ayanamsa as AyanamsaId)
    : 'lahiri';
  const natalMoon = typeof req.body?.natalMoonRashiIndex === 'number' && Number.isInteger(req.body.natalMoonRashiIndex) && req.body.natalMoonRashiIndex >= 0 && req.body.natalMoonRashiIndex <= 11
    ? req.body.natalMoonRashiIndex
    : undefined;
  res.json(computePanchang(dateIso, placeName, latitude, longitude, timezone, ayanamsa, natalMoon));
});

app.get('/api/calc/validate', (_req, res) => {
  const report = runValidationSuite();
  res.json(report);
});

// ---------- GOOGLE MAPS PLATFORM SERVER PROXY (CORS-SAFE REVERSE GEOCODING & TIMEZONE) ----------

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

async function fetchGoogleTimezone(
  lat: number,
  lng: number,
  timestampSec: number,
  apiKey: string,
): Promise<{
  quotaExceeded?: boolean;
  timeZoneId?: string;
  timeZoneName?: string;
  rawOffset?: number;
  dstOffset?: number;
}> {
  const tzUrl = new URL('https://maps.googleapis.com/maps/api/timezone/json');
  tzUrl.searchParams.set('location', `${lat},${lng}`);
  tzUrl.searchParams.set('timestamp', String(timestampSec));
  tzUrl.searchParams.set('key', apiKey);
  tzUrl.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);

  const response = await fetch(tzUrl.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  if (response.status === 429) {
    return { quotaExceeded: true };
  }

  const data = (await response.json().catch(() => null)) as {
    status?: string;
    timeZoneId?: string;
    timeZoneName?: string;
    rawOffset?: number;
    dstOffset?: number;
    error?: { status?: string };
  } | null;

  if (data?.status === 'OVER_QUERY_LIMIT' || data?.error?.status === 'RESOURCE_EXHAUSTED') {
    return { quotaExceeded: true };
  }

  if (response.ok && data?.status === 'OK' && data.timeZoneId) {
    return {
      timeZoneId: data.timeZoneId,
      timeZoneName: data.timeZoneName,
      rawOffset: data.rawOffset,
      dstOffset: data.dstOffset,
    };
  }
  return {};
}

function extractReadablePlaceName(
  formattedAddress: string | undefined,
  components: Array<{ longText?: string; long_name?: string; types?: string[] }> | undefined,
): string {
  if (Array.isArray(components) && components.length > 0) {
    const getComp = (t: string) => {
      const found = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
      return found?.longText || found?.long_name || '';
    };
    const city =
      getComp('locality') ||
      getComp('administrative_area_level_2') ||
      getComp('sublocality_level_1') ||
      getComp('postal_town');
    const state = getComp('administrative_area_level_1');
    const country = getComp('country');
    const parts = [city, state, country].filter(Boolean);
    if (parts.length >= 2) {
      return parts.join(', ');
    }
  }
  return formattedAddress || '';
}

async function fetchGoogleReverseGeocode(
  lat: number,
  lng: number,
  lang: string,
  apiKey: string,
): Promise<{ quotaExceeded?: boolean; placeName?: string; formattedAddress?: string }> {
  // Primary: Geocoding API v4 REST with FieldMask & Solution ID
  const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  v4Url.searchParams.set('location.latitude', String(lat));
  v4Url.searchParams.set('location.longitude', String(lng));
  v4Url.searchParams.set('languageCode', lang);

  try {
    const v4Res = await fetch(v4Url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    if (v4Res.status === 429) {
      return { quotaExceeded: true };
    }

    const v4Data = (await v4Res.json().catch(() => null)) as {
      results?: Array<{
        formattedAddress?: string;
        addressComponents?: Array<{ longText?: string; types?: string[] }>;
      }>;
      error?: { status?: string };
    } | null;

    if (v4Data?.error?.status === 'RESOURCE_EXHAUSTED') {
      return { quotaExceeded: true };
    }

    if (v4Res.ok && Array.isArray(v4Data?.results) && v4Data.results.length > 0) {
      const first = v4Data.results[0];
      const placeName = extractReadablePlaceName(first.formattedAddress, first.addressComponents);
      if (placeName) {
        return { placeName, formattedAddress: first.formattedAddress };
      }
    }
  } catch {
    // Fall through to standard Geocoding REST endpoint
  }

  // Fallback: Standard Geocoding REST endpoint
  const legacyRestUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  legacyRestUrl.searchParams.set('latlng', `${lat},${lng}`);
  legacyRestUrl.searchParams.set('language', lang);
  legacyRestUrl.searchParams.set('key', apiKey);
  legacyRestUrl.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);

  const restRes = await fetch(legacyRestUrl.toString(), {
    method: 'GET',
    headers: {
      'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
    },
  });

  if (restRes.status === 429) {
    return { quotaExceeded: true };
  }

  const restData = (await restRes.json().catch(() => null)) as {
    status?: string;
    results?: Array<{
      formatted_address?: string;
      address_components?: Array<{ long_name?: string; types?: string[] }>;
    }>;
  } | null;

  if (restData?.status === 'OVER_QUERY_LIMIT') {
    return { quotaExceeded: true };
  }

  if (restRes.ok && restData?.status === 'OK' && Array.isArray(restData.results) && restData.results.length > 0) {
    const first = restData.results[0];
    const placeName = extractReadablePlaceName(first.formatted_address, first.address_components);
    if (placeName) {
      return { placeName, formattedAddress: first.formatted_address };
    }
  }

  return {};
}

function formatPlaceDisplayLabel(displayName: string | undefined, formattedAddress: string | undefined): string {
  const dn = (displayName || '').trim();
  const fa = (formattedAddress || '').trim();
  if (dn && fa) {
    const dnLower = dn.toLowerCase();
    const faLower = fa.toLowerCase();
    if (faLower.startsWith(dnLower) || faLower.includes(dnLower)) {
      return fa.slice(0, 160);
    }
    return `${dn}, ${fa}`.slice(0, 160);
  }
  return (fa || dn).slice(0, 160);
}

app.post('/api/location/autocomplete', async (req, res) => {
  const rawInput = typeof req.body?.input === 'string' ? req.body.input.trim().slice(0, 200) : '';
  if (rawInput.length < 1) {
    res.json({ suggestions: [] });
    return;
  }
  const lang = req.body?.languageCode === 'hi' ? 'hi' : 'en';
  const sessionToken =
    typeof req.body?.sessionToken === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(req.body.sessionToken)
      ? req.body.sessionToken
      : undefined;

  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!mapsKey) {
    res.status(503).json({
      error: 'MAPS_KEY_MISSING',
      suggestions: [],
      message: 'Google Maps API key is not configured on this server.',
    });
    return;
  }

  try {
    const bodyPayload: Record<string, unknown> = {
      input: rawInput,
      languageCode: lang,
      regionCode: 'in',
    };
    if (sessionToken) {
      bodyPayload.sessionToken = sessionToken;
    }

    const apiRes = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask':
          'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
      body: JSON.stringify(bodyPayload),
    });

    const data = (await apiRes.json().catch(() => null)) as {
      suggestions?: Array<{
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
          structuredFormat?: {
            mainText?: { text?: string };
            secondaryText?: { text?: string };
          };
          types?: string[];
        };
      }>;
      error?: { status?: string; message?: string };
    } | null;

    if (apiRes.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    if (!apiRes.ok) {
      res.status(apiRes.status).json({
        error: data?.error?.status || 'PLACES_AUTOCOMPLETE_ERROR',
        message: data?.error?.message || 'Unable to query Google Places Autocomplete.',
      });
      return;
    }

    const suggestions = (data?.suggestions ?? [])
      .map((s) => s.placePrediction)
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.placeId))
      .map((p) => {
        const fullText = p.text?.text || '';
        const mainText = p.structuredFormat?.mainText?.text || fullText;
        const secondaryText = p.structuredFormat?.secondaryText?.text || '';
        return {
          placeId: p.placeId!,
          mainText,
          secondaryText,
          fullText: fullText || [mainText, secondaryText].filter(Boolean).join(', '),
          types: Array.isArray(p.types) ? p.types : [],
        };
      });

    res.json({ suggestions, source: 'google_places_new' });
  } catch (error) {
    console.error('POST /api/location/autocomplete error:', error);
    res.status(502).json({ error: 'PLACES_AUTOCOMPLETE_FAILED' });
  }
});

app.get('/api/location/place', async (req, res) => {
  const placeId = typeof req.query.placeId === 'string' ? req.query.placeId.trim() : '';
  if (!/^[a-zA-Z0-9_+=.-]{3,240}$/.test(placeId) || placeId.includes('..')) {
    res.status(400).json({ error: 'Valid Google Place ID is required.' });
    return;
  }
  const lang = req.query.languageCode === 'hi' ? 'hi' : 'en';
  const sessionToken =
    typeof req.query.sessionToken === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(req.query.sessionToken)
      ? req.query.sessionToken
      : undefined;

  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!mapsKey) {
    res.status(503).json({ error: 'Google Maps API key is not configured.' });
    return;
  }

  try {
    const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
    url.searchParams.set('languageCode', lang);
    url.searchParams.set('regionCode', 'in');
    if (sessionToken) {
      url.searchParams.set('sessionToken', sessionToken);
    }

    const apiRes = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    const data = (await apiRes.json().catch(() => null)) as {
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
      error?: { status?: string; message?: string };
    } | null;

    if (apiRes.status === 429 || data?.error?.status === 'RESOURCE_EXHAUSTED') {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    if (!apiRes.ok) {
      res.status(apiRes.status).json({
        error: data?.error?.status || 'PLACE_DETAILS_ERROR',
        message: data?.error?.message || 'Unable to fetch place details.',
      });
      return;
    }

    const lat = Number(data?.location?.latitude);
    const lng = Number(data?.location?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      res.status(404).json({ error: 'Selected place did not include geographic coordinates.' });
      return;
    }

    const latitude = Number(lat.toFixed(4));
    const longitude = Number(lng.toFixed(4));
    const tz = await fetchGoogleTimezone(latitude, longitude, Math.floor(Date.now() / 1000), mapsKey);
    if (tz.quotaExceeded) {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    const placeName = formatPlaceDisplayLabel(data?.displayName?.text, data?.formattedAddress);
    res.json({
      placeId: data?.id || placeId,
      placeName: placeName || `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`,
      displayName: data?.displayName?.text || '',
      formattedAddress: data?.formattedAddress || '',
      latitude,
      longitude,
      timezone: tz.timeZoneId ?? null,
    });
  } catch (error) {
    console.error('GET /api/location/place error:', error);
    res.status(502).json({ error: 'PLACE_DETAILS_FAILED' });
  }
});

app.post('/api/location/search', async (req, res) => {
  const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim().slice(0, 200) : '';
  if (rawQuery.length < 2) {
    res.json({ places: [] });
    return;
  }
  const lang = req.body?.languageCode === 'hi' ? 'hi' : 'en';
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!mapsKey) {
    res.status(503).json({
      error: 'MAPS_KEY_MISSING',
      places: [],
      message: 'Google Maps API key is not configured on this server.',
    });
    return;
  }

  // Handle explicit "lat, lng" input via Reverse Geocoding + Time Zone
  const coordMatch = rawQuery.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lng = Number(coordMatch[2]);
    if (Number.isFinite(lat) && lat >= -89.9 && lat <= 89.9 && Number.isFinite(lng) && lng >= -180 && lng <= 180) {
      try {
        const [geo, tz] = await Promise.all([
          fetchGoogleReverseGeocode(lat, lng, lang, mapsKey),
          fetchGoogleTimezone(lat, lng, Math.floor(Date.now() / 1000), mapsKey),
        ]);
        if (geo.quotaExceeded || tz.quotaExceeded) {
          res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
          return;
        }
        const roundedLat = Number(lat.toFixed(4));
        const roundedLng = Number(lng.toFixed(4));
        const label = (geo.formattedAddress || geo.placeName || `Coordinates (${roundedLat}°, ${roundedLng}°)`).slice(0, 160);
        res.json({
          places: [
            {
              placeId: `coords:${roundedLat},${roundedLng}`,
              mainText: geo.placeName || `${roundedLat}°, ${roundedLng}°`,
              secondaryText: geo.formattedAddress || '',
              fullText: label,
              latitude: roundedLat,
              longitude: roundedLng,
              timezone: tz.timeZoneId ?? null,
            },
          ],
          source: 'google_coordinates',
        });
        return;
      } catch (error) {
        console.error('POST /api/location/search coords error:', error);
      }
    }
  }

  try {
    const textRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location',
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
      body: JSON.stringify({
        textQuery: rawQuery,
        languageCode: lang,
        regionCode: 'in',
        pageSize: 8,
      }),
    });

    const textData = (await textRes.json().catch(() => null)) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
      }>;
      error?: { status?: string; message?: string };
    } | null;

    if (textRes.status === 429 || textData?.error?.status === 'RESOURCE_EXHAUSTED') {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    if (textRes.ok && Array.isArray(textData?.places) && textData.places.length > 0) {
      const places = textData.places
        .filter((p) => Number.isFinite(p.location?.latitude) && Number.isFinite(p.location?.longitude))
        .map((p) => {
          const lat = Number(Number(p.location!.latitude).toFixed(4));
          const lng = Number(Number(p.location!.longitude).toFixed(4));
          const mainText = p.displayName?.text || p.formattedAddress || rawQuery;
          const secondaryText = p.formattedAddress && p.formattedAddress !== mainText ? p.formattedAddress : '';
          return {
            placeId: p.id || `${lat},${lng}`,
            mainText,
            secondaryText,
            fullText: formatPlaceDisplayLabel(p.displayName?.text, p.formattedAddress),
            latitude: lat,
            longitude: lng,
          };
        });
      res.json({ places, source: 'google_places_text' });
      return;
    }

    // Fallback to Geocoding API for street addresses, postal codes, or Plus Codes
    const geoUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    geoUrl.searchParams.set('address', rawQuery);
    geoUrl.searchParams.set('language', lang);
    geoUrl.searchParams.set('region', 'in');
    geoUrl.searchParams.set('key', mapsKey);
    geoUrl.searchParams.set('solution_id', GMP_ATTRIBUTION_ID);

    const geoRes = await fetch(geoUrl.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
      },
    });

    if (geoRes.status === 429) {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    const geoData = (await geoRes.json().catch(() => null)) as {
      status?: string;
      results?: Array<{
        place_id?: string;
        formatted_address?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
      }>;
    } | null;

    if (geoData?.status === 'OVER_QUERY_LIMIT') {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }

    const geoPlaces = (geoData?.results ?? [])
      .filter((r) => Number.isFinite(r.geometry?.location?.lat) && Number.isFinite(r.geometry?.location?.lng))
      .slice(0, 8)
      .map((r) => {
        const lat = Number(Number(r.geometry!.location!.lat).toFixed(4));
        const lng = Number(Number(r.geometry!.location!.lng).toFixed(4));
        const addr = (r.formatted_address || rawQuery).slice(0, 160);
        const commaIdx = addr.indexOf(',');
        const mainText = commaIdx > 0 ? addr.slice(0, commaIdx) : addr;
        const secondaryText = commaIdx > 0 ? addr.slice(commaIdx + 1).trim() : '';
        return {
          placeId: r.place_id || `${lat},${lng}`,
          mainText,
          secondaryText,
          fullText: addr,
          latitude: lat,
          longitude: lng,
        };
      });

    res.json({ places: geoPlaces, source: 'google_geocoding' });
  } catch (error) {
    console.error('POST /api/location/search error:', error);
    res.status(502).json({ error: 'TEXT_SEARCH_FAILED' });
  }
});

app.get('/api/location/timezone', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || lat < -89.9 || lat > 89.9 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }
  const rawTs = Number(req.query.timestamp);
  const timestampSec = Number.isFinite(rawTs) ? Math.floor(rawTs) : Math.floor(Date.now() / 1000);
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;

  if (!mapsKey) {
    res.json({ timeZoneId: null, source: 'fallback' });
    return;
  }

  try {
    const tz = await fetchGoogleTimezone(lat, lng, timestampSec, mapsKey);
    if (tz.quotaExceeded) {
      res.status(429).json({ error: 'RESOURCE_EXHAUSTED', quotaExceeded: true });
      return;
    }
    res.json({
      timeZoneId: tz.timeZoneId ?? null,
      timeZoneName: tz.timeZoneName ?? null,
      rawOffset: tz.rawOffset ?? null,
      dstOffset: tz.dstOffset ?? null,
      source: tz.timeZoneId ? 'google_timezone' : 'fallback',
    });
  } catch (error) {
    console.error('GET /api/location/timezone error:', error);
    res.json({ timeZoneId: null, source: 'fallback' });
  }
});

app.get('/api/location/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || lat < -89.9 || lat > 89.9 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude are required.' });
    return;
  }
  const lang = req.query.language === 'hi' ? 'hi' : 'en';
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;

  if (!mapsKey) {
    res.json({
      placeName: `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
      latitude: lat,
      longitude: lng,
      timezone: null,
      source: 'fallback',
    });
    return;
  }

  try {
    const [geo, tz] = await Promise.all([
      fetchGoogleReverseGeocode(lat, lng, lang, mapsKey),
      fetchGoogleTimezone(lat, lng, Math.floor(Date.now() / 1000), mapsKey),
    ]);

    if (geo.quotaExceeded || tz.quotaExceeded) {
      res.status(429).json({
        error: 'RESOURCE_EXHAUSTED',
        quotaExceeded: true,
        placeName: geo.placeName || `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
        timezone: tz.timeZoneId ?? null,
      });
      return;
    }

    res.json({
      placeName: geo.placeName || `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
      formattedAddress: geo.formattedAddress ?? null,
      latitude: lat,
      longitude: lng,
      timezone: tz.timeZoneId ?? null,
      source: geo.placeName ? 'google_geocoding' : 'fallback',
    });
  } catch (error) {
    console.error('GET /api/location/reverse error:', error);
    res.json({
      placeName: `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
      latitude: lat,
      longitude: lng,
      timezone: null,
      source: 'fallback',
    });
  }
});

// ---------- OPTIONAL AI EXPLAINER FOR ALREADY-COMPUTED DETERMINISTIC RULES ----------

app.post('/api/predictions/explain', aiLimiter, async (req, res) => {
  const { nativeName, language, rulesSummary, chartHeader } = req.body ?? {};
  if (!Array.isArray(rulesSummary) || rulesSummary.length === 0) {
    res.status(400).json({ error: 'Deterministic rules summary is required for explanation.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({
      error: 'AI explainer key is not configured on the server. Deterministic classical rule outputs remain fully available.',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const targetLang = language === 'hi' ? 'Hindi (Devanagari script)' : 'clear, calm English';
    const safeRules = rulesSummary.slice(0, 12).map((r: Record<string, unknown>) => ({
      ruleId: String(r.ruleId ?? '').slice(0, 30),
      category: String(r.category ?? '').slice(0, 50),
      title: String(r.title ?? '').slice(0, 140),
      conditions: String(r.conditionsSummary ?? '').slice(0, 260),
      exceptions: String(r.exceptionsChecked ?? '').slice(0, 200),
      interpretation: String(r.interpretationEn ?? '').slice(0, 420),
    }));

    const prompt = [
      `Chart Subject: ${String(nativeName || 'Native').slice(0, 80)}`,
      `Calculated Header: ${String(chartHeader || '').slice(0, 260)}`,
      `Deterministic Classical Rules Triggered:`,
      JSON.stringify(safeRules, null, 2),
      `Task: Synthesize ONLY the deterministic rules above into a concise, well-structured plain-language overview in ${targetLang} (around 220-300 words).`,
    ].join('\n\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an editorial explainer for GrahaGanita, a Vedic and KP astrology workstation. Strictly summarize and clarify ONLY the provided deterministic rule findings without inventing any new planetary placements, degrees, dates, or medical/financial guarantees. Explicitly note in one brief concluding sentence that these reflect traditional astrological rules rather than scientifically validated forecasts.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    res.json({
      explanation: response.text ?? '',
      model: 'gemini-4-hydrogen',
      disclaimer: 'AI-assisted plain-language synthesis of GrahaGanita’s deterministic classical rules. Traditional astrological interpretations are distinct from scientifically validated forecasts.',
    });
  } catch (error: unknown) {
    console.error('POST /api/predictions/explain error:', error);
    const msg = error instanceof Error ? error.message : 'Unable to generate plain-language summary.';
    res.status(502).json({ error: msg });
  }
});

// ---------- SERVER STARTUP (VITE DEV MIDDLEWARE OR PRODUCTION STATIC) ----------

async function startServer() {
  const PORT = 3000;
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled ? { server: httpServer } : false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GrahaGanita server listening on http://0.0.0.0:${PORT}`);
  });
}

export default app;

if (!process.env.VERCEL) {
  startServer();
}
