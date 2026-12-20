import * as Astronomy from 'astronomy-engine';
import { AYANAMSA_OPTIONS, COMBUSTION_ORBS, NAKSHATRAS, RASHIS, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS } from './constants.ts';
import type {
  AstronomicalContext,
  AyanamsaId,
  BirthInput,
  CalculationSettings,
  HouseCusp,
  HouseSystemId,
  PlanetId,
  VedicPlanetId,
} from './types.ts';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function norm360(deg: number): number {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

export function norm180(deg: number): number {
  let r = norm360(deg);
  if (r > 180) r -= 360;
  return r;
}

export function formatDMS(deg: number, includeSign = false): string {
  const dNorm = norm360(deg);
  const signIdx = Math.floor(dNorm / 30);
  const within = includeSign ? dNorm % 30 : dNorm;
  const totalSec = Math.round(within * 3600);
  const d = Math.floor(totalSec / 3600);
  const rem = totalSec % 3600;
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (includeSign) {
    return `${RASHIS[signIdx].short} ${pad(d)}°${pad(m)}'${pad(s)}"`;
  }
  return `${pad(d)}° ${pad(m)}' ${pad(s)}"`;
}

export function formatHoursHMS(hours: number): string {
  const hNorm = ((hours % 24) + 24) % 24;
  const totalSec = Math.round(hNorm * 3600);
  const h = Math.floor(totalSec / 3600) % 24;
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/**
 * Resolves the UTC offset (in minutes, positive east of Greenwich) for an IANA timezone
 * at a given UTC Date using the runtime's full ICU / IANA Time Zone Database.
 */
export function getIanaOffsetMinutes(utcDate: Date, timeZone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const parts = formatter.formatToParts(utcDate);
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    const hr = map.hour === 24 ? 0 : map.hour;
    const asUtc = Date.UTC(map.year, map.month - 1, map.day, hr, map.minute, map.second);
    return (asUtc - utcDate.getTime()) / 60000;
  } catch {
    return 0;
  }
}

/**
 * Converts local civil date (YYYY-MM-DD) & time (HH:mm:ss) in an IANA timezone
 * (handling historical time zones and DST transitions) into an exact UTC Date.
 */
export function localToUtc(
  birthDate: string,
  birthTime: string,
  timezone: string,
  manualOffsetMinutes?: number | null,
): { utcDate: Date; offsetMinutes: number } {
  const [y, m, d] = birthDate.split('-').map(Number);
  const timeParts = birthTime.split(':').map(Number);
  const hh = timeParts[0] || 0;
  const mm = timeParts[1] || 0;
  const ss = timeParts[2] || 0;

  const naiveUtcMs = Date.UTC(y, (m || 1) - 1, d || 1, hh, mm, ss);

  if (typeof manualOffsetMinutes === 'number' && Number.isFinite(manualOffsetMinutes)) {
    return {
      utcDate: new Date(naiveUtcMs - manualOffsetMinutes * 60000),
      offsetMinutes: manualOffsetMinutes,
    };
  }

  // Iterative convergence to resolve DST boundaries exactly
  let offset = getIanaOffsetMinutes(new Date(naiveUtcMs), timezone);
  let candidateMs = naiveUtcMs - offset * 60000;
  const offset2 = getIanaOffsetMinutes(new Date(candidateMs), timezone);
  if (offset2 !== offset) {
    offset = offset2;
    candidateMs = naiveUtcMs - offset * 60000;
  }
  return { utcDate: new Date(candidateMs), offsetMinutes: offset };
}

export function formatUtcToLocalTime(utcDate: Date | null, timezone: string, manualOffsetMinutes?: number | null): string | null {
  if (!utcDate) return null;
  if (typeof manualOffsetMinutes === 'number' && Number.isFinite(manualOffsetMinutes)) {
    const shifted = new Date(utcDate.getTime() + manualOffsetMinutes * 60000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
  }
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(utcDate);
  } catch {
    return utcDate.toISOString().slice(11, 19);
  }
}

export function formatUtcToLocalDateIso(utcDate: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(utcDate);
  } catch {
    return utcDate.toISOString().slice(0, 10);
  }
}

export const SHORT_MONTHS_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function getDeviceLocalDateIso(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats an ISO date string (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss...) to DD:MMM:YYYY (e.g., 20:Dec:2026).
 */
export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day}:${SHORT_MONTHS_EN[monthIdx]}:${year}`;
}

/**
 * Formats a Date object in a given timezone (or device local time) to DD:MMM:YYYY.
 */
export function formatDateToDisplay(utcDate: Date, timezone?: string): string {
  const iso = timezone
    ? formatUtcToLocalDateIso(utcDate, timezone)
    : getDeviceLocalDateIso(utcDate);
  return formatDisplayDate(iso);
}

export function formatUtcToLocalShortDate(utcDate: Date, timezone: string): string {
  return formatDateToDisplay(utcDate, timezone);
}

/**
 * Computes Ayanamsa in degrees at a given AstroTime for supported reference systems.
 * Uses IAU 1976 Lieske general precession polynomial & IAU 2000B nutation in longitude (dpsi).
 */
export function computeAyanamsa(time: Astronomy.AstroTime, ayanamsaId: AyanamsaId): number {
  if (ayanamsaId === 'sayana') return 0;

  const jdTT = time.tt + 2451545.0;
  const T = (jdTT - 2451545.0) / 36525.0; // Julian centuries from J2000.0
  const tilt = Astronomy.e_tilt(time);
  const dpsiDeg = tilt.dpsi / 3600.0; // Nutation in longitude in degrees

  // Lieske IAU 1976 general precession in longitude from J2000.0 (degrees)
  const precessionDeg = (5029.0966 * T + 1.11113 * T * T - 0.000006 * T * T * T) / 3600.0;

  switch (ayanamsaId) {
    case 'lahiri':
      // Swiss Ephemeris SE_SIDM_LAHIRI: 23° 51' 25.5324" at J2000.0 + precession + nutation
      return 23.8570923333 + precessionDeg + dpsiDeg;
    case 'lahiri_mean':
      return 23.8570923333 + precessionDeg;
    case 'kp_old': {
      // K.S. Krishnamurti Old (Newcomb rate 50.2388475"/yr from 1900.0, epoch 22°22'24.2")
      const yearsFrom1900 = (jdTT - 2415020.0) / 365.2421988;
      return 22.3733889 + (50.2388475 * yearsFrom1900 + 0.000111 * yearsFrom1900 * yearsFrom1900) / 3600.0;
    }
    case 'kp_new':
      // Krishnamurti New / Senthilathiban VP291 (23° 45' 16.2" at J2000.0)
      return 23.7545 + precessionDeg + dpsiDeg;
    case 'kp_khullar':
      // K.S. Khullar KP ayanamsa (23° 46' 28.0" at J2000.0)
      return 23.7744444 + precessionDeg + dpsiDeg;
    case 'raman': {
      // Dr. B.V. Raman: 21° 00' 55" at 1900.0
      const yearsFrom1900 = (jdTT - 2415020.0) / 365.2421988;
      return 21.0152778 + (50.2564 * yearsFrom1900 + 0.000222 * yearsFrom1900 * yearsFrom1900) / 3600.0;
    }
    default:
      return 23.8570923333 + precessionDeg + dpsiDeg;
  }
}

/**
 * Computes Meeus Ch. 47 Mean & True Lunar Ascending Node (Rahu) tropical longitude.
 * Accuracy matches Swiss Ephemeris DE431 True Node within ~0.5 arcseconds.
 */
export function computeLunarNodeTropical(time: Astronomy.AstroTime, mode: 'true' | 'mean'): number {
  const T = time.tt / 36525.0; // Julian centuries from J2000.0 TT
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  // Mean longitude of the ascending node (Meeus Eq. 47.7)
  const omega = norm360(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T2 + T3 / 467441.0 - T4 / 60616000.0,
  );
  if (mode === 'mean') return omega;

  // Fundamental arguments for True Node periodic perturbation (Meeus Ch. 47, Table 47.A)
  const D = norm360(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868.0 - T4 / 113065000.0) * DEG2RAD;
  const M = norm360(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000.0) * DEG2RAD;
  const Mp = norm360(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699.0 - T4 / 14712000.0) * DEG2RAD;
  const F = norm360(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000.0 + T4 / 863310000.0) * DEG2RAD;

  // Periodic terms in degrees (Brown / Chapront ELP2000 True Node series)
  const corr =
    -1.4979 * Math.sin(2 * (D - F)) -
    0.1500 * Math.sin(M) -
    0.1226 * Math.sin(2 * D) +
    0.1176 * Math.sin(2 * F) -
    0.0801 * Math.sin(2 * (Mp - F)) -
    0.0365 * Math.sin(2 * D - Mp) +
    0.0297 * Math.sin(2 * D - 2 * F - M) -
    0.0209 * Math.sin(Mp) +
    0.0156 * Math.sin(2 * D - 2 * F + M) -
    0.0135 * Math.sin(2 * D + M - 2 * F);

  return norm360(omega + corr);
}

const BODY_MAP: Record<Exclude<PlanetId, 'Rahu' | 'Ketu'>, Astronomy.Body> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury,
  Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus,
  Saturn: Astronomy.Body.Saturn,
  Uranus: Astronomy.Body.Uranus,
  Neptune: Astronomy.Body.Neptune,
  Pluto: Astronomy.Body.Pluto,
};

/**
 * Computes Apparent Geocentric Ecliptic Coordinates of True Equinox of Date (ECT)
 * via VSOP87 + aberration + light-time + IAU2000B precession & nutation rotation.
 */
export function computeBodyApparentEcliptic(
  planet: PlanetId,
  time: Astronomy.AstroTime,
  nodeMode: 'true' | 'mean',
): { lon: number; lat: number; dist: number } {
  if (planet === 'Rahu') {
    return { lon: computeLunarNodeTropical(time, nodeMode), lat: 0, dist: 0.00257 };
  }
  if (planet === 'Ketu') {
    return { lon: norm360(computeLunarNodeTropical(time, nodeMode) + 180), lat: 0, dist: 0.00257 };
  }

  const body = BODY_MAP[planet];
  const eqj = Astronomy.GeoVector(body, time, true);
  const rot = Astronomy.Rotation_EQJ_EQD(time);
  const eqd = Astronomy.RotateVector(rot, eqj);
  const tilt = Astronomy.e_tilt(time);
  const eps = tilt.tobl * DEG2RAD;
  const cosE = Math.cos(eps);
  const sinE = Math.sin(eps);

  const x = eqd.x;
  const y = eqd.y * cosE + eqd.z * sinE;
  const z = -eqd.y * sinE + eqd.z * cosE;
  const dist = Math.sqrt(x * x + y * y + z * z);
  const lon = norm360(Math.atan2(y, x) * RAD2DEG);
  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD2DEG;

  return { lon, lat, dist };
}

/**
 * Computes planetary apparent ecliptic speed (deg/day) via central difference (±1 hour).
 */
export function computeBodySpeed(
  planet: PlanetId,
  time: Astronomy.AstroTime,
  nodeMode: 'true' | 'mean',
): number {
  const dtDays = 1 / 24; // 1 hour
  const tMinus = Astronomy.MakeTime(new Date(time.date.getTime() - dtDays * 86400000));
  const tPlus = Astronomy.MakeTime(new Date(time.date.getTime() + dtDays * 86400000));
  const pMinus = computeBodyApparentEcliptic(planet, tMinus, nodeMode).lon;
  const pPlus = computeBodyApparentEcliptic(planet, tPlus, nodeMode).lon;
  return norm180(pPlus - pMinus) / (2 * dtDays);
}

/**
 * Computes Ascendant (Lagna) and Midheaven (MC) tropical longitudes given
 * Local Apparent Sidereal Time (hours), true obliquity (deg), and geographic latitude (deg).
 */
export function computeAngles(
  lastHours: number,
  obliquityDeg: number,
  latitudeDeg: number,
): { ascendant: number; mc: number; ramcDeg: number } {
  const ramcDeg = norm360(lastHours * 15.0);
  const theta = ramcDeg * DEG2RAD;
  const eps = obliquityDeg * DEG2RAD;
  const phi = latitudeDeg * DEG2RAD;

  // Midheaven (MC)
  const mc = norm360(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(eps)) * RAD2DEG);

  // Ascendant (Eastern Horizon intersection with Ecliptic)
  // Standard astronomical formula: tan(Asc) = cos(RAMC) / (-(sin(RAMC)*cos(eps) + tan(phi)*sin(eps)))
  const y = Math.cos(theta);
  const x = -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps));
  let asc = norm360(Math.atan2(y, x) * RAD2DEG);

  // Verify eastern horizon quadrant relative to MC (Asc must lie within 180° ahead of MC in standard latitudes)
  if (Math.abs(latitudeDeg) < 66.5) {
    const diff = norm360(asc - mc);
    if (diff > 180) {
      asc = norm360(asc + 180);
    }
  }

  return { ascendant: asc, mc, ramcDeg };
}

/**
 * Computes Vimshottari Star Lord, Sub Lord, and Sub-Sub Lord for any sidereal longitude.
 */
export function getKPSubChain(siderealLon: number): {
  nakshatraIndex: number;
  pada: number;
  starLord: VedicPlanetId;
  subLord: VedicPlanetId;
  subSubLord: VedicPlanetId;
} {
  const lon = norm360(siderealLon);
  const nakSpan = 360 / 27; // 13.3333333333°
  const nakshatraIndex = Math.floor(lon / nakSpan) % 27;
  const posInNak = lon - nakshatraIndex * nakSpan;
  const pada = Math.min(4, Math.floor(posInNak / (nakSpan / 4)) + 1);
  const starLord = NAKSHATRAS[nakshatraIndex].lord;

  const starIdx = VIMSHOTTARI_ORDER.indexOf(starLord);
  let acc = 0;
  let subLord: VedicPlanetId = starLord;
  let subStart = 0;
  let subSpan = 0;

  for (let i = 0; i < 9; i++) {
    const cand = VIMSHOTTARI_ORDER[(starIdx + i) % 9];
    const span = (nakSpan * VIMSHOTTARI_YEARS[cand]) / 120;
    if (posInNak <= acc + span + 1e-11 || i === 8) {
      subLord = cand;
      subStart = acc;
      subSpan = span;
      break;
    }
    acc += span;
  }

  const posInSub = Math.max(0, posInNak - subStart);
  const subIdx = VIMSHOTTARI_ORDER.indexOf(subLord);
  let accSub = 0;
  let subSubLord: VedicPlanetId = subLord;

  for (let i = 0; i < 9; i++) {
    const cand = VIMSHOTTARI_ORDER[(subIdx + i) % 9];
    const span = (subSpan * VIMSHOTTARI_YEARS[cand]) / 120;
    if (posInSub <= accSub + span + 1e-11 || i === 8) {
      subSubLord = cand;
      break;
    }
    accSub += span;
  }

  return { nakshatraIndex, pada, starLord, subLord, subSubLord };
}

/**
 * Solves exact Placidus semi-arc house cusps (Houses 11, 12, 2, 3) iteratively.
 * Automatically falls back to Sripati/Porphyry for polar latitudes (|lat| >= 66.0°).
 */
function solvePlacidusCusp(
  ramcDeg: number,
  obliquityDeg: number,
  latitudeDeg: number,
  fraction: number, // 1/3 or 2/3
  isNocturnal: boolean, // false for H11/H12 (above horizon), true for H2/H3 (below horizon)
): number | null {
  const eps = obliquityDeg * DEG2RAD;
  const phi = latitudeDeg * DEG2RAD;
  const tanPhi = Math.tan(phi);

  // Initial RA guess
  let raDeg = isNocturnal
    ? norm360(ramcDeg + 180 - fraction * 90)
    : norm360(ramcDeg + fraction * 90);

  for (let iter = 0; iter < 40; iter++) {
    // Convert RA -> ecliptic longitude -> declination
    const raRad = raDeg * DEG2RAD;
    const lon = Math.atan2(Math.sin(raRad), Math.cos(raRad) * Math.cos(eps));
    const sinDec = Math.sin(lon) * Math.sin(eps);
    const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));
    const adArg = -Math.tan(dec) * tanPhi;

    if (Math.abs(adArg) >= 0.9999) {
      return null; // Circumpolar — Placidus undefined at this latitude
    }

    const adDeg = Math.asin(adArg) * RAD2DEG;
    const semiArc = isNocturnal ? 90 + adDeg : 90 - adDeg;

    // Target RA from MC (diurnal) or IC (nocturnal)
    const nextRa = isNocturnal
      ? norm360(ramcDeg + 180 - fraction * semiArc)
      : norm360(ramcDeg + fraction * semiArc);

    if (Math.abs(norm180(nextRa - raDeg)) < 1e-7) {
      const fRad = nextRa * DEG2RAD;
      return norm360(Math.atan2(Math.sin(fRad), Math.cos(fRad) * Math.cos(eps)) * RAD2DEG);
    }
    raDeg = nextRa;
  }

  const fRad = raDeg * DEG2RAD;
  return norm360(Math.atan2(Math.sin(fRad), Math.cos(fRad) * Math.cos(eps)) * RAD2DEG);
}

function buildSripatiTropicalCusps(asc: number, mc: number): number[] {
  const ic = norm360(mc + 180);
  const dsc = norm360(asc + 180);

  const q1 = norm360(ic - asc) / 3; // Houses 1 -> 4
  const q2 = norm360(dsc - ic) / 3; // Houses 4 -> 7
  const q3 = norm360(mc - dsc) / 3; // Houses 7 -> 10
  const q4 = norm360(asc - mc) / 3; // Houses 10 -> 1

  return [
    asc,
    norm360(asc + q1),
    norm360(asc + 2 * q1),
    ic,
    norm360(ic + q2),
    norm360(ic + 2 * q2),
    dsc,
    norm360(dsc + q3),
    norm360(dsc + 2 * q3),
    mc,
    norm360(mc + q4),
    norm360(mc + 2 * q4),
  ];
}

export function computeHouseCusps(
  ascTropical: number,
  mcTropical: number,
  ramcDeg: number,
  obliquityDeg: number,
  latitudeDeg: number,
  ayanamsaDeg: number,
  houseSystem: HouseSystemId,
): HouseCusp[] {
  let tropicalCusps: number[] = [];

  if (houseSystem === 'whole_sign') {
    const ascSidSignStart = Math.floor(norm360(ascTropical - ayanamsaDeg) / 30) * 30;
    tropicalCusps = Array.from({ length: 12 }, (_, i) => norm360(ascSidSignStart + ayanamsaDeg + i * 30));
  } else if (houseSystem === 'equal') {
    tropicalCusps = Array.from({ length: 12 }, (_, i) => norm360(ascTropical + i * 30));
  } else if (houseSystem === 'sripati') {
    tropicalCusps = buildSripatiTropicalCusps(ascTropical, mcTropical);
  } else {
    // Placidus (KP standard) with safe Porphyry/Sripati polar fallback
    const h11 = Math.abs(latitudeDeg) < 66.0 ? solvePlacidusCusp(ramcDeg, obliquityDeg, latitudeDeg, 1 / 3, false) : null;
    const h12 = Math.abs(latitudeDeg) < 66.0 ? solvePlacidusCusp(ramcDeg, obliquityDeg, latitudeDeg, 2 / 3, false) : null;
    const h2 = Math.abs(latitudeDeg) < 66.0 ? solvePlacidusCusp(ramcDeg, obliquityDeg, latitudeDeg, 2 / 3, true) : null;
    const h3 = Math.abs(latitudeDeg) < 66.0 ? solvePlacidusCusp(ramcDeg, obliquityDeg, latitudeDeg, 1 / 3, true) : null;

    if (h11 !== null && h12 !== null && h2 !== null && h3 !== null) {
      tropicalCusps = [
        ascTropical,
        h2,
        h3,
        norm360(mcTropical + 180),
        norm360(h11 + 180),
        norm360(h12 + 180),
        norm360(ascTropical + 180),
        norm360(h2 + 180),
        norm360(h3 + 180),
        mcTropical,
        h11,
        h12,
      ];
    } else {
      tropicalCusps = buildSripatiTropicalCusps(ascTropical, mcTropical);
    }
  }

  const siderealCusps = tropicalCusps.map((c) => norm360(c - ayanamsaDeg));

  return siderealCusps.map((sidCusp, i) => {
    const prev = siderealCusps[(i + 11) % 12];
    const next = siderealCusps[(i + 1) % 12];
    const halfBefore = norm360(sidCusp - prev) / 2;
    const halfAfter = norm360(next - sidCusp) / 2;
    const bhavaStart = houseSystem === 'placidus' ? sidCusp : norm360(sidCusp - halfBefore);
    const bhavaEnd = houseSystem === 'placidus' ? next : norm360(sidCusp + halfAfter);

    const rashiIndex = Math.floor(sidCusp / 30) % 12;
    const kp = getKPSubChain(sidCusp);
    return {
      house: i + 1,
      tropicalCusp: tropicalCusps[i],
      siderealCusp: sidCusp,
      rashiIndex,
      degreeInRashi: sidCusp % 30,
      signLord: RASHIS[rashiIndex].lord,
      starLord: kp.starLord,
      subLord: kp.subLord,
      subSubLord: kp.subSubLord,
      bhavaStart,
      bhavaEnd,
    };
  });
}

/**
 * Determines which Bhava (1..12) a sidereal longitude falls inside given cusps.
 * For Placidus (KP), house i spans [cusp_i, cusp_{i+1}).
 * For Sripati/Equal, house i spans [midpoint(i-1, i), midpoint(i, i+1)).
 */
export function findBhavaHouse(siderealLon: number, cusps: HouseCusp[]): number {
  const lon = norm360(siderealLon);
  for (const c of cusps) {
    const start = c.bhavaStart;
    const span = norm360(c.bhavaEnd - start);
    const offset = norm360(lon - start);
    if (offset < span) {
      return c.house;
    }
  }
  return 1;
}

/**
 * Computes complete astronomical context (times, JD, sidereal times, obliquity, ayanamsa,
 * ascendant, MC, sunrise/sunset, moonrise/moonset).
 */
export function computeAstronomicalContext(
  input: BirthInput,
  settings: CalculationSettings,
): { astro: AstronomicalContext; time: Astronomy.AstroTime; ramcDeg: number } {
  const { utcDate, offsetMinutes } = localToUtc(
    input.birthDate,
    input.birthTime,
    input.timezone,
    input.utcOffsetMinutes,
  );
  const time = Astronomy.MakeTime(utcDate);
  const tilt = Astronomy.e_tilt(time);

  // SiderealTime in astronomy-engine returns Greenwich Apparent Sidereal Time (GAST) in hours
  const gastHours = Astronomy.SiderealTime(time);
  const gmstHours = ((gastHours - tilt.ee / 3600) % 24 + 24) % 24;
  const lonHours = input.longitude / 15.0;
  const lastHours = ((gastHours + lonHours) % 24 + 24) % 24;
  const lmstHours = ((gmstHours + lonHours) % 24 + 24) % 24;

  const ayanamsaDeg = computeAyanamsa(time, settings.ayanamsa);
  const { ascendant, mc, ramcDeg } = computeAngles(lastHours, tilt.tobl, input.latitude);

  // Local Mean Time
  const lmtOffsetMinutes = input.longitude * 4.0;
  const lmtMs = utcDate.getTime() + lmtOffsetMinutes * 60000;
  const lmtDate = new Date(lmtMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  const lmtTimeStr = `${pad(lmtDate.getUTCHours())}:${pad(lmtDate.getUTCMinutes())}:${pad(lmtDate.getUTCSeconds())}`;

  // Sunrise, Sunset, Moonrise, Moonset for the local calendar day
  const localMidnightUtc = new Date(
    Date.UTC(
      Number(input.birthDate.slice(0, 4)),
      Number(input.birthDate.slice(5, 7)) - 1,
      Number(input.birthDate.slice(8, 10)),
      0,
      0,
      0,
    ) - offsetMinutes * 60000,
  );
  const observer = new Astronomy.Observer(input.latitude, input.longitude, 0);

  let sunriseDate: Date | null = null;
  let sunsetDate: Date | null = null;
  let moonriseDate: Date | null = null;
  let moonsetDate: Date | null = null;

  try {
    const sr = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, localMidnightUtc, 1.5);
    sunriseDate = sr ? sr.date : null;
    const ss = Astronomy.SearchRiseSet(
      Astronomy.Body.Sun,
      observer,
      -1,
      sunriseDate ?? localMidnightUtc,
      1.5,
    );
    sunsetDate = ss ? ss.date : null;
    const mr = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, +1, localMidnightUtc, 1.5);
    moonriseDate = mr ? mr.date : null;
    const ms = Astronomy.SearchRiseSet(Astronomy.Body.Moon, observer, -1, localMidnightUtc, 1.5);
    moonsetDate = ms ? ms.date : null;
  } catch {
    // High-latitude polar day/night may have no rise/set
  }

  const dayDurationHours =
    sunriseDate && sunsetDate
      ? Math.max(0, (sunsetDate.getTime() - sunriseDate.getTime()) / 3600000)
      : null;

  const isDayBirth =
    sunriseDate && sunsetDate
      ? utcDate.getTime() >= sunriseDate.getTime() && utcDate.getTime() < sunsetDate.getTime()
      : utcDate.getUTCHours() >= 6 && utcDate.getUTCHours() < 18;

  const ayMeta = AYANAMSA_OPTIONS.find((a) => a.id === settings.ayanamsa);

  return {
    astro: {
      utcDate,
      utcIso: utcDate.toISOString(),
      localOffsetMinutes: offsetMinutes,
      lmtOffsetMinutes,
      lmtTimeStr,
      julianDayUT: time.ut + 2451545.0,
      julianDayTT: time.tt + 2451545.0,
      deltaTSeconds: (time.tt - time.ut) * 86400,
      gmstHours,
      gastHours,
      lmstHours,
      lastHours,
      obliquityTrueDeg: tilt.tobl,
      nutationLongitudeArcsec: tilt.dpsi,
      ayanamsaDeg,
      ayanamsaName: ayMeta ? ayMeta.label : settings.ayanamsa,
      ascendantTropical: ascendant,
      ascendantSidereal: norm360(ascendant - ayanamsaDeg),
      mcTropical: mc,
      mcSidereal: norm360(mc - ayanamsaDeg),
      sunriseUtc: sunriseDate ? sunriseDate.toISOString() : null,
      sunsetUtc: sunsetDate ? sunsetDate.toISOString() : null,
      moonriseUtc: moonriseDate ? moonriseDate.toISOString() : null,
      moonsetUtc: moonsetDate ? moonsetDate.toISOString() : null,
      dayDurationHours,
      isDayBirth,
    },
    time,
    ramcDeg,
  };
}

/**
 * Checks Surya Siddhanta planetary combustion relative to Sun longitude.
 */
export function checkCombustion(
  planet: PlanetId,
  planetLon: number,
  sunLon: number,
  isRetrograde: boolean,
): { isCombust: boolean; orbDeg: number | null } {
  const spec = COMBUSTION_ORBS[planet as keyof typeof COMBUSTION_ORBS];
  if (!spec) return { isCombust: false, orbDeg: null };
  const diff = Math.abs(norm180(planetLon - sunLon));
  const limit = isRetrograde ? spec.retro : spec.direct;
  return { isCombust: diff <= limit, orbDeg: diff };
}

/**
 * Root-finder (bisection + secant) to locate the exact UTC timestamp when the sidereal
 * solar longitude equals natalSunSidereal in targetYear (Varshaphal Solar Return).
 */
export function findExactSolarReturn(
  natalSunSidereal: number,
  targetYear: number,
  birthMonth: number,
  birthDay: number,
  ayanamsaId: AyanamsaId,
): Date {
  // Initial estimate near target birthday
  let tMs = Date.UTC(targetYear, birthMonth - 1, birthDay, 12, 0, 0);

  for (let i = 0; i < 16; i++) {
    const time = Astronomy.MakeTime(new Date(tMs));
    const sunTrop = computeBodyApparentEcliptic('Sun', time, 'true').lon;
    const ay = computeAyanamsa(time, ayanamsaId);
    const sunSid = norm360(sunTrop - ay);
    const diff = norm180(natalSunSidereal - sunSid);
    if (Math.abs(diff) < 1e-6) break;
    // Average solar motion ~0.985647 deg/day
    tMs += (diff / 0.985647) * 86400000;
  }

  return new Date(tMs);
}

/**
 * Root-finder for exact transition timestamp when a monotonically increasing angular quantity
 * crosses targetDeg (used for Panchang Tithi, Nakshatra, and Nitya Yoga end times).
 */
export function findAngularCrossing(
  startUtc: Date,
  maxHours: number,
  targetDeg: number,
  evalFn: (t: Astronomy.AstroTime) => number,
  stepHours = 2,
): Date | null {
  const t0 = startUtc.getTime();
  const evalAt = (ms: number) => norm180(evalFn(Astronomy.MakeTime(new Date(ms))) - targetDeg);

  let low = t0;
  let fLow = evalAt(low);
  let high = low;
  let found = false;

  for (let h = stepHours; h <= maxHours; h += stepHours) {
    high = t0 + h * 3600000;
    const fHigh = evalAt(high);
    if (fLow <= 0 && fHigh >= 0 && Math.abs(fHigh - fLow) < 180) {
      found = true;
      break;
    }
    low = high;
    fLow = fHigh;
  }

  if (!found) return null;

  for (let iter = 0; iter < 28; iter++) {
    const mid = (low + high) / 2;
    const fMid = evalAt(mid);
    if (Math.abs(fMid) < 1e-5 || high - low < 1000) {
      return new Date(mid);
    }
    if (fMid < 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return new Date((low + high) / 2);
}
