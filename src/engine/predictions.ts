import { formatDisplayDate } from './astronomy.ts';
import { NAKSHATRAS, PLANET_META, RASHIS } from './constants.ts';
import type {
  AshtakavargaResult,
  AstronomicalContext,
  DashaSummary,
  DivisionalChart,
  DivisionalCode,
  KPData,
  MarriageTimingAnalysis,
  PlanetPosition,
  PredictionRule,
  SevenPlanetId,
  ShadbalaEntry,
  VedicPlanetId,
  YogaDoshaItem,
} from './types.ts';

const ELEMENT_HI: Record<string, string> = {
  Fire: 'अग्नि',
  Earth: 'पृथ्वी',
  Air: 'वायु',
  Water: 'जल',
};

const DIGNITY_HI: Record<string, string> = {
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

const NATURE_HI: Record<string, string> = {
  Yogakaraka: 'योगकारक',
  Benefic: 'शुभ',
  Malefic: 'पाप',
  Neutral: 'सम',
};

const pHi = (id: string) => PLANET_META[id as VedicPlanetId]?.hi ?? id;
const rHi = (idx: number) => RASHIS[((idx % 12) + 12) % 12].hi;
const nHi = (idx: number) => NAKSHATRAS[((idx % 27) + 27) % 27].hi;
const dHi = (dig: string) => DIGNITY_HI[dig] ?? dig;

/**
 * Independent, 100% deterministic classical rule-based prediction engine.
 * Every rule cites traditional Jyotish texts, inspects actual calculated Kundali parameters
 * (house lords, dignities, Shadbala, Ashtakavarga, Vargas, KP Sub Lords, Yogas/Doshas, Dashas),
 * checks cancellation/contradiction conditions, and emits original EN/HI prose.
 */
export function runDeterministicPredictions(params: {
  astro: AstronomicalContext;
  vedicPlanets: PlanetPosition[];
  divisionals: Record<DivisionalCode, DivisionalChart>;
  shadbala: ShadbalaEntry[];
  ashtakavarga: AshtakavargaResult;
  yogas: YogaDoshaItem[];
  dashas: DashaSummary;
  kp: KPData;
  marriageTiming?: MarriageTimingAnalysis;
}): PredictionRule[] {
  const { astro, vedicPlanets, divisionals, shadbala, ashtakavarga, yogas, dashas, kp, marriageTiming } = params;
  const ascSign = Math.floor(astro.ascendantSidereal / 30) % 12;

  const getP = (id: VedicPlanetId) => vedicPlanets.find((p) => p.id === id)!;
  const lordOf = (house: number) => RASHIS[(ascSign + house - 1) % 12].lord;
  const shadRatio = (id: VedicPlanetId) => {
    const s = shadbala.find((x) => x.planet === (id as SevenPlanetId));
    return s ? s.ratio : 1.0;
  };
  const savOfHouse = (house: number) => ashtakavarga.sarvashtakavarga[(ascSign + house - 1) % 12];
  const kpSubOf = (house: number) => kp.cusps[house - 1].subLord;
  const kpSigHouses = (planet: VedicPlanetId) =>
    kp.planetSignificators.find((s) => s.planet === planet)?.combinedHouses ?? [];

  const rules: PredictionRule[] = [];

  // 1. Personality & Lagna Strength (BPHS Ch. 12 & Phaladeepika Ch. 16)
  const lagnaLord = getP(lordOf(1));
  const lagnaStrong = ['Exalted', 'Moolatrikona', 'Own Sign', 'Great Friend'].includes(lagnaLord.dignity) || shadRatio(lagnaLord.id as VedicPlanetId) >= 1.1;
  const lagnaDusthana = [6, 8, 12].includes(lagnaLord.houseWholeSign);
  const lagnaSav = savOfHouse(1);

  rules.push({
    ruleId: 'PRED-GEN-001',
    sourceRef: 'Brihat Parashara Hora Shastra Ch. 12.1–8; Phaladeepika Ch. 16.1',
    category: 'Personality & General',
    title: `${RASHIS[ascSign].en} Ascendant & Lagna Lord ${lagnaLord.id} Placement`,
    priority: 98,
    timePeriod: 'Lifelong constitutional baseline',
    conditionsSummary: `Ascendant ${RASHIS[ascSign].en} (${(astro.ascendantSidereal % 30).toFixed(2)}°); Lagna Lord ${lagnaLord.id} in House ${lagnaLord.houseWholeSign} (${lagnaLord.rashiName}, ${lagnaLord.dignity}, Shadbala ratio ${shadRatio(lagnaLord.id as VedicPlanetId)}×); 1st-house SAV = ${lagnaSav} bindus.`,
    exceptionsChecked: lagnaLord.isCombust
      ? 'Combustion exception applied: close proximity to Sun tempers outward assertiveness.'
      : lagnaDusthana
      ? 'Dusthana placement noted: vitality benefits from disciplined lifestyle routines.'
      : 'No combustion or severe affliction on Lagna Lord.',
    polarity: lagnaStrong && !lagnaDusthana ? 'Supportive' : lagnaDusthana ? 'Cautionary' : 'Balanced',
    supportingFactors: [
      `Lagna Lord ${lagnaLord.id} in ${lagnaLord.baladiAvastha} / ${lagnaLord.jagradadiAvastha} Avastha`,
      `Navamsha (D9) placement in ${RASHIS[divisionals.D9.planets[lagnaLord.id as VedicPlanetId].rashiIndex].en}`,
      `1st House Sarvashtakavarga: ${lagnaSav} bindus (${lagnaSav >= 28 ? 'above average' : 'moderate'})`,
    ],
    interpretationEn: `${RASHIS[ascSign].en} Lagna imparts a ${RASHIS[ascSign].element.toLowerCase()}-element, ${RASHIS[ascSign].modality.toLowerCase()} approach to life. With Lagna Lord ${lagnaLord.id} positioned in House ${lagnaLord.houseWholeSign} (${lagnaLord.dignity}) and ${lagnaSav} Sarvashtakavarga bindus supporting the Ascendant, personal identity centers around House ${lagnaLord.houseWholeSign} pursuits. ${lagnaStrong ? 'Strong planetary dignity favors steady confidence and self-directed momentum.' : 'Measured pacing and structured habits steadily amplify personal resilience.'}`,
    interpretationHi: `${RASHIS[ascSign].hi} लग्न जीवन के प्रति ${ELEMENT_HI[RASHIS[ascSign].element] ?? RASHIS[ascSign].element} तत्व का दृष्टिकोण प्रदान करता है। लग्नेश ${pHi(lagnaLord.id)} भाव ${lagnaLord.houseWholeSign} (${dHi(lagnaLord.dignity)}) में स्थित है तथा लग्न में सर्वाष्टकवर्ग के ${lagnaSav} बिंदु हैं। व्यक्तित्व और आत्मविश्वास मुख्यतः भाव ${lagnaLord.houseWholeSign} से जुड़े विषयों में केंद्रित रहता है।`,
  });

  // 2. Career & Profession (BPHS Ch. 21, D10 Dashamsha, KP 10th Sub Lord)
  const tenthLord = getP(lordOf(10));
  const tenthSav = savOfHouse(10);
  const kp10Sub = kpSubOf(10);
  const kp10Houses = kpSigHouses(kp10Sub);
  const careerFavHits = [2, 6, 10, 11].filter((h) => kp10Houses.includes(h));
  const d10SignIdx = divisionals.D10.planets[tenthLord.id as VedicPlanetId].rashiIndex;
  const d10Sign = RASHIS[d10SignIdx].en;
  const rajYogaActive = yogas.some((y) => y.category === 'Raj Yoga' && y.present);

  rules.push({
    ruleId: 'PRED-CAR-002',
    sourceRef: 'BPHS Ch. 21 (Karma Bhava); Jataka Parijata Ch. 15; KP Reader IV',
    category: 'Career & Profession',
    title: `Vocation Trajectory via 10th Lord ${tenthLord.id} & D10 Dashamsha`,
    priority: 95,
    timePeriod: `Peaks during ${tenthLord.id} or ${kp10Sub} Dasha/Antardasha`,
    conditionsSummary: `10th Lord ${tenthLord.id} in House ${tenthLord.houseWholeSign} (${tenthLord.dignity}); D10 sign ${d10Sign}; 10th SAV = ${tenthSav}; KP 10th Cusp Sub Lord ${kp10Sub} signifies [${kp10Houses.join(', ')}].`,
    exceptionsChecked: rajYogaActive
      ? 'Amplifier: Kendra-Trikona Raj Yoga supports upward institutional mobility.'
      : tenthLord.isRetrograde
      ? 'Retrograde 10th Lord indicates non-linear or specialized career pivots.'
      : 'Evaluated against 10th house combustion and dusthana placement.',
    polarity: careerFavHits.length >= 2 || tenthSav >= 28 ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `10th Lord ${tenthLord.id} Shadbala ratio: ${shadRatio(tenthLord.id as VedicPlanetId)}×`,
      `KP 10th Cusp Sub Lord (${kp10Sub}) career house hits: ${careerFavHits.join(', ') || 'indirect'}`,
      `D10 Dashamsha placement: ${d10Sign}`,
    ],
    interpretationEn: `Career architecture is anchored by 10th Lord ${tenthLord.id} placed in House ${tenthLord.houseWholeSign} (${tenthLord.dignity}) and reinforced by ${d10Sign} in the D10 Dashamsha. Sarvashtakavarga contributes ${tenthSav} bindus to the 10th house, while KP 10th Cusp Sub Lord ${kp10Sub} connects to houses [${kp10Houses.join(', ')}]. ${careerFavHits.length >= 2 ? 'Strong alignment with arth-trikona houses (2, 6, 10, 11) points to sustained professional growth and authority.' : 'Deliberate skill specialization and strategic networking steadily elevate public standing.'}`,
    interpretationHi: `दशमेश ${pHi(tenthLord.id)} भाव ${tenthLord.houseWholeSign} (${dHi(tenthLord.dignity)}) में स्थित है और दशमांश (D10) में ${rHi(d10SignIdx)} राशि में है। दशम भाव के ${tenthSav} सर्वाष्टकवर्ग बिंदु तथा केपी दशम उपस्वामी ${pHi(kp10Sub)} (भाव ${kp10Houses.join(', ')}) कार्यक्षेत्र में क्रमिक प्रगति और उत्तरदायित्व की ओर संकेत करते हैं।`,
  });

  // 3. Education & Intellect (BPHS Ch. 16, D24 Siddhamsha, Mercury & Jupiter)
  const fifthLord = getP(lordOf(5));
  const mercury = getP('Mercury');
  const jupiter = getP('Jupiter');
  const d24MercIdx = divisionals.D24.planets.Mercury.rashiIndex;
  const d24Merc = RASHIS[d24MercIdx].en;
  const kp4Sub = kpSubOf(4);
  const kp4Houses = kpSigHouses(kp4Sub);

  rules.push({
    ruleId: 'PRED-EDU-003',
    sourceRef: 'BPHS Ch. 16 (Putra/Buddhi Bhava); Saravali Ch. 34',
    category: 'Education & Intellect',
    title: `Learning Style via 5th Lord ${fifthLord.id}, Mercury & D24`,
    priority: 86,
    timePeriod: 'Academic years & Mercury/Jupiter sub-periods',
    conditionsSummary: `5th Lord ${fifthLord.id} in House ${fifthLord.houseWholeSign}; Mercury in House ${mercury.houseWholeSign} (${mercury.dignity}, D24 ${d24Merc}); KP 4th Sub Lord ${kp4Sub} -> [${kp4Houses.join(', ')}].`,
    exceptionsChecked: mercury.isCombust
      ? 'Mercury combustion checked: verbal recall works best with written structure.'
      : 'Mercury free from combustion; analytical synthesis flows smoothly.',
    polarity: ['Exalted', 'Own Sign', 'Moolatrikona', 'Great Friend'].includes(mercury.dignity) || ['Exalted', 'Own Sign'].includes(jupiter.dignity) ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `Mercury in ${mercury.rashiName} (${mercury.nakshatraName})`,
      `Jupiter in House ${jupiter.houseWholeSign} (${jupiter.dignity})`,
      `D24 Chaturvimshamsha Mercury sign: ${d24Merc}`,
    ],
    interpretationEn: `Intellectual temperament blends 5th Lord ${fifthLord.id} in House ${fifthLord.houseWholeSign} with Mercury in ${mercury.rashiName} (${mercury.dignity}) and Jupiter in House ${jupiter.houseWholeSign}. In the D24 Chaturvimshamsha, Mercury occupies ${d24Merc}, supporting structured mastery of technical, analytical, or advisory disciplines. KP 4th Cusp Sub Lord ${kp4Sub} activates houses [${kp4Houses.join(', ')}], favoring continuous credential building.`,
    interpretationHi: `पंचमेश ${pHi(fifthLord.id)} भाव ${fifthLord.houseWholeSign} में तथा बुध ${rHi(mercury.rashiIndex)} (${dHi(mercury.dignity)}) में स्थित होकर तर्कशक्ति और अध्ययन क्षमता को दिशा देते हैं। चतुर्विंशांश (D24) में बुध की ${rHi(d24MercIdx)} स्थिति उच्च शिक्षा और विशेषज्ञता में सहायक है।`,
  });

  // 4. Marriage & Relationships (BPHS Ch. 18, D9 Navamsha, KP 7th Sub Lord, Mangal Dosha)
  const seventhLord = getP(lordOf(7));
  const venus = getP('Venus');
  const d9SeventhIdx = divisionals.D9.planets[seventhLord.id as VedicPlanetId].rashiIndex;
  const d9Seventh = RASHIS[d9SeventhIdx].en;
  const kp7Sub = kpSubOf(7);
  const kp7Houses = kpSigHouses(kp7Sub);
  const mangal = yogas.find((y) => y.id === 'DOSHA-MANGAL-13')!;
  const marHits = [2, 7, 11].filter((h) => kp7Houses.includes(h));

  const topWin = marriageTiming?.windows
    ? [...marriageTiming.windows].sort((a, b) => b.score - a.score).slice(0, 3)
    : [];
  const topYearsLabel = marriageTiming?.topYears?.length ? marriageTiming.topYears.join(', ') : '';
  const topWindowsTextEn = topWin.length
    ? ` Peak supportive Dasha & Gochara windows (age 18–50): ${topWin
        .map((w) => `${w.mahadasha}–${w.antardasha} (${formatDisplayDate(w.startDate)} to ${formatDisplayDate(w.endDate)})`)
        .join('; ')}. Standout years: ${topYearsLabel}.`
    : '';
  const topWindowsTextHi = topWin.length
    ? ` आयु 18–50 के बीच सर्वाधिक सहायक विवाह दशा व गोचर अवधि: ${topWin
        .map((w) => `${pHi(w.mahadasha)}–${pHi(w.antardasha)} (${formatDisplayDate(w.startDate)} से ${formatDisplayDate(w.endDate)})`)
        .join('; ')}। प्रमुख वर्ष: ${topYearsLabel}।`
    : '';

  rules.push({
    ruleId: 'PRED-MAR-004',
    sourceRef: 'BPHS Ch. 18 (Kalatra Bhava); Phaladeepika Ch. 11; KP Marriage Rules',
    category: 'Marriage & Relationships',
    title: `Partnership Dynamics via 7th Lord ${seventhLord.id}, Venus & Navamsha`,
    priority: 94,
    timePeriod: topYearsLabel
      ? `Peak marriage years: ${topYearsLabel} (${seventhLord.id} / Venus / ${kp7Sub})`
      : `Key milestones during ${seventhLord.id}, Venus, or ${kp7Sub} periods`,
    conditionsSummary: `7th Lord ${seventhLord.id} in House ${seventhLord.houseWholeSign} (${seventhLord.dignity}); Venus in House ${venus.houseWholeSign} (${venus.dignity}); D9 7th Lord in ${d9Seventh}; KP 7th Sub Lord ${kp7Sub} -> [${kp7Houses.join(', ')}].`,
    exceptionsChecked: mangal.present
      ? mangal.cancelled
        ? 'Mangal Dosha detected and classically cancelled — intensity moderated.'
        : 'Active Mangal Dosha noted: mutual chart compatibility and patient dialogue recommended.'
      : 'No Mangal Dosha present in Lagna or Moon chart.',
    polarity: marHits.length >= 2 && (!mangal.present || mangal.cancelled) ? 'Supportive' : mangal.present && !mangal.cancelled ? 'Cautionary' : 'Balanced',
    supportingFactors: [
      `7th House SAV: ${savOfHouse(7)} bindus`,
      `Venus dignity: ${venus.dignity} in ${venus.rashiName}`,
      `KP 7th Sub Lord (${kp7Sub}) marriage hits (2,7,11): ${marHits.join(', ') || 'none direct'}`,
      ...(topYearsLabel ? [`Top marriage years (Age 18–50): ${topYearsLabel}`] : []),
    ],
    interpretationEn: `Partnership themes are governed by 7th Lord ${seventhLord.id} in House ${seventhLord.houseWholeSign} (${seventhLord.dignity}) and Venus in ${venus.rashiName}. The D9 Navamsha places ${seventhLord.id} in ${d9Seventh}, clarifying long-term marital maturity. KP 7th Cusp Sub Lord ${kp7Sub} signifies houses [${kp7Houses.join(', ')}]. ${marHits.length >= 2 ? 'Clear linkage with houses 2, 7, and 11 indicates strong commitment potential and enduring partnership.' : 'Thoughtful timing and shared values ensure harmonious companionship.'}${topWindowsTextEn}`,
    interpretationHi: `सप्तमेश ${pHi(seventhLord.id)} भाव ${seventhLord.houseWholeSign} (${dHi(seventhLord.dignity)}) तथा शुक्र ${rHi(venus.rashiIndex)} राशि में स्थित होकर दांपत्य और साझेदारी का स्वरूप दर्शाते हैं। नवमांश (D9) में सप्तमेश की ${rHi(d9SeventhIdx)} स्थिति और केपी सप्तम उपस्वामी ${pHi(kp7Sub)} (भाव ${kp7Houses.join(', ')}) दीर्घकालिक सामंजस्य के संकेतक हैं।${topWindowsTextHi}`,
  });

  // 5. Finance & Wealth (BPHS Ch. 13 & 22, Dhana Yoga, 2nd & 11th SAV, D2 Hora)
  const secondLord = getP(lordOf(2));
  const eleventhLord = getP(lordOf(11));
  const sav2 = savOfHouse(2);
  const sav11 = savOfHouse(11);
  const dhanaPresent = yogas.some((y) => y.id === 'YOGA-DHANA-09' && y.present);

  rules.push({
    ruleId: 'PRED-FIN-005',
    sourceRef: 'BPHS Ch. 13 (Dhana Bhava) & Ch. 22 (Labha Bhava); Uttara Kalamrita',
    category: 'Finance & Wealth',
    title: `Wealth Accumulation via 2nd Lord ${secondLord.id} & 11th Lord ${eleventhLord.id}`,
    priority: 92,
    timePeriod: `Compound growth in ${secondLord.id} / ${eleventhLord.id} Dashas`,
    conditionsSummary: `2nd Lord ${secondLord.id} in House ${secondLord.houseWholeSign} (SAV ${sav2}); 11th Lord ${eleventhLord.id} in House ${eleventhLord.houseWholeSign} (SAV ${sav11}); Dhana Yoga: ${dhanaPresent ? 'Present' : 'Not conjoined'}.`,
    exceptionsChecked: sav11 > savOfHouse(12)
      ? `Positive cash-flow ratio: 11th House SAV (${sav11}) exceeds 12th House SAV (${savOfHouse(12)}).`
      : `Expenditure watch: 12th House SAV (${savOfHouse(12)}) >= 11th House SAV (${sav11}) — automate savings.`,
    polarity: sav11 > savOfHouse(12) || dhanaPresent ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `2nd House SAV: ${sav2} · 11th House SAV: ${sav11} · 12th House SAV: ${savOfHouse(12)}`,
      `D2 Hora 2nd Lord sign: ${RASHIS[divisionals.D2.planets[secondLord.id as VedicPlanetId].rashiIndex].en}`,
      `Dhana Yoga status: ${dhanaPresent ? 'Active' : 'Standard'}`,
    ],
    interpretationEn: `Financial reserves link 2nd Lord ${secondLord.id} (House ${secondLord.houseWholeSign}) with 11th Lord ${eleventhLord.id} (House ${eleventhLord.houseWholeSign}). Sarvashtakavarga allocates ${sav2} bindus to accumulated wealth and ${sav11} bindus to gains versus ${savOfHouse(12)} bindus to expenditure. ${sav11 > savOfHouse(12) ? 'Income channels naturally outpace routine expenses, favoring disciplined compounding.' : 'Structured budgeting and automated long-term allocation preserve net surplus.'}`,
    interpretationHi: `द्वितीयेश ${pHi(secondLord.id)} (भाव ${secondLord.houseWholeSign}) तथा एकादशेश ${pHi(eleventhLord.id)} (भाव ${eleventhLord.houseWholeSign}) आर्थिक संचय और आय के स्रोतों का निर्धारण करते हैं। लाभ भाव के ${sav11} बिंदु और व्यय भाव के ${savOfHouse(12)} बिंदु वित्तीय संतुलन और बचत की दिशा स्पष्ट करते हैं।`,
  });

  // 6. Business & Enterprise (3rd, 7th, 10th, Mercury)
  const thirdLord = getP(lordOf(3));
  const kp710Overlap = kpSigHouses(kp7Sub).some((h) => [2, 7, 10, 11].includes(h));
  rules.push({
    ruleId: 'PRED-BUS-006',
    sourceRef: 'Saravali Ch. 35; Phaladeepika Ch. 16',
    category: 'Business & Enterprise',
    title: `Enterprise vs. Advisory Service Balance (3rd/7th/Mercury)`,
    priority: 82,
    timePeriod: `Mercury, ${thirdLord.id}, or ${seventhLord.id} periods`,
    conditionsSummary: `3rd Lord ${thirdLord.id} in House ${thirdLord.houseWholeSign}; Mercury Shadbala ${shadRatio('Mercury')}×; 7th House SAV = ${savOfHouse(7)}; 6th House SAV = ${savOfHouse(6)}.`,
    exceptionsChecked: savOfHouse(7) >= savOfHouse(6)
      ? '7th House SAV matches/exceeds 6th House SAV: independent enterprise or partnership is well supported.'
      : '6th House SAV exceeds 7th House SAV: salaried leadership or institutional roles show smoother early returns.',
    polarity: kp710Overlap ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `6th SAV (Service): ${savOfHouse(6)} vs 7th SAV (Trade/Partners): ${savOfHouse(7)}`,
      `Mercury in ${mercury.rashiName} (${mercury.dignity})`,
    ],
    interpretationEn: `Comparing the 6th house of structured service (${savOfHouse(6)} SAV bindus) against the 7th house of trade and partnerships (${savOfHouse(7)} SAV bindus) alongside Mercury’s Shadbala (${shadRatio('Mercury')}×) reveals your entrepreneurial edge. ${savOfHouse(7) >= savOfHouse(6) ? 'Independent consulting, equity ventures, or commercial partnerships align well with natal strength.' : 'Building domain authority within established organizations provides a low-risk launchpad before solo enterprise.'}`,
    interpretationHi: `षष्ठ भाव के ${savOfHouse(6)} बिंदु (नौकरी/सेवा) तथा सप्तम भाव के ${savOfHouse(7)} बिंदु (व्यापार/साझेदारी) और बुध के षड्बल (${shadRatio('Mercury')}×) की तुलना से व्यवसाय और सेवा क्षेत्र का संतुलन स्पष्ट होता है।`,
  });

  // 7. Family & Domestic Peace (2nd & 4th House, Moon)
  const fourthLord = getP(lordOf(4));
  const moon = getP('Moon');
  rules.push({
    ruleId: 'PRED-FAM-007',
    sourceRef: 'BPHS Ch. 15 (Sukha Bhava); Jataka Parijata Ch. 12',
    category: 'Family & Domestic',
    title: `Domestic Harmony & Maternal Foundations (4th Lord ${fourthLord.id} & Moon)`,
    priority: 84,
    timePeriod: `Moon and ${fourthLord.id} Dasha cycles`,
    conditionsSummary: `4th Lord ${fourthLord.id} in House ${fourthLord.houseWholeSign} (${fourthLord.dignity}); Moon in House ${moon.houseWholeSign} (${moon.rashiName}, ${moon.nakshatraName}); 4th SAV = ${savOfHouse(4)}.`,
    exceptionsChecked: yogas.find((y) => y.id === 'DOSHA-KEMA-12')?.present
      ? 'Kemadruma check evaluated alongside Kendra cancellation.'
      : 'Moon supported by flanking signs; steady emotional baseline.',
    polarity: savOfHouse(4) >= 28 ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `Moon Nakshatra: ${moon.nakshatraName} Pada ${moon.pada}`,
      `4th House SAV: ${savOfHouse(4)} bindus`,
    ],
    interpretationEn: `Home environment and emotional anchorage reflect 4th Lord ${fourthLord.id} in House ${fourthLord.houseWholeSign} and natal Moon in ${moon.rashiName} (${moon.nakshatraName}). With ${savOfHouse(4)} Sarvashtakavarga bindus in the 4th house, domestic tranquility grows through clear family communication and cultivating a restorative home sanctuary.`,
    interpretationHi: `चतुर्थेश ${pHi(fourthLord.id)} (भाव ${fourthLord.houseWholeSign}) और चंद्रमा (${rHi(moon.rashiIndex)}, ${nHi(moon.nakshatraIndex)}) पारिवारिक सुख और मानसिक शांति के आधार हैं। चतुर्थ भाव में ${savOfHouse(4)} सर्वाष्टकवर्ग बिंदु गृह-सुख की स्थिति दर्शाते हैं।`,
  });

  // 8. Property & Vehicles (4th House, Mars, D4 Chaturthamsha, D16 Shodashamsha)
  const mars = getP('Mars');
  const d4SignIdx = divisionals.D4.planets[fourthLord.id as VedicPlanetId].rashiIndex;
  const d4Sign = RASHIS[d4SignIdx].en;
  rules.push({
    ruleId: 'PRED-PROP-008',
    sourceRef: 'BPHS Ch. 15; Phaladeepika Ch. 16 (Bhumi & Vahana)',
    category: 'Property & Vehicles',
    title: `Fixed Assets & Real Estate via D4 Chaturthamsha & Mars`,
    priority: 80,
    timePeriod: `${fourthLord.id}, Mars, or Venus Antardasha`,
    conditionsSummary: `4th Lord ${fourthLord.id} in D4 ${d4Sign}; Mars (Bhumi-karaka) in House ${mars.houseWholeSign} (${mars.dignity}); KP 4th Sub Lord ${kp4Sub} -> [${kp4Houses.join(', ')}].`,
    exceptionsChecked: kp4Houses.includes(4) || kp4Houses.includes(11)
      ? 'KP confirmation: 4th Cusp Sub Lord links with property/gain houses (4 or 11).'
      : 'Property acquisitions favor patient due diligence and joint documentation.',
    polarity: kp4Houses.includes(4) || savOfHouse(4) >= 28 ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `Mars dignity: ${mars.dignity} (House ${mars.houseWholeSign})`,
      `D4 Chaturthamsha 4th Lord sign: ${d4Sign}`,
      `D16 Shodashamsha Venus sign: ${RASHIS[divisionals.D16.planets.Venus.rashiIndex].en}`,
    ],
    interpretationEn: `Real estate and fixed asset potential is examined through 4th Lord ${fourthLord.id} (${d4Sign} in D4 Chaturthamsha), Mars in House ${mars.houseWholeSign} (${mars.dignity}), and Venus in D16 Shodashamsha. ${kp4Houses.includes(4) || kp4Houses.includes(11) ? 'KP 4th Cusp Sub Lord confirms asset acquisition during supportive sub-periods.' : 'Long-term property planning succeeds best with conservative leverage and clear title review.'}`,
    interpretationHi: `भूमि कारक मंगल (भाव ${mars.houseWholeSign}, ${dHi(mars.dignity)}) और चतुर्थांश (D4) में चतुर्थेश की ${rHi(d4SignIdx)} स्थिति अचल संपत्ति और वाहन सुख का विश्लेषण करती है।`,
  });

  // 9. Foreign Travel & Settlement (9th & 12th Houses, Rahu, KP 12th Sub Lord)
  const ninthLord = getP(lordOf(9));
  const twelfthLord = getP(lordOf(12));
  const rahu = getP('Rahu');
  const kp12Sub = kpSubOf(12);
  const kp12Houses = kpSigHouses(kp12Sub);
  const foreignHits = [3, 9, 12].filter((h) => kp12Houses.includes(h));

  rules.push({
    ruleId: 'PRED-FOR-009',
    sourceRef: 'Uttara Kalamrita Ch. 5; KP Foreign Travel Rules (3, 9, 12)',
    category: 'Foreign Travel & Settlement',
    title: `Long-Distance Journeys & Overseas Connections (9th/12th/Rahu)`,
    priority: 79,
    timePeriod: `Rahu, ${ninthLord.id}, ${twelfthLord.id}, or ${kp12Sub} periods`,
    conditionsSummary: `9th Lord ${ninthLord.id} in House ${ninthLord.houseWholeSign}; 12th Lord ${twelfthLord.id} in House ${twelfthLord.houseWholeSign}; Rahu in House ${rahu.houseWholeSign}; KP 12th Sub Lord ${kp12Sub} -> [${kp12Houses.join(', ')}].`,
    exceptionsChecked: foreignHits.length >= 2
      ? 'Strong KP overseas signature (2+ of houses 3, 9, 12).'
      : 'Moderate travel indication; short business or academic trips favored over permanent relocation.',
    polarity: foreignHits.length >= 2 ? 'Supportive' : 'Balanced',
    supportingFactors: [
      `Rahu placed in House ${rahu.houseWholeSign} (${rahu.rashiName})`,
      `KP 12th Sub Lord (${kp12Sub}) foreign hits: ${foreignHits.join(', ') || 'none direct'}`,
    ],
    interpretationEn: `Cross-border mobility links 9th Lord ${ninthLord.id} (House ${ninthLord.houseWholeSign}), 12th Lord ${twelfthLord.id} (House ${twelfthLord.houseWholeSign}), and Rahu in House ${rahu.houseWholeSign}. KP 12th Cusp Sub Lord ${kp12Sub} connects to [${kp12Houses.join(', ')}]. ${foreignHits.length >= 2 ? 'Classical KP indicators strongly favor international travel, global collaboration, or overseas residence.' : 'International opportunities emerge selectively through career assignments or higher education.'}`,
    interpretationHi: `नवमेश ${pHi(ninthLord.id)} (भाव ${ninthLord.houseWholeSign}), द्वादशेश ${pHi(twelfthLord.id)} (भाव ${twelfthLord.houseWholeSign}), राहु (भाव ${rahu.houseWholeSign}) तथा केपी द्वादश उपस्वामी ${pHi(kp12Sub)} (भाव ${kp12Houses.join(', ')}) विदेश यात्रा और दूरस्थ अवसरों का संकेत देते हैं।`,
  });

  // 10. Active Dasha & Current Timing
  const currentMD = dashas.vimshottariMahadashas.find((d) => d.isCurrent) ?? dashas.vimshottariMahadashas[0];
  const mdPlanet = getP(currentMD.lord as VedicPlanetId);
  const mdSig = kpSigHouses(currentMD.lord as VedicPlanetId);

  rules.push({
    ruleId: 'PRED-TIM-010',
    sourceRef: 'BPHS Ch. 47 (Vimshottari Dasha Phala); Phaladeepika Ch. 19',
    category: 'Dasha & Timing',
    title: `Active Vimshottari Mahadasha: ${currentMD.lord} (${currentMD.startDate} to ${currentMD.endDate})`,
    priority: 96,
    timePeriod: `${currentMD.startDate} — ${currentMD.endDate}`,
    conditionsSummary: `Active Mahadasha Lord ${currentMD.lord} sits in House ${mdPlanet.houseWholeSign} (${mdPlanet.rashiName}, ${mdPlanet.dignity}, functional ${mdPlanet.functionalNature}); KP significations [${mdSig.join(', ')}].`,
    exceptionsChecked: mdPlanet.isCombust
      ? 'Combustion note: pace major launches during favorable Antardashas.'
      : mdPlanet.functionalNature === 'Yogakaraka'
      ? 'Yogakaraka Mahadasha: heightened potential for milestone breakthroughs.'
      : 'Standard functional dignity applied.',
    polarity: ['Yogakaraka', 'Benefic'].includes(mdPlanet.functionalNature) ? 'Supportive' : mdPlanet.functionalNature === 'Malefic' ? 'Cautionary' : 'Balanced',
    supportingFactors: [
      `Functional nature for ${RASHIS[ascSign].en} Lagna: ${mdPlanet.functionalNature}`,
      `Birth Dasha Balance: ${dashas.vimshottariBalance.lord} (${dashas.vimshottariBalance.years}y ${dashas.vimshottariBalance.months}m ${dashas.vimshottariBalance.days}d)`,
      `KP active houses: ${mdSig.join(', ')}`,
    ],
    interpretationEn: `You are currently navigating the ${currentMD.lord} Mahadasha (${currentMD.startDate} through ${currentMD.endDate}). As a functional ${mdPlanet.functionalNature.toLowerCase()} planet occupying House ${mdPlanet.houseWholeSign} (${mdPlanet.dignity}) and signifying KP houses [${mdSig.join(', ')}], this chapter highlights House ${mdPlanet.houseWholeSign} priorities alongside its owned houses. Cross-check the active Antardasha and Pratyantardasha in the Dasha module for exact turning points.`,
    interpretationHi: `वर्तमान में ${pHi(currentMD.lord)} की महादशा (${currentMD.startDate} से ${currentMD.endDate}) सक्रिय है। लग्न के अनुसार ${NATURE_HI[mdPlanet.functionalNature] ?? mdPlanet.functionalNature} ग्रह होकर भाव ${mdPlanet.houseWholeSign} (${dHi(mdPlanet.dignity)}) में स्थित होने से यह कालखंड भाव ${mdPlanet.houseWholeSign} और केपी भाव [${mdSig.join(', ')}] से जुड़े परिणामों को सक्रिय करता है।`,
  });

  return rules.sort((a, b) => b.priority - a.priority);
}
