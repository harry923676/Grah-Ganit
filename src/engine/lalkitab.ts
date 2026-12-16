import { RASHIS } from './constants.ts';
import type { LalKitabData, LalKitabDebt, LalKitabPlanetRow, PlanetPosition, VedicPlanetId } from './types.ts';

/**
 * Authentic Lal Kitab Varshphal (Annual Progression) lookup table:
 * Given running age (1..120), returns new house (1..12) for each natal house (index 0..11 = natal house 1..12).
 * Pattern repeats every 12-year / 35-year classical Lal Kitab Muntha/Varshphal matrix (standard 12-year cycle mapping).
 */
const LAL_KITAB_VARSHPHAL_CYCLE: number[][] = [
  // Year mod 12 === 1 (Age 1, 13, 25, 37, 49, 61, 73...) -> Natal houses stay in same positions
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  // Year 2 (Age 2, 14, 26, 38...)
  [4, 8, 12, 1, 7, 10, 5, 2, 6, 11, 3, 9],
  // Year 3 (Age 3, 15, 27, 39...)
  [9, 11, 5, 7, 2, 12, 8, 4, 1, 6, 10, 3],
  // Year 4 (Age 4, 16, 28, 40...)
  [10, 5, 8, 2, 11, 4, 9, 1, 7, 3, 12, 6],
  // Year 5 (Age 5, 17, 29, 41...)
  [7, 4, 2, 9, 12, 11, 3, 6, 10, 1, 8, 5],
  // Year 6 (Age 6, 18, 30, 42...)
  [6, 9, 10, 3, 8, 1, 12, 7, 4, 2, 5, 11],
  // Year 7 (Age 7, 19, 31, 43...)
  [11, 1, 7, 10, 4, 5, 6, 12, 8, 9, 2, 3],
  // Year 8 (Age 8, 20, 32, 44...)
  [5, 6, 1, 11, 9, 3, 2, 10, 12, 8, 7, 4],
  // Year 9 (Age 9, 21, 33, 45...)
  [12, 10, 4, 6, 1, 9, 11, 3, 5, 7, 8, 2],
  // Year 10 (Age 10, 22, 34, 46...)
  [8, 3, 11, 5, 6, 2, 10, 9, 12, 4, 1, 7],
  // Year 11 (Age 11, 23, 35, 47...)
  [2, 7, 9, 12, 3, 8, 4, 5, 11, 10, 6, 1],
  // Year 12 (Age 12, 24, 36, 48...)
  [3, 12, 6, 8, 10, 7, 1, 11, 2, 5, 9, 4],
];

// Lal Kitab Pakka Ghar (Permanent House) & exaltation/debilitation house benchmarks
const LK_EXALT_HOUSE: Record<VedicPlanetId, number> = {
  Sun: 1, Moon: 2, Mars: 10, Mercury: 6, Jupiter: 4, Venus: 12, Saturn: 7, Rahu: 3, Ketu: 9,
};
const LK_DEBIL_HOUSE: Record<VedicPlanetId, number> = {
  Sun: 7, Moon: 8, Mars: 4, Mercury: 12, Jupiter: 10, Venus: 6, Saturn: 1, Rahu: 9, Ketu: 3,
};

const LK_HOUSE_REMEDIES: Record<VedicPlanetId, { benefic: string; malefic: string }> = {
  Sun: {
    benefic: 'Offer morning water to the rising Sun and maintain integrity in paternal duties.',
    malefic: 'Avoid bitterness at dusk, offer sweet water or jaggery respectfully, and keep copper utensils clean.',
  },
  Moon: {
    benefic: 'Honor mother and maternal elders; keep drinking water in a silver vessel.',
    malefic: 'Avoid hoarding stagnant water at home; offer white rice or milk donations on Mondays.',
  },
  Mars: {
    benefic: 'Channel vitality into disciplined physical exercise and loyal support of siblings.',
    malefic: 'Practice patience in speech, donate red lentils or sweet bread, and avoid ivory/thorny clutter.',
  },
  Mercury: {
    benefic: 'Nurture green plants, keep accounts transparent, and support students.',
    malefic: 'Feed birds soaked green moong, maintain oral hygiene, and honor sisters and aunts.',
  },
  Jupiter: {
    benefic: 'Apply a light saffron tilak and respect teachers, mentors, and sacred learning.',
    malefic: 'Offer yellow gram dal at a place of worship and avoid boastful promises.',
  },
  Venus: {
    benefic: 'Maintain clean attire, marital courtesy, and graceful domestic aesthetics.',
    malefic: 'Serve white cows or donate curd/white sweets on Fridays; avoid neglect of spouse.',
  },
  Saturn: {
    benefic: 'Treat workers and subordinates fairly; uphold punctual, patient effort.',
    malefic: 'Offer mustard oil lamp on Saturdays, avoid intoxicants, and help elderly or visually impaired people.',
  },
  Rahu: {
    benefic: 'Keep electronics and north-west corners uncluttered; rely on structured verification.',
    malefic: 'Avoid speculation or deceit, keep a small square piece of silver, and maintain harmony with in-laws.',
  },
  Ketu: {
    benefic: 'Cultivate quiet reflection, charitable service, and care for domestic dogs.',
    malefic: 'Donate warm blankets in winter, feed stray dogs, and avoid hasty breaks in commitments.',
  },
};

const LK_HOUSE_THEMES: Record<number, string> = {
  1: 'Self-authority, vitality, reputation, and direct personal agency',
  2: 'Family wealth, dharma-sthana, speech, and inherited resources',
  3: 'Courage, sibling ties, short journeys, and decisive initiative',
  4: 'Maternal grace, emotional peace, real estate, and liquid savings',
  5: 'Intellect, children, creative enterprise, and ancestral merit',
  6: 'Service, resilience against obstacles, debt management, and health routines',
  7: 'Partnership, marriage harmony, trade contracts, and social standing',
  8: 'Hidden reserves, transformation, longevity, and research depth',
  9: 'Fortune, father, ethics, higher pilgrimage, and long-term guidance',
  10: 'Career command, public duty, karma, and professional legacy',
  11: 'Gains, institutional networks, elder siblings, and fulfillment of goals',
  12: 'Rest, foreign lands, charitable expenditure, and spiritual solitude',
};

export function computeLalKitab(
  vedicPlanets: PlanetPosition[],
  birthYear: number,
  targetYear: number,
): LalKitabData {
  const natalHouses = {} as Record<VedicPlanetId, number>;
  for (const p of vedicPlanets) {
    natalHouses[p.id as VedicPlanetId] = p.houseWholeSign;
  }

  // Lal Kitab running year (age + 1 for current running year of life, minimum 1)
  const age = Math.max(1, targetYear - birthYear + 1);
  const mapping = LAL_KITAB_VARSHPHAL_CYCLE[(age - 1) % 12];
  const varshaphalHouses = {} as Record<VedicPlanetId, number>;
  for (const p of vedicPlanets) {
    const id = p.id as VedicPlanetId;
    varshaphalHouses[id] = mapping[natalHouses[id] - 1];
  }

  // Dormant planet check (Lal Kitab Soya Grah): a house with no aspecting planet in Lal Kitab drishti
  const occupied = new Set(Object.values(natalHouses));

  const planetRows: LalKitabPlanetRow[] = vedicPlanets.map((p) => {
    const id = p.id as VedicPlanetId;
    const h = p.houseWholeSign;
    let status: 'Benefic' | 'Malefic' | 'Mixed' = 'Mixed';
    if (h === LK_EXALT_HOUSE[id] || [1, 2, 4, 5, 9, 11].includes(h)) {
      status = h === LK_DEBIL_HOUSE[id] ? 'Malefic' : 'Benefic';
    } else if (h === LK_DEBIL_HOUSE[id] || [6, 8, 12].includes(h)) {
      status = 'Malefic';
    }

    const oppHouse = ((h + 5) % 12) + 1;
    const dormant = !occupied.has(oppHouse) && [2, 3, 6, 8, 12].includes(h);

    const prediction = `${id} in Lal Kitab House ${h} (${RASHIS[h - 1].en} natural Kalapurusha sign) governs ${LK_HOUSE_THEMES[h].toLowerCase()}. Status reads ${status.toLowerCase()} in the natal grid and shifts to House ${varshaphalHouses[id]} in Varshphal Year ${age}.`;
    const remedy = status === 'Malefic' ? LK_HOUSE_REMEDIES[id].malefic : LK_HOUSE_REMEDIES[id].benefic;

    return {
      planet: id,
      house: h,
      rashi: RASHIS[p.rashiIndex].en,
      status,
      dormant,
      prediction,
      remedy,
    };
  });

  // Classical Lal Kitab Karmic Debts (Rina)
  const hOf = (id: VedicPlanetId) => natalHouses[id];
  const debts: LalKitabDebt[] = [
    {
      name: 'Pitra Rina (Ancestral / Forefathers Debt)',
      present: [2, 5, 9, 12].some((h) => [hOf('Venus'), hOf('Mercury'), hOf('Rahu')].includes(h)),
      indicators: 'Mercury, Venus, or Rahu occupying House 2, 5, 9, or 12.',
      remedy: 'Contribute collectively with family members toward a charitable or temple cause.',
    },
    {
      name: 'Swa Rina (Self Debt)',
      present: [hOf('Venus'), hOf('Saturn'), hOf('Rahu'), hOf('Ketu')].includes(5),
      indicators: 'Venus, Saturn, Rahu, or Ketu placed in House 5.',
      remedy: 'Donate a portion of earnings to community welfare and uphold personal vows.',
    },
    {
      name: 'Matri Rina (Mother’s Debt)',
      present: hOf('Ketu') === 4,
      indicators: 'Ketu placed in House 4 (matru-sthana).',
      remedy: 'Collect modest contributions from household members and support maternal care or clean water charity.',
    },
    {
      name: 'Stri Rina (Spouse / Partner Debt)',
      present: [hOf('Sun'), hOf('Moon'), hOf('Rahu')].includes(2) || [hOf('Sun'), hOf('Moon'), hOf('Rahu')].includes(7),
      indicators: 'Sun, Moon, or Rahu placed in House 2 or 7.',
      remedy: 'Feed cows and honor marital harmony with patience and shared financial transparency.',
    },
    {
      name: 'Relatives / Siblings Debt (Rishtedaro ka Rina)',
      present: [hOf('Mercury'), hOf('Ketu')].includes(1) || [hOf('Mercury'), hOf('Ketu')].includes(8),
      indicators: 'Mercury or Ketu placed in House 1 or 8.',
      remedy: 'Support medical or educational relief for relatives and community members.',
    },
    {
      name: 'Daivi / Unborn Debt (Kudrati Rina)',
      present: [hOf('Moon'), hOf('Mars')].includes(10) || [hOf('Moon'), hOf('Mars')].includes(11),
      indicators: 'Moon or Mars placed in House 10 or 11.',
      remedy: 'Serve stray animals and distribute simple meals to those in need.',
    },
  ];

  return {
    natalHouses,
    varshaphalAge: age,
    varshaphalYear: targetYear,
    varshaphalHouses,
    planetRows,
    debts,
  };
}
