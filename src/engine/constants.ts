import type { AyanamsaId, DivisionalCode, PlanetId, SevenPlanetId, VedicPlanetId } from './types.ts';

export const RASHIS = [
  { index: 0, en: 'Aries', sanskrit: 'Mesha', hi: 'मेष', short: 'Ar', lord: 'Mars' as VedicPlanetId, element: 'Fire', modality: 'Movable', odd: true },
  { index: 1, en: 'Taurus', sanskrit: 'Vrishabha', hi: 'वृषभ', short: 'Ta', lord: 'Venus' as VedicPlanetId, element: 'Earth', modality: 'Fixed', odd: false },
  { index: 2, en: 'Gemini', sanskrit: 'Mithuna', hi: 'मिथुन', short: 'Ge', lord: 'Mercury' as VedicPlanetId, element: 'Air', modality: 'Dual', odd: true },
  { index: 3, en: 'Cancer', sanskrit: 'Karka', hi: 'कर्क', short: 'Cn', lord: 'Moon' as VedicPlanetId, element: 'Water', modality: 'Movable', odd: false },
  { index: 4, en: 'Leo', sanskrit: 'Simha', hi: 'सिंह', short: 'Le', lord: 'Sun' as VedicPlanetId, element: 'Fire', modality: 'Fixed', odd: true },
  { index: 5, en: 'Virgo', sanskrit: 'Kanya', hi: 'कन्या', short: 'Vi', lord: 'Mercury' as VedicPlanetId, element: 'Earth', modality: 'Dual', odd: false },
  { index: 6, en: 'Libra', sanskrit: 'Tula', hi: 'तुला', short: 'Li', lord: 'Venus' as VedicPlanetId, element: 'Air', modality: 'Movable', odd: true },
  { index: 7, en: 'Scorpio', sanskrit: 'Vrishchika', hi: 'वृश्चिक', short: 'Sc', lord: 'Mars' as VedicPlanetId, element: 'Water', modality: 'Fixed', odd: false },
  { index: 8, en: 'Sagittarius', sanskrit: 'Dhanu', hi: 'धनु', short: 'Sg', lord: 'Jupiter' as VedicPlanetId, element: 'Fire', modality: 'Dual', odd: true },
  { index: 9, en: 'Capricorn', sanskrit: 'Makara', hi: 'मकर', short: 'Cp', lord: 'Saturn' as VedicPlanetId, element: 'Earth', modality: 'Movable', odd: false },
  { index: 10, en: 'Aquarius', sanskrit: 'Kumbha', hi: 'कुंभ', short: 'Aq', lord: 'Saturn' as VedicPlanetId, element: 'Air', modality: 'Fixed', odd: true },
  { index: 11, en: 'Pisces', sanskrit: 'Meena', hi: 'मीन', short: 'Pi', lord: 'Jupiter' as VedicPlanetId, element: 'Water', modality: 'Dual', odd: false },
] as const;

export const PLANET_META: Record<
  PlanetId,
  { en: string; hi: string; short: string; hiShort: string; sanskrit: string }
> = {
  Sun: { en: 'Sun', hi: 'सूर्य', short: 'Su', hiShort: 'सू', sanskrit: 'Surya' },
  Moon: { en: 'Moon', hi: 'चंद्र', short: 'Mo', hiShort: 'चं', sanskrit: 'Chandra' },
  Mars: { en: 'Mars', hi: 'मंगल', short: 'Ma', hiShort: 'मं', sanskrit: 'Mangala' },
  Mercury: { en: 'Mercury', hi: 'बुध', short: 'Me', hiShort: 'बु', sanskrit: 'Budha' },
  Jupiter: { en: 'Jupiter', hi: 'गुरु', short: 'Ju', hiShort: 'गु', sanskrit: 'Guru' },
  Venus: { en: 'Venus', hi: 'शुक्र', short: 'Ve', hiShort: 'शु', sanskrit: 'Shukra' },
  Saturn: { en: 'Saturn', hi: 'शनि', short: 'Sa', hiShort: 'श', sanskrit: 'Shani' },
  Rahu: { en: 'Rahu', hi: 'राहु', short: 'Ra', hiShort: 'रा', sanskrit: 'Rahu' },
  Ketu: { en: 'Ketu', hi: 'केतु', short: 'Ke', hiShort: 'के', sanskrit: 'Ketu' },
  Uranus: { en: 'Uranus', hi: 'अरुण', short: 'Ur', hiShort: 'अ', sanskrit: 'Aruna' },
  Neptune: { en: 'Neptune', hi: 'वरुण', short: 'Ne', hiShort: 'व', sanskrit: 'Varuna' },
  Pluto: { en: 'Pluto', hi: 'यम', short: 'Pl', hiShort: 'य', sanskrit: 'Yama' },
};

export const VEDIC_PLANETS: VedicPlanetId[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu',
];

export const SEVEN_PLANETS: SevenPlanetId[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn',
];

export const VIMSHOTTARI_ORDER: VedicPlanetId[] = [
  'Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury',
];

export const VIMSHOTTARI_YEARS: Record<VedicPlanetId, number> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

export const YOGINI_ORDER = [
  { name: 'Mangala', lord: 'Moon' as VedicPlanetId, years: 1 },
  { name: 'Pingala', lord: 'Sun' as VedicPlanetId, years: 2 },
  { name: 'Dhanya', lord: 'Jupiter' as VedicPlanetId, years: 3 },
  { name: 'Bhramari', lord: 'Mars' as VedicPlanetId, years: 4 },
  { name: 'Bhadrika', lord: 'Mercury' as VedicPlanetId, years: 5 },
  { name: 'Ulka', lord: 'Saturn' as VedicPlanetId, years: 6 },
  { name: 'Siddha', lord: 'Venus' as VedicPlanetId, years: 7 },
  { name: 'Sankata', lord: 'Rahu' as VedicPlanetId, years: 8 },
] as const;

export const ASHTOTTARI_ORDER: Array<{ lord: VedicPlanetId; years: number }> = [
  { lord: 'Sun', years: 6 },
  { lord: 'Moon', years: 15 },
  { lord: 'Mars', years: 8 },
  { lord: 'Mercury', years: 17 },
  { lord: 'Saturn', years: 10 },
  { lord: 'Jupiter', years: 19 },
  { lord: 'Rahu', years: 12 },
  { lord: 'Venus', years: 21 },
];

export interface NakshatraMeta {
  index: number;
  en: string;
  hi: string;
  lord: VedicPlanetId;
  gana: 'Deva' | 'Manushya' | 'Rakshasa';
  yoni: string;
  yoniGender: 'M' | 'F';
  nadi: 'Adi' | 'Madhya' | 'Antya';
  deity: string;
}

export const NAKSHATRAS: NakshatraMeta[] = [
  { index: 0, en: 'Ashwini', hi: 'अश्विनी', lord: 'Ketu', gana: 'Deva', yoni: 'Horse', yoniGender: 'M', nadi: 'Adi', deity: 'Ashwini Kumaras' },
  { index: 1, en: 'Bharani', hi: 'भरणी', lord: 'Venus', gana: 'Manushya', yoni: 'Elephant', yoniGender: 'M', nadi: 'Madhya', deity: 'Yama' },
  { index: 2, en: 'Krittika', hi: 'कृत्तिका', lord: 'Sun', gana: 'Rakshasa', yoni: 'Sheep', yoniGender: 'F', nadi: 'Antya', deity: 'Agni' },
  { index: 3, en: 'Rohini', hi: 'रोहिणी', lord: 'Moon', gana: 'Manushya', yoni: 'Serpent', yoniGender: 'M', nadi: 'Antya', deity: 'Brahma' },
  { index: 4, en: 'Mrigashira', hi: 'मृगशिरा', lord: 'Mars', gana: 'Deva', yoni: 'Serpent', yoniGender: 'F', nadi: 'Madhya', deity: 'Soma' },
  { index: 5, en: 'Ardra', hi: 'आर्द्रा', lord: 'Rahu', gana: 'Manushya', yoni: 'Dog', yoniGender: 'F', nadi: 'Adi', deity: 'Rudra' },
  { index: 6, en: 'Punarvasu', hi: 'पुनर्वसु', lord: 'Jupiter', gana: 'Deva', yoni: 'Cat', yoniGender: 'F', nadi: 'Adi', deity: 'Aditi' },
  { index: 7, en: 'Pushya', hi: 'पुष्य', lord: 'Saturn', gana: 'Deva', yoni: 'Sheep', yoniGender: 'M', nadi: 'Madhya', deity: 'Brihaspati' },
  { index: 8, en: 'Ashlesha', hi: 'आश्लेषा', lord: 'Mercury', gana: 'Rakshasa', yoni: 'Cat', yoniGender: 'M', nadi: 'Antya', deity: 'Nagas' },
  { index: 9, en: 'Magha', hi: 'मघा', lord: 'Ketu', gana: 'Rakshasa', yoni: 'Rat', yoniGender: 'M', nadi: 'Antya', deity: 'Pitris' },
  { index: 10, en: 'Purva Phalguni', hi: 'पूर्वा फाल्गुनी', lord: 'Venus', gana: 'Manushya', yoni: 'Rat', yoniGender: 'F', nadi: 'Madhya', deity: 'Bhaga' },
  { index: 11, en: 'Uttara Phalguni', hi: 'उत्तरा फाल्गुनी', lord: 'Sun', gana: 'Manushya', yoni: 'Cow', yoniGender: 'M', nadi: 'Adi', deity: 'Aryaman' },
  { index: 12, en: 'Hasta', hi: 'हस्त', lord: 'Moon', gana: 'Deva', yoni: 'Buffalo', yoniGender: 'F', nadi: 'Adi', deity: 'Savitr' },
  { index: 13, en: 'Chitra', hi: 'चित्रा', lord: 'Mars', gana: 'Rakshasa', yoni: 'Tiger', yoniGender: 'F', nadi: 'Madhya', deity: 'Tvastar' },
  { index: 14, en: 'Swati', hi: 'स्वाती', lord: 'Rahu', gana: 'Deva', yoni: 'Buffalo', yoniGender: 'M', nadi: 'Antya', deity: 'Vayu' },
  { index: 15, en: 'Vishakha', hi: 'विशाखा', lord: 'Jupiter', gana: 'Rakshasa', yoni: 'Tiger', yoniGender: 'M', nadi: 'Antya', deity: 'Indragni' },
  { index: 16, en: 'Anuradha', hi: 'अनुराधा', lord: 'Saturn', gana: 'Deva', yoni: 'Deer', yoniGender: 'F', nadi: 'Madhya', deity: 'Mitra' },
  { index: 17, en: 'Jyeshtha', hi: 'ज्येष्ठा', lord: 'Mercury', gana: 'Rakshasa', yoni: 'Deer', yoniGender: 'M', nadi: 'Adi', deity: 'Indra' },
  { index: 18, en: 'Mula', hi: 'मूल', lord: 'Ketu', gana: 'Rakshasa', yoni: 'Dog', yoniGender: 'M', nadi: 'Adi', deity: 'Nirriti' },
  { index: 19, en: 'Purva Ashadha', hi: 'पूर्वाषाढ़ा', lord: 'Venus', gana: 'Manushya', yoni: 'Monkey', yoniGender: 'M', nadi: 'Madhya', deity: 'Apas' },
  { index: 20, en: 'Uttara Ashadha', hi: 'उत्तराषाढ़ा', lord: 'Sun', gana: 'Manushya', yoni: 'Mongoose', yoniGender: 'M', nadi: 'Antya', deity: 'Vishwadevas' },
  { index: 21, en: 'Shravana', hi: 'श्रवण', lord: 'Moon', gana: 'Deva', yoni: 'Monkey', yoniGender: 'F', nadi: 'Antya', deity: 'Vishnu' },
  { index: 22, en: 'Dhanishta', hi: 'धनिष्ठा', lord: 'Mars', gana: 'Rakshasa', yoni: 'Lion', yoniGender: 'F', nadi: 'Madhya', deity: 'Vasus' },
  { index: 23, en: 'Shatabhisha', hi: 'शतभिषा', lord: 'Rahu', gana: 'Rakshasa', yoni: 'Horse', yoniGender: 'F', nadi: 'Adi', deity: 'Varuna' },
  { index: 24, en: 'Purva Bhadrapada', hi: 'पूर्वाभाद्रपद', lord: 'Jupiter', gana: 'Manushya', yoni: 'Lion', yoniGender: 'M', nadi: 'Adi', deity: 'Aja Ekapada' },
  { index: 25, en: 'Uttara Bhadrapada', hi: 'उत्तराभाद्रपद', lord: 'Saturn', gana: 'Manushya', yoni: 'Cow', yoniGender: 'F', nadi: 'Madhya', deity: 'Ahir Budhnya' },
  { index: 26, en: 'Revati', hi: 'रेवती', lord: 'Mercury', gana: 'Deva', yoni: 'Elephant', yoniGender: 'F', nadi: 'Antya', deity: 'Pushan' },
];

export const AYANAMSA_OPTIONS: Array<{ id: AyanamsaId; label: string; description: string }> = [
  { id: 'lahiri', label: 'Lahiri (Chitrapaksha)', description: 'Indian Astronomical Ephemeris / Swiss Ephemeris True Chitrapaksha (Spica = 180°)' },
  { id: 'lahiri_mean', label: 'Lahiri (Mean)', description: 'Mean Chitrapaksha precession without nutation in longitude' },
  { id: 'kp_old', label: 'KP (Krishnamurti Old)', description: 'Classical K.S. Krishnamurti ayanamsa (Newcomb rate 50.2388475"/yr)' },
  { id: 'kp_new', label: 'KP (Krishnamurti New / VP291)', description: 'Revised KP Senthilathiban / 291 CE zero-epoch convention' },
  { id: 'kp_khullar', label: 'KP (Khullar)', description: 'K.S. Khullar refined KP ayanamsa convention' },
  { id: 'raman', label: 'B.V. Raman', description: 'Dr. B.V. Raman ayanamsa (21° 00\' 55" at 1900.0)' },
  { id: 'sayana', label: 'Sayana (Tropical)', description: '0° ayanamsa — vernal equinox tropical zodiac' },
];

export const DIVISIONAL_META: Record<DivisionalCode, { name: string; hi: string; purpose: string }> = {
  D1: { name: 'Rashi (Lagna)', hi: 'राशि (लग्न)', purpose: 'Root natal chart, physique, vitality, overall destiny' },
  D2: { name: 'Hora', hi: 'होरा', purpose: 'Wealth, liquid assets, financial sustenance' },
  D3: { name: 'Drekkana', hi: 'द्रेष्काण', purpose: 'Co-borns, courage, initiative, vitality' },
  D4: { name: 'Chaturthamsha', hi: 'चतुर्थांश', purpose: 'Fixed assets, real estate, residence, fortune' },
  D7: { name: 'Saptamsha', hi: 'सप्तांश', purpose: 'Progeny, children, creative legacy' },
  D9: { name: 'Navamsha', hi: 'नवांश', purpose: 'Marriage, spouse, dharma, planetary fruitfulness' },
  D10: { name: 'Dashamsha', hi: 'दशमांश', purpose: 'Career, vocation, authority, public eminence' },
  D12: { name: 'Dwadashamsha', hi: 'द्वादशांश', purpose: 'Parents, lineage, ancestral inheritance' },
  D16: { name: 'Shodashamsha', hi: 'षोडशांश', purpose: 'Vehicles, conveyances, material comforts' },
  D20: { name: 'Vimshamsha', hi: 'विंशांश', purpose: 'Spiritual discipline, upasana, devotion' },
  D24: { name: 'Chaturvimshamsha', hi: 'चतुर्विंशांश', purpose: 'Higher learning, scholarship, academic attainment' },
  D27: { name: 'Saptavimshamsha', hi: 'सप्तविंशांश', purpose: 'Physical stamina, innate strengths and vulnerabilities' },
  D30: { name: 'Trimshamsha', hi: 'त्रिंशांश', purpose: 'Adversities, hidden challenges, temperament' },
  D40: { name: 'Khavedamsha', hi: 'खवेदांश', purpose: 'Maternal lineage, auspiciousness, subtle tendencies' },
  D45: { name: 'Akshavedamsha', hi: 'अक्षवेदांश', purpose: 'Paternal lineage, character, ethical integrity' },
  D60: { name: 'Shashtiamsha', hi: 'षष्ट्यांश', purpose: 'Subtle karmic root, fine differentiation of twins' },
};

// Exaltation (Uchcha) & Debilitation (Neecha) exact sidereal longitudes (0..360)
export const EXALTATION_DEG: Record<VedicPlanetId, { sign: number; exactDeg: number; debilSign: number; debilDeg: number }> = {
  Sun: { sign: 0, exactDeg: 10, debilSign: 6, debilDeg: 190 },
  Moon: { sign: 1, exactDeg: 33, debilSign: 7, debilDeg: 213 },
  Mars: { sign: 9, exactDeg: 298, debilSign: 3, debilDeg: 118 },
  Mercury: { sign: 5, exactDeg: 165, debilSign: 11, debilDeg: 345 },
  Jupiter: { sign: 3, exactDeg: 95, debilSign: 9, debilDeg: 275 },
  Venus: { sign: 11, exactDeg: 357, debilSign: 5, debilDeg: 177 },
  Saturn: { sign: 6, exactDeg: 200, debilSign: 0, debilDeg: 20 },
  Rahu: { sign: 1, exactDeg: 50, debilSign: 7, debilDeg: 230 },
  Ketu: { sign: 7, exactDeg: 230, debilSign: 1, debilDeg: 50 },
};

export const MOOLATRIKONA: Record<SevenPlanetId, { sign: number; start: number; end: number }> = {
  Sun: { sign: 4, start: 0, end: 20 },
  Moon: { sign: 1, start: 3, end: 30 },
  Mars: { sign: 0, start: 0, end: 12 },
  Mercury: { sign: 5, start: 15, end: 20 },
  Jupiter: { sign: 8, start: 0, end: 10 },
  Venus: { sign: 6, start: 0, end: 15 },
  Saturn: { sign: 10, start: 0, end: 20 },
};

export const OWN_SIGNS: Record<VedicPlanetId, number[]> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [10],
  Ketu: [7],
};

// BPHS Naisargika Maitri (Natural Friendships)
export const NATURAL_FRIENDS: Record<SevenPlanetId, { friends: SevenPlanetId[]; enemies: SevenPlanetId[] }> = {
  Sun: { friends: ['Moon', 'Mars', 'Jupiter'], enemies: ['Venus', 'Saturn'] },
  Moon: { friends: ['Sun', 'Mercury'], enemies: [] },
  Mars: { friends: ['Sun', 'Moon', 'Jupiter'], enemies: ['Mercury'] },
  Mercury: { friends: ['Sun', 'Venus'], enemies: ['Moon'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'], enemies: ['Mercury', 'Venus'] },
  Venus: { friends: ['Mercury', 'Saturn'], enemies: ['Sun', 'Moon'] },
  Saturn: { friends: ['Mercury', 'Venus'], enemies: ['Sun', 'Moon', 'Mars'] },
};

// Surya Siddhanta Combustion orbs (degrees from Sun)
export const COMBUSTION_ORBS: Partial<Record<SevenPlanetId, { direct: number; retro: number }>> = {
  Moon: { direct: 12, retro: 12 },
  Mars: { direct: 17, retro: 17 },
  Mercury: { direct: 14, retro: 12 },
  Jupiter: { direct: 11, retro: 11 },
  Venus: { direct: 10, retro: 8 },
  Saturn: { direct: 15, retro: 15 },
};

// BPHS Ch. 66-72 Bhinnashtakavarga Benefic Point Offsets (1-indexed house from contributor)
export const ASHTAKAVARGA_RULES: Record<
  SevenPlanetId,
  Record<SevenPlanetId | 'Asc', number[]>
> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Asc: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Asc: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Asc: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Asc: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Asc: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Asc: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Asc: [1, 3, 4, 6, 10, 11],
  },
};

export const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
];

export const NITYA_YOGA_NAMES = [
  'Vishkumbha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda',
  'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva',
  'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla',
  'Brahma', 'Indra', 'Vaidhriti',
];

export const KARANA_MOVABLE = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'];

export const VARA_LIST = [
  { index: 0, name: 'Sunday', hi: 'रविवार', lord: 'Sun' as VedicPlanetId },
  { index: 1, name: 'Monday', hi: 'सोमवार', lord: 'Moon' as VedicPlanetId },
  { index: 2, name: 'Tuesday', hi: 'मंगलवार', lord: 'Mars' as VedicPlanetId },
  { index: 3, name: 'Wednesday', hi: 'बुधवार', lord: 'Mercury' as VedicPlanetId },
  { index: 4, name: 'Thursday', hi: 'गुरुवार', lord: 'Jupiter' as VedicPlanetId },
  { index: 5, name: 'Friday', hi: 'शुक्रवार', lord: 'Venus' as VedicPlanetId },
  { index: 6, name: 'Saturday', hi: 'शनिवार', lord: 'Saturn' as VedicPlanetId },
];

export interface KPHoraryEntry {
  number: number; // 1..249
  startDeg: number;
  endDeg: number;
  rashiIndex: number;
  signLord: VedicPlanetId;
  starLord: VedicPlanetId;
  subLord: VedicPlanetId;
}

// Deterministic generation of exact KP 249 Horary Sub-Lord Table (splitting subs crossing Rashi boundaries)
export function buildKP249Table(): KPHoraryEntry[] {
  const entries: KPHoraryEntry[] = [];
  let num = 1;
  const nakSpan = 360 / 27; // 13°20' = 13.3333333333°

  for (let nakIdx = 0; nakIdx < 27; nakIdx++) {
    const nakStart = nakIdx * nakSpan;
    const starLord = NAKSHATRAS[nakIdx].lord;
    const startOrderIdx = VIMSHOTTARI_ORDER.indexOf(starLord);

    let cursor = nakStart;
    for (let s = 0; s < 9; s++) {
      const subLord = VIMSHOTTARI_ORDER[(startOrderIdx + s) % 9];
      const span = (nakSpan * VIMSHOTTARI_YEARS[subLord]) / 120;
      const segStart = cursor;
      const segEnd = cursor + span;
      cursor = segEnd;

      const startSign = Math.floor((segStart + 1e-9) / 30) % 12;
      const endSign = Math.floor((segEnd - 1e-9) / 30) % 12;

      if (startSign !== endSign) {
        const boundary = (startSign + 1) * 30;
        entries.push({
          number: num++,
          startDeg: segStart,
          endDeg: boundary,
          rashiIndex: startSign,
          signLord: RASHIS[startSign].lord,
          starLord,
          subLord,
        });
        entries.push({
          number: num++,
          startDeg: boundary,
          endDeg: segEnd,
          rashiIndex: endSign,
          signLord: RASHIS[endSign].lord,
          starLord,
          subLord,
        });
      } else {
        entries.push({
          number: num++,
          startDeg: segStart,
          endDeg: segEnd,
          rashiIndex: startSign,
          signLord: RASHIS[startSign].lord,
          starLord,
          subLord,
        });
      }
    }
  }
  return entries;
}

export const KP_249_TABLE: KPHoraryEntry[] = buildKP249Table();
