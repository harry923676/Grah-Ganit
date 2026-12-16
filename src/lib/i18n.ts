import { NAKSHATRAS, PLANET_META, RASHIS } from '../engine/constants.ts';
import type { DivisionalCode, LanguageCode, PlanetId } from '../engine/types.ts';

export const UI_STRINGS: Record<LanguageCode, Record<string, string>> = {
  en: {
    brand: 'GrahaGanita',
    navKundali: 'Kundali',
    navMatch: 'Matchmaking',
    navPanchang: 'Panchang',
    navKnowledge: 'Knowledge',
    navValidation: 'Validation',
    newChart: 'New Chart',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    savedCharts: 'Saved Cloud Charts',
    basicDetails: 'Basic & Charts',
    planetaryPos: 'Planetary Positions',
    divisionals: '16 Divisional Charts',
    strengths: 'Shadbala & Ashtakavarga',
    yogas: 'Yogas & Doshas',
    dashas: 'Dasha Systems',
    kpSystem: 'KP System & Horary',
    lalKitab: 'Lal Kitab',
    jaimini: 'Jaimini System',
    varshaphal: 'Varshaphal (Tajika)',
    predictions: 'Life Predictions',
    worksheet: 'Custom Worksheet',
    compare: 'Chart Comparison',
    printDossier: 'Print / PDF Dossier',
    calculate: 'Calculate Chart',
    saveCloud: 'Save to Cloud',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    northIndian: 'North Indian',
    southIndian: 'South Indian',
    eastIndian: 'East Indian',
    explainAi: 'Explain Rules in Plain Language (AI)',
    disclaimerNote: 'Traditional astrological interpretations derived deterministically from classical treatises; distinct from scientifically validated forecasts.',
    downloadPdf: 'Download PDF',
    generatingPdf: 'Generating PDF…',
    printNow: 'Print Dossier',
    lagnaChart: 'Lagna Chart (D1)',
    navamshaChart: 'Navamsha (D9)',
    chandraChart: 'Chandra (Moon)',
    bhavaChalit: 'Bhava Chalit',
    active: 'Active',
    inactive: 'Inactive',
    cancelledBhanga: 'Cancelled (Bhanga)',
    partialAnshik: 'Partial (Anshik)',
    remedyHeader: 'Authentic Shastric Remedy Protocol',
    pujaLabel: 'Permanent Shanti Puja',
    mantraLabel: 'Vedic / Beej Mantra & Japa',
    daanLabel: 'Prescribed Daan (Charity)',
    niyamaLabel: 'Permanent Lifestyle Niyama',
    scriptureLabel: 'Scriptural Basis',
    bhangaReassurance: 'Classical Bhanga applied — Dosha is neutralized; no remedial ritual is required.',
  },
  hi: {
    brand: 'ग्रहगणित',
    navKundali: 'कुंडली',
    navMatch: 'कुंडली मिलान',
    navPanchang: 'पंचांग',
    navKnowledge: 'शास्त्र ज्ञानकोश',
    navValidation: 'सत्यापन',
    newChart: 'नई कुंडली',
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    savedCharts: 'क्लाउड कुंडलियाँ',
    basicDetails: 'लग्न एवं मूल चार्ट',
    planetaryPos: 'ग्रह स्थिति एवं नक्षत्र',
    divisionals: 'षोडशवर्ग (D1–D60)',
    strengths: 'षड्बल एवं अष्टकवर्ग',
    yogas: 'योग एवं दोष',
    dashas: 'दशा प्रणाली',
    kpSystem: 'केपी ज्योतिष एवं प्रश्न',
    lalKitab: 'लाल किताब',
    jaimini: 'जैमिनी ज्योतिष',
    varshaphal: 'वर्षफल (ताजिक)',
    predictions: 'फलादेश (नियम आधारित)',
    worksheet: 'कस्टम वर्कशीट',
    compare: 'कुंडली तुलना',
    printDossier: 'प्रिंट / पीडीएफ रिपोर्ट',
    calculate: 'गणना करें',
    saveCloud: 'क्लाउड में सहेजें',
    exportJson: 'JSON निर्यात',
    importJson: 'JSON आयात',
    northIndian: 'उत्तर भारतीय',
    southIndian: 'दक्षिण भारतीय',
    eastIndian: 'पूर्व भारतीय',
    explainAi: 'सरल भाषा में व्याख्या (AI)',
    disclaimerNote: 'ये पारंपरिक ज्योतिषीय सिद्धांतों पर आधारित नियमबद्ध व्याख्याएँ हैं, वैज्ञानिक पूर्वानुमान नहीं।',
    downloadPdf: 'पीडीएफ डाउनलोड करें',
    generatingPdf: 'पीडीएफ बन रही है…',
    printNow: 'प्रिंट करें',
    lagnaChart: 'लग्न कुंडली (D1)',
    navamshaChart: 'नवमांश (D9)',
    chandraChart: 'चंद्र कुंडली',
    bhavaChalit: 'भाव चलित',
    active: 'सक्रिय',
    inactive: 'निष्क्रिय',
    cancelledBhanga: 'भंग (निरस्त)',
    partialAnshik: 'आंशिक',
    remedyHeader: 'शास्त्रीय एवं स्थायी दोष शांति विधान',
    pujaLabel: 'स्थायी शांति पूजा / अनुष्ठान',
    mantraLabel: 'वैदिक / बीज मंत्र एवं जप संख्या',
    daanLabel: 'शास्त्रीय दान',
    niyamaLabel: 'स्थायी जीवनशैली एवं आचरण नियम',
    scriptureLabel: 'शास्त्रीय प्रमाण',
    bhangaReassurance: 'शास्त्रीय दोष भंग लागू है — दोष निष्क्रिय हो चुका है, किसी शांति अनुष्ठान की आवश्यकता नहीं है।',
  },
};

export function trPlanet(id: PlanetId | string, lang: LanguageCode): string {
  if (lang !== 'hi') return id;
  const meta = PLANET_META[id as PlanetId];
  if (meta) return meta.hi;
  const lower = id.trim();
  if (lower === 'Asc' || lower === 'Ascendant' || lower === 'Lagna') return 'लग्न';
  return id;
}

export function trPlanetShort(id: PlanetId | string, lang: LanguageCode): string {
  if (lang !== 'hi') {
    const meta = PLANET_META[id as PlanetId];
    return meta ? meta.short : id;
  }
  const meta = PLANET_META[id as PlanetId];
  return meta ? meta.hiShort : id;
}

export function trRashi(rashiOrIdx: string | number, lang: LanguageCode): string {
  if (typeof rashiOrIdx === 'number') {
    const r = RASHIS[((rashiOrIdx % 12) + 12) % 12];
    return lang === 'hi' ? r.hi : r.en;
  }
  if (lang !== 'hi') return rashiOrIdx;
  const found = RASHIS.find(
    (r) => r.en.toLowerCase() === rashiOrIdx.toLowerCase() || r.short.toLowerCase() === rashiOrIdx.toLowerCase(),
  );
  return found ? found.hi : rashiOrIdx;
}

export function trNakshatra(nakOrIdx: string | number, lang: LanguageCode): string {
  if (typeof nakOrIdx === 'number') {
    const n = NAKSHATRAS[((nakOrIdx % 27) + 27) % 27];
    return lang === 'hi' ? n.hi : n.en;
  }
  if (lang !== 'hi') return nakOrIdx;
  const found = NAKSHATRAS.find((n) => n.en.toLowerCase() === nakOrIdx.toLowerCase());
  return found ? found.hi : nakOrIdx;
}

const DIGNITY_MAP: Record<string, string> = {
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

export function trDignity(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? DIGNITY_MAP[val] ?? val : val;
}

const FUNC_NATURE_MAP: Record<string, string> = {
  Yogakaraka: 'योगकारक',
  Benefic: 'शुभ',
  Malefic: 'पाप / अशुभ',
  Neutral: 'सम',
};

export function trFunctionalNature(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? FUNC_NATURE_MAP[val] ?? val : val;
}

const AVASTHA_MAP: Record<string, string> = {
  Bala: 'बाल',
  Kumara: 'कुमार',
  Yuva: 'युवा',
  Vriddha: 'वृद्ध',
  Mrita: 'मृत',
  Jagrat: 'जाग्रत',
  Swapna: 'स्वप्न',
  Sushupti: 'सुषुप्ति',
};

export function trAvastha(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? AVASTHA_MAP[val] ?? val : val;
}

const YOGA_CATEGORY_MAP: Record<string, string> = {
  'Raj Yoga': 'राजयोग',
  'Dhana Yoga': 'धन योग',
  'Panch Mahapurusha': 'पंच महापुरुष योग',
  'Lunar/Solar': 'चंद्र/सूर्य योग',
  Dosha: 'दोष',
  General: 'सामान्य योग',
};

export function trYogaCategory(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? YOGA_CATEGORY_MAP[val] ?? val : val;
}

const STRENGTH_MAP: Record<string, string> = {
  High: 'उच्च',
  Moderate: 'मध्यम',
  Low: 'न्यून',
};

export function trStrength(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? STRENGTH_MAP[val] ?? val : val;
}

const DASHA_SYSTEM_MAP: Record<string, string> = {
  Vimshottari: 'विंशोत्तरी दशा',
  Yogini: 'योगिनी दशा',
  Ashtottari: 'अष्टोत्तरी दशा',
  Char: 'जैमिनी चर दशा',
  Chara: 'जैमिनी चर दशा',
  Kalachakra: 'कालचक्र दशा',
};

export function trDashaSystem(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? DASHA_SYSTEM_MAP[val] ?? val : val;
}

const DASHA_LEVEL_MAP: Record<string, string> = {
  MD: 'महादशा',
  AD: 'अंतरदशा',
  PD: 'प्रत्यंतरदशा',
  SD: 'सूक्ष्मदशा',
  PR: 'प्राणदशा',
};

export function trDashaLevel(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? DASHA_LEVEL_MAP[val] ?? val : val;
}

const DASHA_LEVEL_NUM_MAP: Record<number, { en: string; hi: string }> = {
  1: { en: 'Mahadasha', hi: 'महादशा' },
  2: { en: 'Antardasha (Bhukti)', hi: 'अंतरदशा (भुक्ति)' },
  3: { en: 'Pratyantardasha', hi: 'प्रत्यंतरदशा' },
  4: { en: 'Sookshma Dasha', hi: 'सूक्ष्म दशा' },
  5: { en: 'Prana Dasha', hi: 'प्राण दशा' },
};

export function trDashaLevelNum(level: number, lang: LanguageCode): string {
  const entry = DASHA_LEVEL_NUM_MAP[level];
  if (!entry) return String(level);
  return lang === 'hi' ? entry.hi : entry.en;
}

const KOOTA_STATUS_MAP: Record<string, string> = {
  Excellent: 'उत्तम',
  Good: 'शुभ',
  Average: 'मध्यम',
  Dosha: 'दोष',
  Cancelled: 'दोष भंग',
};

export function trKootaStatus(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? KOOTA_STATUS_MAP[val] ?? val : val;
}

const MATCH_VERDICT_MAP: Record<string, string> = {
  'Highly Compatible': 'अत्युत्तम मिलान',
  Compatible: 'अनुकूल मिलान',
  'Moderate — Review Doshas': 'मध्यम — दोष समीक्षा आवश्यक',
  'Not Recommended': 'अनुशंसित नहीं',
};

export function trMatchVerdict(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? MATCH_VERDICT_MAP[val] ?? val : val;
}

const PAKSHA_MAP: Record<string, string> = {
  Shukla: 'शुक्ल पक्ष',
  Krishna: 'कृष्ण पक्ष',
};

export function trPaksha(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? PAKSHA_MAP[val] ?? val : val;
}

const TITHI_MAP: Record<string, string> = {
  Pratipada: 'प्रतिपदा',
  Dwitiya: 'द्वितीया',
  Tritiya: 'तृतीया',
  Chaturthi: 'चतुर्थी',
  Panchami: 'पंचमी',
  Shashthi: 'षष्ठी',
  Saptami: 'सप्तमी',
  Ashtami: 'अष्टमी',
  Navami: 'नवमी',
  Dashami: 'दशमी',
  Ekadashi: 'एकादशी',
  Dwadashi: 'द्वादशी',
  Trayodashi: 'त्रयोदशी',
  Chaturdashi: 'चतुर्दशी',
  Purnima: 'पूर्णिमा',
  Amavasya: 'अमावस्या',
};

export function trTithi(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? TITHI_MAP[val] ?? val : val;
}

const NITYA_YOGA_MAP: Record<string, string> = {
  Vishkambha: 'विष्कुंभ',
  Priti: 'प्रीति',
  Ayushman: 'आयुष्मान',
  Saubhagya: 'सौभाग्य',
  Shobhana: 'शोभन',
  Atiganda: 'अतिगंड',
  Sukarma: 'सुकर्मा',
  Dhriti: 'धृति',
  Shula: 'शूल',
  Shoola: 'शूल',
  Ganda: 'गंड',
  Vriddhi: 'वृद्धि',
  Dhruva: 'ध्रुव',
  Vyaghata: 'व्याघात',
  Harshana: 'हर्षण',
  Vajra: 'वज्र',
  Siddhi: 'सिद्धि',
  Vyatipata: 'व्यतीपात',
  Variyan: 'वरीयान',
  Parigha: 'परिघ',
  Shiva: 'शिव',
  Siddha: 'सिद्ध',
  Sadhya: 'साध्य',
  Shubha: 'शुभ',
  Shukla: 'शुक्ल',
  Brahma: 'ब्रह्म',
  Indra: 'इंद्र',
  Vaidhriti: 'वैधृति',
};

export function trNityaYoga(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? NITYA_YOGA_MAP[val] ?? val : val;
}

const KARANA_MAP: Record<string, string> = {
  Bava: 'बव',
  Balava: 'बालव',
  Kaulava: 'कौलव',
  Taitila: 'तैतिल',
  Gara: 'गर',
  Vanija: 'वणिज',
  Vishti: 'विष्टि (भद्रा)',
  Shakuni: 'शकुनि',
  Chatushpada: 'चतुष्पद',
  Naga: 'नाग',
  Kimstughna: 'किंस्तुघ्न',
};

export function trKarana(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? KARANA_MAP[val] ?? val : val;
}

const SADE_SATI_PHASE_MAP: Record<string, string> = {
  None: 'निष्क्रिय',
  'Rising (1st)': 'उदय चरण (प्रथम)',
  'Peak (2nd)': 'शिखर चरण (द्वितीय)',
  'Setting (3rd)': 'अस्त चरण (तृतीय)',
  'Small Panoti / Dhaiya (4th)': 'कंटक शनि / चतुर्थ ढैय्या',
  'Small Panoti / Dhaiya (8th)': 'अष्टम शनि / अष्टम ढैय्या',
};

export function trSadeSatiPhase(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? SADE_SATI_PHASE_MAP[val] ?? val : val;
}

const AYANAMSA_MAP: Record<string, string> = {
  'Lahiri (Chitra Paksha)': 'लाहिड़ी (चित्रा पक्ष)',
  'KP (Krishnamurti)': 'केपी (कृष्णमूर्ति)',
  'KP Old (Krishnamurti)': 'केपी पुराना (कृष्णमूर्ति)',
  'KP New (Senthilathiban)': 'केपी नया (सेंथिलथिबन)',
  'KP Khullar': 'केपी खुल्लर',
  'Raman (B.V. Raman)': 'रमन (बी.वी. रमन)',
  'B.V. Raman': 'बी.वी. रमन',
  'Sayana (Tropical)': 'सायन (ट्रॉपिकल)',
  'Yukteswar (Sri Yukteswar)': 'युक्तेश्वर',
  'Fagan-Bradley': 'फागन-ब्रैडली',
  'True Chitra (180° Spica)': 'ट्रू चित्रा (180° स्पाइका)',
};

export function trAyanamsaName(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? AYANAMSA_MAP[val] ?? val : val;
}

export function trHouse(h: number, lang: LanguageCode): string {
  return lang === 'hi' ? `भाव ${h}` : `H${h}`;
}

const POLARITY_MAP: Record<string, string> = {
  Supportive: 'सकारात्मक / शुभ',
  Challenging: 'चुनौतीपूर्ण / सावधानी',
  Cautionary: 'सावधानी / चुनौती',
  Balanced: 'संतुलित',
  Neutral: 'सम / संतुलित',
};

export function trPolarity(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? POLARITY_MAP[val] ?? val : val;
}

const PRED_CATEGORY_MAP: Record<string, string> = {
  All: 'सभी',
  'Personality & General': 'व्यक्तित्व एवं सामान्य',
  'Career & Profession': 'करियर एवं कर्मक्षेत्र',
  'Education & Intellect': 'शिक्षा एवं बुद्धि',
  'Marriage & Relationships': 'विवाह एवं संबंध',
  'Finance & Wealth': 'धन एवं समृद्धि',
  'Business & Enterprise': 'व्यापार एवं उद्यम',
  'Family & Domestic': 'परिवार एवं गृहस्थ',
  'Property & Vehicles': 'संपत्ति एवं वाहन',
  'Foreign Travel & Settlement': 'विदेश यात्रा एवं प्रवास',
  'Dasha & Timing': 'दशा एवं समय',
  Personality: 'व्यक्तित्व एवं स्वभाव',
  Career: 'करियर एवं कर्मक्षेत्र',
  Finance: 'धन एवं समृद्धि',
  Marriage: 'विवाह एवं दांपत्य',
  Health: 'स्वास्थ्य एवं ऊर्जा',
  Education: 'शिक्षा एवं विद्या',
  Dasha: 'दशा फल',
  Transit: 'गोचर फल',
};

export function trPredCategory(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? PRED_CATEGORY_MAP[val] ?? val : val;
}

const CHARA_KARAKA_MAP: Record<string, string> = {
  AK: 'आत्मकारक (आत्मा व जीवन लक्ष्य)',
  AmK: 'अमात्यकारक (करियर व पद)',
  BK: 'भ्रातृकारक (गुरु व सहोदर)',
  MK: 'मातृकारक (माता व सुख)',
  PK: 'पुत्रकारक (संतति व बुद्धि)',
  GK: 'ज्ञातिकारक (चुनौतियाँ व सेवा)',
  DK: 'दारकारक (जीवनसाथी व साझेदारी)',
};

export function trCharaKaraka(code: string, fallbackEn: string, lang: LanguageCode): string {
  return lang === 'hi' ? CHARA_KARAKA_MAP[code] ?? fallbackEn : fallbackEn;
}

const ASPECT_TYPE_MAP: Record<string, string> = {
  Full: 'पूर्ण दृष्टि',
  Special: 'विशेष दृष्टि',
  'Three-Quarter': 'त्रिपाद दृष्टि',
  Half: 'अर्ध दृष्टि',
  Quarter: 'पाद दृष्टि',
};

export function trAspectType(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? ASPECT_TYPE_MAP[val] ?? val : val;
}

const LK_STATUS_MAP: Record<string, string> = {
  Benefic: 'शुभ',
  Malefic: 'अशुभ / सावधानी',
  Neutral: 'सम',
  Dormant: 'सुप्त',
};

export function trLalKitabStatus(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? LK_STATUS_MAP[val] ?? val : val;
}

const HORARY_VERDICT_MAP: Record<string, string> = {
  Promised: 'शुभ / सिद्ध',
  'Moderate / Delayed': 'मध्यम / विलंबित',
  'Weak / Negated': 'कमज़ोर / प्रतिकूल',
  Favorable: 'अनुकूल / सफल',
  Mixed: 'मिश्रित / प्रयाससाध्य',
  Delayed: 'विलंबित / प्रतीक्षा',
  Unfavorable: 'प्रतिकूल',
};

export function trHoraryVerdict(val: string, lang: LanguageCode): string {
  return lang === 'hi' ? HORARY_VERDICT_MAP[val] ?? val : val;
}

const DIVISIONAL_PURPOSE_HI: Record<DivisionalCode, string> = {
  D1: 'समग्र व्यक्तित्व, शरीर और जीवन की मुख्य दिशा',
  D2: 'धन, कोष और पारिवारिक समृद्धि',
  D3: 'पराक्रम, सहोदर और साहसिक प्रयास',
  D4: 'भाग्य, अचल संपत्ति, भूमि और गृह सुख',
  D7: 'संतान, सृजनात्मकता और वंश परंपरा',
  D9: 'विवाह, धर्म, जीवनसाथी और ग्रहों का सूक्ष्म बल',
  D10: 'करियर, पदोन्नति, कर्मक्षेत्र और प्रतिष्ठा',
  D12: 'माता-पिता एवं पैतृक वंश परंपरा',
  D16: 'वाहन, भौतिक सुख-सुविधा और मानसिक आनंद',
  D20: 'आध्यात्मिक उन्नति, भक्ति और साधना',
  D24: 'उच्च शिक्षा, ज्ञान और शैक्षणिक उपलब्धियाँ',
  D27: 'शारीरिक क्षमता, सहनशक्ति और बल',
  D30: 'अरिष्ट, चुनौतियाँ और सुरक्षा विश्लेषण',
  D40: 'मातृपक्ष के शुभ-अशुभ संस्कार',
  D45: 'पितृपक्ष के कर्म, चरित्र और नैतिक आधार',
  D60: 'पूर्वजन्म कर्म एवं सूक्ष्मतम फल विचार',
};

export function trDivisionalPurpose(code: DivisionalCode, fallbackEn: string, lang: LanguageCode): string {
  return lang === 'hi' ? DIVISIONAL_PURPOSE_HI[code] ?? fallbackEn : fallbackEn;
}
