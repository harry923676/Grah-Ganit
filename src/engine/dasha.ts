import { ASHTOTTARI_ORDER, NAKSHATRAS, OWN_SIGNS, RASHIS, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS, YOGINI_ORDER } from './constants.ts';
import type { AstronomicalContext, DashaNode, DashaSummary, PlanetPosition, VedicPlanetId } from './types.ts';

function addDays(isoDate: string, days: number): string {
  const ms = Date.parse(isoDate) + days * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

function isDateBetween(targetIso: string, startIso: string, endIso: string): boolean {
  return targetIso >= startIso && targetIso < endIso;
}

/**
 * Expands any Vimshottari DashaNode (level 1..4) into its 9 child sub-periods (up to level 5 Prana).
 */
export function expandVimshottariChildren(
  parent: DashaNode,
  referenceDateIso = new Date().toISOString().slice(0, 10),
): DashaNode[] {
  if (parent.system !== 'Vimshottari' || parent.level >= 5) return [];
  const startLord = parent.lord as VedicPlanetId;
  const startIdx = VIMSHOTTARI_ORDER.indexOf(startLord);
  if (startIdx < 0) return [];

  const nextLevel = (parent.level + 1) as 2 | 3 | 4 | 5;
  const startMs = Date.parse(parent.startDate);
  let cursorDays = 0;
  const children: DashaNode[] = [];

  for (let i = 0; i < 9; i++) {
    const lord = VIMSHOTTARI_ORDER[(startIdx + i) % 9];
    const frac = VIMSHOTTARI_YEARS[lord] / 120;
    const dur = parent.durationDays * frac;
    const cStart = new Date(startMs + cursorDays * 86400000).toISOString().slice(0, 10);
    cursorDays += dur;
    const cEnd = new Date(startMs + cursorDays * 86400000).toISOString().slice(0, 10);

    children.push({
      system: 'Vimshottari',
      level: nextLevel,
      lord,
      startDate: cStart,
      endDate: cEnd,
      durationDays: dur,
      isCurrent: isDateBetween(referenceDateIso, cStart, cEnd),
    });
  }

  return children;
}

/**
 * Expands Yogini Mahadasha into 8 Yogini Antardashas.
 */
export function expandYoginiChildren(
  parent: DashaNode,
  referenceDateIso = new Date().toISOString().slice(0, 10),
): DashaNode[] {
  if (parent.system !== 'Yogini' || parent.level >= 2) return [];
  const startIdx = YOGINI_ORDER.findIndex((y) => `${y.name} (${y.lord})` === parent.lord);
  if (startIdx < 0) return [];
  const startMs = Date.parse(parent.startDate);
  let cursorDays = 0;

  return Array.from({ length: 8 }, (_, i) => {
    const y = YOGINI_ORDER[(startIdx + i) % 8];
    const dur = (parent.durationDays * y.years) / 36;
    const cStart = new Date(startMs + cursorDays * 86400000).toISOString().slice(0, 10);
    cursorDays += dur;
    const cEnd = new Date(startMs + cursorDays * 86400000).toISOString().slice(0, 10);
    return {
      system: 'Yogini' as const,
      level: 2 as const,
      lord: `${y.name} (${y.lord})`,
      startDate: cStart,
      endDate: cEnd,
      durationDays: dur,
      isCurrent: isDateBetween(referenceDateIso, cStart, cEnd),
    };
  });
}

/**
 * Expands Ashtottari Mahadasha into 8 Antardashas.
 */
export function expandAshtottariChildren(
  parent: DashaNode,
  referenceDateIso = new Date().toISOString().slice(0, 10),
): DashaNode[] {
  if (parent.system !== 'Ashtottari' || parent.level >= 2) return [];
  const startIdx = ASHTOTTARI_ORDER.findIndex((a) => a.lord === parent.lord);
  if (startIdx < 0) return [];
  const startMs = Date.parse(parent.startDate);
  let cursorDays = 0;

  return Array.from({ length: 8 }, (_, i) => {
    const a = ASHTOTTARI_ORDER[(startIdx + i) % 8];
    const dur = (parent.durationDays * a.years) / 108;
    const cStart = new Date(startMs + cursorDays * 86400000).toISOString().slice(0, 10);
    cursorDays += dur;
    const cEnd = new Date(startMs + cursorDays * 86400000).toISOString().slice(0, 10);
    return {
      system: 'Ashtottari' as const,
      level: 2 as const,
      lord: a.lord,
      startDate: cStart,
      endDate: cEnd,
      durationDays: dur,
      isCurrent: isDateBetween(referenceDateIso, cStart, cEnd),
    };
  });
}

/**
 * Expands Jaimini Char Mahadasha into 12 equal sign Antardashas.
 */
export function expandCharChildren(
  parent: DashaNode,
  referenceDateIso = new Date().toISOString().slice(0, 10),
): DashaNode[] {
  if (parent.system !== 'Char' || parent.level >= 2) return [];
  const signIdx = RASHIS.findIndex((r) => r.en === parent.lord);
  if (signIdx < 0) return [];
  const direct = [0, 1, 2, 6, 7, 8].includes(signIdx); // Samapada/Vishamapada direction
  const startMs = Date.parse(parent.startDate);
  const seg = parent.durationDays / 12;

  return Array.from({ length: 12 }, (_, i) => {
    const s = direct ? (signIdx + i + 1) % 12 : (signIdx - i - 1 + 24) % 12;
    const cStart = new Date(startMs + i * seg * 86400000).toISOString().slice(0, 10);
    const cEnd = new Date(startMs + (i + 1) * seg * 86400000).toISOString().slice(0, 10);
    return {
      system: 'Char' as const,
      level: 2 as const,
      lord: RASHIS[s].en,
      startDate: cStart,
      endDate: cEnd,
      durationDays: seg,
      isCurrent: isDateBetween(referenceDateIso, cStart, cEnd),
    };
  });
}

/**
 * Computes all 4 Dasha systems (Vimshottari, Yogini, Ashtottari, Jaimini Char)
 * from exact birth Moon longitude, birth date, and year-length convention.
 */
export function computeAllDashas(
  astro: AstronomicalContext,
  vedicPlanets: PlanetPosition[],
  dashaYearDays = 365.25,
  referenceDateIso = new Date().toISOString().slice(0, 10),
): DashaSummary {
  const moon = vedicPlanets.find((p) => p.id === 'Moon')!;
  const sun = vedicPlanets.find((p) => p.id === 'Sun')!;
  const birthIso = astro.utcDate.toISOString().slice(0, 10);

  // 1. Vimshottari Dasha
  const nakSpan = 360 / 27;
  const nakIdx = moon.nakshatraIndex;
  const elapsedFrac = (moon.siderealLongitude - nakIdx * nakSpan) / nakSpan;
  const remainingFrac = Math.max(0, Math.min(1, 1 - elapsedFrac));
  const birthLord = NAKSHATRAS[nakIdx].lord;
  const birthTotalYears = VIMSHOTTARI_YEARS[birthLord];
  const balanceYearsFloat = birthTotalYears * remainingFrac;

  const balYears = Math.floor(balanceYearsFloat);
  const remAfterY = (balanceYearsFloat - balYears) * 12;
  const balMonths = Math.floor(remAfterY);
  const balDays = Math.round((remAfterY - balMonths) * 30);

  const startOrderIdx = VIMSHOTTARI_ORDER.indexOf(birthLord);
  // Anchor virtual start of the birth Mahadasha before birth for exact sub-period alignment
  const elapsedDaysBirthMD = birthTotalYears * elapsedFrac * dashaYearDays;
  const birthMs = astro.utcDate.getTime();
  let cursorMs = birthMs - elapsedDaysBirthMD * 86400000;

  const vimshottariMahadashas: DashaNode[] = [];
  for (let i = 0; i < 9; i++) {
    const lord = VIMSHOTTARI_ORDER[(startOrderIdx + i) % 9];
    const durDays = VIMSHOTTARI_YEARS[lord] * dashaYearDays;
    const sIso = new Date(i === 0 ? birthMs : cursorMs).toISOString().slice(0, 10);
    const eMs = cursorMs + durDays * 86400000;
    const eIso = new Date(eMs).toISOString().slice(0, 10);
    vimshottariMahadashas.push({
      system: 'Vimshottari',
      level: 1,
      lord,
      startDate: sIso,
      endDate: eIso,
      durationDays: i === 0 ? (eMs - birthMs) / 86400000 : durDays,
      isCurrent: isDateBetween(referenceDateIso, sIso, eIso),
    });
    cursorMs = eMs;
  }

  // 2. Yogini Dasha (36-year cycle, 3 full cycles = 108 years)
  const yoginiStartIdx = (nakIdx + 1 + 3) % 8; // Ashwini(1)+3=4 -> Bhramari; standard BPHS formula
  const yoginiFirst = YOGINI_ORDER[yoginiStartIdx];
  let yCursorMs = birthMs - yoginiFirst.years * elapsedFrac * dashaYearDays * 86400000;
  const yoginiMahadashas: DashaNode[] = [];
  for (let i = 0; i < 24; i++) {
    const y = YOGINI_ORDER[(yoginiStartIdx + i) % 8];
    const durDays = y.years * dashaYearDays;
    const sIso = new Date(i === 0 ? birthMs : yCursorMs).toISOString().slice(0, 10);
    const eMs = yCursorMs + durDays * 86400000;
    const eIso = new Date(eMs).toISOString().slice(0, 10);
    yoginiMahadashas.push({
      system: 'Yogini',
      level: 1,
      lord: `${y.name} (${y.lord})`,
      startDate: sIso,
      endDate: eIso,
      durationDays: i === 0 ? (eMs - birthMs) / 86400000 : durDays,
      isCurrent: isDateBetween(referenceDateIso, sIso, eIso),
    });
    yCursorMs = eMs;
  }

  // 3. Ashtottari Dasha (108-year cycle)
  const moonSunDiff = ((moon.siderealLongitude - sun.siderealLongitude) % 360 + 360) % 360;
  const isShukla = moonSunDiff < 180;
  const ashtottariApplicable = (isShukla && !astro.isDayBirth) || (!isShukla && astro.isDayBirth);
  const ashtottariReason = ashtottariApplicable
    ? isShukla
      ? 'Applicable (Shukla Paksha night birth per BPHS Ch. 46).'
      : 'Applicable (Krishna Paksha day birth per BPHS Ch. 46).'
    : `Standard condition not met (${isShukla ? 'Shukla day' : 'Krishna night'} birth); shown for reference.`;

  // Map 27 nakshatras starting from Ardra(5) into 8 groups of (4,3,4,3,4,3,4,3)
  const offsetFromArdra = (nakIdx - 5 + 27) % 27;
  const ashGroupBounds = [4, 7, 11, 14, 18, 21, 24, 27];
  let ashIdx = ashGroupBounds.findIndex((b) => offsetFromArdra < b);
  if (ashIdx < 0) ashIdx = 0;
  const groupStart = ashIdx === 0 ? 0 : ashGroupBounds[ashIdx - 1];
  const groupLen = ashGroupBounds[ashIdx] - groupStart;
  const ashElapsedFrac = (offsetFromArdra - groupStart + elapsedFrac) / groupLen;
  let aCursorMs = birthMs - ASHTOTTARI_ORDER[ashIdx].years * ashElapsedFrac * dashaYearDays * 86400000;

  const ashtottariMahadashas: DashaNode[] = [];
  for (let i = 0; i < 8; i++) {
    const a = ASHTOTTARI_ORDER[(ashIdx + i) % 8];
    const durDays = a.years * dashaYearDays;
    const sIso = new Date(i === 0 ? birthMs : aCursorMs).toISOString().slice(0, 10);
    const eMs = aCursorMs + durDays * 86400000;
    const eIso = new Date(eMs).toISOString().slice(0, 10);
    ashtottariMahadashas.push({
      system: 'Ashtottari',
      level: 1,
      lord: a.lord,
      startDate: sIso,
      endDate: eIso,
      durationDays: i === 0 ? (eMs - birthMs) / 86400000 : durDays,
      isCurrent: isDateBetween(referenceDateIso, sIso, eIso),
    });
    aCursorMs = eMs;
  }

  // 4. Jaimini Char Dasha (K.N. Rao / Parashari method)
  const ascSign = Math.floor(astro.ascendantSidereal / 30) % 12;
  const ninthSign = (ascSign + 8) % 12;
  // Direct progression if 9th sign is Vishamapada (Ar,Ta,Ge,Li,Sc,Sg), else reverse
  const directProgression = [0, 1, 2, 6, 7, 8].includes(ninthSign);
  const directCountSigns = [0, 1, 2, 6, 7, 8];

  const getStrongerLord = (signIdx: number): VedicPlanetId => {
    if (signIdx === 7) {
      // Scorpio: Mars vs Ketu (more planets conjoined or higher degree wins)
      const mars = vedicPlanets.find((p) => p.id === 'Mars')!;
      const ketu = vedicPlanets.find((p) => p.id === 'Ketu')!;
      const mCount = vedicPlanets.filter((p) => p.rashiIndex === mars.rashiIndex).length;
      const kCount = vedicPlanets.filter((p) => p.rashiIndex === ketu.rashiIndex).length;
      if (mCount !== kCount) return mCount > kCount ? 'Mars' : 'Ketu';
      return mars.degreeInRashi >= ketu.degreeInRashi ? 'Mars' : 'Ketu';
    }
    if (signIdx === 10) {
      // Aquarius: Saturn vs Rahu
      const sat = vedicPlanets.find((p) => p.id === 'Saturn')!;
      const rah = vedicPlanets.find((p) => p.id === 'Rahu')!;
      const sCount = vedicPlanets.filter((p) => p.rashiIndex === sat.rashiIndex).length;
      const rCount = vedicPlanets.filter((p) => p.rashiIndex === rah.rashiIndex).length;
      if (sCount !== rCount) return sCount > rCount ? 'Saturn' : 'Rahu';
      return sat.degreeInRashi >= rah.degreeInRashi ? 'Saturn' : 'Rahu';
    }
    return RASHIS[signIdx].lord;
  };

  let cCursor = birthIso;
  const charMahadashas: DashaNode[] = [];
  for (let i = 0; i < 12; i++) {
    const signIdx = directProgression ? (ascSign + i) % 12 : (ascSign - i + 12) % 12;
    const lordId = getStrongerLord(signIdx);
    const lordP = vedicPlanets.find((p) => p.id === lordId)!;

    let years = 12;
    if (!OWN_SIGNS[lordId].includes(lordP.rashiIndex) || lordP.rashiIndex !== signIdx) {
      const countForward = directCountSigns.includes(signIdx);
      const dist = countForward
        ? (lordP.rashiIndex - signIdx + 12) % 12
        : (signIdx - lordP.rashiIndex + 12) % 12;
      years = dist === 0 ? 12 : dist;
    }
    if (lordP.dignity === 'Exalted') years = Math.min(12, years + 1);
    if (lordP.dignity === 'Debilitated') years = Math.max(1, years - 1);

    const durDays = years * dashaYearDays;
    const cEnd = addDays(cCursor, durDays);
    charMahadashas.push({
      system: 'Char',
      level: 1,
      lord: RASHIS[signIdx].en,
      startDate: cCursor,
      endDate: cEnd,
      durationDays: durDays,
      isCurrent: isDateBetween(referenceDateIso, cCursor, cEnd),
    });
    cCursor = cEnd;
  }

  return {
    vimshottariBalance: {
      lord: birthLord,
      years: balYears,
      months: balMonths,
      days: balDays,
      percentRemaining: Number((remainingFrac * 100).toFixed(2)),
    },
    vimshottariMahadashas,
    yoginiMahadashas,
    ashtottariApplicable,
    ashtottariReason,
    ashtottariMahadashas,
    charMahadashas,
  };
}
