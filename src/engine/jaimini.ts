import { RASHIS, SEVEN_PLANETS } from './constants.ts';
import type { DivisionalChart, JaiminiData, PlanetPosition, SevenPlanetId } from './types.ts';

const KARAKA_LABELS: Array<{ code: 'AK' | 'AmK' | 'BK' | 'MK' | 'PK' | 'GK' | 'DK'; name: string }> = [
  { code: 'AK', name: 'Atmakaraka (Soul & Self)' },
  { code: 'AmK', name: 'Amatyakaraka (Career & Mind)' },
  { code: 'BK', name: 'Bhratrikaraka (Siblings & Guru)' },
  { code: 'MK', name: 'Matrikaraka (Mother & Assets)' },
  { code: 'PK', name: 'Putrakaraka (Progeny & Creativity)' },
  { code: 'GK', name: 'Gnatikaraka (Obstacles & Strife)' },
  { code: 'DK', name: 'Darakaraka (Spouse & Partners)' },
];

/**
 * Computes Bhava Arudha (Pada) for a house sign using Jaimini Sutras 1.1.29-30:
 * Count from house sign to its lord's sign, then count the same distance again.
 * Exception: If the resulting Arudha falls in the 1st or 7th from the house, advance 10 signs (9 steps).
 */
function computeArudha(houseSign: number, lordSign: number): number {
  const dist = (lordSign - houseSign + 12) % 12;
  let arudha = (lordSign + dist) % 12;
  const rel = (arudha - houseSign + 12) % 12;
  if (rel === 0 || rel === 6) {
    arudha = (arudha + 9) % 12; // 10th sign from the exception position
  }
  return arudha;
}

/**
 * Jaimini Rashi Drishti (Sign Aspects):
 * - Movable signs (0,3,6,9) aspect all Fixed signs (1,4,7,10) EXCEPT adjacent.
 * - Fixed signs (1,4,7,10) aspect all Movable signs (0,3,6,9) EXCEPT adjacent.
 * - Dual signs (2,5,8,11) aspect all other Dual signs.
 */
function getJaiminiRashiAspects(signIndex: number): number[] {
  const mod = signIndex % 3;
  const adjacent = [(signIndex + 1) % 12, (signIndex + 11) % 12];
  if (mod === 0) {
    return [1, 4, 7, 10].filter((s) => !adjacent.includes(s));
  }
  if (mod === 1) {
    return [0, 3, 6, 9].filter((s) => !adjacent.includes(s));
  }
  return [2, 5, 8, 11].filter((s) => s !== signIndex);
}

export function computeJaimini(
  ascSidereal: number,
  vedicPlanets: PlanetPosition[],
  d9Chart: DivisionalChart,
): JaiminiData {
  const ascSign = Math.floor(ascSidereal / 30) % 12;

  // 7-Karaka scheme (Parashara / Jaimini classic) sorted by descending degreeInRashi
  const seven = SEVEN_PLANETS.map((id) => vedicPlanets.find((p) => p.id === id)!);
  const sorted = [...seven].sort((a, b) => b.degreeInRashi - a.degreeInRashi);

  const charaKarakas = sorted.map((p, idx) => ({
    karaka: KARAKA_LABELS[idx].code,
    fullName: KARAKA_LABELS[idx].name,
    planet: p.id as SevenPlanetId,
    degreeInRashi: p.degreeInRashi,
    rashi: p.rashiName,
  }));

  const atmakaraka = charaKarakas[0].planet;
  const karakamshaSign = d9Chart.planets[atmakaraka].rashiIndex;
  const swamshaSign = karakamshaSign; // AK's Navamsha sign viewed in D9

  // Compute all 12 Bhava Arudhas (A1 = AL, A12 = UL)
  const bhavaArudhas = Array.from({ length: 12 }, (_, idx) => {
    const house = idx + 1;
    const hSign = (ascSign + idx) % 12;
    const lord = RASHIS[hSign].lord;
    const lordP = vedicPlanets.find((p) => p.id === lord)!;
    const arudhaSign = computeArudha(hSign, lordP.rashiIndex);
    const code = house === 1 ? 'AL (A1)' : house === 12 ? 'UL (A12)' : `A${house}`;
    return {
      house,
      code,
      signIndex: arudhaSign,
      signName: RASHIS[arudhaSign].en,
    };
  });

  const arudhaLagna = bhavaArudhas[0].signIndex;
  const upapadaLagna = bhavaArudhas[11].signIndex;

  const rashiAspects = RASHIS.map((r) => ({
    signIndex: r.index,
    signName: r.en,
    aspectsSigns: getJaiminiRashiAspects(r.index).map((s) => RASHIS[s].en),
  }));

  return {
    charaKarakas,
    atmakaraka,
    karakamshaSign,
    swamshaSign,
    arudhaLagna,
    upapadaLagna,
    bhavaArudhas,
    rashiAspects,
  };
}
