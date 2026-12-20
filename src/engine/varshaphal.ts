import * as Astronomy from 'astronomy-engine';
import {
  computeAngles,
  computeAyanamsa,
  computeHouseCusps,
  findExactSolarReturn,
  formatDateToDisplay,
  formatUtcToLocalTime,
  norm360,
} from './astronomy.ts';
import { NAKSHATRAS, RASHIS, SEVEN_PLANETS, VEDIC_PLANETS, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS } from './constants.ts';
import { computeAllPlanets } from './vedic.ts';
import type {
  AstronomicalContext,
  BirthInput,
  CalculationSettings,
  PlanetPosition,
  SevenPlanetId,
  VarshaphalData,
  VedicPlanetId,
} from './types.ts';

// Tajika Deeptamsha (Orb of influence in degrees for Ithasala / Easarpha)
const DEEPTAMSHA: Record<SevenPlanetId, number> = {
  Sun: 15, Moon: 12, Mars: 8, Mercury: 7, Jupiter: 9, Venus: 7, Saturn: 9,
};

// Tri-Rashi Pati (Day / Night) per Tajika Nilakanthi
const TRI_RASHI_DAY: VedicPlanetId[] = ['Sun', 'Venus', 'Saturn', 'Venus', 'Jupiter', 'Moon', 'Mercury', 'Mars', 'Saturn', 'Mars', 'Jupiter', 'Moon'];
const TRI_RASHI_NIGHT: VedicPlanetId[] = ['Jupiter', 'Moon', 'Mercury', 'Mars', 'Sun', 'Venus', 'Saturn', 'Venus', 'Jupiter', 'Moon', 'Mercury', 'Mars'];

export function computeVarshaphal(
  input: BirthInput,
  settings: CalculationSettings,
  natalAstro: AstronomicalContext,
  natalPlanets: PlanetPosition[],
  targetYear: number,
): VarshaphalData {
  const birthYear = Number(input.birthDate.slice(0, 4));
  const birthMonth = Number(input.birthDate.slice(5, 7));
  const birthDay = Number(input.birthDate.slice(8, 10));
  const age = Math.max(0, targetYear - birthYear);

  const natalSun = natalPlanets.find((p) => p.id === 'Sun')!;
  const solarReturnUtcDate = findExactSolarReturn(
    natalSun.siderealLongitude,
    targetYear,
    birthMonth,
    birthDay,
    settings.ayanamsa,
  );

  const time = Astronomy.MakeTime(solarReturnUtcDate);
  const tilt = Astronomy.e_tilt(time);
  const gast = Astronomy.SiderealTime(time);
  const last = ((gast + input.longitude / 15) % 24 + 24) % 24;
  const ay = computeAyanamsa(time, settings.ayanamsa);
  const { ascendant, mc, ramcDeg } = computeAngles(last, tilt.tobl, input.latitude);
  const varshaAscSid = norm360(ascendant - ay);
  const varshaLagnaSign = Math.floor(varshaAscSid / 30) % 12;

  const cusps = computeHouseCusps(ascendant, mc, ramcDeg, tilt.tobl, input.latitude, ay, settings.houseSystem);

  const srObserver = new Astronomy.Observer(input.latitude, input.longitude, 0);
  let isDaySR = true;
  try {
    const srDayStart = new Date(solarReturnUtcDate.getTime() - 12 * 3600000);
    const sr = Astronomy.SearchRiseSet(Astronomy.Body.Sun, srObserver, +1, srDayStart, 1.5);
    const ss = Astronomy.SearchRiseSet(Astronomy.Body.Sun, srObserver, -1, sr ? sr.date : srDayStart, 1.5);
    if (sr && ss) {
      isDaySR = solarReturnUtcDate.getTime() >= sr.date.getTime() && solarReturnUtcDate.getTime() < ss.date.getTime();
    }
  } catch {
    isDaySR = solarReturnUtcDate.getUTCHours() >= 6 && solarReturnUtcDate.getUTCHours() < 18;
  }

  const srAstro: AstronomicalContext = {
    ...natalAstro,
    utcDate: solarReturnUtcDate,
    utcIso: solarReturnUtcDate.toISOString(),
    julianDayUT: time.ut + 2451545.0,
    julianDayTT: time.tt + 2451545.0,
    ayanamsaDeg: ay,
    ascendantTropical: ascendant,
    ascendantSidereal: varshaAscSid,
    mcTropical: mc,
    mcSidereal: norm360(mc - ay),
    isDayBirth: isDaySR,
  };

  const { planets } = computeAllPlanets(time, srAstro, cusps, settings.nodeMode);
  const vedicPlanets = planets.filter((p) => VEDIC_PLANETS.includes(p.id as VedicPlanetId));

  // Muntha = (Natal Ascendant Sign + completed years) mod 12
  const birthAscSign = Math.floor(natalAstro.ascendantSidereal / 30) % 12;
  const munthaSign = (birthAscSign + age) % 12;
  const munthaHouse = ((munthaSign - varshaLagnaSign + 12) % 12) + 1;
  const munthaLord = RASHIS[munthaSign].lord;

  const birthLagnaLord = RASHIS[birthAscSign].lord;
  const varshaLagnaLord = RASHIS[varshaLagnaSign].lord;
  const triRashiPati = isDaySR ? TRI_RASHI_DAY[varshaLagnaSign] : TRI_RASHI_NIGHT[varshaLagnaSign];
  const sunSignVarsha = vedicPlanets.find((p) => p.id === 'Sun')!.rashiIndex;
  const moonSignVarsha = vedicPlanets.find((p) => p.id === 'Moon')!.rashiIndex;
  const dinRatriPati = isDaySR ? RASHIS[sunSignVarsha].lord : RASHIS[moonSignVarsha].lord;

  // Varshesh (Lord of the Year): strongest among Panchadhikari aspecting Varsha Lagna
  const candidates = Array.from(new Set([munthaLord, birthLagnaLord, varshaLagnaLord, triRashiPati, dinRatriPati]));
  const scoreCand = (pid: VedicPlanetId) => {
    const p = vedicPlanets.find((x) => x.id === pid)!;
    let sc = 0;
    if (['Exalted', 'Own Sign', 'Moolatrikona'].includes(p.dignity)) sc += 3;
    else if (['Great Friend', 'Friend'].includes(p.dignity)) sc += 2;
    else if (p.dignity === 'Debilitated') sc -= 2;
    if ([1, 4, 7, 10, 5, 9].includes(p.houseWholeSign)) sc += 2;
    if (pid === munthaLord) sc += 1;
    return sc;
  };
  const varshesh = [...candidates].sort((a, b) => scoreCand(b) - scoreCand(a))[0];

  // Sahams (Arabic/Tajika Lots): A - B + C (with +30° if C does not lie between B and A)
  const lonOf = (id: VedicPlanetId) => vedicPlanets.find((p) => p.id === id)!.siderealLongitude;
  const calcSaham = (a: number, b: number, c: number) => {
    let val = norm360(a - b + c);
    const arcBA = norm360(a - b);
    const arcBC = norm360(c - b);
    if (arcBC > arcBA) {
      val = norm360(val + 30);
    }
    return val;
  };

  const su = lonOf('Sun');
  const mo = lonOf('Moon');
  const ma = lonOf('Mars');
  const me = lonOf('Mercury');
  const ju = lonOf('Jupiter');
  const ve = lonOf('Venus');
  const sa = lonOf('Saturn');
  const asc = varshaAscSid;

  const sahamDefs: Array<{ name: string; sanskrit: string; lon: number }> = [
    { name: 'Fortune', sanskrit: 'Punya Saham', lon: isDaySR ? calcSaham(mo, su, asc) : calcSaham(su, mo, asc) },
    { name: 'Knowledge', sanskrit: 'Vidya Saham', lon: isDaySR ? calcSaham(su, mo, asc) : calcSaham(mo, su, asc) },
    { name: 'Fame', sanskrit: 'Yashas Saham', lon: isDaySR ? calcSaham(ju, calcSaham(mo, su, asc), asc) : calcSaham(calcSaham(su, mo, asc), ju, asc) },
    { name: 'Marriage', sanskrit: 'Vivaha Saham', lon: calcSaham(ve, sa, asc) },
    { name: 'Career & Action', sanskrit: 'Karma Saham', lon: isDaySR ? calcSaham(ma, me, asc) : calcSaham(me, ma, asc) },
    { name: 'Progeny', sanskrit: 'Putra Saham', lon: calcSaham(ju, mo, asc) },
    { name: 'Father', sanskrit: 'Pitri Saham', lon: isDaySR ? calcSaham(sa, su, asc) : calcSaham(su, sa, asc) },
    { name: 'Mother', sanskrit: 'Matri Saham', lon: isDaySR ? calcSaham(mo, ve, asc) : calcSaham(ve, mo, asc) },
    { name: 'Authority', sanskrit: 'Rajya Saham', lon: isDaySR ? calcSaham(sa, su, asc) : calcSaham(su, sa, asc) },
    { name: 'Health Caution', sanskrit: 'Roga Saham', lon: calcSaham(asc, mo, asc) },
  ];

  const sahams = sahamDefs.map((s) => {
    const rIdx = Math.floor(s.lon / 30) % 12;
    return {
      name: s.name,
      sanskrit: s.sanskrit,
      longitude: s.lon,
      rashi: RASHIS[rIdx].en,
      degree: s.lon % 30,
      house: ((rIdx - varshaLagnaSign + 12) % 12) + 1,
    };
  });

  // Tajika Yogas (Ithasala / Easarpha) among 7 classical planets
  const tajikaYogas: VarshaphalData['tajikaYogas'] = [];
  const tajikaAspectDiffs = [0, 2, 3, 4, 6, 8, 9, 10]; // 1,3,4,5,7,9,10,11 signs
  for (let i = 0; i < SEVEN_PLANETS.length; i++) {
    for (let j = i + 1; j < SEVEN_PLANETS.length; j++) {
      const p1 = vedicPlanets.find((p) => p.id === SEVEN_PLANETS[i])!;
      const p2 = vedicPlanets.find((p) => p.id === SEVEN_PLANETS[j])!;
      const signDiff = (p2.rashiIndex - p1.rashiIndex + 12) % 12;
      if (!tajikaAspectDiffs.includes(signDiff)) continue;

      const avgOrb = (DEEPTAMSHA[SEVEN_PLANETS[i]] + DEEPTAMSHA[SEVEN_PLANETS[j]]) / 2;
      const degDiff = p2.degreeInRashi - p1.degreeInRashi;
      const absDiff = Math.abs(degDiff);
      if (absDiff > avgOrb) continue;

      // Determine faster & slower planet
      const faster = Math.abs(p1.speedDegPerDay) >= Math.abs(p2.speedDegPerDay) ? p1 : p2;
      const slower = faster === p1 ? p2 : p1;
      const applying = faster.degreeInRashi < slower.degreeInRashi && !faster.isRetrograde;

      if (applying) {
        tajikaYogas.push({
          name: absDiff < 1 ? 'Muthashila (Exact Ithasala)' : 'Ithasala Yoga',
          planets: `${faster.id} → ${slower.id}`,
          orbDeg: Number(absDiff.toFixed(2)),
          nature: 'Favorable',
          description: `Faster ${faster.id} (${faster.degreeInRashi.toFixed(1)}°) applies toward slower ${slower.id} (${slower.degreeInRashi.toFixed(1)}°) within ${avgOrb}° Tajika orb — indicates fructification of connected houses.`,
        });
      } else {
        tajikaYogas.push({
          name: 'Easarpha (Separating) Yoga',
          planets: `${faster.id} ← ${slower.id}`,
          orbDeg: Number(absDiff.toFixed(2)),
          nature: 'Challenging',
          description: `Faster ${faster.id} has passed ${slower.id} by ${absDiff.toFixed(2)}° — signifies matters already peaking or requiring deliberate follow-through.`,
        });
      }
    }
  }

  // Mudda Dasha (Annual Vimshottari compressed into 365.25 days)
  const srMoon = vedicPlanets.find((p) => p.id === 'Moon')!;
  const startLord = NAKSHATRAS[srMoon.nakshatraIndex].lord;
  const startIdx = VIMSHOTTARI_ORDER.indexOf(startLord);
  let cursorMs = solarReturnUtcDate.getTime();
  const muddaDasha = Array.from({ length: 9 }, (_, i) => {
    const lord = VIMSHOTTARI_ORDER[(startIdx + i) % 9];
    const days = (VIMSHOTTARI_YEARS[lord] / 120) * 365.25;
    const sDate = new Date(cursorMs).toISOString().slice(0, 10);
    cursorMs += days * 86400000;
    const eDate = new Date(cursorMs).toISOString().slice(0, 10);
    return { lord, startDate: sDate, endDate: eDate, days: Number(days.toFixed(1)) };
  });

  const localStr = formatUtcToLocalTime(solarReturnUtcDate, input.timezone, input.utcOffsetMinutes);
  const localDateStr = `${formatDateToDisplay(solarReturnUtcDate, input.timezone)} ${localStr ?? ''}`.trim();

  return {
    targetYear,
    age,
    solarReturnUtc: solarReturnUtcDate.toISOString(),
    solarReturnLocal: localDateStr,
    varshaLagnaSign,
    varshaLagnaDeg: varshaAscSid % 30,
    munthaSign,
    munthaHouse,
    munthaLord,
    varshesh,
    panchadhikari: {
      munthaLord,
      birthLagnaLord,
      varshaLagnaLord,
      triRashiPati,
      dinRatriPati,
    },
    planets: vedicPlanets,
    sahams,
    tajikaYogas: tajikaYogas.slice(0, 12),
    muddaDasha,
  };
}
