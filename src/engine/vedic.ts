import * as Astronomy from 'astronomy-engine';
import {
  checkCombustion,
  computeAyanamsa,
  computeBodyApparentEcliptic,
  computeBodySpeed,
  findBhavaHouse,
  formatDateToDisplay,
  formatDMS,
  formatUtcToLocalDateIso,
  formatUtcToLocalTime,
  getKPSubChain,
  norm360,
} from './astronomy.ts';
import {
  ASHTAKAVARGA_RULES,
  DIVISIONAL_META,
  EXALTATION_DEG,
  MOOLATRIKONA,
  NAKSHATRAS,
  NATURAL_FRIENDS,
  OWN_SIGNS,
  PLANET_META,
  RASHIS,
  SEVEN_PLANETS,
  VEDIC_PLANETS,
} from './constants.ts';
import {
  getGandmoolRemedy,
  getGrahanDoshaRemedy,
  getGuruChandalRemedy,
  getKaalSarpRemedy,
  getKemadrumaRemedy,
  getMangalDoshaRemedy,
  getPitraDoshaRemedy,
  getSadeSatiDhaiyaRemedy,
  getShrapitDoshaRemedy,
} from './doshaRemedies.ts';
import type {
  AshtakavargaResult,
  AstronomicalContext,
  AyanamsaId,
  BhavabalaEntry,
  DivisionalChart,
  DivisionalCode,
  FriendshipEntry,
  HouseCusp,
  MangalDoshaSchool,
  PlanetId,
  PlanetPosition,
  PlanetaryAspect,
  SevenPlanetId,
  ShadbalaEntry,
  VedicPlanetId,
  YogaDoshaItem,
  YogaDoshaTransitTiming,
} from './types.ts';

const ALL_PLANETS: PlanetId[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn',
  'Rahu', 'Ketu', 'Uranus', 'Neptune', 'Pluto',
];

export function computeBaladiAvastha(
  rashiIndex: number,
  degInRashi: number,
): PlanetPosition['baladiAvastha'] {
  const isOdd = RASHIS[rashiIndex].odd;
  const bucket = Math.min(4, Math.floor(degInRashi / 6));
  const oddOrder: PlanetPosition['baladiAvastha'][] = ['Bala', 'Kumara', 'Yuva', 'Vriddha', 'Mrita'];
  const evenOrder: PlanetPosition['baladiAvastha'][] = ['Mrita', 'Vriddha', 'Yuva', 'Kumara', 'Bala'];
  return isOdd ? oddOrder[bucket] : evenOrder[bucket];
}

export function computeFunctionalNature(
  planet: VedicPlanetId,
  ascSign: number,
): PlanetPosition['functionalNature'] {
  if (planet === 'Rahu' || planet === 'Ketu') return 'Neutral';
  const ownedHouses: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const sign = (ascSign + h - 1) % 12;
    if (RASHIS[sign].lord === planet) ownedHouses.push(h);
  }
  const kendras = [1, 4, 7, 10];
  const trikonas = [1, 5, 9];
  const dusthanas = [3, 6, 8, 11];

  const ownsKendra = ownedHouses.some((h) => kendras.includes(h) && h !== 1);
  const ownsTrikona = ownedHouses.some((h) => trikonas.includes(h));
  const ownsLagna = ownedHouses.includes(1);
  const ownsDusthana = ownedHouses.some((h) => dusthanas.includes(h));

  if (ownsKendra && ownsTrikona && !ownsLagna) return 'Yogakaraka';
  if (ownsLagna && ownsTrikona) return 'Benefic';
  if (ownsTrikona && !ownsDusthana) return 'Benefic';
  if (ownsDusthana && !ownsTrikona) return 'Malefic';
  return 'Neutral';
}

export interface YogakarakaPlanetDetail {
  planet: SevenPlanetId;
  ownedHouses: number[];
  roleEn: string;
  roleHi: string;
  houseWholeSign: number;
  rashiIndex: number;
  degreeInRashi: number;
  dignity: PlanetPosition['dignity'];
  d9RashiIndex: number | null;
  isVargottama: boolean;
  isRetrograde: boolean;
  isCombust: boolean;
  shadbalaRatio: number | null;
  isShadbalaStrong: boolean;
  isDusthana: boolean;
  noteEn: string;
  noteHi: string;
}

export interface YogakarakaAnalysis {
  ascSign: number;
  hasSingleYogakaraka: boolean;
  primary: YogakarakaPlanetDetail | null;
  keyBenefics: YogakarakaPlanetDetail[];
  headlineEn: string;
  headlineHi: string;
  sourceRef: string;
}

const LAGNA_BPHS_GUIDE: Record<
  number,
  {
    keyBenefics: SevenPlanetId[];
    headlineEn: string;
    headlineHi: string;
  }
> = {
  // Aries (Mesha)
  0: {
    keyBenefics: ['Sun', 'Jupiter'],
    headlineEn: 'No single Yogakaraka; Sun (H5) & Jupiter (H9) form Dharma-Putra Rajayoga.',
    headlineHi: 'कोई एकल योगकारक नहीं; सूर्य (भाव 5) व गुरु (भाव 9) धर्म-पुत्र राजयोग बनाते हैं।',
  },
  // Taurus (Vrishabha)
  1: {
    keyBenefics: [],
    headlineEn: 'Saturn rules H9 & H10 — supreme Dharma-Karmadhipati Yogakaraka.',
    headlineHi: 'शनि भाव 9 व 10 के स्वामी — सर्वोच्च धर्म-कर्माधिपति योगकारक।',
  },
  // Gemini (Mithuna)
  2: {
    keyBenefics: ['Venus', 'Mercury'],
    headlineEn: 'No single Yogakaraka; Venus (H5) is the chief benefic alongside Lagnesha Mercury.',
    headlineHi: 'कोई एकल योगकारक नहीं; शुक्र (भाव 5) प्रमुख शुभ ग्रह व बुध लग्नेश हैं।',
  },
  // Cancer (Karka)
  3: {
    keyBenefics: [],
    headlineEn: 'Mars rules H5 & H10 — Kendra-Trikona Raja Yogakaraka.',
    headlineHi: 'मंगल भाव 5 व 10 के स्वामी — केंद्र-त्रिकोण राज योगकारक।',
  },
  // Leo (Simha)
  4: {
    keyBenefics: [],
    headlineEn: 'Mars rules H4 & H9 — Kendra-Bhagya Raja Yogakaraka.',
    headlineHi: 'मंगल भाव 4 व 9 के स्वामी — केंद्र-भाग्य राज योगकारक।',
  },
  // Virgo (Kanya)
  5: {
    keyBenefics: ['Venus', 'Mercury'],
    headlineEn: 'No single Yogakaraka; Venus (H9) gives Bhagya alongside Lagna-Karma lord Mercury.',
    headlineHi: 'कोई एकल योगकारक नहीं; शुक्र (भाव 9) भाग्यदाता व बुध लग्न-कर्म स्वामी हैं।',
  },
  // Libra (Tula)
  6: {
    keyBenefics: [],
    headlineEn: 'Saturn rules H4 & H5 — Kendra-Trikona Raja Yogakaraka.',
    headlineHi: 'शनि भाव 4 व 5 के स्वामी — केंद्र-त्रिकोण राज योगकारक।',
  },
  // Scorpio (Vrishchika)
  7: {
    keyBenefics: ['Moon', 'Jupiter', 'Sun'],
    headlineEn: 'No single Yogakaraka; Moon (H9) + Sun (H10) form Dharma-Karmadhipati Yoga.',
    headlineHi: 'कोई एकल योगकारक नहीं; चंद्र (भाव 9) व सूर्य (भाव 10) धर्म-कर्माधिपति योग बनाते हैं।',
  },
  // Sagittarius (Dhanu)
  8: {
    keyBenefics: ['Sun', 'Mars'],
    headlineEn: 'No single Yogakaraka; Sun (H9) is supreme Bhagya lord alongside Mars (H5).',
    headlineHi: 'कोई एकल योगकारक नहीं; सूर्य (भाव 9) सर्वोच्च भाग्येश व मंगल पंचमेश हैं।',
  },
  // Capricorn (Makara)
  9: {
    keyBenefics: [],
    headlineEn: 'Venus rules H5 & H10 — Kendra-Trikona Raja Yogakaraka.',
    headlineHi: 'शुक्र भाव 5 व 10 के स्वामी — केंद्र-त्रिकोण राज योगकारक।',
  },
  // Aquarius (Kumbha)
  10: {
    keyBenefics: [],
    headlineEn: 'Venus rules H4 & H9 — supreme Kendra-Bhagya Yogakaraka.',
    headlineHi: 'शुक्र भाव 4 व 9 के स्वामी — सर्वोच्च केंद्र-भाग्य योगकारक।',
  },
  // Pisces (Meena)
  11: {
    keyBenefics: ['Mars', 'Moon'],
    headlineEn: 'No single Yogakaraka; Mars (H9) & Moon (H5) confer auspicious Rajayoga.',
    headlineHi: 'कोई एकल योगकारक नहीं; मंगल (भाव 9) व चंद्र (भाव 5) शुभ राजयोग देते हैं।',
  },
};

function getOwnedHousesForAsc(planet: SevenPlanetId, ascSign: number): number[] {
  const owned: number[] = [];
  for (let h = 1; h <= 12; h++) {
    if (RASHIS[(ascSign + h - 1) % 12].lord === planet) owned.push(h);
  }
  return owned;
}

function describeYogakarakaRole(ownedHouses: number[]): { roleEn: string; roleHi: string } {
  const has = (h: number) => ownedHouses.includes(h);
  if (has(9) && has(10)) return { roleEn: 'Dharma-Karmadhipati', roleHi: 'धर्म-कर्माधिपति' };
  if (has(4) && has(9)) return { roleEn: 'Kendra-Bhagya Lord', roleHi: 'केंद्र-भाग्य स्वामी' };
  if (has(5) && has(10)) return { roleEn: 'Trikona-Karma Lord', roleHi: 'त्रिकोण-कर्म स्वामी' };
  if (has(4) && has(5)) return { roleEn: 'Kendra-Trikona Lord', roleHi: 'केंद्र-त्रिकोण स्वामी' };
  if (has(1) && has(10)) return { roleEn: 'Lagna-Karma Lord', roleHi: 'लग्न-कर्म स्वामी' };
  if (has(1) && has(4)) return { roleEn: 'Lagna-Kendra Lord', roleHi: 'लग्न-केंद्र स्वामी' };
  if (has(9)) return { roleEn: 'Bhagya Lord (9th)', roleHi: 'भाग्येश (नवम)' };
  if (has(5)) return { roleEn: 'Putra Lord (5th)', roleHi: 'पंचमेश (पंचम)' };
  if (has(10)) return { roleEn: 'Karma Lord (10th)', roleHi: 'कर्मेश (दशम)' };
  return { roleEn: 'Functional Benefic', roleHi: 'योगदाता शुभ ग्रह' };
}

function buildYogakarakaDetail(
  planet: SevenPlanetId,
  ascSign: number,
  vedicPlanets: PlanetPosition[],
  d9Chart?: DivisionalChart,
  shadbala?: ShadbalaEntry[],
): YogakarakaPlanetDetail | null {
  const pos = vedicPlanets.find((p) => p.id === planet);
  if (!pos) return null;
  const ownedHouses = getOwnedHousesForAsc(planet, ascSign);
  const { roleEn, roleHi } = describeYogakarakaRole(ownedHouses);
  const d9Sign = d9Chart?.planets[planet]?.rashiIndex ?? null;
  const isVargottama = d9Sign !== null && d9Sign === pos.rashiIndex;
  const sb = shadbala?.find((s) => s.planet === planet);
  const isDusthana = pos.houseWholeSign === 6 || pos.houseWholeSign === 8 || pos.houseWholeSign === 12;

  let noteEn: string;
  let noteHi: string;
  if (pos.dignity === 'Debilitated') {
    noteEn = 'Debilitated — inspect Neecha Bhanga for recovery.';
    noteHi = 'नीचस्थ — फल सुधार हेतु नीच भंग देखें।';
  } else if (pos.isCombust) {
    noteEn = 'Combust by Sun — subtle inner delivery; strengthen carefully.';
    noteHi = 'सूर्य से अस्त — सूक्ष्म फल; सावधानी से बल बढ़ाएँ।';
  } else if (pos.dignity === 'Exalted' || pos.dignity === 'Own Sign' || pos.dignity === 'Moolatrikona') {
    noteEn = `Strong in ${pos.dignity} — high Rajayoga potential.`;
    noteHi = `${pos.dignity === 'Exalted' ? 'उच्च' : pos.dignity === 'Moolatrikona' ? 'मूलत्रिकोण' : 'स्वराशि'} में सशक्त — उच्च राजयोग फल।`;
  } else if (isDusthana) {
    noteEn = `In Dusthana (H${pos.houseWholeSign}) — activates through effort & Dasha.`;
    noteHi = `दुस्थान (भाव ${pos.houseWholeSign}) में — प्रयास व दशा में फलदायी।`;
  } else if ([1, 4, 5, 7, 9, 10].includes(pos.houseWholeSign)) {
    noteEn = `Well-placed in H${pos.houseWholeSign} (Kendra/Trikona).`;
    noteHi = `भाव ${pos.houseWholeSign} (केंद्र/त्रिकोण) में शुभ स्थिति।`;
  } else {
    noteEn = `Placed in H${pos.houseWholeSign} — supports growth during its Dasha.`;
    noteHi = `भाव ${pos.houseWholeSign} में — दशा काल में वृद्धिदायक।`;
  }

  return {
    planet,
    ownedHouses,
    roleEn,
    roleHi,
    houseWholeSign: pos.houseWholeSign,
    rashiIndex: pos.rashiIndex,
    degreeInRashi: pos.degreeInRashi,
    dignity: pos.dignity,
    d9RashiIndex: d9Sign,
    isVargottama,
    isRetrograde: pos.isRetrograde,
    isCombust: pos.isCombust,
    shadbalaRatio: sb ? sb.ratio : null,
    isShadbalaStrong: sb ? sb.isStrong : false,
    isDusthana,
    noteEn,
    noteHi,
  };
}

/**
 * Computes authentic Parashari Yogakaraka analysis (BPHS Ch. 34) for any Lagna (0..11).
 * For the 6 Lagnas with a single strict Yogakaraka (Tau/Can/Leo/Lib/Cap/Aqu), populates `primary`.
 * For the other 6 Lagnas, returns `primary: null` and authentic BPHS key Yoga-giving benefics in `keyBenefics`.
 */
export function computeYogakarakaAnalysis(
  ascSign: number,
  vedicPlanets: PlanetPosition[],
  d9Chart?: DivisionalChart,
  shadbala?: ShadbalaEntry[],
): YogakarakaAnalysis {
  const normAsc = ((ascSign % 12) + 12) % 12;
  const guide = LAGNA_BPHS_GUIDE[normAsc];
  const strictPlanet = SEVEN_PLANETS.find((p) => computeFunctionalNature(p, normAsc) === 'Yogakaraka') ?? null;

  const primary = strictPlanet
    ? buildYogakarakaDetail(strictPlanet, normAsc, vedicPlanets, d9Chart, shadbala)
    : null;

  const keyBenefics = primary
    ? []
    : guide.keyBenefics
        .map((p) => buildYogakarakaDetail(p, normAsc, vedicPlanets, d9Chart, shadbala))
        .filter((item): item is YogakarakaPlanetDetail => item !== null);

  return {
    ascSign: normAsc,
    hasSingleYogakaraka: primary !== null,
    primary,
    keyBenefics,
    headlineEn: guide.headlineEn,
    headlineHi: guide.headlineHi,
    sourceRef: 'BPHS Ch. 34 (Yogakaraka Adhyaya)',
  };
}

export function computeFriendships(planets: PlanetPosition[]): FriendshipEntry[] {
  const rashiOf = (p: SevenPlanetId) => planets.find((x) => x.id === p)!.rashiIndex;

  return SEVEN_PLANETS.map((p) => {
    const pSign = rashiOf(p);
    const natural = {} as Record<SevenPlanetId, 'Friend' | 'Neutral' | 'Enemy'>;
    const temporary = {} as Record<SevenPlanetId, 'Friend' | 'Enemy'>;
    const compound = {} as Record<SevenPlanetId, 'Great Friend' | 'Friend' | 'Neutral' | 'Enemy' | 'Great Enemy'>;

    for (const q of SEVEN_PLANETS) {
      if (p === q) {
        natural[q] = 'Friend';
        temporary[q] = 'Friend';
        compound[q] = 'Great Friend';
        continue;
      }
      const nRel = NATURAL_FRIENDS[p].friends.includes(q)
        ? 'Friend'
        : NATURAL_FRIENDS[p].enemies.includes(q)
        ? 'Enemy'
        : 'Neutral';
      natural[q] = nRel;

      // Tatkalika Maitri: planets in 2, 3, 4, 10, 11, 12 houses from planet are temporary friends
      const diff = ((rashiOf(q) - pSign + 12) % 12) + 1;
      const tRel = [2, 3, 4, 10, 11, 12].includes(diff) ? 'Friend' : 'Enemy';
      temporary[q] = tRel;

      // Panchadha Maitri (5-fold)
      const score = (nRel === 'Friend' ? 1 : nRel === 'Enemy' ? -1 : 0) + (tRel === 'Friend' ? 1 : -1);
      compound[q] =
        score === 2
          ? 'Great Friend'
          : score === 1
          ? 'Friend'
          : score === 0
          ? 'Neutral'
          : score === -1
          ? 'Enemy'
          : 'Great Enemy';
    }

    return { planet: p, natural, temporary, compound };
  });
}

function resolveDignity(
  planet: PlanetId,
  rashiIndex: number,
  degInRashi: number,
  friendships: FriendshipEntry[],
): PlanetPosition['dignity'] {
  if (!VEDIC_PLANETS.includes(planet as VedicPlanetId)) return 'Neutral';
  const vp = planet as VedicPlanetId;
  const ex = EXALTATION_DEG[vp];
  if (rashiIndex === ex.sign) return 'Exalted';
  if (rashiIndex === ex.debilSign) return 'Debilitated';

  if (SEVEN_PLANETS.includes(vp as SevenPlanetId)) {
    const mt = MOOLATRIKONA[vp as SevenPlanetId];
    if (rashiIndex === mt.sign && degInRashi >= mt.start && degInRashi <= mt.end) {
      return 'Moolatrikona';
    }
  }
  if (OWN_SIGNS[vp].includes(rashiIndex)) return 'Own Sign';

  if (SEVEN_PLANETS.includes(vp as SevenPlanetId)) {
    const signLord = RASHIS[rashiIndex].lord as SevenPlanetId;
    const f = friendships.find((x) => x.planet === vp);
    if (f) return f.compound[signLord];
  }
  return 'Neutral';
}

export function computeAllPlanets(
  time: Astronomy.AstroTime,
  astro: AstronomicalContext,
  cusps: HouseCusp[],
  nodeMode: 'true' | 'mean',
): { planets: PlanetPosition[]; friendships: FriendshipEntry[] } {
  const ascSign = Math.floor(astro.ascendantSidereal / 30) % 12;

  const raw = ALL_PLANETS.map((id) => {
    const ecl = computeBodyApparentEcliptic(id, time, nodeMode);
    const speed = computeBodySpeed(id, time, nodeMode);
    const sidLon = norm360(ecl.lon - astro.ayanamsaDeg);
    return { id, ecl, speed, sidLon };
  });

  const sunSid = raw.find((r) => r.id === 'Sun')!.sidLon;

  // First pass without dignity to compute friendships
  const prelim: PlanetPosition[] = raw.map(({ id, ecl, speed, sidLon }) => {
    const rashiIndex = Math.floor(sidLon / 30) % 12;
    const degInRashi = sidLon % 30;
    const isRetrograde = id === 'Rahu' || id === 'Ketu' ? true : speed < 0;
    const combust = checkCombustion(id, sidLon, sunSid, isRetrograde);
    const kp = getKPSubChain(sidLon);
    const houseWholeSign = ((rashiIndex - ascSign + 12) % 12) + 1;
    const houseBhava = findBhavaHouse(sidLon, cusps);

    return {
      id,
      tropicalLongitude: ecl.lon,
      siderealLongitude: sidLon,
      latitude: ecl.lat,
      distanceAU: ecl.dist,
      speedDegPerDay: speed,
      isRetrograde,
      isCombust: combust.isCombust,
      combustOrbDeg: combust.orbDeg,
      rashiIndex,
      rashiName: RASHIS[rashiIndex].en,
      degreeInRashi: degInRashi,
      nakshatraIndex: kp.nakshatraIndex,
      nakshatraName: NAKSHATRAS[kp.nakshatraIndex].en,
      nakshatraLord: kp.starLord,
      pada: kp.pada,
      subLord: kp.subLord,
      subSubLord: kp.subSubLord,
      houseWholeSign,
      houseBhava,
      dignity: 'Neutral',
      baladiAvastha: computeBaladiAvastha(rashiIndex, degInRashi),
      jagradadiAvastha: 'Swapna',
      functionalNature: VEDIC_PLANETS.includes(id as VedicPlanetId)
        ? computeFunctionalNature(id as VedicPlanetId, ascSign)
        : 'Neutral',
    };
  });

  const friendships = computeFriendships(prelim);

  // Second pass to assign compound dignity & Jagradadi Avastha
  for (const p of prelim) {
    p.dignity = resolveDignity(p.id, p.rashiIndex, p.degreeInRashi, friendships);
    if (p.dignity === 'Exalted' || p.dignity === 'Moolatrikona' || p.dignity === 'Own Sign') {
      p.jagradadiAvastha = 'Jagrat';
    } else if (p.dignity === 'Great Friend' || p.dignity === 'Friend' || p.dignity === 'Neutral') {
      p.jagradadiAvastha = 'Swapna';
    } else {
      p.jagradadiAvastha = 'Sushupti';
    }
  }

  return { planets: prelim, friendships };
}

/**
 * Computes Parashari (BPHS Ch. 6) Divisional Sign (0..11) for any sidereal longitude (0..360).
 */
export function computeDivisionalSign(siderealLon: number, code: DivisionalCode): number {
  const lon = norm360(siderealLon);
  const sign = Math.floor(lon / 30) % 12;
  const deg = lon % 30;
  const isOdd = sign % 2 === 0; // Aries=0 is odd sign (1st)

  switch (code) {
    case 'D1':
      return sign;
    case 'D2': {
      // Parashara Hora: Odd sign 0-15 Leo(4), 15-30 Cancer(3); Even sign 0-15 Cancer(3), 15-30 Leo(4)
      const firstHalf = deg < 15;
      return isOdd ? (firstHalf ? 4 : 3) : firstHalf ? 3 : 4;
    }
    case 'D3': {
      // Parashara Drekkana: 1st = same, 2nd = 5th (+4), 3rd = 9th (+8)
      const part = Math.floor(deg / 10);
      return (sign + part * 4) % 12;
    }
    case 'D4': {
      // Chaturthamsha: 1st = same, 2nd = 4th (+3), 3rd = 7th (+6), 4th = 10th (+9)
      const part = Math.floor(deg / 7.5);
      return (sign + part * 3) % 12;
    }
    case 'D7': {
      // Saptamsha: Odd starts from same sign; Even starts from 7th sign
      const part = Math.floor(deg / (30 / 7));
      return ((isOdd ? sign : sign + 6) + part) % 12;
    }
    case 'D9': {
      // Navamsha: continuous 3°20' from Aries (equivalent to Fire->Ar, Earth->Cp, Air->Li, Water->Cn)
      return Math.floor(lon / (30 / 9)) % 12;
    }
    case 'D10': {
      // Dashamsha: Odd starts from same sign; Even starts from 9th (+8)
      const part = Math.floor(deg / 3);
      return ((isOdd ? sign : sign + 8) + part) % 12;
    }
    case 'D12': {
      // Dwadashamsha: starts from same sign
      const part = Math.floor(deg / 2.5);
      return (sign + part) % 12;
    }
    case 'D16': {
      // Shodashamsha: Movable->Aries(0), Fixed->Leo(4), Dual->Sagittarius(8)
      const part = Math.floor(deg / (30 / 16));
      const start = (sign % 3) * 4;
      return (start + part) % 12;
    }
    case 'D20': {
      // Vimshamsha: Movable->Aries(0), Fixed->Sagittarius(8), Dual->Leo(4)
      const part = Math.floor(deg / 1.5);
      const starts = [0, 8, 4];
      return (starts[sign % 3] + part) % 12;
    }
    case 'D24': {
      // Chaturvimshamsha (Siddhamsha): Odd->Leo(4), Even->Cancer(3)
      const part = Math.floor(deg / 1.25);
      return ((isOdd ? 4 : 3) + part) % 12;
    }
    case 'D27': {
      // Saptavimshamsha (Bhamsha): Fire->Aries(0), Earth->Cancer(3), Air->Libra(6), Water->Capricorn(9)
      const part = Math.floor(deg / (30 / 27));
      const start = (sign % 4) * 3;
      return (start + part) % 12;
    }
    case 'D30': {
      // Trimshamsha (BPHS uneven segments):
      // Odd: 0-5 Ma(0), 5-10 Sa(10), 10-18 Ju(8), 18-25 Me(2), 25-30 Ve(6)
      // Even: 0-5 Ve(1), 5-12 Me(5), 12-20 Ju(11), 20-25 Sa(9), 25-30 Ma(7)
      if (isOdd) {
        if (deg < 5) return 0;
        if (deg < 10) return 10;
        if (deg < 18) return 8;
        if (deg < 25) return 2;
        return 6;
      } else {
        if (deg < 5) return 1;
        if (deg < 12) return 5;
        if (deg < 20) return 11;
        if (deg < 25) return 9;
        return 7;
      }
    }
    case 'D40': {
      // Khavedamsha: Odd->Aries(0), Even->Libra(6)
      const part = Math.floor(deg / 0.75);
      return ((isOdd ? 0 : 6) + part) % 12;
    }
    case 'D45': {
      // Akshavedamsha: Movable->Aries(0), Fixed->Leo(4), Dual->Sagittarius(8)
      const part = Math.floor(deg / (30 / 45));
      const start = (sign % 3) * 4;
      return (start + part) % 12;
    }
    case 'D60': {
      // Shashtiamsha: starts from same sign
      const part = Math.floor(deg / 0.5);
      return (sign + part) % 12;
    }
  }
}

export function computeAllDivisionals(
  ascSidereal: number,
  vedicPlanets: PlanetPosition[],
): Record<DivisionalCode, DivisionalChart> {
  const codes = Object.keys(DIVISIONAL_META) as DivisionalCode[];
  const result = {} as Record<DivisionalCode, DivisionalChart>;

  for (const code of codes) {
    const ascSign = computeDivisionalSign(ascSidereal, code);
    const pMap = {} as DivisionalChart['planets'];
    for (const p of vedicPlanets) {
      const id = p.id as VedicPlanetId;
      const rSign = computeDivisionalSign(p.siderealLongitude, code);
      pMap[id] = {
        rashiIndex: rSign,
        degree: p.degreeInRashi,
        house: ((rSign - ascSign + 12) % 12) + 1,
        isRetrograde: p.isRetrograde,
      };
    }
    result[code] = {
      code,
      name: DIVISIONAL_META[code].name,
      hindiName: DIVISIONAL_META[code].hi,
      purpose: DIVISIONAL_META[code].purpose,
      ascendantSign: ascSign,
      planets: pMap,
    };
  }
  return result;
}

/**
 * Parashari Graha Drishti (Planetary Aspects) with special full aspects.
 */
export function computePlanetaryAspects(vedicPlanets: PlanetPosition[]): PlanetaryAspect[] {
  const aspects: PlanetaryAspect[] = [];
  const getSpecialHouses = (id: VedicPlanetId): number[] => {
    if (id === 'Mars') return [4, 7, 8];
    if (id === 'Jupiter') return [5, 7, 9];
    if (id === 'Saturn') return [3, 7, 10];
    if (id === 'Rahu' || id === 'Ketu') return [5, 7, 9];
    return [7];
  };

  for (const from of vedicPlanets) {
    const fid = from.id as VedicPlanetId;
    const special = getSpecialHouses(fid);
    for (const to of vedicPlanets) {
      if (from.id === to.id) continue;
      const diff = ((to.rashiIndex - from.rashiIndex + 12) % 12) + 1;
      if (special.includes(diff)) {
        aspects.push({
          from: fid,
          to: to.id as VedicPlanetId,
          houseDiff: diff,
          strength: 100,
          type: diff === 7 ? 'Full' : 'Special',
        });
      } else if (diff === 4 || diff === 8) {
        aspects.push({ from: fid, to: to.id as VedicPlanetId, houseDiff: diff, strength: 75, type: 'Three-Quarter' });
      } else if (diff === 5 || diff === 9) {
        aspects.push({ from: fid, to: to.id as VedicPlanetId, houseDiff: diff, strength: 50, type: 'Half' });
      } else if (diff === 3 || diff === 10) {
        aspects.push({ from: fid, to: to.id as VedicPlanetId, houseDiff: diff, strength: 25, type: 'Quarter' });
      }
    }
  }
  return aspects;
}

/**
 * Computes Ashtakavarga (BPHS Ch. 66-72) — Bhinnashtakavarga, Sarvashtakavarga,
 * Trikona Shodhana, and Ekadhipatya Shodhana.
 */
export function computeAshtakavarga(
  ascSidereal: number,
  vedicPlanets: PlanetPosition[],
): AshtakavargaResult {
  const ascSign = Math.floor(ascSidereal / 30) % 12;
  const posMap: Record<SevenPlanetId | 'Asc', number> = {
    Asc: ascSign,
    Sun: 0, Moon: 0, Mars: 0, Mercury: 0, Jupiter: 0, Venus: 0, Saturn: 0,
  };
  for (const p of SEVEN_PLANETS) {
    posMap[p] = vedicPlanets.find((x) => x.id === p)!.rashiIndex;
  }

  const bav = {} as Record<SevenPlanetId, number[]>;
  const sav = new Array(12).fill(0);
  const trikona = {} as Record<SevenPlanetId, number[]>;
  const ekadhipatya = {} as Record<SevenPlanetId, number[]>;

  for (const target of SEVEN_PLANETS) {
    const bins = new Array(12).fill(0);
    const rules = ASHTAKAVARGA_RULES[target];
    for (const contrib of [...SEVEN_PLANETS, 'Asc'] as Array<SevenPlanetId | 'Asc'>) {
      const baseSign = posMap[contrib];
      for (const hOffset of rules[contrib]) {
        const s = (baseSign + hOffset - 1) % 12;
        bins[s] += 1;
      }
    }
    bav[target] = bins;
    for (let s = 0; s < 12; s++) sav[s] += bins[s];

    // Trikona Shodhana (Fire 0,4,8; Earth 1,5,9; Air 2,6,10; Water 3,7,11)
    const tri = [...bins];
    for (let group = 0; group < 4; group++) {
      const idxs = [group, group + 4, group + 8];
      const minVal = Math.min(tri[idxs[0]], tri[idxs[1]], tri[idxs[2]]);
      for (const idx of idxs) tri[idx] -= minVal;
    }
    trikona[target] = tri;

    // Ekadhipatya Shodhana (paired dual-lord signs: Mars 0/7, Venus 1/6, Mercury 2/5, Jupiter 8/11, Saturn 9/10)
    const eka = [...tri];
    const occupiedSigns = new Set(SEVEN_PLANETS.map((p) => posMap[p]));
    const dualPairs: Array<[number, number]> = [[0, 7], [1, 6], [2, 5], [8, 11], [9, 10]];
    for (const [a, b] of dualPairs) {
      const occA = occupiedSigns.has(a);
      const occB = occupiedSigns.has(b);
      if (occA && occB) continue;
      if (!occA && !occB) {
        if (eka[a] === eka[b]) {
          eka[a] = 0;
          eka[b] = 0;
        } else {
          const smaller = Math.min(eka[a], eka[b]);
          eka[a] = smaller;
          eka[b] = smaller;
        }
      } else {
        const occ = occA ? a : b;
        const unocc = occA ? b : a;
        if (eka[unocc] < eka[occ]) {
          eka[unocc] = 0;
        } else if (eka[unocc] >= eka[occ]) {
          eka[unocc] = eka[occ];
        }
      }
    }
    ekadhipatya[target] = eka;
  }

  return {
    bhinnashtakavarga: bav,
    sarvashtakavarga: sav,
    savTotal: sav.reduce((a, b) => a + b, 0),
    trikonaShodhana: trikona,
    ekadhipatyaShodhana: ekadhipatya,
  };
}

/**
 * Parashari Shadbala (BPHS Ch. 27) — Full 6-fold planetary strength in Virupas (Shashtiamsas) & Rupas.
 */
export function computeShadbala(
  astro: AstronomicalContext,
  vedicPlanets: PlanetPosition[],
  divisionals: Record<DivisionalCode, DivisionalChart>,
  cusps: HouseCusp[],
): ShadbalaEntry[] {
  const REQUIRED_RUPAS: Record<SevenPlanetId, number> = {
    Sun: 6.5, Moon: 6.0, Mars: 5.0, Mercury: 7.0, Jupiter: 6.5, Venus: 5.5, Saturn: 5.0,
  };
  const NAISARGIKA: Record<SevenPlanetId, number> = {
    Sun: 60.0, Moon: 51.43, Venus: 42.86, Jupiter: 34.29, Mercury: 25.71, Mars: 17.14, Saturn: 8.57,
  };
  // Dig Bala zero-strength cusps (opposite to maximum Dig Bala house: Su/Ma=10th->4th, Ju/Me=1st->7th, Mo/Ve=4th->10th, Sa=7th->1st)
  const DIG_ZERO_HOUSE: Record<SevenPlanetId, number> = {
    Sun: 4, Mars: 4, Jupiter: 7, Mercury: 7, Moon: 10, Venus: 10, Saturn: 1,
  };

  const sunLon = vedicPlanets.find((p) => p.id === 'Sun')!.siderealLongitude;
  const moonLon = vedicPlanets.find((p) => p.id === 'Moon')!.siderealLongitude;

  // Paksha Bala (Moon-Sun angular separation)
  let sunMoonDiff = norm360(moonLon - sunLon);
  if (sunMoonDiff > 180) sunMoonDiff = 360 - sunMoonDiff;
  const beneficPaksha = (sunMoonDiff / 180) * 60;
  const maleficPaksha = 60 - beneficPaksha;

  // Nathonnata Bala (local time relative to noon/midnight)
  const lmtParts = astro.lmtTimeStr.split(':').map(Number);
  const lmtHours = lmtParts[0] + lmtParts[1] / 60 + lmtParts[2] / 3600;
  const distMidnight = Math.min(lmtHours, 24 - lmtHours); // 0 at midnight, 12 at noon
  const dayStrength = (distMidnight / 12) * 60;
  const nightStrength = 60 - dayStrength;

  // Vara lord
  const weekday = astro.utcDate.getUTCDay();
  const varaLords: SevenPlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const varaLord = varaLords[weekday];

  const vargaCodes: DivisionalCode[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'];

  const rawEntries = SEVEN_PLANETS.map((id) => {
    const p = vedicPlanets.find((x) => x.id === id)!;

    // 1. Sthana Bala = Uchcha + Saptavargaja + Ojayugma + Kendradi + Drekkana
    const debilDeg = EXALTATION_DEG[id].debilDeg;
    let arcFromDebil = Math.abs(p.siderealLongitude - debilDeg);
    if (arcFromDebil > 180) arcFromDebil = 360 - arcFromDebil;
    const uchchaBala = arcFromDebil / 3; // max 60

    let saptavargaja = 0;
    for (const vc of vargaCodes) {
      const s = divisionals[vc].planets[id].rashiIndex;
      if (OWN_SIGNS[id].includes(s)) saptavargaja += 30;
      else if (NATURAL_FRIENDS[id].friends.includes(RASHIS[s].lord as SevenPlanetId)) saptavargaja += 20;
      else if (NATURAL_FRIENDS[id].enemies.includes(RASHIS[s].lord as SevenPlanetId)) saptavargaja += 7.5;
      else saptavargaja += 15;
    }

    const rashiEven = !RASHIS[p.rashiIndex].odd;
    const navEven = !RASHIS[divisionals.D9.planets[id].rashiIndex].odd;
    const prefersEven = id === 'Moon' || id === 'Venus';
    const ojayugma = (rashiEven === prefersEven ? 15 : 0) + (navEven === prefersEven ? 15 : 0);

    const h = p.houseWholeSign;
    const kendradi = [1, 4, 7, 10].includes(h) ? 60 : [2, 5, 8, 11].includes(h) ? 30 : 15;
    const decanate = Math.floor(p.degreeInRashi / 10);
    const drekkanaBala =
      (['Sun', 'Mars', 'Jupiter'].includes(id) && decanate === 0) ||
      (['Saturn', 'Mercury'].includes(id) && decanate === 1) ||
      (['Moon', 'Venus'].includes(id) && decanate === 2)
        ? 15
        : 0;
    const sthanaBala = uchchaBala + saptavargaja + ojayugma + kendradi + drekkanaBala;

    // 2. Dig Bala
    const zeroCusp = cusps[DIG_ZERO_HOUSE[id] - 1].siderealCusp;
    let digArc = Math.abs(p.siderealLongitude - zeroCusp);
    if (digArc > 180) digArc = 360 - digArc;
    const digBala = digArc / 3; // max 60

    // 3. Kala Bala = Nathonnata + Paksha + Vara + Ayana
    const nathonnata =
      id === 'Mercury'
        ? 60
        : ['Sun', 'Jupiter', 'Venus'].includes(id)
        ? dayStrength
        : nightStrength;
    const isNatBenefic = ['Jupiter', 'Venus', 'Mercury'].includes(id) || (id === 'Moon' && sunMoonDiff > 72);
    const pakshaBala = isNatBenefic ? beneficPaksha : maleficPaksha;
    const varaBala = id === varaLord ? 45 : 0;
    // Ayana Bala from tropical declination approximation
    const kranti = Math.asin(Math.sin(p.tropicalLongitude * Math.PI / 180) * Math.sin(astro.obliquityTrueDeg * Math.PI / 180)) * 180 / Math.PI;
    const ayanaSign = ['Sun', 'Mars', 'Jupiter', 'Venus'].includes(id) ? 1 : id === 'Mercury' ? Math.sign(kranti) || 1 : -1;
    const ayanaBala = Math.max(0, Math.min(60, ((23.44 + ayanaSign * kranti) / 46.88) * 60));
    const kalaBala = nathonnata + pakshaBala + varaBala + ayanaBala;

    // 4. Cheshta Bala (Motional strength; Sun uses Ayana, Moon uses Paksha, others retrograde/speed ratio)
    let cheshtaBala = 30;
    if (id === 'Sun') cheshtaBala = ayanaBala;
    else if (id === 'Moon') cheshtaBala = pakshaBala;
    else if (p.isRetrograde) cheshtaBala = 60;
    else {
      const meanSpeeds: Record<string, number> = { Mars: 0.524, Mercury: 1.2, Jupiter: 0.083, Venus: 1.0, Saturn: 0.033 };
      const ratio = Math.abs(p.speedDegPerDay) / (meanSpeeds[id] || 0.5);
      cheshtaBala = Math.max(7.5, Math.min(55, 45 - ratio * 15));
    }

    // 5. Naisargika Bala
    const naisargikaBala = NAISARGIKA[id];

    // 6. Drik Bala (net aspectual strength from benefics minus malefics)
    let drikBala = 0;
    for (const other of SEVEN_PLANETS) {
      if (other === id) continue;
      const o = vedicPlanets.find((x) => x.id === other)!;
      const sep = norm360(p.siderealLongitude - o.siderealLongitude);
      let drishti = 0;
      if (sep >= 150 && sep <= 210) drishti = 60 - Math.abs(sep - 180) * 2;
      else if (other === 'Jupiter' && ((sep >= 105 && sep <= 135) || (sep >= 225 && sep <= 255))) drishti = 45;
      else if (other === 'Mars' && ((sep >= 75 && sep <= 105) || (sep >= 195 && sep <= 225))) drishti = 45;
      else if (other === 'Saturn' && ((sep >= 45 && sep <= 75) || (sep >= 255 && sep <= 285))) drishti = 45;
      const oBenefic = ['Jupiter', 'Venus', 'Mercury'].includes(other) || (other === 'Moon' && sunMoonDiff > 72);
      drikBala += (oBenefic ? 1 : -1) * (drishti / 4);
    }

    const totalShashtiamsas = sthanaBala + digBala + kalaBala + cheshtaBala + naisargikaBala + drikBala;
    const totalRupas = totalShashtiamsas / 60;
    const requiredRupas = REQUIRED_RUPAS[id];

    return {
      planet: id,
      sthanaBala: Number(sthanaBala.toFixed(2)),
      digBala: Number(digBala.toFixed(2)),
      kalaBala: Number(kalaBala.toFixed(2)),
      cheshtaBala: Number(cheshtaBala.toFixed(2)),
      naisargikaBala: Number(naisargikaBala.toFixed(2)),
      drikBala: Number(drikBala.toFixed(2)),
      totalShashtiamsas: Number(totalShashtiamsas.toFixed(2)),
      totalRupas: Number(totalRupas.toFixed(2)),
      requiredRupas,
      ratio: Number((totalRupas / requiredRupas).toFixed(2)),
      isStrong: totalRupas >= requiredRupas,
      rank: 1,
    };
  });

  const sorted = [...rawEntries].sort((a, b) => b.ratio - a.ratio);
  sorted.forEach((item, idx) => {
    const orig = rawEntries.find((x) => x.planet === item.planet)!;
    orig.rank = idx + 1;
  });

  return rawEntries;
}

export function computeBhavabala(
  cusps: HouseCusp[],
  shadbala: ShadbalaEntry[],
  vedicPlanets: PlanetPosition[],
): BhavabalaEntry[] {
  const entries = cusps.map((c) => {
    const sign = RASHIS[c.rashiIndex];
    const lord = sign.lord as SevenPlanetId;
    const lordShad = shadbala.find((s) => s.planet === lord)!.totalShashtiamsas;

    // Bhava Digbala by sign type (Nara=1st, Jalachara=4th, Chatushpada=10th, Keeta=7th)
    const nara = [2, 5, 6, 10]; // Ge, Vi, Li, Aq
    const jalachara = [3, 11]; // Cn, Pi
    const keeta = [7]; // Sc
    let bestHouse = 10;
    if (nara.includes(c.rashiIndex)) bestHouse = 1;
    else if (jalachara.includes(c.rashiIndex)) bestHouse = 4;
    else if (keeta.includes(c.rashiIndex)) bestHouse = 7;

    const hDist = Math.min(Math.abs(c.house - bestHouse), 12 - Math.abs(c.house - bestHouse));
    const bhavaDigBala = ((6 - hDist) / 6) * 60;

    // Bhava Drishti Bala
    let drishti = 0;
    for (const p of SEVEN_PLANETS) {
      const pl = vedicPlanets.find((x) => x.id === p)!;
      const diff = ((c.rashiIndex - pl.rashiIndex + 12) % 12) + 1;
      const aspects =
        diff === 7 ||
        (p === 'Jupiter' && (diff === 5 || diff === 9)) ||
        (p === 'Mars' && (diff === 4 || diff === 8)) ||
        (p === 'Saturn' && (diff === 3 || diff === 10));
      if (aspects) {
        const isBen = ['Jupiter', 'Venus', 'Mercury', 'Moon'].includes(p);
        drishti += isBen ? 15 : -10;
      }
    }

    const totalVirupas = lordShad + bhavaDigBala + drishti;
    return {
      house: c.house,
      sign: sign.en,
      lord,
      bhavadhipatiBala: Number(lordShad.toFixed(2)),
      bhavaDigBala: Number(bhavaDigBala.toFixed(2)),
      bhavaDrishtiBala: Number(drishti.toFixed(2)),
      totalVirupas: Number(totalVirupas.toFixed(2)),
      totalRupas: Number((totalVirupas / 60).toFixed(2)),
      rank: 1,
    };
  });

  const sorted = [...entries].sort((a, b) => b.totalVirupas - a.totalVirupas);
  sorted.forEach((item, idx) => {
    entries.find((e) => e.house === item.house)!.rank = idx + 1;
  });
  return entries;
}

export interface DoshaEvaluationOptions {
  mangalSchool?: MangalDoshaSchool;
  ayanamsa?: AyanamsaId;
  transitDate?: Date;
}

const KAAL_SARP_TYPES: Array<{ name: string; hi: string; axis: string; axisHi: string; focus: string; focusHi: string }> = [
  { name: 'Anant Kaal Sarp', hi: 'अनंत कालसर्प', axis: '1st–7th', axisHi: 'प्रथम–सप्तम', focus: 'Self-identity, vitality, and partnership equilibrium', focusHi: 'व्यक्तित्व, स्वास्थ्य एवं दांपत्य संतुलन' },
  { name: 'Kulik Kaal Sarp', hi: 'कुलिक कालसर्प', axis: '2nd–8th', axisHi: 'द्वितीय–अष्टम', focus: 'Family wealth, speech discipline, and sudden transformations', focusHi: 'कौटुंबिक धन, वाणी संयम एवं आकस्मिक परिवर्तन' },
  { name: 'Vasuki Kaal Sarp', hi: 'वासुकि कालसर्प', axis: '3rd–9th', axisHi: 'तृतीय–नवम', focus: 'Courage, sibling dynamics, enterprise, and fortune', focusHi: 'पराक्रम, भ्रातृ संबंध, उद्यम एवं भाग्य' },
  { name: 'Shankhpal Kaal Sarp', hi: 'शंखपाल कालसर्प', axis: '4th–10th', axisHi: 'चतुर्थ–दशम', focus: 'Domestic peace, real assets, and career foundation', focusHi: 'गृह सुख, अचल संपत्ति एवं कर्मक्षेत्र आधार' },
  { name: 'Padma Kaal Sarp', hi: 'पद्म कालसर्प', axis: '5th–11th', axisHi: 'पंचम–एकादश', focus: 'Education, progeny, speculation, and long-term gains', focusHi: 'शिक्षा, संतान, निवेश एवं दीर्घकालिक लाभ' },
  { name: 'Mahapadma Kaal Sarp', hi: 'महापद्म कालसर्प', axis: '6th–12th', axisHi: 'षष्ठ–द्वादश', focus: 'Debt/health resilience, service, and foreign settlement', focusHi: 'रोग-ऋण नियंत्रण, सेवा एवं विदेश योग' },
  { name: 'Takshak Kaal Sarp', hi: 'तक्षक कालसर्प', axis: '7th–1st', axisHi: 'सप्तम–प्रथम', focus: 'Marriage, business alliances, and public dealings', focusHi: 'विवाह, साझेदारी एवं जनसंपर्क' },
  { name: 'Karkotak Kaal Sarp', hi: 'कर्कोटक कालसर्प', axis: '8th–2nd', axisHi: 'अष्टम–द्वितीय', focus: 'Research, inheritance, longevity, and financial caution', focusHi: 'शोध, पैतृक संपत्ति, आयु एवं वित्तीय सतर्कता' },
  { name: 'Shankhchud Kaal Sarp', hi: 'शंखचूड़ कालसर्प', axis: '9th–3rd', axisHi: 'नवम–तृतीय', focus: 'Dharma, mentors, higher studies, and paternal lineage', focusHi: 'धर्म, गुरुजन, उच्च शिक्षा एवं पितृपक्ष' },
  { name: 'Ghatak Kaal Sarp', hi: 'घातक कालसर्प', axis: '10th–4th', axisHi: 'दशम–चतुर्थ', focus: 'Professional authority, reputation, and public office', focusHi: 'कार्यक्षेत्र प्रतिष्ठा, अधिकार एवं गृह संतुलन' },
  { name: 'Vishdhar Kaal Sarp', hi: 'विषधर कालसर्प', axis: '11th–5th', axisHi: 'एकादश–पंचम', focus: 'Social networks, income streams, and creative ambitions', focusHi: 'सामाजिक संपर्क, आय स्रोत एवं रचनात्मक आकांक्षाएँ' },
  { name: 'Sheshnag Kaal Sarp', hi: 'शेषनाग कालसर्प', axis: '12th–6th', axisHi: 'द्वादश–षष्ठ', focus: 'Spiritual liberation, foreign work, and expenditure control', focusHi: 'आध्यात्मिक उन्नति, विदेश कार्य एवं व्यय नियंत्रण' },
];

const GANDMOOL_SPECS: Record<
  number,
  {
    ruler: 'Ketu' | 'Mercury';
    peakPada: number;
    padaNotes: Record<number, string>;
    padaNotesHi: Record<number, string>;
  }
> = {
  0: {
    ruler: 'Ketu',
    peakPada: 1,
    padaNotes: {
      1: 'Pada 1 (0°00′–3°20′ Aries) carries peak Ashwini Gandanta sensitivity.',
      2: 'Pada 2 is generally supportive of stability and comfort.',
      3: 'Pada 3 favors travel, enterprise, and adaptability.',
      4: 'Pada 4 supports public stature and balanced vitality.',
    },
    padaNotesHi: {
      1: 'प्रथम चरण (0°00′–3°20′ मेष) में अश्विनी गंडांत संवेदनशीलता सर्वाधिक होती है।',
      2: 'द्वितीय चरण सामान्यतः स्थिरता और सुख का सहायक होता है।',
      3: 'तृतीय चरण यात्रा, उद्यम और अनुकूलनशीलता के लिए शुभ होता है।',
      4: 'चतुर्थ चरण प्रतिष्ठा और संतुलित ऊर्जा को बढ़ावा देता है।',
    },
  },
  8: {
    ruler: 'Mercury',
    peakPada: 4,
    padaNotes: {
      1: 'Pada 1 is classically benign when Moon is well placed.',
      2: 'Pada 2 advises measured financial and emotional discipline.',
      3: 'Pada 3 highlights maternal-side sensitivity.',
      4: 'Pada 4 (26°40′–30°00′ Cancer) lies in the Water–Fire Gandanta junction.',
    },
    padaNotesHi: {
      1: 'प्रथम चरण शुभ चंद्रमा के साथ सामान्यतः सौम्य फल देता है।',
      2: 'द्वितीय चरण वित्तीय एवं भावनात्मक अनुशासन का संकेत देता है।',
      3: 'तृतीय चरण मातृपक्ष के प्रति विशेष सावधानी दर्शाता है।',
      4: 'चतुर्थ चरण (26°40′–30°00′ कर्क) जल–अग्नि गंडांत संधि पर स्थित है।',
    },
  },
  9: {
    ruler: 'Ketu',
    peakPada: 1,
    padaNotes: {
      1: 'Pada 1 (0°00′–3°20′ Leo) sits directly at the Cancer–Leo Gandanta junction.',
      2: 'Pada 2 highlights paternal-side sensitivity.',
      3: 'Pada 3 is classically favorable for authority and comfort.',
      4: 'Pada 4 supports education and steady prosperity.',
    },
    padaNotesHi: {
      1: 'प्रथम चरण (0°00′–3°20′ सिंह) सीधे कर्क–सिंह गंडांत संधि पर स्थित है।',
      2: 'द्वितीय चरण पितृपक्ष के प्रति संवेदनशीलता दर्शाता है।',
      3: 'तृतीय चरण अधिकार और सुख के लिए शास्त्रीय रूप से शुभ है।',
      4: 'चतुर्थ चरण शिक्षा और स्थिर समृद्धि का सहायक है।',
    },
  },
  17: {
    ruler: 'Mercury',
    peakPada: 4,
    padaNotes: {
      1: 'Pada 1 highlights elder-sibling dynamics.',
      2: 'Pada 2 highlights younger-sibling dynamics.',
      3: 'Pada 3 highlights domestic/maternal care.',
      4: 'Pada 4 (26°40′–30°00′ Scorpio) sits in the Scorpio–Sagittarius Gandanta zone.',
    },
    padaNotesHi: {
      1: 'प्रथम चरण ज्येष्ठ भ्राता-भगिनी से जुड़े पक्ष को दर्शाता है।',
      2: 'द्वितीय चरण कनिष्ठ सहोदरों से जुड़े पक्ष को दर्शाता है।',
      3: 'तृतीय चरण मातृ एवं पारिवारिक देखभाल पर बल देता है।',
      4: 'चतुर्थ चरण (26°40′–30°00′ वृश्चिक) वृश्चिक–धनु गंडांत क्षेत्र में स्थित है।',
    },
  },
  18: {
    ruler: 'Ketu',
    peakPada: 1,
    padaNotes: {
      1: 'Pada 1 (0°00′–3°20′ Sagittarius) carries peak Moola Gandanta sensitivity.',
      2: 'Pada 2 highlights maternal-side care and adaptability.',
      3: 'Pada 3 advises prudent stewardship of family resources.',
      4: 'Pada 4 is classically mild and supportive of resilience.',
    },
    padaNotesHi: {
      1: 'प्रथम चरण (0°00′–3°20′ धनु) में मूल गंडांत की तीव्र संवेदनशीलता रहती है।',
      2: 'द्वितीय चरण मातृपक्ष की देखभाल व अनुकूलनशीलता दर्शाता है।',
      3: 'तृतीय चरण पारिवारिक संसाधनों के संयमित प्रबंधन का सुझाव देता है।',
      4: 'चतुर्थ चरण सामान्यतः सौम्य और धैर्यवर्धक होता है।',
    },
  },
  26: {
    ruler: 'Mercury',
    peakPada: 4,
    padaNotes: {
      1: 'Pada 1 is classically auspicious for honors and leadership.',
      2: 'Pada 2 favors stability and institutional support.',
      3: 'Pada 3 supports material abundance and harmony.',
      4: 'Pada 4 (26°40′–30°00′ Pisces) sits at the Pisces–Aries Gandanta junction.',
    },
    padaNotesHi: {
      1: 'प्रथम चरण सम्मान एवं नेतृत्व के लिए शास्त्रीय रूप से शुभ है।',
      2: 'द्वितीय चरण स्थिरता और संस्थागत सहयोग प्रदान करता है।',
      3: 'तृतीय चरण भौतिक समृद्धि एवं सामंजस्य को बढ़ाता है।',
      4: 'चतुर्थ चरण (26°40′–30°00′ मीन) मीन–मेष गंडांत संधि पर स्थित है।',
    },
  },
};

const DIGNITY_HI: Record<PlanetPosition['dignity'], string> = {
  Exalted: 'उच्च',
  Moolatrikona: 'मूलत्रिकोण',
  'Own Sign': 'स्वराशि',
  'Great Friend': 'अधिमित्र',
  Friend: 'मित्र',
  Neutral: 'सम',
  Enemy: 'शत्रु',
  'Great Enemy': 'अधिशत्रु',
  Debilitated: 'नीच',
};

function angularDistanceDeg(lonA: number, lonB: number): number {
  const diff = norm360(lonA - lonB);
  return diff > 180 ? 360 - diff : diff;
}

/**
 * Deterministic Classical Yogas & Calibrated Doshas Analyzer (BPHS, Phaladeepika, Muhurta Chintamani).
 */
export function computeYogasAndDoshas(
  ascSidereal: number,
  vedicPlanets: PlanetPosition[],
  options: DoshaEvaluationOptions = {},
): YogaDoshaItem[] {
  const mangalSchool: MangalDoshaSchool = options.mangalSchool ?? 'north';
  const ayanamsa: AyanamsaId = options.ayanamsa ?? 'lahiri';
  const transitDate = options.transitDate ?? new Date();
  const ascSign = Math.floor(ascSidereal / 30) % 12;
  const getP = (id: VedicPlanetId) => vedicPlanets.find((p) => p.id === id)!;
  const lordOfHouse = (h: number) => RASHIS[(ascSign + h - 1) % 12].lord;
  const isKendra = (h: number) => [1, 4, 7, 10].includes(h);
  const houseFrom = (fromSign: number, toSign: number) => ((toSign - fromSign + 12) % 12) + 1;
  const pHi = (id: PlanetId) => PLANET_META[id].hi;
  const rHi = (idx: number) => RASHIS[idx].hi;
  const dHi = (d: PlanetPosition['dignity']) => DIGNITY_HI[d];

  const sun = getP('Sun');
  const moon = getP('Moon');
  const mars = getP('Mars');
  const mercury = getP('Mercury');
  const jupiter = getP('Jupiter');
  const venus = getP('Venus');
  const saturn = getP('Saturn');
  const rahu = getP('Rahu');
  const ketu = getP('Ketu');

  const items: YogaDoshaItem[] = [];

  // 1. Gaja Kesari Yoga
  const jupFromMoon = ((jupiter.rashiIndex - moon.rashiIndex + 12) % 12) + 1;
  const gajaPresent = isKendra(jupFromMoon) && !jupiter.isCombust;
  items.push({
    id: 'YOGA-GK-01',
    name: 'Gaja Kesari Yoga',
    nameHi: 'गजकेसरी योग',
    category: 'Lunar/Solar',
    present: gajaPresent,
    strength: gajaPresent ? (jupiter.dignity === 'Exalted' || jupiter.dignity === 'Own Sign' ? 'High' : 'Moderate') : 'Low',
    sourceRef: 'BPHS Ch. 41; Phaladeepika Ch. 6.4',
    conditionsMet: gajaPresent
      ? `Jupiter sits in house ${jupFromMoon} (Kendra) from Moon without combustion.`
      : `Jupiter is in house ${jupFromMoon} from Moon (requires 1, 4, 7, or 10).`,
    conditionsMetHi: gajaPresent
      ? `बृहस्पति चंद्रमा से ${jupFromMoon}वें भाव (केंद्र) में अस्त हुए बिना स्थित हैं।`
      : `बृहस्पति चंद्रमा से ${jupFromMoon}वें भाव में हैं (1, 4, 7 या 10 आवश्यक)।`,
    interpretation:
      'Classical texts associate Gaja Kesari Yoga with moral stature, wise counsel, lasting reputation, and resilience through institutional or intellectual authority.',
    interpretationHi:
      'शास्त्रीय ग्रंथ गजकेसरी योग को नैतिक प्रतिष्ठा, विवेकपूर्ण मार्गदर्शन, स्थायी यश तथा बौद्धिक व संस्थागत नेतृत्व से जोड़ते हैं।',
  });

  // 2. Budhaditya Yoga
  const budhaPresent = sun.rashiIndex === mercury.rashiIndex;
  items.push({
    id: 'YOGA-BA-02',
    name: 'Budhaditya Yoga',
    nameHi: 'बुधादित्य योग',
    category: 'Lunar/Solar',
    present: budhaPresent,
    strength: budhaPresent ? (mercury.isCombust ? 'Moderate' : 'High') : 'Low',
    sourceRef: 'Phaladeepika Ch. 6.25',
    conditionsMet: budhaPresent
      ? `Sun and Mercury conjoin in ${sun.rashiName} (House ${sun.houseWholeSign})${mercury.isCombust ? ' — Mercury is combust, moderating full expression' : ''}.`
      : 'Sun and Mercury occupy different Rashis.',
    conditionsMetHi: budhaPresent
      ? `सूर्य और बुध ${rHi(sun.rashiIndex)} राशि (भाव ${sun.houseWholeSign}) में युति में हैं${mercury.isCombust ? ' — बुध अस्त होने से पूर्ण प्रभाव कुछ मध्यम है' : ''}।`
      : 'सूर्य और बुध भिन्न राशियों में स्थित हैं।',
    interpretation:
      'Indicates analytical sharpness, articulate communication, administrative skill, and aptitude for learning or commercial acumen.',
    interpretationHi:
      'यह योग तीव्र विश्लेषणात्मक बुद्धि, प्रभावशाली वाणी, प्रशासनिक दक्षता तथा अध्ययन व व्यापार कौशल का संकेत देता है।',
  });

  // 3. Panch Mahapurusha Yogas
  const pmpSpecs: Array<{ id: string; name: string; nameHi: string; planet: PlanetPosition; desc: string; descHi: string }> = [
    {
      id: 'YOGA-PMP-RUCHAKA',
      name: 'Ruchaka Mahapurusha Yoga',
      nameHi: 'रुचक महापुरुष योग',
      planet: mars,
      desc: 'Courageous leadership, strategic command, physical vitality, and executive drive.',
      descHi: 'साहसी नेतृत्व, रणनीतिक क्षमता, शारीरिक स्फूर्ति तथा दृढ़ कार्यशक्ति।',
    },
    {
      id: 'YOGA-PMP-BHADRA',
      name: 'Bhadra Mahapurusha Yoga',
      nameHi: 'भद्र महापुरुष योग',
      planet: mercury,
      desc: 'Scholarly intellect, persuasive rhetoric, commercial dexterity, and technical mastery.',
      descHi: 'विद्वत्तापूर्ण बुद्धि, प्रभावशाली वक्तृत्व, व्यावसायिक चातुर्य तथा तकनीकी दक्षता।',
    },
    {
      id: 'YOGA-PMP-HAMSA',
      name: 'Hamsa Mahapurusha Yoga',
      nameHi: 'हंस महापुरुष योग',
      planet: jupiter,
      desc: 'Ethical wisdom, spiritual gravitas, teaching authority, and benevolent fortune.',
      descHi: 'नैतिक विवेक, आध्यात्मिक गंभीरता, शिक्षण प्रतिष्ठा तथा सौभाग्य।',
    },
    {
      id: 'YOGA-PMP-MALAVYA',
      name: 'Malavya Mahapurusha Yoga',
      nameHi: 'मालव्य महापुरुष योग',
      planet: venus,
      desc: 'Artistic refinement, diplomacy, domestic harmony, and material abundance.',
      descHi: 'कलात्मक परिष्कार, कूटनीति, गृह सुख तथा भौतिक समृद्धि।',
    },
    {
      id: 'YOGA-PMP-SASA',
      name: 'Sasa Mahapurusha Yoga',
      nameHi: 'शश महापुरुष योग',
      planet: saturn,
      desc: 'Enduring organizational authority, discipline, real-asset stewardship, and mass leadership.',
      descHi: 'स्थायी संगठनात्मक अधिकार, अनुशासन, अचल संपत्ति प्रबंधन तथा जन-नेतृत्व।',
    },
  ];
  for (const spec of pmpSpecs) {
    const strongSign = ['Exalted', 'Own Sign', 'Moolatrikona'].includes(spec.planet.dignity);
    const present = isKendra(spec.planet.houseWholeSign) && strongSign;
    items.push({
      id: spec.id,
      name: spec.name,
      nameHi: spec.nameHi,
      category: 'Panch Mahapurusha',
      present,
      strength: present ? 'High' : 'Low',
      sourceRef: 'BPHS Ch. 75; Brihat Jataka Ch. 12',
      conditionsMet: present
        ? `${spec.planet.id} is ${spec.planet.dignity} in ${spec.planet.rashiName} (Kendra House ${spec.planet.houseWholeSign}).`
        : `${spec.planet.id} is in House ${spec.planet.houseWholeSign} (${spec.planet.dignity}).`,
      conditionsMetHi: present
        ? `${pHi(spec.planet.id)} ${rHi(spec.planet.rashiIndex)} राशि में ${dHi(spec.planet.dignity)} होकर केंद्र भाव ${spec.planet.houseWholeSign} में स्थित हैं।`
        : `${pHi(spec.planet.id)} भाव ${spec.planet.houseWholeSign} में (${dHi(spec.planet.dignity)}) स्थित हैं।`,
      interpretation: spec.desc,
      interpretationHi: spec.descHi,
    });
  }

  // 4. Kendra-Trikona Raj Yoga
  const kendraLords = [1, 4, 7, 10].map(lordOfHouse);
  const trikonaLords = [1, 5, 9].map(lordOfHouse);
  const rajPairs: string[] = [];
  const rajPairsHi: string[] = [];
  for (const kl of new Set(kendraLords)) {
    for (const tl of new Set(trikonaLords)) {
      if (kl === tl) continue;
      const pk = getP(kl);
      const pt = getP(tl);
      const diff = ((pt.rashiIndex - pk.rashiIndex + 12) % 12) + 1;
      if (pk.rashiIndex === pt.rashiIndex || diff === 7) {
        rajPairs.push(`${kl} & ${tl} (${pk.rashiIndex === pt.rashiIndex ? 'Conjunction' : 'Mutual 7th Aspect'})`);
        rajPairsHi.push(`${pHi(kl)} व ${pHi(tl)} (${pk.rashiIndex === pt.rashiIndex ? 'युति' : 'परस्पर सप्तम दृष्टि'})`);
      }
    }
  }
  items.push({
    id: 'YOGA-RAJ-08',
    name: 'Kendra-Trikona Raj Yoga',
    nameHi: 'केंद्र-त्रिकोण राजयोग',
    category: 'Raj Yoga',
    present: rajPairs.length > 0,
    strength: rajPairs.length >= 2 ? 'High' : rajPairs.length === 1 ? 'Moderate' : 'Low',
    sourceRef: 'BPHS Ch. 41 (Rajayoga Adhyaya)',
    conditionsMet: rajPairs.length > 0 ? rajPairs.slice(0, 3).join('; ') : 'No direct Kendra-Trikona lord conjunction or mutual opposition.',
    conditionsMetHi: rajPairsHi.length > 0 ? rajPairsHi.slice(0, 3).join('; ') : 'केंद्र एवं त्रिकोण स्वामियों के मध्य प्रत्यक्ष युति या सप्तम दृष्टि नहीं है।',
    interpretation:
      'Unites angular action (Kendra) with dharmic fortune (Trikona), conferring rise in status, professional recognition, and leadership during active Dasha periods.',
    interpretationHi:
      'यह योग केंद्र के कर्मबल को त्रिकोण के भाग्यबल से जोड़ता है, जिससे सक्रिय दशाओं में पदोन्नति, सम्मान और नेतृत्व प्राप्त होता है।',
  });

  // 5. Dhana Yoga (2nd, 5th, 9th, 11th lord linkage)
  const wealthLords = Array.from(new Set([2, 5, 9, 11].map(lordOfHouse)));
  const dhanaLinks: string[] = [];
  const dhanaLinksHi: string[] = [];
  for (let i = 0; i < wealthLords.length; i++) {
    for (let j = i + 1; j < wealthLords.length; j++) {
      const a = getP(wealthLords[i]);
      const b = getP(wealthLords[j]);
      if (a.rashiIndex === b.rashiIndex) {
        dhanaLinks.push(`${a.id} + ${b.id} in House ${a.houseWholeSign}`);
        dhanaLinksHi.push(`${pHi(a.id)} + ${pHi(b.id)} भाव ${a.houseWholeSign} में`);
      }
    }
  }
  items.push({
    id: 'YOGA-DHANA-09',
    name: 'Dhana Yoga',
    nameHi: 'धन योग',
    category: 'Dhana Yoga',
    present: dhanaLinks.length > 0,
    strength: dhanaLinks.length >= 2 ? 'High' : dhanaLinks.length === 1 ? 'Moderate' : 'Low',
    sourceRef: 'BPHS Ch. 41 (Dhanayoga)',
    conditionsMet: dhanaLinks.length > 0 ? dhanaLinks.join('; ') : 'Wealth-house lords (2, 5, 9, 11) are not conjoined.',
    conditionsMetHi: dhanaLinksHi.length > 0 ? dhanaLinksHi.join('; ') : 'धन भाव स्वामियों (2, 5, 9, 11) की परस्पर युति नहीं है।',
    interpretation:
      'Strengthens capital accumulation, savings capacity, and multi-channel financial growth when the participating planets operate in Dasha.',
    interpretationHi:
      'संबंधित ग्रहों की दशा के दौरान पूंजी संचय, बचत क्षमता और बहु-आयामी आर्थिक वृद्धि को सुदृढ़ करता है।',
  });

  // 6. Chandra-Mangal Yoga
  const cmPresent = moon.rashiIndex === mars.rashiIndex || ((mars.rashiIndex - moon.rashiIndex + 12) % 12) === 6;
  items.push({
    id: 'YOGA-CM-10',
    name: 'Chandra-Mangal Yoga',
    nameHi: 'चंद्र-मंगल योग',
    category: 'Dhana Yoga',
    present: cmPresent,
    strength: cmPresent ? 'Moderate' : 'Low',
    sourceRef: 'Brihat Jataka Ch. 13; Phaladeepika Ch. 6',
    conditionsMet: cmPresent
      ? `Moon (${moon.rashiName}) and Mars (${mars.rashiName}) are in conjunction or mutual opposition.`
      : 'Moon and Mars are neither conjoined nor in 1/7 opposition.',
    conditionsMetHi: cmPresent
      ? `चंद्र (${rHi(moon.rashiIndex)}) और मंगल (${rHi(mars.rashiIndex)}) युति अथवा परस्पर सप्तम दृष्टि में हैं।`
      : 'चंद्र और मंगल न युति में हैं और न ही 1/7 दृष्टि संबंध में।',
    interpretation:
      'Classical enterprise and earnings combination linking emotional drive with Mars initiative; favors commercial execution and self-made assets.',
    interpretationHi:
      'यह उद्यम और अर्थोपार्जन का शास्त्रीय योग है जो मनोबल को मंगल की सक्रियता से जोड़कर स्व-अर्जित संपत्ति का निर्माण करता है।',
  });

  // 7. Neecha Bhanga Raj Yoga
  const debilPlanets = vedicPlanets.filter((p) => p.dignity === 'Debilitated' && p.id !== 'Rahu' && p.id !== 'Ketu');
  const nbMatches: string[] = [];
  const nbMatchesHi: string[] = [];
  for (const dp of debilPlanets) {
    const signLord = getP(RASHIS[dp.rashiIndex].lord);
    const exLord = getP(RASHIS[EXALTATION_DEG[dp.id as VedicPlanetId].sign].lord);
    if (
      isKendra(signLord.houseWholeSign) ||
      isKendra(exLord.houseWholeSign) ||
      isKendra(((signLord.rashiIndex - moon.rashiIndex + 12) % 12) + 1)
    ) {
      nbMatches.push(`${dp.id} debilitation cancelled via ${signLord.id}/${exLord.id} in Kendra`);
      nbMatchesHi.push(`${pHi(dp.id)} का नीचत्व ${pHi(signLord.id)}/${pHi(exLord.id)} के केंद्र में होने से भंग हुआ`);
    }
  }
  items.push({
    id: 'YOGA-NB-11',
    name: 'Neecha Bhanga Raj Yoga',
    nameHi: 'नीचभंग राजयोग',
    category: 'Raj Yoga',
    present: nbMatches.length > 0,
    strength: nbMatches.length > 0 ? 'High' : 'Low',
    sourceRef: 'Phaladeepika Ch. 7.26-30; Uttara Kalamrita',
    conditionsMet: nbMatches.length > 0 ? nbMatches.join('; ') : 'No debilitated planet with Kendra cancellation detected.',
    conditionsMetHi: nbMatchesHi.length > 0 ? nbMatchesHi.join('; ') : 'केंद्र नीचभंग वाला कोई नीच ग्रह उपस्थित नहीं है।',
    interpretation:
      'Transforms initial obstacles or perceived weakness into delayed mastery, turning early struggle into notable achievement.',
    interpretationHi:
      'यह प्रारंभिक चुनौतियों को अनुभव व दक्षता में बदलकर दीर्घकाल में उल्लेखनीय सफलता प्रदान करता है।',
  });

  const jupiterUnafflicted = jupiter.dignity !== 'Debilitated' && !jupiter.isCombust;
  const venusUnafflicted = venus.dignity !== 'Debilitated' && !venus.isCombust;
  const jupiterAspectsSign = (signIdx: number) => [1, 5, 7, 9].includes(houseFrom(jupiter.rashiIndex, signIdx));

  // 8. Kemadruma Dosha & Complete Classical Bhanga (Phaladeepika Ch. 6 / BPHS)
  const nonLum = vedicPlanets.filter((p) => !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(p.id));
  const classicalWithSun = vedicPlanets.filter((p) => !['Moon', 'Rahu', 'Ketu'].includes(p.id));
  const in2ndFromMoon = nonLum.filter((p) => houseFrom(moon.rashiIndex, p.rashiIndex) === 2);
  const in12thFromMoon = nonLum.filter((p) => houseFrom(moon.rashiIndex, p.rashiIndex) === 12);
  const kemaRaw = in2ndFromMoon.length === 0 && in12thFromMoon.length === 0;

  const kemaBhangas: string[] = [];
  const kemaBhangasHi: string[] = [];
  if (kemaRaw) {
    const conjunctMoon = classicalWithSun.filter((p) => p.rashiIndex === moon.rashiIndex);
    if (conjunctMoon.length > 0) {
      kemaBhangas.push(`Planet conjunct Moon (${conjunctMoon.map((p) => p.id).join(', ')})`);
      kemaBhangasHi.push(`चंद्रमा के साथ ग्रह युति (${conjunctMoon.map((p) => pHi(p.id)).join(', ')})`);
    }
    const inLagnaKendra = nonLum.filter((p) => isKendra(p.houseWholeSign));
    if (inLagnaKendra.length > 0) {
      kemaBhangas.push(`Planets in Kendra from Lagna (${inLagnaKendra.map((p) => `${p.id} H${p.houseWholeSign}`).join(', ')})`);
      kemaBhangasHi.push(`लग्न से केंद्र में ग्रह (${inLagnaKendra.map((p) => `${pHi(p.id)} भाव ${p.houseWholeSign}`).join(', ')})`);
    }
    const inMoonKendra = nonLum.filter((p) => isKendra(houseFrom(moon.rashiIndex, p.rashiIndex)));
    if (inMoonKendra.length > 0) {
      kemaBhangas.push(`Planets in Kendra from Moon (${inMoonKendra.map((p) => p.id).join(', ')})`);
      kemaBhangasHi.push(`चंद्रमा से केंद्र में ग्रह (${inMoonKendra.map((p) => pHi(p.id)).join(', ')})`);
    }
    if (jupiterUnafflicted && [5, 7, 9].includes(houseFrom(jupiter.rashiIndex, moon.rashiIndex))) {
      const jAspect = houseFrom(jupiter.rashiIndex, moon.rashiIndex);
      kemaBhangas.push(`Unafflicted Jupiter casts full ${jAspect}th aspect on Moon`);
      kemaBhangasHi.push(`अपीड़ित बृहस्पति की चंद्रमा पर पूर्ण ${jAspect}वीं दृष्टि`);
    }
    const sunMoonSep = norm360(moon.siderealLongitude - sun.siderealLongitude);
    if (sunMoonSep >= 120 && sunMoonSep <= 240 && ['Exalted', 'Moolatrikona', 'Own Sign', 'Great Friend', 'Friend'].includes(moon.dignity)) {
      kemaBhangas.push(`Bright Shukla/Full Moon (${sunMoonSep.toFixed(1)}° from Sun) in dignified sign (${moon.dignity})`);
      kemaBhangasHi.push(`उज्ज्वल शुक्ल/पूर्णिमा चंद्रमा (सूर्य से ${sunMoonSep.toFixed(1)}°) सबल राशि (${dHi(moon.dignity)}) में`);
    }
  }
  const kemaCancelled = kemaRaw && kemaBhangas.length > 0;

  items.push({
    id: 'DOSHA-KEMA-12',
    name: 'Kemadruma Yoga / Dosha',
    nameHi: 'केमद्रुम योग / दोष',
    category: 'Dosha',
    present: kemaRaw,
    cancelled: kemaCancelled,
    strength: kemaRaw && !kemaCancelled ? 'Moderate' : 'Low',
    sourceRef: 'Phaladeepika Ch. 6.57–60; BPHS Ch. 36',
    metricsSummary: `Moon in ${moon.rashiName} (H${moon.houseWholeSign}) · 2nd from Moon: ${in2ndFromMoon.map((p) => p.id).join(', ') || 'Empty'} · 12th from Moon: ${in12thFromMoon.map((p) => p.id).join(', ') || 'Empty'}`,
    metricsSummaryHi: `चंद्र ${rHi(moon.rashiIndex)} (भाव ${moon.houseWholeSign}) · चंद्र से द्वितीय: ${in2ndFromMoon.map((p) => pHi(p.id)).join(', ') || 'रिक्त'} · चंद्र से द्वादश: ${in12thFromMoon.map((p) => pHi(p.id)).join(', ') || 'रिक्त'}`,
    conditionsMet: !kemaRaw
      ? `Flanking planets occupy 2nd/12th from Moon (${[...in2ndFromMoon, ...in12thFromMoon].map((p) => p.id).join(', ')}) — Kemadruma is not formed.`
      : kemaCancelled
      ? `2nd & 12th signs from Moon are empty, but classical Kemadruma Bhanga applies (${kemaBhangas.length} cancellation${kemaBhangas.length > 1 ? 's' : ''}).`
      : 'Both 2nd and 12th signs from Moon are empty with no planetary conjunction, Kendra support, or Jupiter aspect.',
    conditionsMetHi: !kemaRaw
      ? `चंद्रमा से द्वितीय/द्वादश भाव में ग्रह (${[...in2ndFromMoon, ...in12thFromMoon].map((p) => pHi(p.id)).join(', ')}) स्थित हैं — केमद्रुम दोष नहीं बनता।`
      : kemaCancelled
      ? `चंद्रमा से द्वितीय व द्वादश भाव रिक्त हैं, किंतु शास्त्रीय केमद्रुम भंग लागू है (${kemaBhangasHi.length} भंग नियम)।`
      : 'चंद्रमा से द्वितीय व द्वादश दोनों भाव रिक्त हैं तथा कोई युति, केंद्र बल या गुरु दृष्टि नहीं है।',
    cancellationsApplied: kemaBhangas,
    cancellationsAppliedHi: kemaBhangasHi,
    cancellationsChecked: ['Moon conjunction', 'Mars–Saturn in Lagna Kendra', 'Mars–Saturn in Moon Kendra', 'Jupiter Drishti on Moon', 'Bright dignified Full Moon'],
    cancellationsCheckedHi: ['चंद्र युति', 'लग्न केंद्र में ग्रह', 'चंद्र केंद्र में ग्रह', 'चंद्र पर गुरु दृष्टि', 'उज्ज्वल सबल पूर्णिमा चंद्र'],
    interpretation: kemaCancelled
      ? 'Classical Kemadruma Bhanga neutralizes isolation tendencies, channeling independence into self-reliant accomplishment.'
      : 'Highlights periodic emotional solitude or fluctuating financial buffers; structured routines and steady mentorship strengthen lunar resilience.',
    interpretationHi: kemaCancelled
      ? 'शास्त्रीय केमद्रुम भंग एकाकीपन के प्रभाव को निष्क्रिय कर आत्मनिर्भर सफलता प्रदान करता है।'
      : 'यह समय-समय पर मानसिक एकाकीपन या आर्थिक उतार-चढ़ाव दर्शाता है; नियमित दिनचर्या व चंद्र उपासना से मानसिक बल सुदृढ़ होता है।',
    remedy: kemaRaw ? getKemadrumaRemedy() : undefined,
  });

  // 9. Mangal (Kuja) Dosha — Strict Lagna-Only + Toggleable North/South + Full Classical Bhanga
  const manglikHouses = mangalSchool === 'south' ? [1, 2, 4, 7, 8, 12] : [1, 4, 7, 8, 12];
  const marsHouseLagna = mars.houseWholeSign;
  const marsFromMoon = houseFrom(moon.rashiIndex, mars.rashiIndex);
  const marsFromVenus = houseFrom(venus.rashiIndex, mars.rashiIndex);
  const mangalRaw = manglikHouses.includes(marsHouseLagna);

  const mangalBhangas: string[] = [];
  const mangalBhangasHi: string[] = [];
  if (mangalRaw) {
    if (['Own Sign', 'Moolatrikona', 'Exalted'].includes(mars.dignity)) {
      mangalBhangas.push(`Mars is ${mars.dignity} in ${mars.rashiName}`);
      mangalBhangasHi.push(`मंगल ${rHi(mars.rashiIndex)} राशि में ${dHi(mars.dignity)} हैं`);
    }
    if (ascSign === 3 || ascSign === 4) {
      mangalBhangas.push(`Mars is Yogakaraka for ${RASHIS[ascSign].en} Lagna`);
      mangalBhangasHi.push(`${rHi(ascSign)} लग्न के लिए मंगल योगकारक हैं`);
    }
    if (marsHouseLagna === 1 && [0, 4, 7].includes(mars.rashiIndex)) {
      mangalBhangas.push(`House 1 exception: Mars in ${mars.rashiName}`);
      mangalBhangasHi.push(`प्रथम भाव अपवाद: मंगल ${rHi(mars.rashiIndex)} राशि में`);
    }
    if (marsHouseLagna === 2 && [2, 5].includes(mars.rashiIndex)) {
      mangalBhangas.push(`House 2 exception: Mars in Mercury-owned ${mars.rashiName}`);
      mangalBhangasHi.push(`द्वितीय भाव अपवाद: बुध की ${rHi(mars.rashiIndex)} राशि में मंगल`);
    }
    if (marsHouseLagna === 4 && [0, 7].includes(mars.rashiIndex)) {
      mangalBhangas.push(`House 4 exception: Mars in own sign ${mars.rashiName}`);
      mangalBhangasHi.push(`चतुर्थ भाव अपवाद: स्वराशि ${rHi(mars.rashiIndex)} में मंगल`);
    }
    if (marsHouseLagna === 7 && [3, 9].includes(mars.rashiIndex)) {
      mangalBhangas.push(`House 7 exception: Mars in ${mars.rashiName}`);
      mangalBhangasHi.push(`सप्तम भाव अपवाद: ${rHi(mars.rashiIndex)} राशि में मंगल`);
    }
    if (marsHouseLagna === 8 && [8, 11].includes(mars.rashiIndex)) {
      mangalBhangas.push(`House 8 exception: Mars in Jupiter-owned ${mars.rashiName}`);
      mangalBhangasHi.push(`अष्टम भाव अपवाद: गुरु की ${rHi(mars.rashiIndex)} राशि में मंगल`);
    }
    if (marsHouseLagna === 12 && [1, 6].includes(mars.rashiIndex)) {
      mangalBhangas.push(`House 12 exception: Mars in Venus-owned ${mars.rashiName}`);
      mangalBhangasHi.push(`द्वादश भाव अपवाद: शुक्र की ${rHi(mars.rashiIndex)} राशि में मंगल`);
    }
    if (mars.dignity === 'Debilitated') {
      mangalBhangas.push('Mars is debilitated in Cancer (weakened Kuja aggression)');
      mangalBhangasHi.push('कर्क राशि में मंगल नीचस्थ हैं (उग्रता क्षीण)');
    }
    if (mars.isCombust) {
      mangalBhangas.push(`Mars is combust (${mars.combustOrbDeg?.toFixed(1) ?? ''}° from Sun)`);
      mangalBhangasHi.push(`मंगल अस्त हैं (सूर्य से ${mars.combustOrbDeg?.toFixed(1) ?? ''}°)`);
    }
    if (jupiterUnafflicted && jupiterAspectsSign(mars.rashiIndex)) {
      const jDiff = houseFrom(jupiter.rashiIndex, mars.rashiIndex);
      mangalBhangas.push(
        jDiff === 1
          ? `Unafflicted Jupiter conjoins Mars in ${mars.rashiName}`
          : `Unafflicted Jupiter casts full ${jDiff}th aspect on Mars`,
      );
      mangalBhangasHi.push(
        jDiff === 1
          ? `अपीड़ित बृहस्पति ${rHi(mars.rashiIndex)} में मंगल के साथ युति में हैं`
          : `अपीड़ित बृहस्पति की मंगल पर पूर्ण ${jDiff}वीं दृष्टि है`,
      );
    }
    if (
      (jupiterUnafflicted && [1, 7].includes(jupiter.houseWholeSign)) ||
      (venusUnafflicted && [1, 7].includes(venus.houseWholeSign))
    ) {
      const protectors: string[] = [];
      const protectorsHi: string[] = [];
      if (jupiterUnafflicted && [1, 7].includes(jupiter.houseWholeSign)) {
        protectors.push(`Jupiter (H${jupiter.houseWholeSign})`);
        protectorsHi.push(`बृहस्पति (भाव ${jupiter.houseWholeSign})`);
      }
      if (venusUnafflicted && [1, 7].includes(venus.houseWholeSign)) {
        protectors.push(`Venus (H${venus.houseWholeSign})`);
        protectorsHi.push(`शुक्र (भाव ${venus.houseWholeSign})`);
      }
      mangalBhangas.push(`Strong natural benefic in 1st/7th Kendra: ${protectors.join(', ')}`);
      mangalBhangasHi.push(`प्रथम/सप्तम केंद्र में सबल नैसर्गिक शुभ ग्रह: ${protectorsHi.join(', ')}`);
    }
  }
  const mangalCancel = mangalRaw && mangalBhangas.length > 0;
  const schoolLabel = mangalSchool === 'south' ? 'South Indian (1,2,4,7,8,12)' : 'North Indian (1,4,7,8,12)';
  const schoolLabelHi = mangalSchool === 'south' ? 'दक्षिण भारतीय (1,2,4,7,8,12)' : 'उत्तर भारतीय (1,4,7,8,12)';
  const mangalSeverity: 'High' | 'Moderate' | 'Low' =
    !mangalRaw || mangalCancel ? 'Low' : [1, 7, 8].includes(marsHouseLagna) ? 'High' : 'Moderate';

  items.push({
    id: 'DOSHA-MANGAL-13',
    name: 'Mangal (Kuja) Dosha',
    nameHi: 'मंगल (कुज) दोष',
    category: 'Dosha',
    present: mangalRaw,
    cancelled: mangalCancel,
    subtype: `Lagna Strict · ${schoolLabel}`,
    subtypeHi: `केवल लग्न कुंडली · ${schoolLabelHi}`,
    strength: mangalSeverity,
    sourceRef: 'BPHS; Muhurta Chintamani; Phaladeepika (Lagna Chart Strict)',
    metricsSummary: `Mars in H${marsHouseLagna} (${mars.rashiName} ${formatDMS(mars.degreeInRashi)}, ${mars.dignity}) · Ref only: H${marsFromMoon} from Moon, H${marsFromVenus} from Venus`,
    metricsSummaryHi: `मंगल भाव ${marsHouseLagna} (${rHi(mars.rashiIndex)} ${formatDMS(mars.degreeInRashi)}, ${dHi(mars.dignity)}) · संदर्भ: चंद्र से भाव ${marsFromMoon}, शुक्र से भाव ${marsFromVenus}`,
    conditionsMet: !mangalRaw
      ? `Mars sits in House ${marsHouseLagna} from Lagna (${mars.rashiName}) — outside ${schoolLabel} Manglik houses. Non-Manglik.`
      : mangalCancel
      ? `Mars occupies Lagna House ${marsHouseLagna} (${mars.rashiName}), but Kuja Dosha is classically cancelled (${mangalBhangas.length} Bhanga rule${mangalBhangas.length > 1 ? 's' : ''} matched).`
      : `Mars occupies Lagna House ${marsHouseLagna} (${mars.rashiName}) under ${schoolLabel} convention with no classical Lagna Bhanga active.`,
    conditionsMetHi: !mangalRaw
      ? `लग्न से मंगल भाव ${marsHouseLagna} (${rHi(mars.rashiIndex)}) में हैं — ${schoolLabelHi} मांगलिक भावों से बाहर। अमांगलिक।`
      : mangalCancel
      ? `मंगल लग्न के भाव ${marsHouseLagna} (${rHi(mars.rashiIndex)}) में हैं, किंतु शास्त्रीय मंगल दोष भंग लागू है (${mangalBhangasHi.length} नियम)।`
      : `${schoolLabelHi} परंपरा के अनुसार मंगल लग्न भाव ${marsHouseLagna} (${rHi(mars.rashiIndex)}) में हैं और कोई भंग नियम सक्रिय नहीं है।`,
    cancellationsApplied: mangalBhangas,
    cancellationsAppliedHi: mangalBhangasHi,
    cancellationsChecked: ['Own/Exalted dignity', 'Cancer/Leo Yogakaraka', 'House-Sign exceptions', 'Debilitation/Combustion', 'Unafflicted Jupiter aspect/conjunction', 'Unafflicted Jupiter/Venus in 1st/7th'],
    cancellationsCheckedHi: ['स्वराशि/उच्च स्थिति', 'कर्क/सिंह योगकारक', 'भाव-राशि अपवाद', 'नीच/अस्त मंगल', 'अपीड़ित गुरु दृष्टि/युति', '1st/7th केंद्र में गुरु/शुक्र'],
    interpretation: !mangalRaw
      ? 'No Lagna-based Mangal Dosha is formed in this horoscope.'
      : mangalCancel
      ? 'Classical Kuja Dosha Bhanga neutralizes marital friction; Mars energy manifests constructively as drive and protectiveness.'
      : 'Indicates strong Martian temperament in partnership houses; classical tradition advises mutual Manglik matching or Paap Samya balancing.',
    interpretationHi: !mangalRaw
      ? 'इस जन्मकुंडली में लग्न आधारित मंगल दोष नहीं बनता।'
      : mangalCancel
      ? 'शास्त्रीय कुज दोष भंग से दांपत्य अवरोध शांत होता है; मंगल की ऊर्जा उत्साह और सुरक्षात्मक शक्ति के रूप में फलित होती है।'
      : 'दांपत्य भाव में मंगल की प्रबल ऊर्जा का संकेत है; शास्त्रसम्मत मंगल शांति अथवा समतुल्य मांगलिक/पापसाम्य मिलान श्रेयस्कर है।',
    remedy: mangalRaw
      ? getMangalDoshaRemedy(marsHouseLagna, mars.rashiName, rHi(mars.rashiIndex), mangalSchool)
      : undefined,
  });

  // 10. Kaal Sarp Dosha — Strict Exact Sidereal Degrees + 12 Classical Types + Udit/Anudit + Anshik
  const rLon = rahu.siderealLongitude;
  const kLon = ketu.siderealLongitude;
  const sevenPlanets = SEVEN_PLANETS.map((id) => getP(id));

  const inRahuToKetu: Array<{ p: PlanetPosition; margin: number }> = [];
  const inKetuToRahu: Array<{ p: PlanetPosition; margin: number }> = [];
  const exactOnAxis: PlanetPosition[] = [];

  for (const p of sevenPlanets) {
    const arc = norm360(p.siderealLongitude - rLon);
    if (arc < 1e-6 || Math.abs(arc - 180) < 1e-6) {
      exactOnAxis.push(p);
    } else if (arc < 180) {
      inRahuToKetu.push({ p, margin: Math.min(arc, 180 - arc) });
    } else {
      inKetuToRahu.push({ p, margin: Math.min(arc - 180, 360 - arc) });
    }
  }

  const fullUdit = inKetuToRahu.length === 7;
  const fullAnudit = inRahuToKetu.length === 7;
  const ksdFull = fullUdit || fullAnudit;
  const ksdPartial = !ksdFull && (inKetuToRahu.length === 6 || inRahuToKetu.length === 6);
  const ksdPresent = ksdFull || ksdPartial;

  const ksMeta = KAAL_SARP_TYPES[(rahu.houseWholeSign - 1) % 12];
  const isUditSide = fullUdit || inKetuToRahu.length === 6;
  const polarityLabel = isUditSide ? 'Udit (Rising — toward Rahu)' : 'Anudit (Setting — toward Ketu)';
  const polarityLabelHi = isUditSide ? 'उदित (राहुमुखी)' : 'अनुदित (केतुमुखी)';

  const lagnaArc = norm360(ascSidereal - rLon);
  const lagnaInsideHem = isUditSide ? lagnaArc > 180 && lagnaArc < 360 : lagnaArc > 0 && lagnaArc < 180;

  let ksdMetrics = `Rahu ${formatDMS(rLon, true)} (H${rahu.houseWholeSign}) ↔ Ketu ${formatDMS(kLon, true)} (H${ketu.houseWholeSign}) · Hem split: ${inKetuToRahu.length} Udit / ${inRahuToKetu.length} Anudit`;
  let ksdMetricsHi = `राहु ${formatDMS(rLon, true)} (भाव ${rahu.houseWholeSign}) ↔ केतु ${formatDMS(kLon, true)} (भाव ${ketu.houseWholeSign}) · गोलार्ध विभाजन: ${inKetuToRahu.length} उदित / ${inRahuToKetu.length} अनुदित`;
  let ksdCondition = 'Classical planets span both sides of the exact Rahu–Ketu degree axis — Kaal Sarp Dosha is not formed.';
  let ksdConditionHi = 'सप्त ग्रह सटीक राहु–केतु अंश अक्ष के दोनों ओर स्थित हैं — कालसर्प दोष नहीं बनता।';
  const ksdMitigations: string[] = [];
  const ksdMitigationsHi: string[] = [];

  if (ksdFull) {
    const activeList = fullUdit ? inKetuToRahu : inRahuToKetu;
    const tightest = [...activeList].sort((a, b) => a.margin - b.margin)[0];
    ksdMetrics += ` · Tightest margin: ${tightest.p.id} (${formatDMS(tightest.margin)})`;
    ksdMetricsHi += ` · निकटतम सीमा ग्रह: ${pHi(tightest.p.id)} (${formatDMS(tightest.margin)})`;
    ksdCondition = `All 7 classical planets lie strictly within the exact 180° degree arc (${polarityLabel}) with Rahu in House ${rahu.houseWholeSign} (${ksMeta.name}). Tightest boundary planet: ${tightest.p.id} at ${formatDMS(tightest.margin)} from the nodal axis.`;
    ksdConditionHi = `सभी 7 मुख्य ग्रह सटीक 180° अंश चाप (${polarityLabelHi}) के भीतर हैं और राहु भाव ${rahu.houseWholeSign} में हैं (${ksMeta.hi})। निकटतम सीमा ग्रह: ${pHi(tightest.p.id)} (${formatDMS(tightest.margin)})।`;
    if (!lagnaInsideHem) {
      ksdMitigations.push('Ascendant (Lagna) falls outside the hemmed planetary hemisphere (reduces intensity)');
      ksdMitigationsHi.push('लग्न राहु–केतु के घेरे से बाहर है (तीव्रता कम होती है)');
    }
    const strongKendraBenefics = [jupiter, venus].filter(
      (bp) => isKendra(bp.houseWholeSign) && ['Exalted', 'Own Sign', 'Moolatrikona'].includes(bp.dignity),
    );
    if (strongKendraBenefics.length > 0) {
      ksdMitigations.push(`Dignified benefic in Kendra: ${strongKendraBenefics.map((p) => `${p.id} (${p.dignity})`).join(', ')}`);
      ksdMitigationsHi.push(`केंद्र में सबल शुभ ग्रह: ${strongKendraBenefics.map((p) => `${pHi(p.id)} (${dHi(p.dignity)})`).join(', ')}`);
    }
  } else if (ksdPartial) {
    const outlier = inKetuToRahu.length === 6 ? inRahuToKetu[0] ?? (exactOnAxis[0] ? { p: exactOnAxis[0], margin: 0 } : null) : inKetuToRahu[0] ?? (exactOnAxis[0] ? { p: exactOnAxis[0], margin: 0 } : null);
    if (outlier) {
      ksdMetrics += ` · Breaking planet: ${outlier.p.id} (${formatDMS(outlier.margin)} outside)`;
      ksdMetricsHi += ` · अक्ष से बाहर ग्रह: ${pHi(outlier.p.id)} (${formatDMS(outlier.margin)} बाहर)`;
      ksdCondition = `6 of 7 planets are hemmed on the ${polarityLabel} side (${ksMeta.name}), while ${outlier.p.id} breaks the exact degree axis by ${formatDMS(outlier.margin)} — classified as Anshik (Partial) Kaal Sarp.`;
      ksdConditionHi = `7 में से 6 ग्रह ${polarityLabelHi} पक्ष में हैं (${ksMeta.hi}), जबकि ${pHi(outlier.p.id)} सटीक अंश अक्ष से ${formatDMS(outlier.margin)} बाहर है — इसे आंशिक कालसर्प माना जाता है।`;
    }
  }

  items.push({
    id: 'DOSHA-KSD-14',
    name: ksdPresent ? `${ksMeta.name} ${ksdPartial ? '(Anshik / Partial)' : 'Dosha'}` : 'Kaal Sarp Dosha',
    nameHi: ksdPresent ? `${ksMeta.hi} ${ksdPartial ? '(आंशिक)' : 'दोष'}` : 'कालसर्प दोष',
    category: 'Dosha',
    present: ksdPresent,
    subStatus: ksdPartial ? 'Partial' : undefined,
    subtype: ksdPresent ? `${ksMeta.axis} Axis · ${polarityLabel}` : 'Exact Sidereal Degree Arc',
    subtypeHi: ksdPresent ? `${ksMeta.axisHi} अक्ष · ${polarityLabelHi}` : 'सटीक निरयण अंश चाप',
    strength: ksdFull ? (fullUdit ? 'High' : 'Moderate') : 'Low',
    sourceRef: 'Contemporary Vedic Jyotish (Exact Rahu–Ketu Sidereal Longitude Arc)',
    metricsSummary: ksdMetrics,
    metricsSummaryHi: ksdMetricsHi,
    conditionsMet: ksdCondition,
    conditionsMetHi: ksdConditionHi,
    cancellationsApplied: ksdMitigations,
    cancellationsAppliedHi: ksdMitigationsHi,
    cancellationsChecked: ['Exact degree boundary (no sign-only false positives)', 'Ascendant hemisphere check', 'Dignified Kendra benefics'],
    cancellationsCheckedHi: ['सटीक अंश सीमा (केवल राशि नहीं)', 'लग्न गोलार्ध परीक्षण', 'केंद्र में सबल शुभ ग्रह'],
    interpretation: ksdFull
      ? `${ksMeta.name} concentrates nodal karma along the ${ksMeta.axis} axis (${ksMeta.focus}). Structured milestones and ethical focus unlock high achievement after early persistence.`
      : ksdPartial
      ? `Partial (Anshik) ${ksMeta.name} has milder nodal concentration because one classical planet stands outside the exact Rahu–Ketu degree arc.`
      : 'Planets are balanced across both sides of the exact Rahu–Ketu longitude axis.',
    interpretationHi: ksdFull
      ? `${ksMeta.hi} राहु–केतु के ${ksMeta.axisHi} अक्ष (${ksMeta.focusHi}) पर कर्मबल केंद्रित करता है; धैर्य व शास्त्रीय शांति से उच्च सफलता मिलती है।`
      : ksdPartial
      ? `आंशिक ${ksMeta.hi} का प्रभाव सौम्य होता है क्योंकि एक ग्रह सटीक राहु–केतु अंश अक्ष के बाहर स्थित है।`
      : 'सभी ग्रह सटीक राहु–केतु अंश अक्ष के दोनों पक्षों में संतुलित हैं।',
    remedy: ksdPresent ? getKaalSarpRemedy(ksMeta.name, ksMeta.hi, rahu.houseWholeSign, ksdPartial) : undefined,
  });

  // 11. Live Sade Sati & Shani Dhaiya (Panoti) — Real-Time Sidereal Saturn Transit
  const tNow = Astronomy.MakeTime(transitDate);
  const ayNow = computeAyanamsa(tNow, ayanamsa);
  const saturnTransitLon = norm360(computeBodyApparentEcliptic('Saturn', tNow, 'true').lon - ayNow);
  const moonTransitLon = norm360(computeBodyApparentEcliptic('Moon', tNow, 'true').lon - ayNow);
  const saturnTransitSign = Math.floor(saturnTransitLon / 30) % 12;
  const moonTransitSign = Math.floor(moonTransitLon / 30) % 12;
  const satFromNatalMoon = houseFrom(moon.rashiIndex, saturnTransitSign);
  const moonTransitFromNatalMoon = houseFrom(moon.rashiIndex, moonTransitSign);

  const payaName = [1, 6, 11].includes(moonTransitFromNatalMoon)
    ? 'Gold (Swarna) Paya'
    : [2, 5, 9].includes(moonTransitFromNatalMoon)
    ? 'Silver (Rajat) Paya'
    : [3, 7, 10].includes(moonTransitFromNatalMoon)
    ? 'Copper (Tamra) Paya'
    : 'Iron (Loha) Paya';
  const payaNameHi = [1, 6, 11].includes(moonTransitFromNatalMoon)
    ? 'स्वर्ण पाया'
    : [2, 5, 9].includes(moonTransitFromNatalMoon)
    ? 'रजत पाया'
    : [3, 7, 10].includes(moonTransitFromNatalMoon)
    ? 'ताम्र पाया'
    : 'लौह पाया';

  let ssPresent = false;
  let ssPhase = 'Inactive';
  let ssPhaseHi = 'निष्क्रिय';
  let ssStrength: 'High' | 'Moderate' | 'Low' = 'Low';
  if (satFromNatalMoon === 12) {
    ssPresent = true;
    ssPhase = 'Sade Sati · Rising Phase (1st / 12th from Moon)';
    ssPhaseHi = 'साढ़ेसाती · उदय चरण (प्रथम / चंद्र से 12वाँ)';
    ssStrength = 'Moderate';
  } else if (satFromNatalMoon === 1) {
    ssPresent = true;
    ssPhase = 'Sade Sati · Peak Phase (2nd / Janma Shani)';
    ssPhaseHi = 'साढ़ेसाती · शिखर चरण (द्वितीय / जन्म शनि)';
    ssStrength = 'High';
  } else if (satFromNatalMoon === 2) {
    ssPresent = true;
    ssPhase = 'Sade Sati · Setting Phase (3rd / 2nd from Moon)';
    ssPhaseHi = 'साढ़ेसाती · अस्त चरण (तृतीय / चंद्र से द्वितीय)';
    ssStrength = 'Moderate';
  } else if (satFromNatalMoon === 4) {
    ssPresent = true;
    ssPhase = 'Shani Dhaiya · Kantaka Panoti (4th from Moon)';
    ssPhaseHi = 'शनि ढैय्या · कंटक पनौती (चंद्र से चतुर्थ)';
    ssStrength = 'Moderate';
  } else if (satFromNatalMoon === 8) {
    ssPresent = true;
    ssPhase = 'Shani Dhaiya · Ashtama Panoti (8th from Moon)';
    ssPhaseHi = 'शनि ढैय्या · अष्टम पनौती (चंद्र से अष्टम)';
    ssStrength = 'High';
  }

  const ssMitigations: string[] = [];
  const ssMitigationsHi: string[] = [];
  if (ssPresent) {
    if (['Own Sign', 'Moolatrikona', 'Exalted'].includes(saturn.dignity)) {
      ssMitigations.push(`Natal Saturn is dignified (${saturn.dignity} in ${saturn.rashiName}) — moderates transit friction`);
      ssMitigationsHi.push(`जन्म शनि सबल हैं (${rHi(saturn.rashiIndex)} में ${dHi(saturn.dignity)}) — गोचर तीव्रता कम होती है`);
    }
    if ([1, 2, 5, 6, 9, 10].includes(moon.rashiIndex)) {
      ssMitigations.push(`Natal Moon in Saturn-friendly/owned sign (${moon.rashiName})`);
      ssMitigationsHi.push(`जन्म चंद्रमा शनि की मित्र/स्वराशि (${rHi(moon.rashiIndex)}) में स्थित है`);
    }
  }

  const findFinalSignExitUtc = (
    targetSignIndex: number,
    fromDate: Date,
    maxYears: number,
  ): Date | null => {
    const stepMs = 7 * 86400000;
    const endMs = fromDate.getTime() + maxYears * 365.25 * 86400000;
    const nextSign = (targetSignIndex + 1) % 12;
    const boundaryDeg = nextSign * 30;

    const getSatSignAndLon = (ms: number) => {
      const tm = Astronomy.MakeTime(new Date(ms));
      const ay = computeAyanamsa(tm, ayanamsa);
      const lon = norm360(computeBodyApparentEcliptic('Saturn', tm, 'true').lon - ay);
      return { lon, sign: Math.floor(lon / 30) % 12 };
    };

    let prevMs = fromDate.getTime();
    let prev = getSatSignAndLon(prevMs);
    let lastCross: { tPrev: number; tCurr: number } | null = null;

    for (let currMs = prevMs + stepMs; currMs <= endMs; currMs += stepMs) {
      const curr = getSatSignAndLon(currMs);
      if (prev.sign === targetSignIndex && curr.sign === nextSign) {
        lastCross = { tPrev: prevMs, tCurr: currMs };
      }
      const distPastTarget = (curr.sign - targetSignIndex + 12) % 12;
      if (lastCross !== null && distPastTarget >= 2 && distPastTarget <= 5) {
        break;
      }
      prevMs = currMs;
      prev = curr;
    }

    if (!lastCross) return null;

    let lo = lastCross.tPrev;
    let hi = lastCross.tCurr;
    for (let iter = 0; iter < 44; iter++) {
      const mid = (lo + hi) / 2;
      const { lon } = getSatSignAndLon(mid);
      const signedDiff = ((lon - boundaryDeg + 540) % 360) - 180;
      if (signedDiff >= 0) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return new Date(hi);
  };

  let ssTransitTiming: YogaDoshaTransitTiming | undefined;
  const displayTz =
    (typeof Intl !== 'undefined' && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'Asia/Kolkata';

  if (ssPresent) {
    const phaseEndUtc = findFinalSignExitUtc(saturnTransitSign, transitDate, 4.5);
    const isSadeSatiWindow = [12, 1, 2].includes(satFromNatalMoon);
    const settingSign = (moon.rashiIndex + 1) % 12;
    const fullEndUtc = isSadeSatiWindow
      ? satFromNatalMoon === 2
        ? phaseEndUtc
        : findFinalSignExitUtc(settingSign, transitDate, 9.5)
      : phaseEndUtc;

    if (phaseEndUtc) {
      const pDateIso = formatUtcToLocalDateIso(phaseEndUtc, displayTz);
      const pDateDisp = formatDateToDisplay(phaseEndUtc, displayTz);
      const pTimeDisp = formatUtcToLocalTime(phaseEndUtc, displayTz) ?? '00:00:00';

      const fDateIso = fullEndUtc ? formatUtcToLocalDateIso(fullEndUtc, displayTz) : null;
      const fDateDisp = fullEndUtc ? formatDateToDisplay(fullEndUtc, displayTz) : null;
      const fTimeDisp = fullEndUtc ? (formatUtcToLocalTime(fullEndUtc, displayTz) ?? '00:00:00') : null;

      ssTransitTiming = {
        phaseEndDateIso: pDateIso,
        phaseEndDateTimeLocal: `${pDateDisp} · ${pTimeDisp}`,
        phaseEndLabelEn: isSadeSatiWindow
          ? satFromNatalMoon === 12
            ? 'Rising Phase Ends (Enters 1st / Peak)'
            : satFromNatalMoon === 1
              ? 'Peak Phase Ends (Enters Setting)'
              : 'Setting Phase Ends'
          : 'Shani Dhaiya Phase Ends',
        phaseEndLabelHi: isSadeSatiWindow
          ? satFromNatalMoon === 12
            ? 'उदय चरण समाप्त (शिखर चरण प्रारंभ)'
            : satFromNatalMoon === 1
              ? 'शिखर चरण समाप्त (अस्त चरण प्रारंभ)'
              : 'अस्त चरण समाप्त'
          : 'शनि ढैय्या चरण समाप्त',
        fullEndDateIso: fDateIso,
        fullEndDateTimeLocal: fDateDisp && fTimeDisp ? `${fDateDisp} · ${fTimeDisp}` : null,
        fullEndLabelEn: isSadeSatiWindow ? 'Full Sade Sati Ends (Exits 2nd from Moon)' : 'Shani Dhaiya Ends',
        fullEndLabelHi: isSadeSatiWindow ? 'पूर्ण साढ़ेसाती समाप्ति (चंद्र से द्वितीय निकास)' : 'पूर्ण शनि ढैय्या समाप्ति',
        timezoneLabel: displayTz,
      };
    }
  }

  items.push({
    id: 'DOSHA-SADESATI-17',
    name: 'Sade Sati & Shani Dhaiya (Live Transit)',
    nameHi: 'शनि साढ़ेसाती एवं ढैय्या (तात्कालिक गोचर)',
    category: 'Dosha',
    present: ssPresent,
    subtype: ssPresent ? `${ssPhase} · ${payaName}` : `Transit Saturn H${satFromNatalMoon} from Natal Moon`,
    subtypeHi: ssPresent ? `${ssPhaseHi} · ${payaNameHi}` : `गोचर शनि जन्म चंद्र से भाव ${satFromNatalMoon} में`,
    strength: ssStrength,
    sourceRef: 'Phaladeepika Ch. 26 (Gochara); Classical Shani Gochara',
    metricsSummary: ssPresent && ssTransitTiming
      ? `Natal Moon: ${moon.rashiName} · Live Saturn (${formatDateToDisplay(transitDate, displayTz)}): ${RASHIS[saturnTransitSign].en} ${formatDMS(saturnTransitLon % 30)} · Ends: ${ssTransitTiming.fullEndDateTimeLocal ?? ssTransitTiming.phaseEndDateTimeLocal}`
      : `Natal Moon: ${moon.rashiName} · Live Saturn (${formatDateToDisplay(transitDate, displayTz)}): ${RASHIS[saturnTransitSign].en} ${formatDMS(saturnTransitLon % 30)} (H${satFromNatalMoon} from Moon)`,
    metricsSummaryHi: ssPresent && ssTransitTiming
      ? `जन्म चंद्र: ${rHi(moon.rashiIndex)} · गोचर शनि (${formatDateToDisplay(transitDate, displayTz)}): ${rHi(saturnTransitSign)} ${formatDMS(saturnTransitLon % 30)} · समाप्ति: ${ssTransitTiming.fullEndDateTimeLocal ?? ssTransitTiming.phaseEndDateTimeLocal}`
      : `जन्म चंद्र: ${rHi(moon.rashiIndex)} · गोचर शनि (${formatDateToDisplay(transitDate, displayTz)}): ${rHi(saturnTransitSign)} ${formatDMS(saturnTransitLon % 30)} (चंद्र से भाव ${satFromNatalMoon})`,
    conditionsMet: ssPresent
      ? `Transiting Saturn in ${RASHIS[saturnTransitSign].en} occupies House ${satFromNatalMoon} from natal Moon (${moon.rashiName}), activating ${ssPhase}.`
      : `Transiting Saturn in ${RASHIS[saturnTransitSign].en} sits in House ${satFromNatalMoon} from natal Moon (${moon.rashiName}) — neither Sade Sati (12/1/2) nor Dhaiya (4/8) is active today.`,
    conditionsMetHi: ssPresent
      ? `${rHi(saturnTransitSign)} राशि में गोचररत शनि जन्म चंद्र (${rHi(moon.rashiIndex)}) से ${satFromNatalMoon}वें भाव में आकर ${ssPhaseHi} सक्रिय कर रहे हैं।`
      : `${rHi(saturnTransitSign)} राशि में गोचररत शनि जन्म चंद्र (${rHi(moon.rashiIndex)}) से ${satFromNatalMoon}वें भाव में हैं — वर्तमान में न साढ़ेसाती है न ढैय्या।`,
    cancellationsApplied: ssMitigations,
    cancellationsAppliedHi: ssMitigationsHi,
    cancellationsChecked: ['12th/1st/2nd Sade Sati phases', '4th/8th Shani Dhaiya (Panoti)', 'Natal Saturn dignity mitigation'],
    cancellationsCheckedHi: ['12वाँ/1ला/2रा साढ़ेसाती चरण', '4था/8वाँ शनि ढैय्या (पनौती)', 'जन्म शनि बल परिहार'],
    interpretation: ssPresent
      ? 'Saturn’s transit over key lunar houses tests patience, discipline, and structural habits; consistent effort yields lasting foundations.'
      : 'You are currently outside Sade Sati and Shani Dhaiya windows.',
    interpretationHi: ssPresent
      ? 'चंद्र से प्रमुख भावों पर शनि का गोचर धैर्य, अनुशासन और कर्मनिष्ठा की परीक्षा लेता है; सतत परिश्रम से स्थायी सफलता मिलती है।'
      : 'वर्तमान में आप शनि की साढ़ेसाती और ढैय्या के प्रभाव से पूर्णतः मुक्त हैं।',
    remedy: ssPresent ? getSadeSatiDhaiyaRemedy(ssPhase, ssPhaseHi, satFromNatalMoon) : undefined,
    transitTiming: ssTransitTiming,
  });

  // 12. Gandmool Dosha (Exact Nakshatra + Pada + Abhukta Moola Boundary)
  const gmSpec = GANDMOOL_SPECS[moon.nakshatraIndex];
  const gmPresent = Boolean(gmSpec);
  const abhuktaMoola =
    (moon.siderealLongitude >= 239.5556 && moon.siderealLongitude < 240.0) ||
    (moon.siderealLongitude >= 240.0 && moon.siderealLongitude <= 240.4444);
  const gmPeak = gmPresent && (abhuktaMoola || moon.pada === gmSpec!.peakPada);
  const moonNakHi = NAKSHATRAS[moon.nakshatraIndex].hi;

  items.push({
    id: 'DOSHA-GANDMOOL-18',
    name: 'Gandmool Dosha',
    nameHi: 'गंडमूल दोष',
    category: 'Dosha',
    present: gmPresent,
    subtype: gmPresent
      ? `${moon.nakshatraName} Pada ${moon.pada}${abhuktaMoola ? ' · Abhukta Moola' : gmPeak ? ' · Peak Gandanta' : ''}`
      : `${moon.nakshatraName} Pada ${moon.pada}`,
    subtypeHi: gmPresent
      ? `${moonNakHi} चरण ${moon.pada}${abhuktaMoola ? ' · अभुक्त मूल' : gmPeak ? ' · तीव्र गंडांत' : ''}`
      : `${moonNakHi} चरण ${moon.pada}`,
    strength: gmPeak ? 'High' : gmPresent ? 'Moderate' : 'Low',
    sourceRef: 'BPHS; Muhurta Chintamani (Moola Shanti Adhyaya)',
    metricsSummary: `Moon at ${formatDMS(moon.siderealLongitude, true)} · ${moon.nakshatraName} Pada ${moon.pada} (Lord: ${moon.nakshatraLord})`,
    metricsSummaryHi: `चंद्र ${formatDMS(moon.siderealLongitude, true)} · ${moonNakHi} चरण ${moon.pada} (स्वामी: ${pHi(moon.nakshatraLord)})`,
    conditionsMet: gmPresent
      ? `Natal Moon occupies Gandmool Nakshatra ${moon.nakshatraName} (${gmSpec!.ruler}-ruled), Pada ${moon.pada}. ${gmSpec!.padaNotes[moon.pada]}${abhuktaMoola ? ' Falls inside the critical Abhukta Moola 2-ghati junction.' : ''}`
      : `Natal Moon sits in ${moon.nakshatraName} (Pada ${moon.pada}), outside the 6 Mercury/Ketu Gandmool stars.`,
    conditionsMetHi: gmPresent
      ? `जन्म चंद्र गंडमूल नक्षत्र ${moonNakHi} (${pHi(gmSpec!.ruler)} स्वामी), चरण ${moon.pada} में स्थित है। ${gmSpec!.padaNotesHi[moon.pada]}${abhuktaMoola ? ' यह संवेदनशील अभुक्त मूल संधि क्षेत्र में पड़ता है।' : ''}`
      : `जन्म चंद्र ${moonNakHi} (चरण ${moon.pada}) में है, जो 6 बुध/केतु गंडमूल नक्षत्रों से बाहर है।`,
    interpretation: gmPresent
      ? 'Gandmool reflects heightened karmic sensitivity at Rashi–Nakshatra junctions; traditional texts assess Pada-specific nuances rather than treating all four Padas equally.'
      : 'No Gandmool Nakshatra Dosha is present.',
    interpretationHi: gmPresent
      ? 'गंडमूल राशि–नक्षत्र संधि पर विशेष संवेदनशीलता दर्शाता है; शास्त्रीय परंपरा में चारों चरणों का पृथक फल विचार व मूल शांति की जाती है।'
      : 'कुंडली में कोई गंडमूल नक्षत्र दोष उपस्थित नहीं है।',
    remedy: gmPresent
      ? getGandmoolRemedy(moon.nakshatraIndex, moon.nakshatraName, moonNakHi, moon.pada, abhuktaMoola)
      : undefined,
  });

  // 13. Grahan Dosha (Exact Degree Orb Surya & Chandra Grahan)
  const sunRahuOrb = sun.rashiIndex === rahu.rashiIndex ? angularDistanceDeg(sun.siderealLongitude, rahu.siderealLongitude) : null;
  const sunKetuOrb = sun.rashiIndex === ketu.rashiIndex ? angularDistanceDeg(sun.siderealLongitude, ketu.siderealLongitude) : null;
  const moonRahuOrb = moon.rashiIndex === rahu.rashiIndex ? angularDistanceDeg(moon.siderealLongitude, rahu.siderealLongitude) : null;
  const moonKetuOrb = moon.rashiIndex === ketu.rashiIndex ? angularDistanceDeg(moon.siderealLongitude, ketu.siderealLongitude) : null;

  const grahanHits: Array<{ label: string; labelHi: string; orb: number; sign: string; signHi: string; signIdx: number }> = [];
  if (sunRahuOrb !== null) grahanHits.push({ label: 'Surya Grahan (Sun–Rahu)', labelHi: 'सूर्य ग्रहण (सूर्य–राहु)', orb: sunRahuOrb, sign: sun.rashiName, signHi: rHi(sun.rashiIndex), signIdx: sun.rashiIndex });
  if (sunKetuOrb !== null) grahanHits.push({ label: 'Surya Grahan (Sun–Ketu)', labelHi: 'सूर्य ग्रहण (सूर्य–केतु)', orb: sunKetuOrb, sign: sun.rashiName, signHi: rHi(sun.rashiIndex), signIdx: sun.rashiIndex });
  if (moonRahuOrb !== null) grahanHits.push({ label: 'Chandra Grahan (Moon–Rahu)', labelHi: 'चंद्र ग्रहण (चंद्र–राहु)', orb: moonRahuOrb, sign: moon.rashiName, signHi: rHi(moon.rashiIndex), signIdx: moon.rashiIndex });
  if (moonKetuOrb !== null) grahanHits.push({ label: 'Chandra Grahan (Moon–Ketu)', labelHi: 'चंद्र ग्रहण (चंद्र–केतु)', orb: moonKetuOrb, sign: moon.rashiName, signHi: rHi(moon.rashiIndex), signIdx: moon.rashiIndex });

  const grahanPresent = grahanHits.length > 0;
  const tightestGrahanOrb = grahanPresent ? Math.min(...grahanHits.map((g) => g.orb)) : null;
  const grahanMitigations: string[] = [];
  const grahanMitigationsHi: string[] = [];
  if (grahanPresent && jupiterUnafflicted && grahanHits.some((g) => jupiterAspectsSign(g.signIdx))) {
    grahanMitigations.push('Unafflicted Jupiter aspects or conjoins the eclipsed luminary sign');
    grahanMitigationsHi.push('अपीड़ित बृहस्पति ग्रहणग्रस्त राशि पर दृष्टि या युति बनाए हुए हैं');
  }

  items.push({
    id: 'DOSHA-GRAHAN-19',
    name: 'Grahan Dosha (Surya / Chandra)',
    nameHi: 'ग्रहण दोष (सूर्य / चंद्र)',
    category: 'Dosha',
    present: grahanPresent,
    subtype: grahanPresent ? grahanHits.map((g) => g.label.split(' ')[0] + ' Grahan').join(' & ') : 'Eclipse Conjunction Check',
    subtypeHi: grahanPresent ? grahanHits.map((g) => g.labelHi.split(' ')[0] + ' ग्रहण').join(' एवं ') : 'ग्रहण युति परीक्षण',
    strength: tightestGrahanOrb !== null ? (tightestGrahanOrb <= 12 ? 'High' : 'Moderate') : 'Low',
    sourceRef: 'BPHS; Classical Nodal Eclipse Principles (Exact Degree Orb)',
    metricsSummary: grahanPresent
      ? grahanHits.map((g) => `${g.label} in ${g.sign} (orb ${formatDMS(g.orb)})`).join(' · ')
      : `Sun (${sun.rashiName}) & Moon (${moon.rashiName}) separate from Rahu (${rahu.rashiName}) / Ketu (${ketu.rashiName})`,
    metricsSummaryHi: grahanPresent
      ? grahanHits.map((g) => `${g.labelHi} ${g.signHi} राशि में (अंश अंतर ${formatDMS(g.orb)})`).join(' · ')
      : `सूर्य (${rHi(sun.rashiIndex)}) व चंद्र (${rHi(moon.rashiIndex)}) राहु (${rHi(rahu.rashiIndex)}) / केतु (${rHi(ketu.rashiIndex)}) से पृथक हैं`,
    conditionsMet: grahanPresent
      ? `${grahanHits.map((g) => `${g.label} in ${g.sign} at ${formatDMS(g.orb)} orb`).join('; ')}. ${tightestGrahanOrb! <= 12 ? 'Tight eclipse orb (≤12°) increases prominence.' : 'Wide same-sign orb (>12°) moderates eclipse intensity.'}`
      : 'Neither Sun nor Moon shares a Rashi with Rahu or Ketu.',
    conditionsMetHi: grahanPresent
      ? `${grahanHits.map((g) => `${g.signHi} राशि में ${g.labelHi} (${formatDMS(g.orb)} अंतर)`).join('; ')}। ${tightestGrahanOrb! <= 12 ? 'सघन अंश अंतर (≤12°) प्रभाव को प्रबल बनाता है।' : 'विस्तृत अंश अंतर (>12°) से तीव्रता मध्यम रहती है।'}`
      : 'सूर्य अथवा चंद्रमा की राहु या केतु के साथ किसी भी राशि में युति नहीं है।',
    cancellationsApplied: grahanMitigations,
    cancellationsAppliedHi: grahanMitigationsHi,
    cancellationsChecked: ['Exact ≤12° tight eclipse orb', 'Unafflicted Jupiter aspect/conjunction'],
    cancellationsCheckedHi: ['सटीक ≤12° ग्रहण अंश अंतर', 'अपीड़ित बृहस्पति की दृष्टि/युति'],
    interpretation: grahanPresent
      ? 'Nodal conjunction with a luminary intensifies introspection, ambition, or emotional sensitivity; conscious clarity and steady focus transform this into deep insight.'
      : 'Luminaries are free from nodal Grahan conjunction.',
    interpretationHi: grahanPresent
      ? 'सूर्य या चंद्र के साथ राहु-केतु की युति अंतर्मुखता व भावनात्मक संवेदनशीलता बढ़ाती है; नियमित साधना व स्पष्ट लक्ष्य से यह गहन अंतर्दृष्टि में बदलती है।'
      : 'सूर्य एवं चंद्रमा ग्रहण दोष से पूर्णतः मुक्त हैं।',
    remedy: grahanPresent
      ? getGrahanDoshaRemedy(sunRahuOrb !== null || sunKetuOrb !== null, moonRahuOrb !== null || moonKetuOrb !== null)
      : undefined,
  });

  // 14. Shrapit Dosha (Saturn + Rahu Conjunction with Exact Degree Orb)
  const shrapitPresent = saturn.rashiIndex === rahu.rashiIndex;
  const shrapitOrb = shrapitPresent ? angularDistanceDeg(saturn.siderealLongitude, rahu.siderealLongitude) : null;
  const shrapitMitigations: string[] = [];
  const shrapitMitigationsHi: string[] = [];
  if (shrapitPresent) {
    if (['Own Sign', 'Moolatrikona', 'Exalted'].includes(saturn.dignity)) {
      shrapitMitigations.push(`Saturn is dignified (${saturn.dignity} in ${saturn.rashiName})`);
      shrapitMitigationsHi.push(`शनि ${rHi(saturn.rashiIndex)} राशि में सबल (${dHi(saturn.dignity)}) हैं`);
    }
    if (jupiterUnafflicted && jupiterAspectsSign(saturn.rashiIndex)) {
      shrapitMitigations.push('Unafflicted Jupiter aspects or conjoins Saturn–Rahu');
      shrapitMitigationsHi.push('अपीड़ित बृहस्पति की शनि–राहु युति पर दृष्टि या युति है');
    }
  }
  const shrapitCancelled = shrapitPresent && shrapitMitigations.length >= 2;

  items.push({
    id: 'DOSHA-SHRAPIT-20',
    name: 'Shrapit Dosha (Saturn–Rahu)',
    nameHi: 'श्रापित दोष (शनि–राहु युति)',
    category: 'Dosha',
    present: shrapitPresent,
    cancelled: shrapitCancelled,
    subtype: shrapitPresent && shrapitOrb !== null ? (shrapitOrb <= 10 ? 'Tight Conjunction (≤10°)' : 'Same-Sign Conjunction (>10°)') : undefined,
    subtypeHi: shrapitPresent && shrapitOrb !== null ? (shrapitOrb <= 10 ? 'सघन युति (≤10°)' : 'समान-राशि युति (>10°)') : undefined,
    strength: shrapitPresent && !shrapitCancelled ? (shrapitOrb! <= 10 ? 'High' : 'Moderate') : 'Low',
    sourceRef: 'Traditional Vedic Jyotish (Shani–Rahu Yuti)',
    metricsSummary: shrapitPresent && shrapitOrb !== null
      ? `Saturn & Rahu in ${saturn.rashiName} (H${saturn.houseWholeSign}) · Orb ${formatDMS(shrapitOrb)}`
      : `Saturn in ${saturn.rashiName} (H${saturn.houseWholeSign}) · Rahu in ${rahu.rashiName} (H${rahu.houseWholeSign})`,
    metricsSummaryHi: shrapitPresent && shrapitOrb !== null
      ? `शनि व राहु ${rHi(saturn.rashiIndex)} (भाव ${saturn.houseWholeSign}) · अंश अंतर ${formatDMS(shrapitOrb)}`
      : `शनि ${rHi(saturn.rashiIndex)} (भाव ${saturn.houseWholeSign}) · राहु ${rHi(rahu.rashiIndex)} (भाव ${rahu.houseWholeSign})`,
    conditionsMet: shrapitPresent && shrapitOrb !== null
      ? `Saturn and Rahu conjoin in ${saturn.rashiName} (House ${saturn.houseWholeSign}) with exact separation ${formatDMS(shrapitOrb)}.`
      : 'Saturn and Rahu occupy separate signs — Shrapit Dosha is not formed.',
    conditionsMetHi: shrapitPresent && shrapitOrb !== null
      ? `शनि और राहु ${rHi(saturn.rashiIndex)} राशि (भाव ${saturn.houseWholeSign}) में ${formatDMS(shrapitOrb)} के अंश अंतर पर युति में हैं।`
      : 'शनि और राहु भिन्न राशियों में हैं — श्रापित दोष नहीं बनता।',
    cancellationsApplied: shrapitMitigations,
    cancellationsAppliedHi: shrapitMitigationsHi,
    cancellationsChecked: ['Exact ≤10° tight orb', 'Saturn own/exalted dignity', 'Unafflicted Jupiter aspect/conjunction'],
    cancellationsCheckedHi: ['सटीक ≤10° युति अंतर', 'शनि स्वराशि/उच्च बल', 'अपीड़ित बृहस्पति दृष्टि/युति'],
    interpretation: shrapitPresent
      ? 'Saturn–Rahu conjunction demands patient persistence and ethical clarity, often delaying rewards before yielding durable mastery.'
      : 'No Saturn–Rahu Shrapit conjunction is present.',
    interpretationHi: shrapitPresent
      ? 'शनि–राहु युति धैर्य, नैतिक स्पष्टता और निरंतर कर्म की अपेक्षा रखती है; प्रारंभिक विलंब के पश्चात स्थायी उपलब्धि प्रदान करती है।'
      : 'कुंडली में शनि–राहु श्रापित दोष उपस्थित नहीं है।',
    remedy: shrapitPresent ? getShrapitDoshaRemedy() : undefined,
  });

  // 15. Guru Chandal Yoga (Exact Degree Orb)
  const gcWithRahu = jupiter.rashiIndex === rahu.rashiIndex;
  const gcWithKetu = jupiter.rashiIndex === ketu.rashiIndex;
  const guruChandal = gcWithRahu || gcWithKetu;
  const gcNode = gcWithRahu ? rahu : ketu;
  const gcOrb = guruChandal ? angularDistanceDeg(jupiter.siderealLongitude, gcNode.siderealLongitude) : null;
  const gcMitigations: string[] = [];
  const gcMitigationsHi: string[] = [];
  if (guruChandal && ['Own Sign', 'Moolatrikona', 'Exalted'].includes(jupiter.dignity)) {
    gcMitigations.push(`Jupiter is dignified (${jupiter.dignity} in ${jupiter.rashiName})`);
    gcMitigationsHi.push(`बृहस्पति ${rHi(jupiter.rashiIndex)} में सबल (${dHi(jupiter.dignity)}) हैं`);
  }
  const gcCancelled = guruChandal && gcMitigations.length > 0 && (gcOrb ?? 30) > 10;

  items.push({
    id: 'DOSHA-GC-15',
    name: 'Guru Chandal Yoga / Dosha',
    nameHi: 'गुरु चांडाल योग / दोष',
    category: 'Dosha',
    present: guruChandal,
    cancelled: gcCancelled,
    subtype: guruChandal ? `Jupiter–${gcNode.id}` : undefined,
    subtypeHi: guruChandal ? `बृहस्पति–${pHi(gcNode.id)}` : undefined,
    strength: guruChandal ? ((gcOrb ?? 30) <= 10 ? 'High' : 'Moderate') : 'Low',
    sourceRef: 'Traditional Jyotish Commentary (Guru–Rahu/Ketu Yuti)',
    metricsSummary: guruChandal && gcOrb !== null
      ? `Jupiter & ${gcNode.id} in ${jupiter.rashiName} (H${jupiter.houseWholeSign}) · Orb ${formatDMS(gcOrb)}`
      : `Jupiter in ${jupiter.rashiName} (H${jupiter.houseWholeSign}) — free of nodal conjunction`,
    metricsSummaryHi: guruChandal && gcOrb !== null
      ? `बृहस्पति व ${pHi(gcNode.id)} ${rHi(jupiter.rashiIndex)} (भाव ${jupiter.houseWholeSign}) · अंश अंतर ${formatDMS(gcOrb)}`
      : `बृहस्पति ${rHi(jupiter.rashiIndex)} (भाव ${jupiter.houseWholeSign}) — राहु-केतु युति से मुक्त`,
    conditionsMet: guruChandal && gcOrb !== null
      ? `Jupiter conjoins ${gcNode.id} in ${jupiter.rashiName} (House ${jupiter.houseWholeSign}) at ${formatDMS(gcOrb)} orb.`
      : 'Jupiter is not conjoined with Rahu or Ketu.',
    conditionsMetHi: guruChandal && gcOrb !== null
      ? `बृहस्पति ${rHi(jupiter.rashiIndex)} राशि (भाव ${jupiter.houseWholeSign}) में ${pHi(gcNode.id)} के साथ ${formatDMS(gcOrb)} अंतर पर युति में हैं।`
      : 'बृहस्पति राहु या केतु के साथ युति में नहीं हैं।',
    cancellationsApplied: gcMitigations,
    cancellationsAppliedHi: gcMitigationsHi,
    cancellationsChecked: ['Exact ≤10° tight orb', 'Jupiter own/exalted dignity'],
    cancellationsCheckedHi: ['सटीक ≤10° युति अंतर', 'बृहस्पति स्वराशि/उच्च बल'],
    interpretation: guruChandal
      ? 'Blends traditional wisdom with unconventional inquiry; can yield original breakthroughs when anchored by mentorship and ethics.'
      : 'Jupiter operates independently of nodal conjunction.',
    interpretationHi: guruChandal
      ? 'यह पारंपरिक ज्ञान को अपरंपरागत चिंतन से जोड़ता है; सद्गुरु के मार्गदर्शन व नैतिकता से मौलिक सफलता देता है।'
      : 'बृहस्पति राहु–केतु युति से पूर्णतः स्वतंत्र हैं।',
    remedy: guruChandal ? getGuruChandalRemedy() : undefined,
  });

  // 16. Pitra Dosha — Multi-Pillar Classical Calibration (9th House, 9th Lord, Sun/Moon Nodal Affliction)
  const ninthSign = (ascSign + 8) % 12;
  const ninthLordId = lordOfHouse(9);
  const ninthLord = getP(ninthLordId);
  const pitraTriggers: string[] = [];
  const pitraTriggersHi: string[] = [];

  if (sun.rashiIndex === rahu.rashiIndex || sun.rashiIndex === ketu.rashiIndex) {
    const node = sun.rashiIndex === rahu.rashiIndex ? rahu : ketu;
    const orbStr = formatDMS(angularDistanceDeg(sun.siderealLongitude, node.siderealLongitude));
    pitraTriggers.push(`Sun (Pitru Karaka) conjoined with ${node.id} in ${sun.rashiName} (orb ${orbStr})`);
    pitraTriggersHi.push(`पितृकारक सूर्य ${rHi(sun.rashiIndex)} राशि में ${pHi(node.id)} के साथ युति में (अंतर ${orbStr})`);
  }
  if ((moon.rashiIndex === rahu.rashiIndex || moon.rashiIndex === ketu.rashiIndex) && [1, 9].includes(moon.houseWholeSign)) {
    pitraTriggers.push(`Moon conjoined with nodal axis in House ${moon.houseWholeSign}`);
    pitraTriggersHi.push(`भाव ${moon.houseWholeSign} में चंद्रमा की राहु–केतु अक्ष के साथ युति`);
  }
  if (rahu.houseWholeSign === 9 || ketu.houseWholeSign === 9) {
    const n9 = rahu.houseWholeSign === 9 ? 'Rahu' : 'Ketu';
    pitraTriggers.push(`${n9} occupies the 9th house (${RASHIS[ninthSign].en})`);
    pitraTriggersHi.push(`नवम भाव (${rHi(ninthSign)}) में ${pHi(n9)} की उपस्थिति`);
  }
  if (saturn.houseWholeSign === 9 && sun.rashiIndex === saturn.rashiIndex) {
    pitraTriggers.push('Sun and Saturn conjoin in the 9th house');
    pitraTriggersHi.push('नवम भाव में सूर्य और शनि की युति');
  }
  if (
    ninthLord.rashiIndex === rahu.rashiIndex ||
    ninthLord.rashiIndex === ketu.rashiIndex ||
    ([6, 8, 12].includes(ninthLord.houseWholeSign) && ninthLord.rashiIndex === saturn.rashiIndex)
  ) {
    pitraTriggers.push(`9th lord ${ninthLordId} is afflicted by nodal/Dusthana Saturn conjunction in House ${ninthLord.houseWholeSign}`);
    pitraTriggersHi.push(`नवमेश ${pHi(ninthLordId)} भाव ${ninthLord.houseWholeSign} में राहु–केतु या दुस्थान शनि से पीड़ित हैं`);
  }

  const pitraDosha = pitraTriggers.length > 0;
  const pitraMitigations: string[] = [];
  const pitraMitigationsHi: string[] = [];
  if (pitraDosha && jupiterUnafflicted && (jupiterAspectsSign(ninthSign) || jupiterAspectsSign(ninthLord.rashiIndex))) {
    pitraMitigations.push(`Unafflicted Jupiter protects 9th house / 9th lord (${ninthLordId}) via aspect or placement`);
    pitraMitigationsHi.push(`अपीड़ित बृहस्पति नवम भाव / नवमेश (${pHi(ninthLordId)}) को दृष्टि या स्थिति से संरक्षण दे रहे हैं`);
  }
  const pitraCancelled = pitraDosha && pitraTriggers.length === 1 && pitraMitigations.length > 0;

  items.push({
    id: 'DOSHA-PITRA-16',
    name: 'Pitra Dosha',
    nameHi: 'पितृ दोष',
    category: 'Dosha',
    present: pitraDosha,
    cancelled: pitraCancelled,
    subtype: pitraDosha ? `${pitraTriggers.length} Classical Pillar${pitraTriggers.length > 1 ? 's' : ''} Triggered` : '9th House & Pitru Karaka Audit',
    subtypeHi: pitraDosha ? `${pitraTriggersHi.length} शास्त्रीय आधार सक्रिय` : 'नवम भाव एवं पितृकारक परीक्षण',
    strength: pitraDosha && !pitraCancelled ? (pitraTriggers.length >= 2 ? 'High' : 'Moderate') : 'Low',
    sourceRef: 'BPHS (9th House, 9th Lord & Pitru Karaka Affliction Rules)',
    metricsSummary: `9th House: ${RASHIS[ninthSign].en} (Lord: ${ninthLordId} in H${ninthLord.houseWholeSign}) · Sun in H${sun.houseWholeSign} (${sun.rashiName})`,
    metricsSummaryHi: `नवम भाव: ${rHi(ninthSign)} (स्वामी: ${pHi(ninthLordId)} भाव ${ninthLord.houseWholeSign} में) · सूर्य भाव ${sun.houseWholeSign} (${rHi(sun.rashiIndex)})`,
    conditionsMet: pitraDosha
      ? pitraTriggers.join('; ') + '.'
      : `9th house (${RASHIS[ninthSign].en}), 9th lord (${ninthLordId}), and Sun are free of primary nodal Pitra Dosha afflictions.`,
    conditionsMetHi: pitraDosha
      ? pitraTriggersHi.join('; ') + '।'
      : `नवम भाव (${rHi(ninthSign)}), नवमेश (${pHi(ninthLordId)}) और सूर्य प्रमुख पितृ दोष पीड़ा से मुक्त हैं।`,
    cancellationsApplied: pitraMitigations,
    cancellationsAppliedHi: pitraMitigationsHi,
    cancellationsChecked: ['Sun–Rahu/Ketu conjunction', '9th house Rahu/Ketu', '9th lord nodal/Dusthana affliction', 'Unafflicted Jupiter protection to 9th'],
    cancellationsCheckedHi: ['सूर्य–राहु/केतु युति', 'नवम भाव में राहु/केतु', 'नवमेश की राहु/दुस्थान शनि पीड़ा', 'नवम भाव पर अपीड़ित गुरु रक्षा'],
    interpretation: pitraCancelled
      ? 'Single mild Pitra indicator is significantly mitigated by unafflicted Jupiter’s protection on the 9th house of dharma and lineage.'
      : pitraDosha
      ? 'Highlights ancestral responsibilities, mentorship karma, and steady perseverance in leadership and family stewardship.'
      : 'No primary Pitra Dosha indicators are formed.',
    interpretationHi: pitraCancelled
      ? 'एकमात्र सौम्य पितृ संकेत पर अपीड़ित बृहस्पति के नवम भाव संरक्षण से दोष शांत होता है।'
      : pitraDosha
      ? 'यह पूर्वजों के प्रति कर्तव्य, तर्पण व परिवार के दायित्व को दर्शाता है; शास्त्रीय पितृ शांति से बाधाएँ दूर होती हैं।'
      : 'कुंडली में कोई प्रमुख पितृ दोष नहीं बनता।',
    remedy: pitraDosha ? getPitraDoshaRemedy() : undefined,
  });

  return items;
}

/**
 * Birth Time Rectification Helper (Pranapada, Kunda, and Gulika per BPHS Ch. 3).
 */
export function computeBTRHelper(
  astro: AstronomicalContext,
  vedicPlanets: PlanetPosition[],
): {
  pranapadaSign: string;
  pranapadaDeg: number;
  kundaSign: string;
  kundaDeg: number;
  gulikaSign: string;
  gulikaDeg: number;
  rectificationHint: string;
} {
  const sun = vedicPlanets.find((p) => p.id === 'Sun')!;
  const moon = vedicPlanets.find((p) => p.id === 'Moon')!;
  const srMs = astro.sunriseUtc ? new Date(astro.sunriseUtc).getTime() : astro.utcDate.getTime() - 6 * 3600000;
  let hoursSinceSunrise = (astro.utcDate.getTime() - srMs) / 3600000;
  if (hoursSinceSunrise < 0) hoursSinceSunrise += 24;

  // Vighatikas = hours * 150; Pranapada advances 10° per 15 vighatikas (= 40°/hour)
  const sunMod = sun.rashiIndex % 3; // 0=Movable(+0), 1=Fixed(+240), 2=Dual(+120)
  const baseSun = norm360(sun.siderealLongitude + (sunMod === 1 ? 240 : sunMod === 2 ? 120 : 0));
  const pranapadaLon = norm360(baseSun + hoursSinceSunrise * 40);
  const pranapadaSignIdx = Math.floor(pranapadaLon / 30) % 12;

  // Kunda = Ascendant * 81 mod 360 (must fall in trine to Moon sign for BTR check)
  const kundaLon = norm360(astro.ascendantSidereal * 81);
  const kundaSignIdx = Math.floor(kundaLon / 30) % 12;

  // Gulika (Saturn's portion of day/night divided into 8 segments)
  const weekday = astro.utcDate.getUTCDay();
  const daySeg = [6, 5, 4, 3, 2, 1, 0][weekday]; // Sun=7th(idx 6)...Sat=1st(idx 0)
  const nightSeg = [2, 1, 0, 6, 5, 4, 3][weekday];
  const dayDur = astro.dayDurationHours ?? 12;
  const gulikaOffsetHrs = astro.isDayBirth ? (daySeg / 8) * dayDur : dayDur + (nightSeg / 8) * (24 - dayDur);
  const gulikaLon = norm360(astro.ascendantSidereal + (gulikaOffsetHrs - hoursSinceSunrise) * 15);
  const gulikaSignIdx = Math.floor(gulikaLon / 30) % 12;

  const ascSignIdx = Math.floor(astro.ascendantSidereal / 30) % 12;
  const ppDiff = ((pranapadaSignIdx - ascSignIdx + 12) % 12) + 1;
  const kundaMoonDiff = ((kundaSignIdx - moon.rashiIndex + 12) % 12) + 1;
  const ppTrine = [1, 5, 9, 7].includes(ppDiff);
  const kundaTrine = [1, 5, 9].includes(kundaMoonDiff);

  const rectificationHint =
    ppTrine && kundaTrine
      ? 'Both Pranapada (trine/7th to Lagna) and Kunda (trine to Moon) align with classical BPHS human-birth BTR checks.'
      : ppTrine
      ? `Pranapada aligns (${RASHIS[pranapadaSignIdx].en}); Kunda (${RASHIS[kundaSignIdx].en}) is house ${kundaMoonDiff} from Moon — minor ±1–3 min BTR refinement may be checked.`
      : `Pranapada falls in house ${ppDiff} from Lagna (${RASHIS[pranapadaSignIdx].en}); if birth time is approximate, check ±2–6 minutes against life events.`;

  return {
    pranapadaSign: RASHIS[pranapadaSignIdx].en,
    pranapadaDeg: pranapadaLon % 30,
    kundaSign: RASHIS[kundaSignIdx].en,
    kundaDeg: kundaLon % 30,
    gulikaSign: RASHIS[gulikaSignIdx].en,
    gulikaDeg: gulikaLon % 30,
    rectificationHint,
  };
}
