export interface KnowledgeArticle {
  id: string;
  tradition:
    | 'Parashari (BPHS)'
    | 'Classical Horoscopy'
    | 'Jaimini System'
    | 'Krishnamurti Paddhati'
    | 'Lal Kitab'
    | 'Tajika & Varshaphal'
    | 'Astronomical Algorithms';
  sourceText: string;
  authorEra: string;
  licensing: string;
  title: string;
  summary: string;
  keyRules: string[];
  formulas?: string;
}

export const KNOWLEDGE_BASE: KnowledgeArticle[] = [
  {
    id: 'KB-BPHS-01',
    tradition: 'Parashari (BPHS)',
    sourceText: 'Brihat Parashara Hora Shastra (BPHS)',
    authorEra: 'Sage Parashara (Classical Sanskrit treatise, public domain)',
    licensing: 'Public Domain classical Sanskrit text; original English synthesis authored for GrahaGanita',
    title: 'Shodashvarga — The Sixteen Harmonic Divisions (D1–D60)',
    summary: 'BPHS Chapter 6 defines sixteen divisional charts (Vargas) partitioning each 30° Rashi into harmonic sub-sectors to examine specific domains of life from wealth (D2) and marriage (D9) to subtle karmic roots (D60).',
    keyRules: [
      'D1 Rashi governs physical constitution and holistic destiny; D9 Navamsha reveals planetary fruitfulness and partnership longevity.',
      'D10 Dashamsha partitions each sign into 10 parts of 3° (odd signs count from the same sign; even signs count from the 9th sign).',
      'D30 Trimshamsha uses unequal planetary segments (5°, 5°, 8°, 7°, 5° in odd signs and reversed in even signs).',
      'Vargottama occurs when a planet occupies the same Rashi in both D1 and D9, strengthening its expression.',
    ],
    formulas: 'D9 = floor(siderealLongitude / (30/9)) mod 12; D10 = ((isOdd ? sign : sign + 8) + floor(deg/3)) mod 12',
  },
  {
    id: 'KB-BPHS-02',
    tradition: 'Parashari (BPHS)',
    sourceText: 'Brihat Parashara Hora Shastra Ch. 27 & Ch. 66–72',
    authorEra: 'Sage Parashara (Public domain)',
    licensing: 'Public Domain classical Sanskrit treatise',
    title: 'Shadbala (Six-Fold Strength) & Ashtakavarga (337 Bindus)',
    summary: 'Quantifies planetary efficacy mathematically through six strength pillars (Sthana, Dig, Kala, Cheshta, Naisargika, Drik) measured in Shashtiamsas/Rupas, complemented by the eight-source Bhinnashtakavarga benefic matrix summing to exactly 337 bindus.',
    keyRules: [
      'Minimum required Rupas: Sun 6.5, Moon 6.0, Mars 5.0, Mercury 7.0, Jupiter 6.5, Venus 5.5, Saturn 5.0.',
      'Sarvashtakavarga (SAV) sums all 7 Bhinnashtakavargas; signs with >= 28 bindus indicate above-average transit and natal support.',
      'Trikona Shodhana subtracts the minimum bindu across each elemental trine (Fire, Earth, Air, Water) before Ekadhipatya reduction.',
    ],
    formulas: 'Total Bindus = Sun(48) + Moon(49) + Mars(39) + Mercury(54) + Jupiter(56) + Venus(52) + Saturn(39) = 337',
  },
  {
    id: 'KB-BJ-03',
    tradition: 'Classical Horoscopy',
    sourceText: 'Brihat Jataka & Saravali',
    authorEra: 'Varahamihira (6th c. CE) & Kalyana Varma (9th c. CE)',
    licensing: 'Public Domain classical treatises; original synthesis',
    title: 'Planetary Dignities, Combustion & Panch Mahapurusha Yogas',
    summary: 'Establishes exact exaltation (Uchcha), debilitation (Neecha), Moolatrikona boundaries, combustion orbs near the Sun, and the five great planetary combinations formed when Mars, Mercury, Jupiter, Venus, or Saturn occupy a Kendra in own or exalted sign.',
    keyRules: [
      'Exact exaltation longitudes: Sun 10° Aries, Moon 3° Taurus, Mars 28° Capricorn, Mercury 15° Virgo, Jupiter 5° Cancer, Venus 27° Pisces, Saturn 20° Libra.',
      'Ruchaka (Mars), Bhadra (Mercury), Hamsa (Jupiter), Malavya (Venus), and Sasa (Saturn) manifest prominently when uncombust and strong in Shadbala.',
      'Planetary War (Graha Yuddha) occurs when two non-luminary true planets (Mars through Saturn) come within 1° of ecliptic longitude.',
    ],
  },
  {
    id: 'KB-PD-04',
    tradition: 'Classical Horoscopy',
    sourceText: 'Phaladeepika, Jataka Parijata & Uttara Kalamrita',
    authorEra: 'Mantreshwara, Vaidyanatha Dikshita, Kalidasa',
    licensing: 'Public Domain classical treatises; original synthesis',
    title: 'Neecha Bhanga Raj Yoga, Functional Lordship & Cancellation Rules',
    summary: 'Codifies exception handling in Vedic astrology—demonstrating how apparent debilitation or doshas can be neutralized or converted into elevated achievement through dispositor angularity, mutual exchange (Parivartana), or benefic drishti.',
    keyRules: [
      'Neecha Bhanga arises when the lord of the debilitation sign or the lord of the exaltation sign occupies a Kendra from Lagna or Moon.',
      'Uttara Kalamrita emphasizes that a planet owning both a Kendra (4, 7, 10) and a Trikona (5, 9) becomes a Yogakaraka for that Lagna.',
      'Always evaluate exceptions before issuing cautionary judgments on Kemadruma or Kuja Dosha.',
    ],
  },
  {
    id: 'KB-JAIMINI-05',
    tradition: 'Jaimini System',
    sourceText: 'Jaimini Sutras (Upadesha Sutras)',
    authorEra: 'Maharishi Jaimini (Public domain)',
    licensing: 'Public Domain classical Sanskrit aphorisms; original implementation notes',
    title: 'Chara Karakas, Arudha Padas & Rashi Drishti',
    summary: 'Unlike Parashari fixed significators, Jaimini ranks planets dynamically by degree within their sign—designating the highest-degree planet as Atmakaraka (AK)—and uses sign-to-sign Rashi Drishti plus illusory projection points (Arudha Padas).',
    keyRules: [
      '7-Karaka scheme ranks Sun through Saturn strictly by degreeInRashi (0°–30°): AK, AmK, BK, MK, PK, GK, DK.',
      'Karakamsha is the Navamsha (D9) sign of the Atmakaraka; Upapada Lagna (UL = A12) illuminates marriage longevity.',
      'Arudha Exception (Jaimini 1.1.29): if the computed Pada falls in the 1st or 7th sign from the original house, count 10 signs ahead.',
      'Jaimini Char Dasha sequences signs forward or backward based on the 9th sign modality and calculates sign durations from house-to-lord distance.',
    ],
  },
  {
    id: 'KB-KP-06',
    tradition: 'Krishnamurti Paddhati',
    sourceText: 'Krishnamurti Paddhati (KP) System Principles',
    authorEra: 'Prof. K.S. Krishnamurti (1908–1972); mathematical principles documented independently',
    licensing: 'Original mathematical explanation & independent implementation (no copyrighted KP Reader text copied)',
    title: 'Placidus House Cusps, Sub-Lords, ABCD Significators & 1–249 Horary',
    summary: 'KP refines timing and event promise by partitioning each 13°20\' Nakshatra proportionally to the 120-year Vimshottari periods into 9 Sub-Lords (yielding 249 zodiacal slots after splitting sign-straddling subs), anchored to Placidus Bhava cusps.',
    keyRules: [
      'A planet delivers the results of its Star Lord (Nakshatra Lord), while its Sub Lord decides whether the event is promised or denied.',
      'Significator hierarchy: Level A (house occupied by Star Lord) > Level B (house occupied by planet) > Level C (houses owned by Star Lord) > Level D (houses owned by planet).',
      'KP Horary uses a seeker-selected number from 1 to 249 to fix the Horary Ascendant cusp at that exact Sub-Lord boundary.',
      'Ruling Planets (Day Lord + Lagna Sign/Star/Sub + Moon Sign/Star/Sub at judgment time) confirm active Dasha/transit timing.',
    ],
    formulas: 'Sub-Lord span = (13°20\' × VimshottariYears[subLord]) / 120; exact Placidus semi-arc iteration',
  },
  {
    id: 'KB-LK-07',
    tradition: 'Lal Kitab',
    sourceText: 'Lal Kitab Tradition (House-Centric Grammar)',
    authorEra: 'Pt. Roop Chand Joshi (1939–1952 editions; principles summarized independently)',
    licensing: 'Independent algorithmic implementation of documented house progression and debt indicators',
    title: 'Kalapurusha House Mapping, Varshphal Progression & Karmic Rinas',
    summary: 'Lal Kitab treats House 1 strictly as Aries (Kalapurusha fixed framework), rotates natal planetary houses annually via its Varshphal progression table, classifies dormant (Soya) vs active planets, and diagnoses ancestral/family debts (Rinas).',
    keyRules: [
      'Natal planets keep their house numbers relative to Lagna while Rashis are normalized to Kalapurusha houses 1–12.',
      'Annual Varshphal maps every natal house to a new annual house based on the native’s running year of life.',
      'Karmic Debts (Pitra, Matri, Stri, Swa, Relatives, Daivi) are checked from specific planetary house placements.',
    ],
  },
  {
    id: 'KB-TAJIKA-08',
    tradition: 'Tajika & Varshaphal',
    sourceText: 'Tajika Nilakanthi & Varshaphal Tradition',
    authorEra: 'Acharya Nilakantha (1587 CE, public domain)',
    licensing: 'Public Domain classical Sanskrit treatise',
    title: 'Solar Return, Muntha, Varshesh, Sahams & Tajika Yogas',
    summary: 'Varshaphal casts a chart for the exact instant the sidereal Sun returns to its natal longitude each year, identifying the progressed Muntha sign, the Lord of the Year (Varshesh), sensitive mathematical lots (Sahams), and applying/separating aspects (Ithasala/Easarpha).',
    keyRules: [
      'Muntha progresses 1 sign per completed year from natal Ascendant: (birthAscSign + age) mod 12.',
      'Panchadhikari evaluates 5 candidates (Muntha Lord, Birth Lagna Lord, Varsha Lagna Lord, Tri-Rashi Pati, Din/Ratri Pati) to select the Varshesh.',
      'Ithasala Yoga occurs when a faster planet applies within mean Deeptamsha orb toward a slower planet in Tajika aspect.',
    ],
    formulas: 'Saham = (A - B + C) mod 360 (+30° if C lies outside the arc from B to A)',
  },
  {
    id: 'KB-ASTRO-09',
    tradition: 'Astronomical Algorithms',
    sourceText: 'VSOP87, Meeus Astronomical Algorithms (2nd Ed.), IAU 1976/2000B',
    authorEra: 'Bretagnon & Francou (1988), Jean Meeus (1998), Don Cross (astronomy-engine MIT)',
    licensing: 'MIT-licensed astronomy-engine + published IAU/Meeus open astronomical algorithms',
    title: 'GrahaGanita Calculation Pipeline, Precision & License Register',
    summary: 'Documents every mathematical formula in the GrahaGanita engine, maintaining full IEEE-754 double precision internally and rounding strictly at the display layer.',
    keyRules: [
      'Ephemeris Core: astronomy-engine (MIT) VSOP87 geocentric vectors with light-time & aberration rotated via Rotation_EQJ_EQD (IAU2000B precession + nutation) and true obliquity tobl into Apparent Ecliptic of Date.',
      'Lunar Nodes: Meeus Chapter 47 Eq. 47.7 Mean Node plus full Chapront/Brown periodic series for True Node (Rahu) and opposite Ketu.',
      'Ayanamsas: True Lahiri (SE_SIDM_LAHIRI 23°51\'25.5324" at J2000.0 + Lieske precession + nutation dpsi), Mean Lahiri, KP Old (Newcomb 50.2388475"/yr), KP New (VP291), KP Khullar, B.V. Raman, and Sayana (0°).',
      'Time Zones: Full IANA Time Zone Database via Intl.DateTimeFormat iterative DST solver plus manual UTC offset override for historical LMT.',
    ],
    formulas: 'JD_UT = AstroTime.ut + 2451545.0; SiderealLon = norm360(ApparentTropicalLon - Ayanamsa)',
  },
];

export interface ParityMatrixRow {
  module: string;
  feature: string;
  status: 'Implemented & Verified' | 'Implemented (Documented Convention)' | 'Unverified vs Closed Proprietary';
  notes: string;
}

export const FEATURE_PARITY_MATRIX: ParityMatrixRow[] = [
  { module: 'Astronomy Core', feature: 'VSOP87 Planetary Longitudes, Speeds, Retrograde, Combustion', status: 'Implemented & Verified', notes: 'Verified against J2000 JPL/Swiss Ephemeris reference vectors (< 1\' arcminute, typically ~1–5").' },
  { module: 'Astronomy Core', feature: 'True & Mean Rahu/Ketu, JD, TT, Delta-T, GMST/GAST/LAST, LMT', status: 'Implemented & Verified', notes: 'Meeus Ch. 47 True/Mean node + Espenak-Meeus Delta-T + IAU2000B nutation.' },
  { module: 'Astronomy Core', feature: 'Ayanamsas (Lahiri, Lahiri Mean, KP Old/New/Khullar, Raman, Sayana)', status: 'Implemented & Verified', notes: 'Exact epoch constants and Lieske/Newcomb precession formulas documented.' },
  { module: 'Astronomy Core', feature: 'IANA Historical Time Zones, DST & Manual Offset Override', status: 'Implemented & Verified', notes: 'Uses full ICU IANA TZDB with iterative DST boundary resolution.' },
  { module: 'Vedic Parashari', feature: 'Lagna, Chandra, Surya, Bhava Chalit & 16 Divisional Charts (D1–D60)', status: 'Implemented & Verified', notes: 'North, South, and East Indian dynamic SVG renderers.' },
  { module: 'Vedic Parashari', feature: 'Shadbala, Bhavabala, Ashtakavarga (337 Bindus), Friendships, Avasthas, Yogas/Doshas', status: 'Implemented & Verified', notes: 'BPHS Ch. 27 & Ch. 66–72 exact bindu matrix with Trikona & Ekadhipatya Shodhana.' },
  { module: 'Vedic Parashari', feature: 'Birth Time Rectification Helper (Pranapada, Kunda, Gulika)', status: 'Implemented (Documented Convention)', notes: 'BPHS Ch. 3 mathematical check; human-event verification remains astrologer-guided.' },
  { module: 'Dasha Systems', feature: 'Vimshottari (5 Levels: MD→AD→PD→SD→Prana), Yogini, Ashtottari, Char', status: 'Implemented & Verified', notes: 'Exact birth balance, configurable 365.25 / 365.2422 / 360-day year lengths.' },
  { module: 'KP System', feature: 'Placidus Cusps, ABCD & 1–4 Significators, Nadi, Ruling Planets, 1–249 Horary', status: 'Implemented & Verified', notes: 'Exact semi-arc Placidus solver with polar fallback (|lat| >= 66°) + exact 249 sub-lord table.' },
  { module: 'Lal Kitab', feature: 'Lal Kitab Kundali, Annual Varshphal Table, Karmic Debts & Remedies', status: 'Implemented (Documented Convention)', notes: 'Uses standard 12-year Lal Kitab Varshphal cycle; proprietary AstroSage textual copy is never copied.' },
  { module: 'Jaimini', feature: 'Chara Karakas (AK–DK), Karakamsha, Swamsha, AL, UL, Bhava Arudhas, Rashi Drishti', status: 'Implemented & Verified', notes: '7-Karaka scheme and exact Jaimini 1.1.29 Arudha 1st/7th exception.' },
  { module: 'Varshaphal / Tajika', feature: 'Exact Solar Return, Muntha, Varshesh, Panchadhikari, Sahams, Tajika Yogas, Mudda Dasha', status: 'Implemented & Verified', notes: 'Solar return converged to < 10^-6° sidereal Sun match.' },
  { module: 'Matchmaking', feature: 'Ashtakoota 36-Guna Milan, Nadi/Bhakoot/Mangal Dosha & Cancellations', status: 'Implemented & Verified', notes: 'Complete 8-Koota scoring matrices and Muhurta Chintamani exemptions.' },
  { module: 'Panchang & Transit', feature: 'Tithi, Nakshatra, Yoga, Karana, Vara, End Times, Rahu Kaal, Abhijit, Gochara, Sade Sati', status: 'Implemented & Verified', notes: 'Root-found transition times and exact daytime octants from local sunrise/sunset.' },
  { module: 'Predictions', feature: 'Deterministic 10-Domain Rule Engine + Optional Gemini 4 Hydrogen Explainer', status: 'Unverified vs Closed Proprietary', notes: '100% original deterministic classical rules; third-party AstroSage proprietary prose is not scraped or copied.' },
  { module: 'Cloud & UX', feature: 'Firebase Firestore Sync, Google Sign-In, Live Maps/GPS Birthplace, Worksheets, Print/PDF, EN/HI, Dark/Light', status: 'Implemented & Verified', notes: 'Real-time Firebase Firestore storage with hardened owner-isolated security rules and Google Maps Places/Geocoding/Time Zone APIs.' },
];
