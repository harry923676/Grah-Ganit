import * as Astronomy from 'astronomy-engine';
import {
  computeAngles,
  computeAyanamsa,
  computeBodyApparentEcliptic,
  computeHouseCusps,
  getKPSubChain,
  norm360,
} from './astronomy.ts';
import { KP_249_TABLE, RASHIS, VARA_LIST, VEDIC_PLANETS } from './constants.ts';
import { computeAllPlanets } from './vedic.ts';
import type {
  AstronomicalContext,
  AyanamsaId,
  HouseCusp,
  KPData,
  KPHouseSignificator,
  KPPlanetSignificator,
  KPRulingPlanets,
  PlanetPosition,
  VedicPlanetId,
} from './types.ts';

/**
 * Computes KP Planet Significators (ABCD levels) and House Significators (1-4 levels)
 * strictly from Placidus cusps and planetary star/sub lords.
 */
export function computeKPSignificators(
  cusps: HouseCusp[],
  vedicPlanets: PlanetPosition[],
): { planetSignificators: KPPlanetSignificator[]; houseSignificators: KPHouseSignificator[] } {
  // House ownership from Placidus cusp sign lords
  const housesOwnedBy = (planet: VedicPlanetId): number[] =>
    cusps.filter((c) => c.signLord === planet).map((c) => c.house);

  const planetHouse = (planet: VedicPlanetId): number =>
    vedicPlanets.find((p) => p.id === planet)!.houseBhava;

  const planetSignificators: KPPlanetSignificator[] = vedicPlanets.map((p) => {
    const pid = p.id as VedicPlanetId;
    const sl = p.nakshatraLord;
    const levelA = [planetHouse(sl)];
    const levelB = [p.houseBhava];
    const levelC = housesOwnedBy(sl);
    const levelD = housesOwnedBy(pid);

    const combined = Array.from(new Set([...levelA, ...levelB, ...levelC, ...levelD])).sort((a, b) => a - b);

    // Nakshatra Nadi coordinate summary: Planet + Star Lord + Sub Lord houses
    const subH = [planetHouse(p.subLord), ...housesOwnedBy(p.subLord)];
    const nadiSet = Array.from(new Set([...combined, ...subH])).sort((a, b) => a - b);

    return {
      planet: pid,
      starLord: sl,
      subLord: p.subLord,
      subSubLord: p.subSubLord,
      levelA,
      levelB,
      levelC,
      levelD,
      combinedHouses: combined,
      nadiCoords: nadiSet.join(', '),
    };
  });

  const houseSignificators: KPHouseSignificator[] = cusps.map((c) => {
    const occupants = vedicPlanets
      .filter((p) => p.houseBhava === c.house)
      .map((p) => p.id as VedicPlanetId);

    const level1 = vedicPlanets
      .filter((p) => occupants.includes(p.nakshatraLord))
      .map((p) => p.id as VedicPlanetId);

    const level2 = occupants;

    const level3 = vedicPlanets
      .filter((p) => p.nakshatraLord === c.signLord)
      .map((p) => p.id as VedicPlanetId);

    const level4 = [c.signLord];

    const allSignificators = Array.from(new Set([...level1, ...level2, ...level3, ...level4]));

    return {
      house: c.house,
      cuspSubLord: c.subLord,
      level1,
      level2,
      level3,
      level4,
      allSignificators,
    };
  });

  return { planetSignificators, houseSignificators };
}

/**
 * Computes KP Ruling Planets for a specific UTC instant and observer coordinates.
 */
export function computeKPRulingPlanets(
  utcDate: Date,
  latitude: number,
  longitude: number,
  ayanamsaId: AyanamsaId = 'kp_old',
): KPRulingPlanets {
  const time = Astronomy.MakeTime(utcDate);
  const tilt = Astronomy.e_tilt(time);
  const gast = Astronomy.SiderealTime(time);
  const last = ((gast + longitude / 15) % 24 + 24) % 24;
  const ay = computeAyanamsa(time, ayanamsaId);
  const { ascendant } = computeAngles(last, tilt.tobl, latitude);
  const ascSid = norm360(ascendant - ay);
  const moonTrop = computeBodyApparentEcliptic('Moon', time, 'true').lon;
  const moonSid = norm360(moonTrop - ay);

  const ascChain = getKPSubChain(ascSid);
  const moonChain = getKPSubChain(moonSid);
  const lagnaSignLord = RASHIS[Math.floor(ascSid / 30) % 12].lord;
  const moonSignLord = RASHIS[Math.floor(moonSid / 30) % 12].lord;

  // Local sunrise-adjusted weekday approximation using local solar longitude offset
  const localApproxDate = new Date(utcDate.getTime() + longitude * 4 * 60000);
  const dayLord = VARA_LIST[localApproxDate.getUTCDay()].lord;

  const list: VedicPlanetId[] = [
    lagnaSignLord,
    ascChain.starLord,
    ascChain.subLord,
    moonSignLord,
    moonChain.starLord,
    moonChain.subLord,
    dayLord,
  ];

  // Rank by frequency (classic KP strong RP rule)
  const counts = new Map<VedicPlanetId, number>();
  for (const p of list) counts.set(p, (counts.get(p) || 0) + 1);
  const strongRulingPlanets = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([p]) => p);

  return {
    timestampUtc: utcDate.toISOString(),
    dayLord,
    lagnaSignLord,
    lagnaStarLord: ascChain.starLord,
    lagnaSubLord: ascChain.subLord,
    moonSignLord,
    moonStarLord: moonChain.starLord,
    moonSubLord: moonChain.subLord,
    strongRulingPlanets,
  };
}

export function computeKPData(
  cusps: HouseCusp[],
  vedicPlanets: PlanetPosition[],
  latitude: number,
  longitude: number,
  ayanamsaId: AyanamsaId,
): KPData {
  const { planetSignificators, houseSignificators } = computeKPSignificators(cusps, vedicPlanets);
  const rulingPlanets = computeKPRulingPlanets(new Date(), latitude, longitude, ayanamsaId);
  return {
    cusps,
    planetSignificators,
    houseSignificators,
    rulingPlanets,
  };
}

export interface KPHoraryResult {
  horaryNumber: number;
  ascendantSidereal: number;
  rashiName: string;
  signLord: VedicPlanetId;
  starLord: VedicPlanetId;
  subLord: VedicPlanetId;
  cusps: HouseCusp[];
  planets: PlanetPosition[];
  planetSignificators: KPPlanetSignificator[];
  houseSignificators: KPHouseSignificator[];
  rulingPlanets: KPRulingPlanets;
  eventVerdicts: Array<{
    topic: string;
    primaryCusp: number;
    cuspSubLord: VedicPlanetId;
    favorableHouses: number[];
    signifiedHouses: number[];
    verdict: 'Promised' | 'Mixed / Delayed' | 'Weak / Negated';
    rationale: string;
  }>;
}

/**
 * Computes a full KP Horary (Prashna) chart for any Horary Number 1–249
 * at a given judgment UTC time and observer location.
 */
export function computeKPHorary(
  horaryNumber: number,
  utcDate: Date,
  latitude: number,
  longitude: number,
  ayanamsaId: AyanamsaId = 'kp_old',
  nodeMode: 'true' | 'mean' = 'true',
): KPHoraryResult {
  const clamped = Math.max(1, Math.min(249, Math.round(horaryNumber)));
  const entry = KP_249_TABLE[clamped - 1];
  const time = Astronomy.MakeTime(utcDate);
  const tilt = Astronomy.e_tilt(time);
  const ay = computeAyanamsa(time, ayanamsaId);

  // Set Horary Ascendant to exact start boundary of the chosen 1-249 sub
  const ascSid = entry.startDeg;
  const ascTrop = norm360(ascSid + ay);

  // Solve RAMC corresponding to this Horary Ascendant at the judgment latitude (iterative search)
  let bestRamc = 0;
  let bestDiff = 999;
  for (let deg = 0; deg < 360; deg += 2) {
    const a = computeAngles(deg / 15, tilt.tobl, latitude).ascendant;
    let d = Math.abs(a - ascTrop);
    if (d > 180) d = 360 - d;
    if (d < bestDiff) {
      bestDiff = d;
      bestRamc = deg;
    }
  }
  // Refine RAMC with 12-step binary/secant search
  let low = bestRamc - 2;
  let high = bestRamc + 2;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    const aMid = computeAngles(mid / 15, tilt.tobl, latitude).ascendant;
    const aLow = computeAngles(low / 15, tilt.tobl, latitude).ascendant;
    let dMid = aMid - ascTrop;
    if (dMid > 180) dMid -= 360;
    if (dMid < -180) dMid += 360;
    let dLow = aLow - ascTrop;
    if (dLow > 180) dLow -= 360;
    if (dLow < -180) dLow += 360;
    if ((dLow <= 0 && dMid >= 0) || (dLow >= 0 && dMid <= 0)) {
      high = mid;
    } else {
      low = mid;
    }
  }
  const horaryRamc = norm360((low + high) / 2);
  const { mc } = computeAngles(horaryRamc / 15, tilt.tobl, latitude);
  const cusps = computeHouseCusps(ascTrop, mc, horaryRamc, tilt.tobl, latitude, ay, 'placidus');

  const dummyAstro: AstronomicalContext = {
    utcDate,
    utcIso: utcDate.toISOString(),
    localOffsetMinutes: 0,
    lmtOffsetMinutes: longitude * 4,
    lmtTimeStr: utcDate.toISOString().slice(11, 19),
    julianDayUT: time.ut + 2451545.0,
    julianDayTT: time.tt + 2451545.0,
    deltaTSeconds: (time.tt - time.ut) * 86400,
    gmstHours: 0,
    gastHours: 0,
    lmstHours: 0,
    lastHours: horaryRamc / 15,
    obliquityTrueDeg: tilt.tobl,
    nutationLongitudeArcsec: tilt.dpsi,
    ayanamsaDeg: ay,
    ayanamsaName: ayanamsaId,
    ascendantTropical: ascTrop,
    ascendantSidereal: ascSid,
    mcTropical: mc,
    mcSidereal: norm360(mc - ay),
    sunriseUtc: null,
    sunsetUtc: null,
    moonriseUtc: null,
    moonsetUtc: null,
    dayDurationHours: 12,
    isDayBirth: true,
  };

  const { planets } = computeAllPlanets(time, dummyAstro, cusps, nodeMode);
  const vedicPlanets = planets.filter((p) => VEDIC_PLANETS.includes(p.id as VedicPlanetId));
  const { planetSignificators, houseSignificators } = computeKPSignificators(cusps, vedicPlanets);
  const rulingPlanets = computeKPRulingPlanets(utcDate, latitude, longitude, ayanamsaId);

  // Deterministic KP Cusp Sub Lord event rules
  const eventSpecs: Array<{ topic: string; cusp: number; fav: number[]; neg: number[] }> = [
    { topic: 'Marriage & Partnership', cusp: 7, fav: [2, 7, 11], neg: [1, 6, 10] },
    { topic: 'Career & Employment', cusp: 10, fav: [2, 6, 10, 11], neg: [5, 8, 9] },
    { topic: 'Higher Education & Exams', cusp: 4, fav: [4, 9, 11], neg: [3, 8, 12] },
    { topic: 'Property & Vehicle Purchase', cusp: 4, fav: [4, 11, 12], neg: [3, 5, 8] },
    { topic: 'Foreign Travel / Visa', cusp: 12, fav: [3, 9, 12], neg: [2, 4, 11] },
    { topic: 'Financial Gain & Loans', cusp: 11, fav: [2, 6, 11], neg: [5, 8, 12] },
  ];

  const eventVerdicts = eventSpecs.map((spec) => {
    const c = cusps[spec.cusp - 1];
    const sig = planetSignificators.find((s) => s.planet === c.subLord)!;
    const hitFav = spec.fav.filter((h) => sig.combinedHouses.includes(h));
    const hitNeg = spec.neg.filter((h) => sig.combinedHouses.includes(h));

    let verdict: 'Promised' | 'Mixed / Delayed' | 'Weak / Negated' = 'Mixed / Delayed';
    if (hitFav.length >= 2 && hitFav.length > hitNeg.length) verdict = 'Promised';
    else if (hitFav.length === 0 || hitNeg.length >= 2 && hitFav.length === 0) verdict = 'Weak / Negated';

    return {
      topic: spec.topic,
      primaryCusp: spec.cusp,
      cuspSubLord: c.subLord,
      favorableHouses: spec.fav,
      signifiedHouses: sig.combinedHouses,
      verdict,
      rationale: `Cusp ${spec.cusp} Sub Lord ${c.subLord} (Star Lord ${sig.starLord}) signifies houses [${sig.combinedHouses.join(', ')}] — favorable hits: [${hitFav.join(', ') || 'none'}], opposing hits: [${hitNeg.join(', ') || 'none'}].`,
    };
  });

  return {
    horaryNumber: clamped,
    ascendantSidereal: ascSid,
    rashiName: RASHIS[entry.rashiIndex].en,
    signLord: entry.signLord,
    starLord: entry.starLord,
    subLord: entry.subLord,
    cusps,
    planets: vedicPlanets,
    planetSignificators,
    houseSignificators,
    rulingPlanets,
    eventVerdicts,
  };
}
