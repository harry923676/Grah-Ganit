import * as Astronomy from 'astronomy-engine';
import {
  computeAyanamsa,
  computeBodyApparentEcliptic,
  findAngularCrossing,
  formatDisplayDate,
  formatUtcToLocalTime,
  localToUtc,
  norm360,
} from './astronomy.ts';
import { NAKSHATRAS, NITYA_YOGA_NAMES, RASHIS, TITHI_NAMES, VARA_LIST } from './constants.ts';
import type {
  AuspiciousDayCandidate,
  AuspiciousFactItem,
  AuspiciousGoalCategory,
  AuspiciousRitualGuide,
  AuspiciousYogaBadgeId,
  AyanamsaId,
  PlanetaryHoraSlot,
  RitualTimeWindow,
  SevenPlanetId,
  TaraChandraMatch,
} from './types.ts';

// Descending Chaldean speed order governing Planetary Horas
const CHALDEAN_ORDER: SevenPlanetId[] = [
  'Saturn',
  'Jupiter',
  'Mars',
  'Sun',
  'Venus',
  'Mercury',
  'Moon',
];

const RAHU_KAAL_OCTANT = [8, 2, 7, 5, 6, 4, 3]; // Sun=0 .. Sat=6

const NAK_SPAN = 360 / 27;

// Classical Tithi Adhishthatri Deities (1..15 repeat for Shukla/Krishna; 15=Purnima, 30=Amavasya)
const TITHI_DEITIES: Record<number, { en: string; hi: string; roleEn: string; roleHi: string }> = {
  1: { en: 'Agni (Sacred Fire)', hi: 'अग्नि देव', roleEn: 'new beginnings, purification, and vital spark', roleHi: 'नवीन आरंभ, शुद्धि और तेजस्विता' },
  2: { en: 'Brahma (Creator)', hi: 'ब्रह्मा जी', roleEn: 'steady growth, foundation-laying, and long-term ventures', roleHi: 'स्थायी वृद्धि, आधार निर्माण और दीर्घकालिक कार्य' },
  3: { en: 'Gauri / Parvati', hi: 'माता गौरी', roleEn: 'harmony, creative vitality, and domestic grace', roleHi: 'सौभाग्य, रचनात्मक ऊर्जा और पारिवारिक सुख' },
  4: { en: 'Lord Ganesha (Vighnaharta)', hi: 'भगवान गणेश (विघ्नहर्ता)', roleEn: 'clearing deep obstacles, debt relief, and wise decisions', roleHi: 'बाधा निवारण, ऋण मुक्ति और विवेकपूर्ण निर्णय' },
  5: { en: 'Naga Devatas / Saraswati', hi: 'नाग देवता / माँ सरस्वती', roleEn: 'healing, protection from hidden anxieties, and learning', roleHi: 'आरोग्य, गुप्त भय से रक्षा और विद्या लाभ' },
  6: { en: 'Kartikeya (Skanda)', hi: 'भगवान कार्तिकेय', roleEn: 'courage, victory over competition, and physical strength', roleHi: 'साहस, प्रतिस्पर्धा में विजय और शारीरिक बल' },
  7: { en: 'Surya Narayana', hi: 'सूर्य नारायण', roleEn: 'vitality, authority, eyesight/health, and travel', roleHi: 'प्राणशक्ति, सम्मान, आरोग्य और शुभ यात्रा' },
  8: { en: 'Rudra / Ashta Matrikas', hi: 'भगवान रुद्र / अष्टमातृका', roleEn: 'fierce protection, inner discipline, and transformation', roleHi: 'सुरक्षा कवच, आत्म-संयम और संकट निवारण' },
  9: { en: 'Maa Durga / Ambika', hi: 'माँ दुर्गा', roleEn: 'strength against adversity and decisive willpower', roleHi: 'संकटों पर विजय और दृढ़ संकल्प शक्ति' },
  10: { en: 'Dharmaraja / Yama & Dikpalas', hi: 'धर्मराज / दिक्पाल', roleEn: 'righteous conduct, completion of stalled work, and honor', roleHi: 'धर्म-संमत सफलता, रुके कार्यों की पूर्णता और सम्मान' },
  11: {
    en: 'Vishwadevas (Universal Deities) & Lord Vishnu',
    hi: 'विश्वदेव एवं भगवान विष्णु',
    roleEn: 'spiritual merit, liberation from bondage (debt & illness), and fulfillment',
    roleHi: 'पाप-ताप एवं ऋण-रोग रूपी बंधनों से मुक्ति और मनोकामना सिद्धि',
  },
  12: { en: 'Lord Vishnu (Maha Narayana)', hi: 'भगवान महाविष्णु', roleEn: 'sustenance, charity (parana), and steady prosperity', roleHi: 'संरक्षण, पुण्य दान और स्थायी समृद्धि' },
  13: { en: 'Kamadeva & Lord Shiva (Pradosh)', hi: 'कामदेव एवं भगवान शिव (प्रदोष)', roleEn: 'mercy of Shiva, debt clearance, and karmic healing', roleHi: 'शिव कृपा, ऋण-दरिद्रता शमन और कर्म शुद्धि' },
  14: { en: 'Lord Shiva (Pashupati)', hi: 'भगवान शिव (पशुपति)', roleEn: 'deep mantra siddhi, release from fears, and austerity', roleHi: 'मंत्र सिद्धि, भय मुक्ति और आत्मिक शांति' },
  15: { en: 'Chandra (Soma) & Maha Lakshmi', hi: 'चंद्रदेव एवं महालक्ष्मी (पूर्णिमा)', roleEn: 'fullness of mind, emotional peace, and abundance', roleHi: 'मानसिक पूर्णता, शीतलता और धन-धान्य वृद्धि' },
  30: { en: 'Pitris (Ancestors) & Aryaman', hi: 'पितृगण एवं अर्यमा (अमावस्या)', roleEn: 'ancestral peace, Pitru-tarpana, and clearing chronic karma', roleHi: 'पितृ शांति, तर्पण और दीर्घकालिक कर्म बाधा निवारण' },
};

// Classic 12-lunar-month Ekadashi names indexed by Purnima sidereal sign (0..11 anchored cleanly)
// Bin i corresponds to Purnima Moon near [15 + 30*i .. 45 + 30*i), i.e.:
// 0=Kartika (30°), 1=Margashirsha (60°), 2=Pausha (90°), 3=Magha (120°),
// 4=Phalguna (150°), 5=Chaitra (180°), 6=Vaishakha (210°), 7=Jyeshtha (240°),
// 8=Ashadha (270°), 9=Shravana (300°), 10=Bhadrapada (330°), 11=Ashwin (0°)
const LUNAR_MONTH_DATA: Array<{
  masaEn: string;
  masaHi: string;
  shuklaEkEn: string;
  shuklaEkHi: string;
  krishnaEkEn: string;
  krishnaEkHi: string;
}> = [
  { masaEn: 'Kartika', masaHi: 'कार्तिक', shuklaEkEn: 'Devutthana Ekadashi', shuklaEkHi: 'देवउठनी (प्रबोधिनी) एकादशी', krishnaEkEn: 'Rama Ekadashi', krishnaEkHi: 'रमा एकादशी' },
  { masaEn: 'Margashirsha', masaHi: 'मार्गशीर्ष', shuklaEkEn: 'Mokshada Ekadashi', shuklaEkHi: 'मोक्षदा एकादशी', krishnaEkEn: 'Utpanna Ekadashi', krishnaEkHi: 'उत्पन्ना एकादशी' },
  { masaEn: 'Pausha', masaHi: 'पौष', shuklaEkEn: 'Pausha Putrada Ekadashi', shuklaEkHi: 'पौष पुत्रदा एकादशी', krishnaEkEn: 'Saphala Ekadashi', krishnaEkHi: 'सफला एकादशी' },
  { masaEn: 'Magha', masaHi: 'माघ', shuklaEkEn: 'Jaya Ekadashi', shuklaEkHi: 'जया एकादशी', krishnaEkEn: 'Shattila Ekadashi', krishnaEkHi: 'षटतिला एकादशी' },
  { masaEn: 'Phalguna', masaHi: 'फाल्गुन', shuklaEkEn: 'Amalaki Ekadashi', shuklaEkHi: 'आमलकी एकादशी', krishnaEkEn: 'Vijaya Ekadashi', krishnaEkHi: 'विजया एकादशी' },
  { masaEn: 'Chaitra', masaHi: 'चैत्र', shuklaEkEn: 'Kamada Ekadashi', shuklaEkHi: 'कामदा एकादशी', krishnaEkEn: 'Papamochani Ekadashi', krishnaEkHi: 'पापमोचनी एकादशी' },
  { masaEn: 'Vaishakha', masaHi: 'वैशाख', shuklaEkEn: 'Mohini Ekadashi', shuklaEkHi: 'मोहिनी एकादशी', krishnaEkEn: 'Varuthini Ekadashi', krishnaEkHi: 'वरुथिनी एकादशी' },
  { masaEn: 'Jyeshtha', masaHi: 'ज्येष्ठ', shuklaEkEn: 'Nirjala Ekadashi', shuklaEkHi: 'निर्जला एकादशी', krishnaEkEn: 'Apara Ekadashi', krishnaEkHi: 'अचला / अपरा एकादशी' },
  { masaEn: 'Ashadha', masaHi: 'आषाढ़', shuklaEkEn: 'Devshayani Ekadashi', shuklaEkHi: 'देवशयनी एकादशी', krishnaEkEn: 'Yogini Ekadashi', krishnaEkHi: 'योगिनी एकादशी' },
  { masaEn: 'Shravana', masaHi: 'श्रावण', shuklaEkEn: 'Shravana Putrada Ekadashi', shuklaEkHi: 'श्रावण पुत्रदा एकादशी', krishnaEkEn: 'Kamika Ekadashi', krishnaEkHi: 'कामिका एकादशी' },
  { masaEn: 'Bhadrapada', masaHi: 'भाद्रपद', shuklaEkEn: 'Parivartini Ekadashi', shuklaEkHi: 'परिवर्तिनी एकादशी', krishnaEkEn: 'Aja Ekadashi', krishnaEkHi: 'अजा एकादशी' },
  { masaEn: 'Ashwin', masaHi: 'आश्विन', shuklaEkEn: 'Papankusha Ekadashi', shuklaEkHi: 'पापांकुशा एकादशी', krishnaEkEn: 'Indira Ekadashi', krishnaEkHi: 'इंदिरा एकादशी' },
];

// Muhurta Chintamani Sarvartha Siddhi Yoga table (weekday 0..6 -> Nakshatra indices 0..26)
const SARVARTHA_SIDDHI_NAK: Record<number, number[]> = {
  0: [0, 7, 11, 12, 18, 20, 25], // Sunday: Ashwini, Pushya, U.Phalguni, Hasta, Mula, U.Ashadha, U.Bhadrapada
  1: [3, 4, 6, 7, 21], // Monday: Rohini, Mrigashira, Punarvasu, Pushya, Shravana
  2: [0, 2, 8, 25], // Tuesday: Ashwini, Krittika, Ashlesha, U.Bhadrapada
  3: [2, 3, 4, 12, 16], // Wednesday: Krittika, Rohini, Mrigashira, Hasta, Anuradha
  4: [0, 6, 7, 16, 26], // Thursday: Ashwini, Punarvasu, Pushya, Anuradha, Revati
  5: [0, 6, 16, 21, 26], // Friday: Ashwini, Punarvasu, Anuradha, Shravana, Revati
  6: [3, 14, 21], // Saturday: Rohini, Swati, Shravana
};

// Classical Amrit Siddhi Yoga (weekday 0..6 -> Nakshatra index)
const AMRIT_SIDDHI_DAY_NAK: Record<number, number[]> = {
  0: [12], // Sunday + Hasta
  1: [4, 21], // Monday + Mrigashira / Shravana
  2: [0], // Tuesday + Ashwini
  3: [16], // Wednesday + Anuradha
  4: [7], // Thursday + Pushya
  5: [26], // Friday + Revati
  6: [3], // Saturday + Rohini
};

const NUMEROLOGY_PLANETS: Record<number, { planet: SevenPlanetId; meaningEn: string; meaningHi: string }> = {
  1: { planet: 'Sun', meaningEn: 'Sun (Surya) — leadership, sovereign authority, and self-reliance', meaningHi: 'सूर्य — नेतृत्व, आत्मबल और राज्य-कृपा' },
  2: { planet: 'Moon', meaningEn: 'Moon (Chandra) — cash liquidity, financial flow, and emotional steadiness', meaningHi: 'चंद्रमा — नकदी प्रवाह (लिक्विडिटी), धन संचरण और मानसिक स्थिरता' },
  3: { planet: 'Jupiter', meaningEn: 'Jupiter (Guru) — dharmic wisdom, expansion, and wealth protection', meaningHi: 'बृहस्पति — धर्म, ज्ञान, विस्तार और समृद्धि संरक्षण' },
  4: { planet: 'Sun', meaningEn: 'Ketu/Rahu polarity under Surya — rapid disruption of stagnant cycles', meaningHi: 'राहु/सूर्य संयोग — जमे हुए अवरोधों को शीघ्र तोड़ने की ऊर्जा' },
  5: { planet: 'Mercury', meaningEn: 'Mercury (Budha) — commerce, clear accounting, and balanced negotiation', meaningHi: 'बुध — व्यापार, शुद्ध हिसाब और बुद्धि चातुर्य' },
  6: { planet: 'Venus', meaningEn: 'Venus (Shukra) — abundance, comforts, and harmonious relationships', meaningHi: 'शुक्र — ऐश्वर्य, समृद्धि और मधुर संबंध' },
  7: { planet: 'Moon', meaningEn: 'Ketu/Chandra — spiritual insight, detachment from anxiety, and healing', meaningHi: 'केतु/चंद्र — आध्यात्मिक अंतर्दृष्टि, चिंता मुक्ति और उपचार' },
  8: { planet: 'Saturn', meaningEn: 'Saturn (Shani) — disciplined karma resolution and steady asset building', meaningHi: 'शनि — कर्म-संयम, ऋण-निवारण अनुशासन और स्थायी निर्माण' },
  9: { planet: 'Mars', meaningEn: 'Mars (Mangal) — decisive action, vitality, and cutting away debts', meaningHi: 'मंगल — निर्णायक पराक्रम, आरोग्य ऊर्जा और ऋण-विच्छेदन' },
};

const VARA_SIGNIFICANCE: Record<number, { en: string; hi: string }> = {
  0: {
    en: 'Ruled by the Sun (Surya Narayana) — the supreme sovereign ("King") capable of waiving heavy karmic debts and revered as the Guru of Lord Hanuman.',
    hi: 'रविवार के स्वामी सूर्य नारायण हैं — जो ग्रहों के राजा के रूप में बड़े ऋणों से मुक्ति दिलाने में समर्थ हैं और भगवान हनुमान जी के गुरु भी माने जाते हैं।',
  },
  1: {
    en: 'Ruled by the Moon (Soma) and Lord Shiva — governs mental peace, medicinal efficacy, hydration, and nourishment.',
    hi: 'सोमवार के स्वामी चंद्रदेव एवं भगवान शिव हैं — यह मन की शांति, औषधि सिद्धि और शारीरिक पोषण का कारक है।',
  },
  2: {
    en: 'Ruled by Mars (Mangal) and Lord Hanuman — directly governs Karz Mukti (debt freedom), vitality, courage, and breaking stalled litigation.',
    hi: 'मंगलवार के स्वामी मंगल देव एवं भगवान हनुमान जी हैं — यह प्रत्यक्ष रूप से ऋण मुक्ति, साहस और रुके कार्यों को गति देने का दिन है।',
  },
  3: {
    en: 'Ruled by Mercury (Budha) and Lord Ganesha — ideal for debt-accounting, business restructuring, studies, and wise decision-making.',
    hi: 'बुधवार के स्वामी बुध एवं भगवान गणेश हैं — व्यापारिक सुधार, वित्तीय हिसाब, विद्या और बुद्धि बल के लिए उत्तम।',
  },
  4: {
    en: 'Ruled by Jupiter (Brihaspati) and Lord Vishnu — the prime weekday for wealth multiplication, Kuber grace, marriage blessings, and sacred initiation.',
    hi: 'गुरुवार के स्वामी देवगुरु बृहस्पति एवं भगवान विष्णु हैं — धन वृद्धि, कुबेर कृपा, ज्ञान और शुभ संकल्पों के लिए सर्वश्रेष्ठ वार।',
  },
  5: {
    en: 'Ruled by Venus (Shukra) and Goddess Mahalakshmi — strengthens liquid prosperity, domestic harmony, comforts, and creative fulfillment.',
    hi: 'शुक्रवार के स्वामी शुक्राचार्य एवं माँ महालक्ष्मी हैं — धन-धान्य, पारिवारिक सुख और ऐश्वर्य के लिए विशेष शुभ।',
  },
  6: {
    en: 'Ruled by Saturn (Shani) and Lord Hanuman/Shiva — relieves chronic karmic delays, Sade Sati pressures, and long-standing illness or poverty.',
    hi: 'शनिवार के स्वामी शनिदेव एवं हनुमान जी हैं — दीर्घकालिक बाधाओं, साढ़ेसाती के दबाव तथा पुराने रोग व दरिद्रता से राहत देता है।',
  },
};

const TARA_NAMES: Array<{ nameEn: string; nameHi: string; favorable: boolean }> = [
  { nameEn: 'Janma (1st)', nameHi: 'जन्म तारा (प्रथम)', favorable: true },
  { nameEn: 'Sampat (2nd · Wealth)', nameHi: 'संपत तारा (द्वितीय · धनप्रद)', favorable: true },
  { nameEn: 'Vipat (3rd · Caution)', nameHi: 'विपत तारा (तृतीय · सावधानी)', favorable: false },
  { nameEn: 'Kshema (4th · Well-being)', nameHi: 'क्षेम तारा (चतुर्थ · कल्याणप्रद)', favorable: true },
  { nameEn: 'Pratyak (5th · Effort)', nameHi: 'प्रत्यरि तारा (पंचम · प्रयास)', favorable: false },
  { nameEn: 'Sadhana (6th · Accomplishment)', nameHi: 'साधना तारा (षष्ठ · कार्यसिद्धि)', favorable: true },
  { nameEn: 'Naidhana (7th · Avoid Risk)', nameHi: 'नैधन तारा (सप्तम · वर्ज्य)', favorable: false },
  { nameEn: 'Mitra (8th · Friendly)', nameHi: 'मित्र तारा (अष्टम · सहयोगी)', favorable: true },
  { nameEn: 'Parama Mitra (9th · Supreme)', nameHi: 'परम मित्र तारा (नवम · अतिशुभ)', favorable: true },
];

export function addDaysIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatTime12h(utcDate: Date, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
    }).format(utcDate);
  } catch {
    return formatUtcToLocalTime(utcDate, timezone) ?? '';
  }
}

export function computeNumerologyRoot(dateIso: string): number {
  let n = Number(dateIso.slice(8, 10));
  if (!Number.isFinite(n) || n <= 0) return 1;
  while (n > 9) {
    n = String(n)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return n;
}

function getLunarMonthForMoment(sunSid: number, moonSid: number): (typeof LUNAR_MONTH_DATA)[number] {
  const tithiAngle = norm360(moonSid - sunSid);
  // Advance from current phase to Purnima (~180° elongation); Sun moves ~0.08° per 1° of Moon-Sun separation
  const toFull = tithiAngle <= 192 ? 180 - tithiAngle : 540 - tithiAngle;
  const purnimaSunLon = norm360(sunSid + toFull * 0.0808);
  const purnimaMoonLon = norm360(purnimaSunLon + 180);
  const binIdx = Math.floor(norm360(purnimaMoonLon - 15) / 30) % 12;
  return LUNAR_MONTH_DATA[binIdx];
}

function getSunriseAndSunsetForDate(
  dateIso: string,
  latitude: number,
  longitude: number,
  timezone: string,
): { sunriseUtc: Date; sunsetUtc: Date; nextSunriseUtc: Date; localDayOfWeek: number } {
  const [y, m, d] = dateIso.split('-').map(Number);
  const localDayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const { utcDate: approxMidnight, offsetMinutes } = localToUtc(dateIso, '00:00:00', timezone);
  const observer = new Astronomy.Observer(latitude, longitude, 0);

  let sunriseUtc: Date | null = null;
  let sunsetUtc: Date | null = null;
  let nextSunriseUtc: Date | null = null;

  try {
    const sr = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, approxMidnight, 1.5);
    sunriseUtc = sr ? sr.date : null;
    if (sunriseUtc) {
      const ss = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, sunriseUtc, 1.5);
      sunsetUtc = ss ? ss.date : null;
      const nsr = Astronomy.SearchRiseSet(
        Astronomy.Body.Sun,
        observer,
        +1,
        sunsetUtc ?? new Date(sunriseUtc.getTime() + 14 * 3600000),
        1.5,
      );
      nextSunriseUtc = nsr ? nsr.date : null;
    }
  } catch {
    // Polar fallback handled below
  }

  const fallbackRise = new Date(Date.UTC(y, m - 1, d, 6, 0, 0) - offsetMinutes * 60000);
  const finalRise = sunriseUtc ?? fallbackRise;
  const finalSet = sunsetUtc ?? new Date(finalRise.getTime() + 12 * 3600000);
  const finalNextRise = nextSunriseUtc ?? new Date(finalRise.getTime() + 24 * 3600000);

  return {
    sunriseUtc: finalRise,
    sunsetUtc: finalSet,
    nextSunriseUtc: finalNextRise,
    localDayOfWeek,
  };
}

/**
 * Computes all 24 Planetary Horas (12 Day from sunrise->sunset + 12 Night from sunset->next sunrise)
 * anchored to the true local sunrise and weekday lord in Chaldean order.
 */
export function computeDayPlanetaryHoras(
  dateIso: string,
  latitude: number,
  longitude: number,
  timezone: string,
): {
  horas: PlanetaryHoraSlot[];
  sunriseUtc: Date;
  sunsetUtc: Date;
  nextSunriseUtc: Date;
  sunriseLocal: string;
  sunsetLocal: string;
  rahuKaal: { start: string; end: string; startMs: number; endMs: number };
  localDayOfWeek: number;
} {
  const { sunriseUtc, sunsetUtc, nextSunriseUtc, localDayOfWeek } = getSunriseAndSunsetForDate(
    dateIso,
    latitude,
    longitude,
    timezone,
  );
  const dayMs = Math.max(3600000, sunsetUtc.getTime() - sunriseUtc.getTime());
  const nightMs = Math.max(3600000, nextSunriseUtc.getTime() - sunsetUtc.getTime());
  const dayHoraMs = dayMs / 12;
  const nightHoraMs = nightMs / 12;

  const octMs = dayMs / 8;
  const rkOct = RAHU_KAAL_OCTANT[localDayOfWeek];
  const rkStartMs = sunriseUtc.getTime() + (rkOct - 1) * octMs;
  const rkEndMs = sunriseUtc.getTime() + rkOct * octMs;

  const varaLord = VARA_LIST[localDayOfWeek].lord as SevenPlanetId;
  const startChaldeanIdx = CHALDEAN_ORDER.indexOf(varaLord);

  const horas: PlanetaryHoraSlot[] = [];
  for (let i = 0; i < 24; i++) {
    const isDay = i < 12;
    const startUtcMs = isDay
      ? sunriseUtc.getTime() + i * dayHoraMs
      : sunsetUtc.getTime() + (i - 12) * nightHoraMs;
    const endUtcMs = isDay ? startUtcMs + dayHoraMs : startUtcMs + nightHoraMs;
    const planet = CHALDEAN_ORDER[(startChaldeanIdx + i) % 7];

    const overlapStart = Math.max(startUtcMs, rkStartMs);
    const overlapEnd = Math.min(endUtcMs, rkEndMs);
    const overlapsRahuKaal = overlapEnd > overlapStart + 60000;

    // Pick longest clean segment outside Rahu Kaal if Rahu Kaal intersects this Hora
    let cleanStartMs = startUtcMs;
    let cleanEndMs = endUtcMs;
    if (overlapsRahuKaal) {
      const beforeLen = Math.max(0, rkStartMs - startUtcMs);
      const afterLen = Math.max(0, endUtcMs - rkEndMs);
      if (afterLen >= beforeLen && afterLen > 60000) {
        cleanStartMs = rkEndMs;
        cleanEndMs = endUtcMs;
      } else if (beforeLen > 60000) {
        cleanStartMs = startUtcMs;
        cleanEndMs = rkStartMs;
      } else {
        cleanStartMs = startUtcMs;
        cleanEndMs = startUtcMs;
      }
    }

    const startDate = new Date(startUtcMs);
    const endDate = new Date(endUtcMs);
    const cleanStartDate = new Date(cleanStartMs);
    const cleanEndDate = new Date(cleanEndMs);

    horas.push({
      index: i + 1,
      isDay,
      planet,
      startUtcMs,
      endUtcMs,
      startLocal: formatUtcToLocalTime(startDate, timezone) ?? '',
      endLocal: formatUtcToLocalTime(endDate, timezone) ?? '',
      startDisplay12h: formatTime12h(startDate, timezone),
      endDisplay12h: formatTime12h(endDate, timezone),
      overlapsRahuKaal,
      cleanStartLocal: formatUtcToLocalTime(cleanStartDate, timezone) ?? '',
      cleanEndLocal: formatUtcToLocalTime(cleanEndDate, timezone) ?? '',
      cleanDurationMinutes: Math.max(0, Math.round((cleanEndMs - cleanStartMs) / 60000)),
    });
  }

  return {
    horas,
    sunriseUtc,
    sunsetUtc,
    nextSunriseUtc,
    sunriseLocal: formatUtcToLocalTime(sunriseUtc, timezone) ?? '',
    sunsetLocal: formatUtcToLocalTime(sunsetUtc, timezone) ?? '',
    rahuKaal: {
      start: formatUtcToLocalTime(new Date(rkStartMs), timezone) ?? '',
      end: formatUtcToLocalTime(new Date(rkEndMs), timezone) ?? '',
      startMs: rkStartMs,
      endMs: rkEndMs,
    },
    localDayOfWeek,
  };
}

interface LimbSample {
  utcMs: number;
  sunSid: number;
  moonSid: number;
  sunRashiIdx: number;
  moonRashiIdx: number;
  tithiIdx: number; // 0..29
  nakIdx: number; // 0..26
  yogaIdx: number; // 0..26
}

function sampleMoment(utcMs: number, ayanamsa: AyanamsaId): LimbSample {
  const t = Astronomy.MakeTime(new Date(utcMs));
  const ay = computeAyanamsa(t, ayanamsa);
  const sunSid = norm360(computeBodyApparentEcliptic('Sun', t, 'true').lon - ay);
  const moonSid = norm360(computeBodyApparentEcliptic('Moon', t, 'true').lon - ay);
  const tithiAngle = norm360(moonSid - sunSid);
  const yogaAngle = norm360(sunSid + moonSid);
  return {
    utcMs,
    sunSid,
    moonSid,
    sunRashiIdx: Math.floor(sunSid / 30) % 12,
    moonRashiIdx: Math.floor(moonSid / 30) % 12,
    tithiIdx: Math.floor(tithiAngle / 12) % 30,
    nakIdx: Math.floor(moonSid / NAK_SPAN) % 27,
    yogaIdx: Math.floor(yogaAngle / NAK_SPAN) % 27,
  };
}

function resolveAngleSpanAroundProbe(
  probeMs: number,
  targetIdx: number,
  spanDeg: number,
  totalDivs: number,
  evalFn: (t: Astronomy.AstroTime) => number,
): { startMs: number; endMs: number } {
  const curTargetStart = (targetIdx * spanDeg) % 360;
  const nextTargetEnd = (((targetIdx + 1) % totalDivs) * spanDeg) % 360;

  // Walk backwards in 4-hour jumps until longitude leaves this limb (max ~32h for Nakshatra/Tithi)
  let backMs = probeMs;
  for (let step = 1; step <= 9; step++) {
    const candidateMs = probeMs - step * 4 * 3600000;
    const deg = evalFn(Astronomy.MakeTime(new Date(candidateMs)));
    const idx = Math.floor(norm360(deg) / spanDeg) % totalDivs;
    if (idx !== targetIdx) {
      backMs = candidateMs;
      break;
    }
    backMs = candidateMs - 4 * 3600000;
  }

  const startDate = findAngularCrossing(new Date(backMs), 36, curTargetStart, evalFn, 4);
  const endDate = findAngularCrossing(new Date(probeMs), 36, nextTargetEnd, evalFn, 4);

  return {
    startMs: startDate ? startDate.getTime() : probeMs - 12 * 3600000,
    endMs: endDate ? endDate.getTime() : probeMs + 12 * 3600000,
  };
}

function evaluateTaraChandraMatch(
  natalMoonRashiIndex: number | undefined,
  natalMoonNakshatraIndex: number | undefined,
  transitMoonRashiIdx: number,
  transitNakIdx: number,
): TaraChandraMatch | null {
  if (typeof natalMoonRashiIndex !== 'number' || typeof natalMoonNakshatraIndex !== 'number') {
    return null;
  }
  const offsetNak = (transitNakIdx - natalMoonNakshatraIndex + 27) % 27;
  const taraNum = (offsetNak % 9) + 1;
  const taraMeta = TARA_NAMES[taraNum - 1];
  const chandraHouse = ((transitMoonRashiIdx - natalMoonRashiIndex + 12) % 12) + 1;
  const chandraFavorable = [1, 3, 6, 7, 10, 11].includes(chandraHouse);
  const chandraCaution = [4, 8, 12].includes(chandraHouse);

  let verdict: TaraChandraMatch['verdict'] = 'Supportive';
  let verdictHi = 'अनुकूल';

  if (taraMeta.favorable && chandraFavorable) {
    verdict = 'Highly Favorable';
    verdictHi = 'अति शुभ (तारा + चंद्र बल पूर्ण)';
  } else if (!taraMeta.favorable && chandraCaution) {
    verdict = 'Caution';
    verdictHi = 'सावधानी (केवल शांति उपाय हेतु)';
  } else if (!taraMeta.favorable || chandraCaution) {
    verdict = 'Mixed / Remedial';
    verdictHi = 'मिश्रित (शांति व संकल्प हेतु उपयुक्त)';
  }

  const summaryEn = `Tara Bala: ${taraMeta.nameEn} · Chandra Bala: House ${chandraHouse} (${RASHIS[transitMoonRashiIdx].en}) from natal Moon (${RASHIS[natalMoonRashiIndex].en}).`;
  const summaryHi = `तारा बल: ${taraMeta.nameHi} · चंद्र बल: जन्म चंद्र (${RASHIS[natalMoonRashiIndex].hi}) से गोचर चंद्र ${chandraHouse}वें भाव (${RASHIS[transitMoonRashiIdx].hi}) में।`;

  return {
    taraNumber: taraNum,
    taraNameEn: taraMeta.nameEn,
    taraNameHi: taraMeta.nameHi,
    taraFavorable: taraMeta.favorable,
    chandraHouse,
    chandraFavorable,
    verdict,
    verdictHi,
    summaryEn,
    summaryHi,
  };
}

function buildRitualWindows(
  spanStartMs: number,
  spanEndMs: number,
  horas: PlanetaryHoraSlot[],
  preferredHoras: SevenPlanetId[],
  rahuKaal: { start: string; end: string; startMs: number; endMs: number },
  timezone: string,
  dateDisplay: string,
  overlapRuleEn: string,
  overlapRuleHi: string,
): RitualTimeWindow[] {
  const results: RitualTimeWindow[] = [];

  for (const h of horas) {
    if (!preferredHoras.includes(h.planet)) continue;
    const iStart = Math.max(h.startUtcMs, spanStartMs);
    const iEnd = Math.min(h.endUtcMs, spanEndMs);
    if (iEnd - iStart < 15 * 60000) continue; // need at least 15 minutes of active overlap

    // Subtract Rahu Kaal if overlapping
    const rkOverStart = Math.max(iStart, rahuKaal.startMs);
    const rkOverEnd = Math.min(iEnd, rahuKaal.endMs);
    const hasRk = rkOverEnd > rkOverStart + 60000;

    let finalStart = iStart;
    let finalEnd = iEnd;
    if (hasRk) {
      const before = Math.max(0, rahuKaal.startMs - iStart);
      const after = Math.max(0, iEnd - rahuKaal.endMs);
      if (after >= before && after >= 15 * 60000) {
        finalStart = rahuKaal.endMs;
      } else if (before >= 15 * 60000) {
        finalEnd = rahuKaal.startMs;
      }
    }

    const durationMinutes = Math.round((finalEnd - finalStart) / 60000);
    if (durationMinutes < 15) continue;

    const sDate = new Date(finalStart);
    const eDate = new Date(finalEnd);

    results.push({
      horaPlanet: h.planet,
      isDayHora: h.isDay,
      startUtcMs: finalStart,
      endUtcMs: finalEnd,
      dateDisplay,
      startLocal: formatUtcToLocalTime(sDate, timezone) ?? '',
      endLocal: formatUtcToLocalTime(eDate, timezone) ?? '',
      startDisplay12h: formatTime12h(sDate, timezone),
      endDisplay12h: formatTime12h(eDate, timezone),
      durationMinutes,
      rahuKaalClear: !hasRk || finalStart >= rahuKaal.endMs || finalEnd <= rahuKaal.startMs,
      rahuKaalNoteEn: hasRk
        ? `Rahu Kaal (${rahuKaal.start}–${rahuKaal.end}) trimmed; clean window shown.`
        : `Completely free from Rahu Kaal (${rahuKaal.start}–${rahuKaal.end}).`,
      rahuKaalNoteHi: hasRk
        ? `राहुकाल (${rahuKaal.start}–${rahuKaal.end}) छोड़कर शुद्ध मुहूर्त समय दर्शाया गया है।`
        : `राहुकाल (${rahuKaal.start}–${rahuKaal.end}) से पूर्णतः मुक्त शुद्ध समय।`,
      overlapRuleEn,
      overlapRuleHi,
    });
  }

  return results;
}

/**
 * Scans upcoming `horizonDays` (default 60, up to 90) from `startDateIso` for authentic
 * Vedic Panchang + Nakshatra + Rashi + Nitya Yoga + Planetary Hora alignments.
 */
export function scanAuspiciousDays(params: {
  startDateIso: string;
  horizonDays: 30 | 60 | 90;
  latitude: number;
  longitude: number;
  timezone: string;
  ayanamsa: AyanamsaId;
  natalMoonRashiIndex?: number;
  natalMoonNakshatraIndex?: number;
}): AuspiciousDayCandidate[] {
  const {
    startDateIso,
    horizonDays,
    latitude,
    longitude,
    timezone,
    ayanamsa,
    natalMoonRashiIndex,
    natalMoonNakshatraIndex,
  } = params;

  const evalNakDeg = (t: Astronomy.AstroTime) =>
    norm360(computeBodyApparentEcliptic('Moon', t, 'true').lon - computeAyanamsa(t, ayanamsa));
  const evalTithiDeg = (t: Astronomy.AstroTime) =>
    norm360(computeBodyApparentEcliptic('Moon', t, 'true').lon - computeBodyApparentEcliptic('Sun', t, 'true').lon);
  const evalYogaDeg = (t: Astronomy.AstroTime) => {
    const a = computeAyanamsa(t, ayanamsa);
    return norm360(
      computeBodyApparentEcliptic('Moon', t, 'true').lon +
        computeBodyApparentEcliptic('Sun', t, 'true').lon -
        2 * a,
    );
  };

  const candidates: AuspiciousDayCandidate[] = [];

  for (let offset = 0; offset < horizonDays; offset++) {
    const dateIso = addDaysIso(startDateIso, offset);
    const {
      horas,
      sunriseUtc,
      sunsetUtc,
      nextSunriseUtc,
      sunriseLocal,
      sunsetLocal,
      rahuKaal,
      localDayOfWeek,
    } = computeDayPlanetaryHoras(dateIso, latitude, longitude, timezone);

    const dayStartMs = sunriseUtc.getTime();
    const dayEndMs = nextSunriseUtc.getTime();
    const noonMs = (dayStartMs + sunsetUtc.getTime()) / 2;
    const eveningMs = sunsetUtc.getTime() + 1800000;

    const probes: LimbSample[] = [
      sampleMoment(dayStartMs + 60000, ayanamsa),
      sampleMoment(noonMs, ayanamsa),
      sampleMoment(eveningMs, ayanamsa),
      sampleMoment(dayEndMs - 3600000, ayanamsa),
    ];

    const distinctNaks = Array.from(new Set(probes.map((p) => p.nakIdx)));
    const distinctTithis = Array.from(new Set(probes.map((p) => p.tithiIdx)));
    const distinctYogas = Array.from(new Set(probes.map((p) => p.yogaIdx)));

    // Quick pre-screen before invoking exact angular crossing root-finders
    const hasAshwini = distinctNaks.includes(0);
    const hasPushya = distinctNaks.includes(7);
    const hasShivaYoga = distinctYogas.includes(19);
    const potentiallyAuspicious =
      ((localDayOfWeek === 4 || localDayOfWeek === 0) && hasPushya) ||
      distinctNaks.some((n) => Boolean(AMRIT_SIDDHI_DAY_NAK[localDayOfWeek]?.includes(n)) || Boolean(SARVARTHA_SIDDHI_NAK[localDayOfWeek]?.includes(n))) ||
      hasAshwini ||
      distinctTithis.some((t) => t === 10 || t === 25 || t === 14 || t === 29 || t === 3 || t === 18) ||
      probes[2].tithiIdx === 12 ||
      probes[2].tithiIdx === 27 ||
      localDayOfWeek === 0 ||
      localDayOfWeek === 2 ||
      localDayOfWeek === 6;

    if (!potentiallyAuspicious) continue;

    // Precompute exact active spans within this day when needed
    const nakSpans = new Map<number, { startMs: number; endMs: number }>();
    const tithiSpans = new Map<number, { startMs: number; endMs: number }>();
    const yogaSpans = new Map<number, { startMs: number; endMs: number }>();

    const getNakSpan = (nIdx: number) => {
      if (!nakSpans.has(nIdx)) {
        const probe = probes.find((p) => p.nakIdx === nIdx)!;
        nakSpans.set(nIdx, resolveAngleSpanAroundProbe(probe.utcMs, nIdx, NAK_SPAN, 27, evalNakDeg));
      }
      return nakSpans.get(nIdx)!;
    };
    const getTithiSpan = (tIdx: number) => {
      if (!tithiSpans.has(tIdx)) {
        const probe = probes.find((p) => p.tithiIdx === tIdx)!;
        tithiSpans.set(tIdx, resolveAngleSpanAroundProbe(probe.utcMs, tIdx, 12, 30, evalTithiDeg));
      }
      return tithiSpans.get(tIdx)!;
    };
    const getYogaSpan = (yIdx: number) => {
      if (!yogaSpans.has(yIdx)) {
        const probe = probes.find((p) => p.yogaIdx === yIdx)!;
        yogaSpans.set(yIdx, resolveAngleSpanAroundProbe(probe.utcMs, yIdx, NAK_SPAN, 27, evalYogaDeg));
      }
      return yogaSpans.get(yIdx)!;
    };

    const varaObj = VARA_LIST[localDayOfWeek];
    const yogaIds: AuspiciousYogaBadgeId[] = [];
    const yogaLabelsEn: string[] = [];
    const yogaLabelsHi: string[] = [];
    const categories = new Set<AuspiciousGoalCategory>();
    let potencyScore = 0;

    // Select strongest anchor snapshot on this day
    let anchorProbe = probes[0];
    let anchorSpanStart = dayStartMs;
    let anchorSpanEnd = dayEndMs;

    const hasSiddhiOrSiddhaYoga = distinctYogas.includes(15) || distinctYogas.includes(20) || distinctYogas.includes(6);

    // 1. Guru Pushya / Ravi Pushya
    if (localDayOfWeek === 4 && hasPushya) {
      yogaIds.push('guru_pushya', 'amrit_siddhi', 'sarvartha_siddhi');
      yogaLabelsEn.push('Guru Pushya Amrit Yoga');
      yogaLabelsHi.push('गुरु पुष्य अमृत योग');
      categories.add('wealth');
      categories.add('wisdom');
      categories.add('career');
      potencyScore += 92;
      anchorProbe = probes.find((p) => p.nakIdx === 7)!;
      const sp = getNakSpan(7);
      anchorSpanStart = Math.max(anchorSpanStart, sp.startMs);
      anchorSpanEnd = Math.min(anchorSpanEnd, sp.endMs);
    } else if (localDayOfWeek === 0 && hasPushya) {
      yogaIds.push('ravi_pushya', 'sarvartha_siddhi');
      yogaLabelsEn.push('Ravi Pushya Yoga');
      yogaLabelsHi.push('रवि पुष्य योग');
      categories.add('health');
      categories.add('wealth');
      categories.add('career');
      potencyScore += 88;
      anchorProbe = probes.find((p) => p.nakIdx === 7)!;
      const sp = getNakSpan(7);
      anchorSpanStart = Math.max(anchorSpanStart, sp.startMs);
      anchorSpanEnd = Math.min(anchorSpanEnd, sp.endMs);
    }

    // 2. Classical Amrit Siddhi & Hora-triggered Amrit Siddhi (e.g. Ashwini + Mangal Hora!)
    for (const nIdx of distinctNaks) {
      if (AMRIT_SIDDHI_DAY_NAK[localDayOfWeek]?.includes(nIdx)) {
        if (!yogaIds.includes('amrit_siddhi')) {
          yogaIds.push('amrit_siddhi');
          yogaLabelsEn.push(`Amrit Siddhi Yoga (${NAKSHATRAS[nIdx].en})`);
          yogaLabelsHi.push(`अमृत सिद्धि योग (${NAKSHATRAS[nIdx].hi})`);
          potencyScore += 78;
          categories.add('health');
          categories.add('wealth');
          categories.add('spiritual');
          anchorProbe = probes.find((p) => p.nakIdx === nIdx)!;
          const sp = getNakSpan(nIdx);
          anchorSpanStart = sp.startMs;
          anchorSpanEnd = sp.endMs;
        }
      }
      if (SARVARTHA_SIDDHI_NAK[localDayOfWeek]?.includes(nIdx)) {
        if (!yogaIds.includes('sarvartha_siddhi')) {
          yogaIds.push('sarvartha_siddhi');
          yogaLabelsEn.push(`Sarvartha Siddhi Yoga (${NAKSHATRAS[nIdx].en})`);
          yogaLabelsHi.push(`सर्वार्थ सिद्धि योग (${NAKSHATRAS[nIdx].hi})`);
          potencyScore += 62;
          categories.add('career');
          categories.add('wealth');
          categories.add('wisdom');
          if (potencyScore === 62) {
            anchorProbe = probes.find((p) => p.nakIdx === nIdx)!;
            const sp = getNakSpan(nIdx);
            anchorSpanStart = sp.startMs;
            anchorSpanEnd = sp.endMs;
          }
        }
      }
    }

    // Special Rare Hora Samyoga: Ashwini Nakshatra overlapping Mangal (Mars) Hora -> Tantric Amrit Siddhi for Health & Debt
    if (hasAshwini) {
      const ashSpan = getNakSpan(0);
      const marsOverlapsAshwini = horas.some(
        (h) => h.planet === 'Mars' && Math.min(h.endUtcMs, ashSpan.endMs) - Math.max(h.startUtcMs, ashSpan.startMs) >= 15 * 60000,
      );
      if (marsOverlapsAshwini) {
        if (!yogaIds.includes('amrit_siddhi')) {
          yogaIds.push('amrit_siddhi');
          yogaLabelsEn.push('Amrit Siddhi (Ashwini × Mangal Hora)');
          yogaLabelsHi.push('अमृत सिद्धि योग (अश्विनी × मंगल होरा)');
          potencyScore += 75;
        } else {
          potencyScore += 14;
        }
        categories.add('debt_relief');
        categories.add('health');
        anchorProbe = probes.find((p) => p.nakIdx === 0)!;
        anchorSpanStart = Math.max(anchorSpanStart, ashSpan.startMs);
        anchorSpanEnd = Math.min(anchorSpanEnd, ashSpan.endMs);
      }
    }

    // 3. Ekadashi (11th Shukla=10 or Krishna=25)
    const ekTithiIdx = distinctTithis.find((t) => t === 10 || t === 25);
    let namedEkadashi: { en: string; hi: string } | null = null;
    if (ekTithiIdx !== undefined) {
      const ekProbe = probes.find((p) => p.tithiIdx === ekTithiIdx)!;
      const masa = getLunarMonthForMoment(ekProbe.sunSid, ekProbe.moonSid);
      namedEkadashi =
        ekTithiIdx === 10
          ? { en: masa.shuklaEkEn, hi: masa.shuklaEkHi }
          : { en: masa.krishnaEkEn, hi: masa.krishnaEkHi };
      yogaIds.push('ekadashi_hora');
      yogaLabelsEn.push(namedEkadashi.en);
      yogaLabelsHi.push(namedEkadashi.hi);
      categories.add('spiritual');
      categories.add('debt_relief');
      categories.add('health');
      potencyScore += 68;
      const tsp = getTithiSpan(ekTithiIdx);
      // Narrow anchor span to Ekadashi if it overlaps our active Nakshatra span cleanly, else keep broader
      const overlapS = Math.max(anchorSpanStart, tsp.startMs);
      const overlapE = Math.min(anchorSpanEnd, tsp.endMs);
      if (overlapE - overlapS >= 2 * 3600000) {
        anchorSpanStart = overlapS;
        anchorSpanEnd = overlapE;
        anchorProbe = ekProbe;
      }
    }

    // 4. Shiva Nitya Yoga (#20 -> index 19)
    if (hasShivaYoga) {
      yogaIds.push('shiva_yoga');
      yogaLabelsEn.push('Shiv Yoga (Daridrata Nashak)');
      yogaLabelsHi.push('शिव योग (दरिद्रता नाशक)');
      categories.add('wealth');
      categories.add('debt_relief');
      potencyScore += 30;
      const ysp = getYogaSpan(19);
      const overlapS = Math.max(anchorSpanStart, ysp.startMs);
      const overlapE = Math.min(anchorSpanEnd, ysp.endMs);
      if (overlapE - overlapS >= 45 * 60000) {
        anchorSpanStart = overlapS;
        anchorSpanEnd = overlapE;
      }
    } else if (hasSiddhiOrSiddhaYoga && potencyScore >= 55) {
      const yIdx = distinctYogas.find((y) => y === 15 || y === 20 || y === 6)!;
      yogaIds.push('siddha_yoga');
      yogaLabelsEn.push(`${NITYA_YOGA_NAMES[yIdx]} Nitya Yoga`);
      yogaLabelsHi.push(`${NITYA_YOGA_NAMES[yIdx]} नित्य योग`);
      potencyScore += 12;
    }

    // 5. Pradosh Vrat (Trayodashi 12 or 27 active around Sunset)
    const sunsetSample = probes[2];
    if (sunsetSample.tithiIdx === 12 || sunsetSample.tithiIdx === 27) {
      yogaIds.push('pradosh');
      const isShani = localDayOfWeek === 6;
      const isBhauma = localDayOfWeek === 2;
      yogaLabelsEn.push(isBhauma ? 'Bhauma Pradosh (Debt Relief)' : isShani ? 'Shani Pradosh' : 'Pradosh Vrat (Shiva Kaal)');
      yogaLabelsHi.push(isBhauma ? 'भौम प्रदोष (ऋण मुक्ति)' : isShani ? 'शनि प्रदोष' : 'प्रदोष व्रत (शिव प्रदोष काल)');
      categories.add('debt_relief');
      categories.add('spiritual');
      categories.add('health');
      potencyScore += isBhauma || isShani ? 70 : 52;
      if (potencyScore <= 70) {
        anchorProbe = sunsetSample;
        const tsp = getTithiSpan(sunsetSample.tithiIdx);
        anchorSpanStart = Math.max(sunsetUtc.getTime() - 1800000, tsp.startMs);
        anchorSpanEnd = Math.min(sunsetUtc.getTime() + 3 * 3600000, tsp.endMs);
      }
    }

    // 6. Purnima (14) & Amavasya (29) & Sankashti/Vinayaki Chaturthi (3 or 18)
    if (distinctTithis.includes(14)) {
      yogaIds.push('purnima');
      const pProbe = probes.find((p) => p.tithiIdx === 14)!;
      const masa = getLunarMonthForMoment(pProbe.sunSid, pProbe.moonSid);
      yogaLabelsEn.push(`${masa.masaEn} Purnima`);
      yogaLabelsHi.push(`${masa.masaHi} पूर्णिमा`);
      categories.add('wealth');
      categories.add('spiritual');
      potencyScore += 56;
    }
    if (distinctTithis.includes(29) && (localDayOfWeek === 0 || localDayOfWeek === 1 || localDayOfWeek === 6)) {
      yogaIds.push('amavasya');
      const labelEn = localDayOfWeek === 1 ? 'Somvati Amavasya' : localDayOfWeek === 6 ? 'Shani Amavasya' : 'Surya Amavasya';
      const labelHi = localDayOfWeek === 1 ? 'सोमवती अमावस्या' : localDayOfWeek === 6 ? 'शनि अमावस्या' : 'रवि अमावस्या';
      yogaLabelsEn.push(labelEn);
      yogaLabelsHi.push(labelHi);
      categories.add('spiritual');
      categories.add('health');
      potencyScore += 66;
    }
    if ((distinctTithis.includes(3) || distinctTithis.includes(18)) && localDayOfWeek === 2) {
      yogaIds.push('chaturthi');
      yogaLabelsEn.push('Angaraki Chaturthi (Ganesh × Mangal)');
      yogaLabelsHi.push('अंगारकी चतुर्थी (गणेश × मंगल)');
      categories.add('debt_relief');
      categories.add('career');
      potencyScore += 74;
    }

    // 7. Tripushkara / Dvipushkara (Bhadra Tithis 1,6,11,16,21,26 on Sun/Tue/Sat)
    if (localDayOfWeek === 0 || localDayOfWeek === 2 || localDayOfWeek === 6) {
      const hasBhadraTithi = distinctTithis.some((t) => t % 15 === 1 || t % 15 === 6 || t % 15 === 11);
      if (hasBhadraTithi) {
        const triNaks = [2, 6, 11, 15, 20, 24];
        const dviNaks = [4, 13, 22];
        if (distinctNaks.some((n) => triNaks.includes(n))) {
          yogaIds.push('tripushkara');
          yogaLabelsEn.push('Tripushkara Yoga (3x Merit)');
          yogaLabelsHi.push('त्रिपुष्कर योग (त्रिगुणित फल)');
          categories.add('wealth');
          potencyScore += 48;
        } else if (distinctNaks.some((n) => dviNaks.includes(n))) {
          yogaIds.push('dvipushkara');
          yogaLabelsEn.push('Dvipushkara Yoga (2x Merit)');
          yogaLabelsHi.push('द्विपुष्कर योग (द्विगुणित फल)');
          categories.add('wealth');
          potencyScore += 44;
        }
      }
    }

    // Skip ordinary non-special days so only authentic auspicious alignments surface
    if (yogaIds.length === 0 || potencyScore < 44) continue;

    // Clamp potencyScore
    const finalScore = Math.min(100, potencyScore);
    const dateDisplay = formatDisplayDate(dateIso);
    const tithiNum = anchorProbe.tithiIdx + 1;
    const tithiName = TITHI_NAMES[anchorProbe.tithiIdx];
    const paksha: 'Shukla' | 'Krishna' = anchorProbe.tithiIdx < 15 ? 'Shukla' : 'Krishna';
    const nakMeta = NAKSHATRAS[anchorProbe.nakIdx];
    const yogaName = NITYA_YOGA_NAMES[anchorProbe.yogaIdx];
    const moonRashiMeta = RASHIS[anchorProbe.moonRashiIdx];
    const sunRashiMeta = RASHIS[anchorProbe.sunRashiIdx];
    const isKharmas = anchorProbe.sunRashiIdx === 8 || anchorProbe.sunRashiIdx === 11; // Sun in Sagittarius or Pisces
    const numerologyRoot = computeNumerologyRoot(dateIso);
    const numMeta = NUMEROLOGY_PLANETS[numerologyRoot] ?? NUMEROLOGY_PLANETS[1];
    const tithiDeity = TITHI_DEITIES[tithiNum === 30 ? 30 : ((tithiNum - 1) % 15) + 1];

    // Pick preferred planetary Horas matching this alignment
    const preferredHoras: SevenPlanetId[] = [];
    if (hasAshwini && (yogaIds.includes('amrit_siddhi') || categories.has('debt_relief') || categories.has('health'))) {
      preferredHoras.push('Mars');
    }
    if (yogaIds.includes('guru_pushya') || categories.has('wealth') || categories.has('wisdom')) {
      if (!preferredHoras.includes('Jupiter')) preferredHoras.push('Jupiter');
      if (!preferredHoras.includes('Venus')) preferredHoras.push('Venus');
    }
    if (yogaIds.includes('pradosh') || yogaIds.includes('shiva_yoga')) {
      if (!preferredHoras.includes('Moon')) preferredHoras.push('Moon');
      if (!preferredHoras.includes('Saturn')) preferredHoras.push('Saturn');
    }
    if (localDayOfWeek === 0 && !preferredHoras.includes('Sun')) {
      preferredHoras.push('Sun');
    }
    if (!preferredHoras.includes(varaObj.lord as SevenPlanetId)) {
      preferredHoras.push(varaObj.lord as SevenPlanetId);
    }

    const overlapRuleEn = `Active ${nakMeta.en} Nakshatra + ${yogaLabelsEn[0]} intersected with target Planetary Hora`;
    const overlapRuleHi = `सक्रिय ${nakMeta.hi} नक्षत्र + ${yogaLabelsHi[0]} एवं लक्षित ग्रह होरा का संयोग`;

    let bestRitualWindows = buildRitualWindows(
      anchorSpanStart,
      anchorSpanEnd,
      horas,
      preferredHoras.slice(0, 2),
      rahuKaal,
      timezone,
      dateDisplay,
      overlapRuleEn,
      overlapRuleHi,
    );

    if (bestRitualWindows.length === 0) {
      bestRitualWindows = buildRitualWindows(
        dayStartMs,
        dayEndMs,
        horas,
        [varaObj.lord as SevenPlanetId, 'Jupiter'],
        rahuKaal,
        timezone,
        dateDisplay,
        `${varaObj.name} Sunrise-aligned Muhurat Hora`,
        `${varaObj.hi} सूर्योदय-आधारित शुभ होरा`,
      );
    }

    // Build Headline & Subtitle
    const primaryTitleEn = namedEkadashi
      ? `${namedEkadashi.en} · ${varaObj.name}`
      : `${yogaLabelsEn[0]} · ${varaObj.name}`;
    const primaryTitleHi = namedEkadashi
      ? `${namedEkadashi.hi} · ${varaObj.hi}`
      : `${yogaLabelsHi[0]} · ${varaObj.hi}`;

    const subtitleEn = `${paksha} ${tithiName} · ${nakMeta.en} Nakshatra (${moonRashiMeta.en}) · ${yogaName} Yoga`;
    const subtitleHi = `${paksha === 'Shukla' ? 'शुक्ल' : 'कृष्ण'} ${tithiName} · ${nakMeta.hi} नक्षत्र (${moonRashiMeta.hi}) · ${yogaName} योग`;

    // Build Rich Astrological Significance Facts
    const significanceFacts: AuspiciousFactItem[] = [];

    if (namedEkadashi) {
      const isMokshada = namedEkadashi.en.includes('Mokshada');
      significanceFacts.push({
        labelEn: isMokshada ? 'Meaning of Mokshada' : namedEkadashi.en,
        labelHi: isMokshada ? 'मोक्षदा का अर्थ' : namedEkadashi.hi,
        detailEn: isMokshada
          ? 'Signifies liberation (Moksha) from deep bondage—specifically chronic financial debt (Karz), prolonged illness, and inner dissatisfaction.'
          : `${namedEkadashi.en} elevates spiritual merit (punya), clears karmic stagnation, and aligns fasting/remedies with Vishwadeva and Lord Hari.`,
        detailHi: isMokshada
          ? 'मोक्ष का अर्थ है जीवन के बंधनों से मुक्ति—विशेषकर भारी आर्थिक ऋण (कर्ज), दीर्घकालिक रोग और मानसिक असंतोष से मुक्ति।'
          : `${namedEkadashi.hi} पुण्य फल बढ़ाने, कर्म अवरोध शांत करने तथा भगवान विष्णु व विश्वदेवों की कृपा प्राप्ति का पावन दिन है।`,
      });
    }

    significanceFacts.push({
      labelEn: `Date Numerology (${Number(dateIso.slice(8, 10))} → ${numerologyRoot})`,
      labelHi: `तिथि अंक ज्योतिष (${Number(dateIso.slice(8, 10))} → मूलांक ${numerologyRoot})`,
      detailEn: `Calendar day ${Number(dateIso.slice(8, 10))} reduces to ${numerologyRoot}, governed by ${numMeta.meaningEn}.`,
      detailHi: `तारीख ${Number(dateIso.slice(8, 10))} का मूलांक ${numerologyRoot} बनता है, जिसके स्वामी ${numMeta.meaningHi} हैं।`,
    });

    significanceFacts.push({
      labelEn: `Day (${varaObj.name})`,
      labelHi: `वार (${varaObj.hi})`,
      detailEn: VARA_SIGNIFICANCE[localDayOfWeek].en,
      detailHi: VARA_SIGNIFICANCE[localDayOfWeek].hi,
    });

    significanceFacts.push({
      labelEn: `Nakshatra (${nakMeta.en} · ${moonRashiMeta.en})`,
      labelHi: `नक्षत्र (${nakMeta.hi} · ${moonRashiMeta.hi})`,
      detailEn:
        nakMeta.index === 0
          ? `Ruled by Ketu (associated with Lord Hanuman's power) in Aries (Mars's sign, where the Sun reaches exaltation at 10°). Presiding deities are the Ashwini Kumars, the divine physicians who rejuvenated Sage Chyawan.`
          : `Ruled by ${nakMeta.lord} in ${moonRashiMeta.en} (${moonRashiMeta.lord}'s sign). Presiding deity: ${nakMeta.deity}. ${
              nakMeta.index === 7 ? 'Pushya is the "King of Nakshatras" (Amrita-nourishing), ruled by Saturn with Brihaspati as deity for lasting wealth and stability.' : ''
            }`.trim(),
      detailHi:
        nakMeta.index === 0
          ? `अश्विनी नक्षत्र के स्वामी केतु हैं (जो हनुमान जी की शक्ति से जुड़े हैं) और यह मेष राशि (मंगल की राशि, जहाँ सूर्य 10° पर उच्च के होते हैं) में स्थित है। इसके अधिष्ठाता देवता अश्विनी कुमार हैं, जिन्होंने महर्षि च्यवन को आरोग्य प्रदान किया।`
          : `स्वामी: ${nakMeta.lord}, राशि: ${moonRashiMeta.hi} (राशि स्वामी: ${moonRashiMeta.lord}), अधिष्ठाता देवता: ${nakMeta.deity}।${
              nakMeta.index === 7 ? ' पुष्य नक्षत्र को नक्षत्रों का राजा कहा गया है—इसके देवता बृहस्पति हैं, जो स्थायी समृद्धि और शुभ कार्य सिद्धि देते हैं।' : ''
            }`,
    });

    if (tithiDeity) {
      significanceFacts.push({
        labelEn: `Tithi Deity (${tithiName})`,
        labelHi: `तिथि देवता (${tithiName})`,
        detailEn: `Presided over by ${tithiDeity.en} — directly supporting ${tithiDeity.roleEn}.`,
        detailHi: `इस तिथि के स्वामी ${tithiDeity.hi} हैं — जो ${tithiDeity.roleHi} के लिए अत्यंत फलदायी हैं।`,
      });
    }

    if (hasShivaYoga) {
      significanceFacts.push({
        labelEn: 'Shiv Nitya Yoga',
        labelHi: 'शिव नित्य योग',
        detailEn:
          'Active Shiva Yoga invokes Lord Shiva—who blessed Kuber to become the Lord of Wealth—making this window extraordinarily potent for dispelling poverty (Daridrata) and restoring household stability.',
        detailHi:
          'शिव योग में भगवान शिव का प्रत्यक्ष आशीर्वाद रहता है—जिन्होंने कुबेर को धन का अधिपति बनाया। यह योग दरिद्रता निवारण व आर्थिक स्थिरता के लिए अमोघ माना जाता है।',
      });
    }

    if (yogaIds.includes('amrit_siddhi') || yogaIds.includes('sarvartha_siddhi')) {
      significanceFacts.push({
        labelEn: 'Siddhi Yoga Alignment',
        labelHi: 'विशेष सिद्धि योग संयोग',
        detailEn: `${yogaLabelsEn[0]} multiplies the potency of remedies performed inside its matching Hora—traditional treatises liken Amrit Siddhi deeds to nectar (Amrit) that yields enduring positive results.`,
        detailHi: `${yogaLabelsHi[0]} के अंतर्गत लक्षित होरा में किए गए उपाय अमृत के समान शीघ्र और स्थायी फल प्रदान करते हैं।`,
      });
    }

    if (isKharmas) {
      significanceFacts.push({
        labelEn: `Kharmas Solar Factor (Sun in ${sunRashiMeta.en})`,
        labelHi: `खरमास प्रभाव (सूर्य ${sunRashiMeta.hi} राशि में)`,
        detailEn: `Even while Sun transits ${sunRashiMeta.en} (Kharmas/Dhanurmas–Meenamas, when weddings are paused), ${
          nakMeta.index === 0
            ? 'Ashwini Nakshatra (symbolized by swift divine horses) ensures spiritual and remedial sankalpas execute rapidly without delay.'
            : `${yogaLabelsEn[0]} and planetary Horas empower Devotion, Daan, Health, and Debt-Relief remedies with heightened spiritual grace.`
        }`,
        detailHi: `यद्यपि सूर्य के ${sunRashiMeta.hi} राशि में होने से खरमास चल रहा है (मांगलिक विवाह आदि वर्जित), फिर भी ${
          nakMeta.index === 0
            ? 'तीव्र अश्व प्रतीक वाले अश्विनी नक्षत्र के प्रभाव से पूजा, ऋण-मुक्ति व आरोग्य उपाय अत्यंत शीघ्र फलित होते हैं।'
            : `${yogaLabelsHi[0]} एवं शुभ होरा के प्रभाव से पूजा, दान, स्वास्थ्य व ऋण-मुक्ति के उपाय पूर्ण प्रभावी रहते हैं।`
        }`,
      });
    }

    // Build Curated, Authentic Rituals bound strictly to the computed time window
    const rituals: AuspiciousRitualGuide[] = [];
    const primaryWin = bestRitualWindows[0];
    const marsWin = bestRitualWindows.find((w) => w.horaPlanet === 'Mars') ?? primaryWin;
    const jupWin = bestRitualWindows.find((w) => w.horaPlanet === 'Jupiter' || w.horaPlanet === 'Venus') ?? primaryWin;
    const sunWin = bestRitualWindows.find((w) => w.horaPlanet === 'Sun') ?? primaryWin;

    if (hasAshwini || categories.has('health')) {
      rituals.push({
        id: `${dateIso}_health`,
        category: 'health',
        titleEn: hasAshwini
          ? 'Health & Chronic Illness Recovery (Ashwini Kumar Sankalpa)'
          : 'Vitality & Health Recovery Ritual',
        titleHi: hasAshwini
          ? 'स्वास्थ्य एवं दीर्घ रोग निवारण (अश्विनी कुमार संकल्प)'
          : 'आरोग्य एवं स्वास्थ्य लाभ अनुष्ठान',
        targetHora: marsWin.horaPlanet,
        timingInstructionEn: `Perform during ${marsWin.horaPlanet} Hora (${marsWin.startDisplay12h} – ${marsWin.endDisplay12h} on ${dateDisplay}).`,
        timingInstructionHi: `${dateDisplay} को ${marsWin.horaPlanet} होरा (${marsWin.startDisplay12h} – ${marsWin.endDisplay12h}) में ही संपन्न करें।`,
        stepsEn: hasAshwini
          ? [
              'Purchase and bring fresh Chyawanprash home during this exact Hora to invoke the healing grace of the Ashwini Kumars (who rejuvenated Sage Chyawan).',
              'If chronic treatments have felt stalled, visit your trusted physician, obtain prescribed medicine, and take the first dose within this exact Amrit Hora while praying for full recovery.',
              'Chant "Om Ashwini Kumarabhyam Namah" or Maha Mrityunjaya Mantra 11 or 27 times facing East.',
            ]
          : [
              'Take a morning bath, offer Arghya (pure water with red flowers/kumkum) to the Sun or pray to Lord Dhanvantari / Shiva.',
              'Begin prescribed healing regimens, clean sattvic diet discipline, or donate nourishing food/medicines to someone in need during this auspicious Hora.',
              'Recite Aditya Hridaya Stotram or 11 rounds of Maha Mrityunjaya Mantra with calm breath.',
            ],
        stepsHi: hasAshwini
          ? [
              'इस विशेष होरा में घर में शुद्ध च्यवनप्राश खरीदकर लाएँ—यह महर्षि च्यवन को आरोग्य देने वाले अश्विनी कुमारों की कृपा जाग्रत करता है।',
              'यदि दवाइयाँ असर नहीं कर रही हों, तो योग्य चिकित्सक से परामर्श लेकर निर्धारित औषधि खरीदें और उसकी पहली खुराक इसी अमृत होरा के भीतर लें।',
              'पूर्व दिशा की ओर मुख करके 11 या 27 बार "ॐ अश्विनी कुमाराभ्यां नमः" अथवा महामृत्युंजय मंत्र का जप करें।',
            ]
          : [
              'स्नान के उपरांत तांबे के पात्र से सूर्यदेव को जल अर्पित करें अथवा भगवान धन्वंतरि / शिव जी का स्मरण करें।',
              'निर्धारित औषधि का नियम, सात्विक आहार या किसी ज़रूरतमंद को औषधि/पोषक आहार का दान इसी शुभ होरा में करें।',
              'शांतिपूर्वक आदित्य हृदय स्तोत्र या महामृत्युंजय मंत्र की 11 आवृत्तियाँ करें।',
            ],
      });
    }

    if (categories.has('debt_relief')) {
      rituals.push({
        id: `${dateIso}_debt`,
        category: 'debt_relief',
        titleEn: 'Debt Relief (Karz Mukti Potli & Hanuman Prasad)',
        titleHi: 'ऋण मुक्ति (कर्ज मुक्ति पोटली एवं हनुमान प्रसाद उपाय)',
        targetHora: marsWin.horaPlanet,
        timingInstructionEn: `Must be performed specifically during ${marsWin.horaPlanet} Hora (${marsWin.startDisplay12h} – ${marsWin.endDisplay12h} on ${dateDisplay}).`,
        timingInstructionHi: `${dateDisplay} को विशेष रूप से ${marsWin.horaPlanet} होरा (${marsWin.startDisplay12h} – ${marsWin.endDisplay12h}) में ही करें।`,
        stepsEn: [
          'Take a clean square piece of red cloth.',
          'Place 8 whole betel nuts (supari), 8 cloves (laung), and 1 handful of red lentils (masoor dal) on the cloth.',
          'Write your exact remaining debt figure cleanly on white paper using a red pen and fold it inside the cloth.',
          'Tie the cloth securely into a small bundle (potli) with a sincere prayer for debt-freedom and place it respectfully at the feet of Lord Hanuman.',
          'Offer 8 motichoor laddoos as bhog/prasad, then distribute all 8 laddoos outside to people nearby—do not bring any of those prasad laddoos back home.',
        ],
        stepsHi: [
          'एक स्वच्छ लाल सूती वस्त्र का टुकड़ा लें।',
          'उसमें 8 साबुत सुपारी, 8 साबुत लौंग और 1 मुट्ठी लाल मसूर की दाल रखें।',
          'एक सफेद कागज़ पर लाल कलम से अपने वास्तविक कर्ज की राशि स्पष्ट लिखकर वस्त्र के भीतर रखें।',
          'ऋण मुक्ति की सच्ची प्रार्थना के साथ लाल वस्त्र की पोटली बाँधें और सम्मानपूर्वक भगवान हनुमान जी के चरणों में अर्पित करें।',
          '8 मोतीचूर के लड्डू का भोग लगाएँ और सभी लड्डू मंदिर के बाहर आसपास के लोगों में वितरित कर दें—इनमें से कोई भी लड्डू घर वापस न लाएँ।',
        ],
      });
    }

    if (categories.has('wealth') || yogaIds.includes('shiva_yoga') || yogaIds.includes('guru_pushya')) {
      rituals.push({
        id: `${dateIso}_wealth`,
        category: 'wealth',
        titleEn: hasShivaYoga
          ? 'Prosperity & Daridrata Removal (Shiva–Kuber Abhishekam)'
          : 'Wealth, Business & Lakshmi–Kuber Initiation',
        titleHi: hasShivaYoga
          ? 'समृद्धि एवं दरिद्रता नाश (शिव-कुबेर अभिषेक विधान)'
          : 'लक्ष्मी-कुबेर समृद्धि एवं शुभ आरंभ अनुष्ठान',
        targetHora: jupWin.horaPlanet,
        timingInstructionEn: `Observe during ${jupWin.horaPlanet} Hora (${jupWin.startDisplay12h} – ${jupWin.endDisplay12h} on ${dateDisplay}).`,
        timingInstructionHi: `${dateDisplay} को ${jupWin.horaPlanet} होरा (${jupWin.startDisplay12h} – ${jupWin.endDisplay12h}) में संपन्न करें।`,
        stepsEn: [
          'Offer pure water with raw cow milk, belpatra, and unbroken rice (akshata) on a Shivling while chanting "Om Namah Shivaya" and Daridra Dahana Shiva Stotram.',
          'Light a pure cow-ghee lamp with a pinch of saffron or turmeric in the home altar during this exact Hora.',
          'Review financial goals cleanly, set aside sacred charity, or initiate auspicious savings/account books with gratitude.',
        ],
        stepsHi: [
          'शिवलिंग पर शुद्ध जल, कच्चा दूध, बेलपत्र व अक्षत अर्पित करते हुए "ॐ नमः शिवाय" एवं दारिद्र्य दहन शिव स्तोत्र का पाठ करें।',
          'इसी शुभ होरा में पूजा स्थान पर केसर या हल्दी युक्त गाय के शुद्ध घी का दीपक प्रज्वलित करें।',
          'आर्थिक योजनाओं को व्यवस्थित करें, संकल्प पूर्वक शुभ बचत या नवीन खाता/कार्य का श्रीगणेश करें।',
        ],
      });
    }

    if (rituals.length === 0 || categories.has('career') || categories.has('wisdom')) {
      rituals.push({
        id: `${dateIso}_wisdom_career`,
        category: categories.has('wisdom') ? 'wisdom' : 'career',
        titleEn: 'Career Clarity, Wisdom & Obstacle Removal Sankalpa',
        titleHi: 'करियर, विद्या एवं कार्य-बाधा निवारण संकल्प',
        targetHora: sunWin.horaPlanet,
        timingInstructionEn: `Best performed during ${sunWin.horaPlanet} Hora (${sunWin.startDisplay12h} – ${sunWin.endDisplay12h} on ${dateDisplay}).`,
        timingInstructionHi: `${dateDisplay} को ${sunWin.horaPlanet} होरा (${sunWin.startDisplay12h} – ${sunWin.endDisplay12h}) में करें।`,
        stepsEn: [
          'Begin key proposals, study milestones, or crucial career decisions cleanly inside the unobstructed Muhurat Hora.',
          'Offer yellow flowers and sweets to Lord Ganesha / Brihaspati or recite Vishnu Sahasranama / Budh-Guru stotra.',
          'Donate educational supplies or nutritious food to students or elders as quiet charity.',
        ],
        stepsHi: [
          'महत्वपूर्ण कार्य प्रस्ताव, अध्ययन संकल्प अथवा करियर संबंधी निर्णय इसी राहुकाल-मुक्त शुभ होरा में प्रारंभ करें।',
          'भगवान गणेश / बृहस्पति को पीले पुष्प अर्पित कर विष्णु सहस्रनाम या गुरु मंत्र का जप करें।',
          'किसी विद्यार्थी या वृद्धजन को पुस्तक अथवा सात्विक अन्न का दान करें।',
        ],
      });
    }

    // Build Expected Outcomes & Advantages
    const outcomesEn: string[] = [];
    const outcomesHi: string[] = [];

    if (categories.has('debt_relief')) {
      outcomesEn.push('Debt Liberation: Helps break chronic financial burdens and clears blockages in stalled income or settlements.');
      outcomesHi.push('ऋण मुक्ति: भारी कर्ज के बोझ से उबरने का मार्ग प्रशस्त होता है तथा अटके हुए धन व कार्यों के अवरोध दूर होते हैं।');
    }
    if (categories.has('health') || hasAshwini) {
      outcomesEn.push('Physical Recovery & Amrit Effect: Supports healing where prolonged treatments underperformed; remedies under Amrit Siddhi Yoga amplify vital recovery.');
      outcomesHi.push('शारीरिक आरोग्य एवं अमृत प्रभाव: पुराने रोगों में दवाइयों का सकारात्मक असर बढ़ता है और अमृत सिद्धि योग में सात्विक आहार व औषधि अमृत तुल्य लाभ देती है।');
    }
    if (categories.has('wealth') || hasShivaYoga) {
      outcomesEn.push('Prosperity & Stability: Shiva/Siddhi alignment dispels poverty (daridrata), stabilizes household cashflow, and attracts steady Kuber grace.');
      outcomesHi.push('समृद्धि एवं स्थिरता: शिव व सिद्धि योग दरिद्रता को दूर कर घर-परिवार में आर्थिक अनुशासन, बचत और स्थायी सुख लाता है।');
    }
    outcomesEn.push(
      `Rapid & Lasting Results: Performing the sankalpa strictly inside the active ${primaryWin.horaPlanet} Hora during ${yogaLabelsEn[0]} ensures focused planetary alignment.`,
    );
    outcomesHi.push(
      `शीघ्र एवं स्थायी फल: ${yogaLabelsHi[0]} के अंतर्गत ठीक ${primaryWin.horaPlanet} होरा के शुद्ध समय में किया गया संकल्प तीव्र सकारात्मक परिणाम देता है।`,
    );

    const kundaliMatch = evaluateTaraChandraMatch(
      natalMoonRashiIndex,
      natalMoonNakshatraIndex,
      anchorProbe.moonRashiIdx,
      anchorProbe.nakIdx,
    );

    candidates.push({
      id: `${dateIso}__${yogaIds.slice(0, 2).join('_')}`,
      dateIso,
      dateDisplay,
      varaName: varaObj.name,
      varaHi: varaObj.hi,
      varaLord: varaObj.lord as SevenPlanetId,
      titleEn: primaryTitleEn,
      titleHi: primaryTitleHi,
      subtitleEn,
      subtitleHi,
      potencyScore: finalScore,
      yogaIds,
      yogaLabelsEn,
      yogaLabelsHi,
      categories: Array.from(categories),
      keySnap: {
        tithiName,
        paksha,
        tithiIndex: tithiNum,
        nakshatraIndex: anchorProbe.nakIdx,
        nakshatraName: nakMeta.en,
        nakshatraLord: nakMeta.lord,
        nakshatraDeity: nakMeta.deity,
        yogaIndex: anchorProbe.yogaIdx,
        yogaName,
        moonRashiIndex: anchorProbe.moonRashiIdx,
        moonRashiName: moonRashiMeta.en,
        sunRashiIndex: anchorProbe.sunRashiIdx,
        sunRashiName: sunRashiMeta.en,
        isKharmas,
        numerologyRoot,
        numerologyPlanet: numMeta.planet,
      },
      sunriseLocal,
      sunsetLocal,
      rahuKaal: { start: rahuKaal.start, end: rahuKaal.end },
      horas,
      bestRitualWindows,
      significanceFacts,
      rituals,
      outcomesEn,
      outcomesHi,
      kundaliMatch,
    });
  }

  return candidates;
}
