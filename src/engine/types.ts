export type AyanamsaId =
  | 'lahiri'
  | 'lahiri_mean'
  | 'kp_old'
  | 'kp_new'
  | 'kp_khullar'
  | 'raman'
  | 'sayana';

export type HouseSystemId = 'placidus' | 'sripati' | 'equal' | 'whole_sign';

export type ChartStyle = 'north' | 'south' | 'east';

export type NodeMode = 'true' | 'mean';

export type MangalDoshaSchool = 'north' | 'south';

export type LanguageCode = 'en' | 'hi';

export type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu'
  | 'Uranus'
  | 'Neptune'
  | 'Pluto';

export type VedicPlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export type SevenPlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn';

export type DivisionalCode =
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'D7'
  | 'D9'
  | 'D10'
  | 'D12'
  | 'D16'
  | 'D20'
  | 'D24'
  | 'D27'
  | 'D30'
  | 'D40'
  | 'D45'
  | 'D60';

export interface DoshaRitualRecord {
  performed: boolean;
  performedDate: string; // YYYY-MM-DD (visually formatted DD:MMM:YYYY)
  remarks: string;
  updatedAt: string; // ISO timestamp
}

export interface BirthInput {
  id?: string;
  name: string;
  gender: 'male' | 'female' | 'other' | 'unspecified';
  birthDate: string; // YYYY-MM-DD
  birthTime: string; // HH:mm:ss
  placeName: string;
  latitude: number;
  longitude: number;
  timezone: string; // IANA timezone identifier
  utcOffsetMinutes?: number | null; // Optional manual override
  notes?: string;
  tags?: string;
  isPrimary?: boolean;
  doshaRituals?: Record<string, DoshaRitualRecord>;
}

export interface CalculationSettings {
  ayanamsa: AyanamsaId;
  houseSystem: HouseSystemId;
  nodeMode: NodeMode;
  dashaYearDays: number; // 365.25 standard or 365.242199 tropical or 360 savana
  chartStyle: ChartStyle;
  mangalDoshaSchool?: MangalDoshaSchool; // 'north' (1,4,7,8,12) or 'south' (1,2,4,7,8,12)
}

export interface AstronomicalContext {
  utcDate: Date;
  utcIso: string;
  localOffsetMinutes: number;
  lmtOffsetMinutes: number;
  lmtTimeStr: string;
  julianDayUT: number;
  julianDayTT: number;
  deltaTSeconds: number;
  gmstHours: number;
  gastHours: number;
  lmstHours: number;
  lastHours: number;
  obliquityTrueDeg: number;
  nutationLongitudeArcsec: number;
  ayanamsaDeg: number;
  ayanamsaName: string;
  ascendantTropical: number;
  ascendantSidereal: number;
  mcTropical: number;
  mcSidereal: number;
  sunriseUtc: string | null;
  sunsetUtc: string | null;
  moonriseUtc: string | null;
  moonsetUtc: string | null;
  dayDurationHours: number | null;
  isDayBirth: boolean;
}

export interface PlanetPosition {
  id: PlanetId;
  tropicalLongitude: number;
  siderealLongitude: number;
  latitude: number;
  distanceAU: number;
  speedDegPerDay: number;
  isRetrograde: boolean;
  isCombust: boolean;
  combustOrbDeg: number | null;
  rashiIndex: number; // 0..11
  rashiName: string;
  degreeInRashi: number; // 0..30
  nakshatraIndex: number; // 0..26
  nakshatraName: string;
  nakshatraLord: VedicPlanetId;
  pada: number; // 1..4
  subLord: VedicPlanetId;
  subSubLord: VedicPlanetId;
  houseWholeSign: number; // 1..12
  houseBhava: number; // 1..12 (cusp-based)
  dignity:
    | 'Exalted'
    | 'Moolatrikona'
    | 'Own Sign'
    | 'Great Friend'
    | 'Friend'
    | 'Neutral'
    | 'Enemy'
    | 'Great Enemy'
    | 'Debilitated';
  baladiAvastha: 'Bala' | 'Kumara' | 'Yuva' | 'Vriddha' | 'Mrita';
  jagradadiAvastha: 'Jagrat' | 'Swapna' | 'Sushupti';
  functionalNature: 'Benefic' | 'Malefic' | 'Neutral' | 'Yogakaraka';
}

export interface HouseCusp {
  house: number; // 1..12
  tropicalCusp: number;
  siderealCusp: number;
  rashiIndex: number;
  degreeInRashi: number;
  signLord: VedicPlanetId;
  starLord: VedicPlanetId;
  subLord: VedicPlanetId;
  subSubLord: VedicPlanetId;
  bhavaStart: number;
  bhavaEnd: number;
}

export interface DivisionalChart {
  code: DivisionalCode;
  name: string;
  hindiName: string;
  purpose: string;
  ascendantSign: number; // 0..11
  planets: Record<VedicPlanetId, { rashiIndex: number; degree: number; house: number; isRetrograde: boolean }>;
}

export interface PlanetaryAspect {
  from: VedicPlanetId;
  to: VedicPlanetId | `House ${number}`;
  houseDiff: number;
  strength: number; // 0..100 (Parashari virupa %)
  type: 'Full' | 'Three-Quarter' | 'Half' | 'Quarter' | 'Special';
}

export interface FriendshipEntry {
  planet: SevenPlanetId;
  natural: Record<SevenPlanetId, 'Friend' | 'Neutral' | 'Enemy'>;
  temporary: Record<SevenPlanetId, 'Friend' | 'Enemy'>;
  compound: Record<SevenPlanetId, 'Great Friend' | 'Friend' | 'Neutral' | 'Enemy' | 'Great Enemy'>;
}

export interface ShadbalaEntry {
  planet: SevenPlanetId;
  sthanaBala: number;
  digBala: number;
  kalaBala: number;
  cheshtaBala: number;
  naisargikaBala: number;
  drikBala: number;
  totalShashtiamsas: number;
  totalRupas: number;
  requiredRupas: number;
  ratio: number;
  isStrong: boolean;
  rank: number;
}

export interface BhavabalaEntry {
  house: number;
  sign: string;
  lord: SevenPlanetId;
  bhavadhipatiBala: number;
  bhavaDigBala: number;
  bhavaDrishtiBala: number;
  totalVirupas: number;
  totalRupas: number;
  rank: number;
}

export interface AshtakavargaResult {
  bhinnashtakavarga: Record<SevenPlanetId, number[]>; // 12 signs (Aries=0..Pisces=11)
  sarvashtakavarga: number[]; // 12 signs sum
  savTotal: number;
  trikonaShodhana: Record<SevenPlanetId, number[]>;
  ekadhipatyaShodhana: Record<SevenPlanetId, number[]>;
}

export interface DoshaRemedy {
  titleEn: string;
  titleHi: string;
  permanentPujaEn: string;
  permanentPujaHi: string;
  vedicMantraDevanagari: string;
  vedicMantraTranslit: string;
  japaCountEn: string;
  japaCountHi: string;
  daanCharityEn: string;
  daanCharityHi: string;
  lifestyleNiyamaEn: string;
  lifestyleNiyamaHi: string;
  scriptureRefEn: string;
  scriptureRefHi: string;
  reliefFocusEn?: string;
  reliefFocusHi?: string;
  outcomesEn?: string[];
  outcomesHi?: string[];
}

export interface YogaDoshaTransitTiming {
  phaseEndDateIso: string; // YYYY-MM-DD
  phaseEndDateTimeLocal: string; // DD:MMM:YYYY · HH:MM:SS
  phaseEndLabelEn: string;
  phaseEndLabelHi: string;
  fullEndDateIso: string | null; // YYYY-MM-DD
  fullEndDateTimeLocal: string | null; // DD:MMM:YYYY · HH:MM:SS
  fullEndLabelEn?: string;
  fullEndLabelHi?: string;
  timezoneLabel?: string;
}

export interface YogaDoshaItem {
  id: string;
  name: string;
  nameHi?: string;
  category: 'Raj Yoga' | 'Dhana Yoga' | 'Panch Mahapurusha' | 'Lunar/Solar' | 'Dosha' | 'Special';
  present: boolean;
  cancelled?: boolean;
  subStatus?: 'Partial';
  subtype?: string;
  subtypeHi?: string;
  strength: 'High' | 'Moderate' | 'Low';
  sourceRef: string;
  conditionsMet: string;
  conditionsMetHi?: string;
  metricsSummary?: string;
  metricsSummaryHi?: string;
  cancellationsApplied?: string[];
  cancellationsAppliedHi?: string[];
  cancellationsChecked?: string[];
  cancellationsCheckedHi?: string[];
  interpretation: string;
  interpretationHi?: string;
  remedy?: DoshaRemedy;
  transitTiming?: YogaDoshaTransitTiming;
}

export interface DashaNode {
  system: 'Vimshottari' | 'Yogini' | 'Ashtottari' | 'Char';
  level: 1 | 2 | 3 | 4 | 5;
  lord: string;
  startDate: string; // ISO YYYY-MM-DD
  endDate: string; // ISO YYYY-MM-DD
  durationDays: number;
  isCurrent: boolean;
}

export interface DashaSummary {
  vimshottariBalance: {
    lord: VedicPlanetId;
    years: number;
    months: number;
    days: number;
    percentRemaining: number;
  };
  vimshottariMahadashas: DashaNode[];
  yoginiMahadashas: DashaNode[];
  ashtottariApplicable: boolean;
  ashtottariReason: string;
  ashtottariMahadashas: DashaNode[];
  charMahadashas: DashaNode[];
}

export interface KPPlanetSignificator {
  planet: VedicPlanetId;
  starLord: VedicPlanetId;
  subLord: VedicPlanetId;
  subSubLord: VedicPlanetId;
  levelA: number[]; // Houses occupied by star lord
  levelB: number[]; // House occupied by planet
  levelC: number[]; // Houses owned by star lord
  levelD: number[]; // Houses owned by planet
  combinedHouses: number[];
  nadiCoords: string; // e.g. "2, 7, 11"
}

export interface KPHouseSignificator {
  house: number;
  cuspSubLord: VedicPlanetId;
  level1: VedicPlanetId[]; // Planets in star of occupants
  level2: VedicPlanetId[]; // Occupants of house
  level3: VedicPlanetId[]; // Planets in star of house lord
  level4: VedicPlanetId[]; // House lord
  allSignificators: VedicPlanetId[];
}

export interface KPRulingPlanets {
  timestampUtc: string;
  dayLord: VedicPlanetId;
  lagnaSignLord: VedicPlanetId;
  lagnaStarLord: VedicPlanetId;
  lagnaSubLord: VedicPlanetId;
  moonSignLord: VedicPlanetId;
  moonStarLord: VedicPlanetId;
  moonSubLord: VedicPlanetId;
  strongRulingPlanets: VedicPlanetId[];
}

export interface KPData {
  cusps: HouseCusp[];
  planetSignificators: KPPlanetSignificator[];
  houseSignificators: KPHouseSignificator[];
  rulingPlanets: KPRulingPlanets;
}

export interface LalKitabPlanetRow {
  planet: VedicPlanetId;
  house: number;
  rashi: string;
  status: 'Benefic' | 'Malefic' | 'Mixed';
  dormant: boolean;
  prediction: string;
  remedy: string;
}

export interface LalKitabDebt {
  name: string;
  present: boolean;
  indicators: string;
  remedy: string;
}

export interface LalKitabData {
  natalHouses: Record<VedicPlanetId, number>;
  varshaphalAge: number;
  varshaphalYear: number;
  varshaphalHouses: Record<VedicPlanetId, number>;
  planetRows: LalKitabPlanetRow[];
  debts: LalKitabDebt[];
}

export interface JaiminiData {
  charaKarakas: Array<{
    karaka: 'AK' | 'AmK' | 'BK' | 'MK' | 'PK' | 'GK' | 'DK';
    fullName: string;
    planet: SevenPlanetId;
    degreeInRashi: number;
    rashi: string;
  }>;
  atmakaraka: SevenPlanetId;
  karakamshaSign: number; // D9 sign of AK
  swamshaSign: number;
  arudhaLagna: number; // AL sign 0..11
  upapadaLagna: number; // UL (A12) sign 0..11
  bhavaArudhas: Array<{ house: number; code: string; signIndex: number; signName: string }>;
  rashiAspects: Array<{ signIndex: number; signName: string; aspectsSigns: string[] }>;
}

export interface VarshaphalData {
  targetYear: number;
  age: number;
  solarReturnUtc: string;
  solarReturnLocal: string;
  varshaLagnaSign: number;
  varshaLagnaDeg: number;
  munthaSign: number;
  munthaHouse: number;
  munthaLord: VedicPlanetId;
  varshesh: VedicPlanetId;
  panchadhikari: {
    munthaLord: VedicPlanetId;
    birthLagnaLord: VedicPlanetId;
    varshaLagnaLord: VedicPlanetId;
    triRashiPati: VedicPlanetId;
    dinRatriPati: VedicPlanetId;
  };
  planets: PlanetPosition[];
  sahams: Array<{ name: string; sanskrit: string; longitude: number; rashi: string; degree: number; house: number }>;
  tajikaYogas: Array<{ name: string; planets: string; orbDeg: number; nature: 'Favorable' | 'Challenging'; description: string }>;
  muddaDasha: Array<{ lord: VedicPlanetId; startDate: string; endDate: string; days: number }>;
}

export interface KootaScore {
  name: string;
  hindiName: string;
  maxPoints: number;
  obtained: number;
  boyValue: string;
  girlValue: string;
  boyValueHi?: string;
  girlValueHi?: string;
  status: 'Excellent' | 'Good' | 'Average' | 'Dosha' | 'Cancelled';
  note: string;
  noteHi?: string;
}

export interface MatchResult {
  boyName: string;
  girlName: string;
  kootas: KootaScore[];
  totalScore: number;
  maxScore: number;
  percentage: number;
  verdict: 'Highly Compatible' | 'Compatible' | 'Moderate — Review Doshas' | 'Not Recommended';
  nadiDosha: { present: boolean; cancelled: boolean; reason: string; reasonHi?: string; remedy?: DoshaRemedy };
  bhakootDosha: { present: boolean; cancelled: boolean; reason: string; reasonHi?: string; remedy?: DoshaRemedy };
  mangalDosha: {
    school: MangalDoshaSchool;
    boyManglik: boolean;
    girlManglik: boolean;
    boyCancelled: boolean;
    girlCancelled: boolean;
    boyDetail: string;
    girlDetail: string;
    paapSamyaBalanced: boolean;
    cancelled: boolean;
    cancellationReason: string;
    cancellationReasonHi?: string;
    remedy?: DoshaRemedy;
  };
  summary: string;
  summaryHi?: string;
}

export interface PanchangRashiTransition {
  current: string;
  next: string;
  percentElapsed: number;
  endTimeLocal: string | null;
  endDateTimeLocal: string | null;
  isSameDay: boolean;
}

export interface PanchangData {
  dateIso: string;
  placeName: string;
  latitude: number;
  longitude: number;
  timezone: string;
  evaluationMode?: 'live' | 'sunrise';
  evaluatedAtLocal?: string | null;
  vara: { index: number; name: string; hindiName: string; lord: VedicPlanetId };
  tithi: {
    index: number;
    name: string;
    nextName?: string;
    paksha: 'Shukla' | 'Krishna';
    percentElapsed: number;
    endTimeLocal: string | null;
    endDateTimeLocal?: string | null;
    endIsSameDay?: boolean;
  };
  nakshatra: {
    index: number;
    name: string;
    nextName?: string;
    pada: number;
    lord: VedicPlanetId;
    percentElapsed: number;
    endTimeLocal: string | null;
    endDateTimeLocal?: string | null;
    endIsSameDay?: boolean;
  };
  yoga: {
    index: number;
    name: string;
    nextName?: string;
    percentElapsed: number;
    endTimeLocal: string | null;
    endDateTimeLocal?: string | null;
    endIsSameDay?: boolean;
  };
  karana: {
    index: number;
    name: string;
    nextName?: string;
    percentElapsed: number;
    endTimeLocal?: string | null;
    endDateTimeLocal?: string | null;
    endIsSameDay?: boolean;
  };
  moonRashi: string;
  sunRashi: string;
  moonRashiTransition?: PanchangRashiTransition;
  sunRashiTransition?: PanchangRashiTransition;
  sunriseLocal: string | null;
  sunsetLocal: string | null;
  moonriseLocal: string | null;
  moonsetLocal: string | null;
  rahuKaal: { start: string; end: string };
  yamaganda: { start: string; end: string };
  gulikaKaal: { start: string; end: string };
  abhijitMuhurat: { start: string; end: string } | null;
  brahmaMuhurat: { start: string; end: string } | null;
  transits: PlanetPosition[];
  sadeSati: {
    active: boolean;
    phase: 'Rising (1st)' | 'Peak (2nd)' | 'Setting (3rd)' | 'Small Panoti / Dhaiya (4th)' | 'Small Panoti / Dhaiya (8th)' | 'None';
    natalMoonRashi: string;
    transitSaturnRashi: string;
    houseFromMoon: number;
    description: string;
    descriptionHi?: string;
  } | null;
}

export interface PredictionRule {
  ruleId: string;
  sourceRef: string;
  category:
    | 'Personality & General'
    | 'Career & Profession'
    | 'Education & Intellect'
    | 'Marriage & Relationships'
    | 'Finance & Wealth'
    | 'Business & Enterprise'
    | 'Family & Domestic'
    | 'Property & Vehicles'
    | 'Foreign Travel & Settlement'
    | 'Dasha & Timing';
  title: string;
  priority: number; // 1..100
  timePeriod: string;
  conditionsSummary: string;
  exceptionsChecked: string;
  interpretationEn: string;
  interpretationHi: string;
  polarity: 'Supportive' | 'Balanced' | 'Cautionary';
  supportingFactors: string[];
}

export interface MarriageTimingWindow {
  id: string;
  mahadasha: VedicPlanetId;
  antardasha: VedicPlanetId;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  ageRangeLabel: string;
  peakYears: number[];
  score: number; // 0..100
  strength: 'Prime' | 'Strong' | 'Supportive';
  status: 'Active' | 'Upcoming' | 'Past';
  natalFactorsEn: string[];
  natalFactorsHi: string[];
  transitSummaryEn: string;
  transitSummaryHi: string;
  dashaRationaleEn: string;
  dashaRationaleHi: string;
}

export interface MarriageTimingAnalysis {
  promiseLevel: 'Strong' | 'Moderate' | 'Delayed / Conditional';
  promiseSummaryEn: string;
  promiseSummaryHi: string;
  keySignificators: {
    seventhLord: VedicPlanetId;
    kalatraKaraka: VedicPlanetId;
    d9AscendantSign: string;
    d9SeventhLord: VedicPlanetId;
    darakaraka: SevenPlanetId;
    upapadaSign: string;
    kpSeventhCuspSubLord: VedicPlanetId;
    kpTwoSevenElevenStrong: VedicPlanetId[];
  };
  horizonStartDate: string; // age 18 YYYY-MM-DD
  horizonEndDate: string; // age 50 YYYY-MM-DD
  topYears: number[];
  windows: MarriageTimingWindow[];
}

export interface KundaliBundle {
  input: BirthInput;
  settings: CalculationSettings;
  astro: AstronomicalContext;
  planets: PlanetPosition[];
  vedicPlanets: PlanetPosition[];
  cusps: HouseCusp[];
  divisionals: Record<DivisionalCode, DivisionalChart>;
  chandraChart: Record<VedicPlanetId, number>;
  suryaChart: Record<VedicPlanetId, number>;
  aspects: PlanetaryAspect[];
  friendships: FriendshipEntry[];
  shadbala: ShadbalaEntry[];
  bhavabala: BhavabalaEntry[];
  ashtakavarga: AshtakavargaResult;
  yogas: YogaDoshaItem[];
  dashas: DashaSummary;
  kp: KPData;
  lalKitab: LalKitabData;
  jaimini: JaiminiData;
  predictions: PredictionRule[];
  marriageTiming: MarriageTimingAnalysis;
  btrHelper: {
    pranapadaSign: string;
    pranapadaDeg: number;
    kundaSign: string;
    kundaDeg: number;
    gulikaSign: string;
    gulikaDeg: number;
    rectificationHint: string;
  };
}

export type AuspiciousGoalCategory =
  | 'debt_relief'
  | 'health'
  | 'wealth'
  | 'career'
  | 'wisdom'
  | 'spiritual';

export type AuspiciousYogaBadgeId =
  | 'amrit_siddhi'
  | 'sarvartha_siddhi'
  | 'guru_pushya'
  | 'ravi_pushya'
  | 'shiva_yoga'
  | 'siddha_yoga'
  | 'ekadashi_hora'
  | 'pradosh'
  | 'purnima'
  | 'amavasya'
  | 'dvipushkara'
  | 'tripushkara'
  | 'chaturthi';

export interface PlanetaryHoraSlot {
  index: number; // 1..24 (1..12 daytime, 13..24 nighttime)
  isDay: boolean;
  planet: SevenPlanetId;
  startUtcMs: number;
  endUtcMs: number;
  startLocal: string; // HH:MM:SS
  endLocal: string; // HH:MM:SS
  startDisplay12h: string; // hh:mm AM/PM
  endDisplay12h: string;
  overlapsRahuKaal: boolean;
  cleanStartLocal: string;
  cleanEndLocal: string;
  cleanDurationMinutes: number;
}

export interface RitualTimeWindow {
  horaPlanet: SevenPlanetId;
  isDayHora: boolean;
  startUtcMs: number;
  endUtcMs: number;
  dateDisplay: string; // DD:MMM:YYYY
  startLocal: string; // HH:MM:SS
  endLocal: string; // HH:MM:SS
  startDisplay12h: string;
  endDisplay12h: string;
  durationMinutes: number;
  rahuKaalClear: boolean;
  rahuKaalNoteEn: string;
  rahuKaalNoteHi: string;
  overlapRuleEn: string;
  overlapRuleHi: string;
}

export interface AuspiciousFactItem {
  labelEn: string;
  labelHi: string;
  detailEn: string;
  detailHi: string;
}

export interface AuspiciousRitualGuide {
  id: string;
  category: AuspiciousGoalCategory;
  titleEn: string;
  titleHi: string;
  targetHora: SevenPlanetId;
  timingInstructionEn: string;
  timingInstructionHi: string;
  stepsEn: string[];
  stepsHi: string[];
}

export interface TaraChandraMatch {
  taraNumber: number; // 1..9
  taraNameEn: string;
  taraNameHi: string;
  taraFavorable: boolean;
  chandraHouse: number; // 1..12
  chandraFavorable: boolean;
  verdict: 'Highly Favorable' | 'Supportive' | 'Mixed / Remedial' | 'Caution';
  verdictHi: string;
  summaryEn: string;
  summaryHi: string;
}

export interface AuspiciousDayCandidate {
  id: string; // e.g. 2026-12-20__ekadashi_amrit_ashwini
  dateIso: string; // YYYY-MM-DD
  dateDisplay: string; // DD:MMM:YYYY
  varaName: string;
  varaHi: string;
  varaLord: SevenPlanetId;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  potencyScore: number; // 1..100 for sorting strongest rare alignments first
  yogaIds: AuspiciousYogaBadgeId[];
  yogaLabelsEn: string[];
  yogaLabelsHi: string[];
  categories: AuspiciousGoalCategory[];
  keySnap: {
    tithiName: string;
    paksha: 'Shukla' | 'Krishna';
    tithiIndex: number; // 1..30
    nakshatraIndex: number; // 0..26
    nakshatraName: string;
    nakshatraLord: VedicPlanetId;
    nakshatraDeity: string;
    yogaIndex: number; // 0..26
    yogaName: string;
    moonRashiIndex: number;
    moonRashiName: string;
    sunRashiIndex: number;
    sunRashiName: string;
    isKharmas: boolean;
    numerologyRoot: number;
    numerologyPlanet: SevenPlanetId;
  };
  sunriseLocal: string;
  sunsetLocal: string;
  rahuKaal: { start: string; end: string };
  horas: PlanetaryHoraSlot[];
  bestRitualWindows: RitualTimeWindow[];
  significanceFacts: AuspiciousFactItem[];
  rituals: AuspiciousRitualGuide[];
  outcomesEn: string[];
  outcomesHi: string[];
  kundaliMatch: TaraChandraMatch | null;
}

export type PlannedRitualStatus = 'planned' | 'performed';

export interface PlannedRitualRecord {
  id: string;
  ritualKey: string;
  scheduledDate: string; // YYYY-MM-DD
  titleEn: string;
  titleHi: string;
  category: AuspiciousGoalCategory;
  ritualWindowLocal: string; // DD:MMM:YYYY · HH:MM AM - HH:MM AM (Mars Hora)
  targetHora: SevenPlanetId | 'Multiple';
  status: PlannedRitualStatus;
  performedDate: string; // '' or YYYY-MM-DD
  notes: string;
  profileId?: string;
  profileName?: string;
  updatedAt: string;
}

