import { NAKSHATRAS, NATURAL_FRIENDS, PLANET_META, RASHIS } from './constants.ts';
import { getMatchBhakootRemedy, getMatchMangalRemedy, getMatchNadiRemedy } from './doshaRemedies.ts';
import type { KootaScore, KundaliBundle, MatchResult, SevenPlanetId } from './types.ts';

// Varna by Moon Rashi (Water=Brahmin 4, Fire=Kshatriya 3, Earth=Vaishya 2, Air=Shudra 1)
const VARNA_BY_RASHI = [
  { name: 'Kshatriya', hi: 'क्षत्रिय', rank: 3 }, // Aries
  { name: 'Vaishya', hi: 'वैश्य', rank: 2 },   // Taurus
  { name: 'Shudra', hi: 'शूद्र', rank: 1 },    // Gemini
  { name: 'Brahmin', hi: 'ब्राह्मण', rank: 4 },   // Cancer
  { name: 'Kshatriya', hi: 'क्षत्रिय', rank: 3 }, // Leo
  { name: 'Vaishya', hi: 'वैश्य', rank: 2 },   // Virgo
  { name: 'Shudra', hi: 'शूद्र', rank: 1 },    // Libra
  { name: 'Brahmin', hi: 'ब्राह्मण', rank: 4 },   // Scorpio
  { name: 'Kshatriya', hi: 'क्षत्रिय', rank: 3 }, // Sagittarius
  { name: 'Vaishya', hi: 'वैश्य', rank: 2 },   // Capricorn
  { name: 'Shudra', hi: 'शूद्र', rank: 1 },    // Aquarius
  { name: 'Brahmin', hi: 'ब्राह्मण', rank: 4 },   // Pisces
];

type VashyaCat = 'Chatushpada' | 'Manava' | 'Jalachara' | 'Vanachara' | 'Keeta';

const VASHYA_HI: Record<VashyaCat, string> = {
  Chatushpada: 'चतुष्पद',
  Manava: 'मानव',
  Jalachara: 'जलचर',
  Vanachara: 'वनचर',
  Keeta: 'कीट',
};

const GANA_HI: Record<'Deva' | 'Manushya' | 'Rakshasa', string> = {
  Deva: 'देव',
  Manushya: 'मनुष्य',
  Rakshasa: 'राक्षस',
};

const NADI_HI: Record<'Adi' | 'Madhya' | 'Antya', string> = {
  Adi: 'आदि',
  Madhya: 'मध्य',
  Antya: 'अंत्य',
};

const YONI_HI: Record<string, string> = {
  Horse: 'अश्व',
  Elephant: 'गज',
  Sheep: 'मेष',
  Serpent: 'सर्प',
  Dog: 'श्वान',
  Cat: 'मार्जार',
  Rat: 'मूषक',
  Cow: 'गौ',
  Buffalo: 'महिष',
  Tiger: 'व्याघ्र',
  Deer: 'मृग',
  Monkey: 'वानर',
  Mongoose: 'नकुल',
  Lion: 'सिंह',
};

const VERDICT_HI: Record<MatchResult['verdict'], string> = {
  'Highly Compatible': 'अत्युत्तम मिलान',
  Compatible: 'उत्तम / अनुकूल मिलान',
  'Moderate — Review Doshas': 'मध्यम — दोष समीक्षा आवश्यक',
  'Not Recommended': 'अनुशंसित नहीं',
};

function getVashya(rashiIndex: number, degInRashi: number): VashyaCat {
  switch (rashiIndex) {
    case 0: case 1: return 'Chatushpada';
    case 2: case 5: case 6: case 10: return 'Manava';
    case 3: case 11: return 'Jalachara';
    case 4: return 'Vanachara';
    case 7: return 'Keeta';
    case 8: return degInRashi < 15 ? 'Manava' : 'Chatushpada';
    case 9: return degInRashi < 15 ? 'Chatushpada' : 'Jalachara';
    default: return 'Manava';
  }
}

const VASHYA_MATRIX: Record<VashyaCat, Record<VashyaCat, number>> = {
  Chatushpada: { Chatushpada: 2, Manava: 1, Jalachara: 1, Vanachara: 0.5, Keeta: 1 },
  Manava:      { Chatushpada: 1, Manava: 2, Jalachara: 0.5, Vanachara: 0, Keeta: 1 },
  Jalachara:   { Chatushpada: 1, Manava: 0.5, Jalachara: 2, Vanachara: 1, Keeta: 1 },
  Vanachara:   { Chatushpada: 0.5, Manava: 0, Jalachara: 1, Vanachara: 2, Keeta: 0 },
  Keeta:       { Chatushpada: 1, Manava: 1, Jalachara: 1, Vanachara: 0, Keeta: 2 },
};

// Classical 14-animal Yoni compatibility table
const YONI_ENEMIES: Array<[string, string]> = [
  ['Horse', 'Buffalo'],
  ['Elephant', 'Lion'],
  ['Sheep', 'Monkey'],
  ['Serpent', 'Mongoose'],
  ['Dog', 'Deer'],
  ['Cat', 'Rat'],
  ['Cow', 'Tiger'],
];

const YONI_FRIENDS: Array<[string, string]> = [
  ['Horse', 'Elephant'], ['Horse', 'Deer'], ['Horse', 'Monkey'],
  ['Elephant', 'Cow'], ['Elephant', 'Sheep'],
  ['Sheep', 'Cow'], ['Sheep', 'Deer'],
  ['Serpent', 'Cat'], ['Serpent', 'Dog'],
  ['Dog', 'Rat'], ['Cat', 'Tiger'], ['Buffalo', 'Tiger'],
  ['Monkey', 'Rat'], ['Mongoose', 'Cow'],
];

function scoreYoni(y1: string, y2: string): number {
  if (y1 === y2) return 4;
  const isEnemy = YONI_ENEMIES.some(([a, b]) => (a === y1 && b === y2) || (a === y2 && b === y1));
  if (isEnemy) return 0;
  const isFriend = YONI_FRIENDS.some(([a, b]) => (a === y1 && b === y2) || (a === y2 && b === y1));
  return isFriend ? 3 : 2;
}

function scoreGrahaMaitri(lord1: SevenPlanetId, lord2: SevenPlanetId): number {
  if (lord1 === lord2) return 5;
  const r12 = NATURAL_FRIENDS[lord1].friends.includes(lord2)
    ? 1
    : NATURAL_FRIENDS[lord1].enemies.includes(lord2)
    ? -1
    : 0;
  const r21 = NATURAL_FRIENDS[lord2].friends.includes(lord1)
    ? 1
    : NATURAL_FRIENDS[lord2].enemies.includes(lord1)
    ? -1
    : 0;

  if (r12 === 1 && r21 === 1) return 5;
  if ((r12 === 1 && r21 === 0) || (r12 === 0 && r21 === 1)) return 4;
  if (r12 === 0 && r21 === 0) return 3;
  if ((r12 === 1 && r21 === -1) || (r12 === -1 && r21 === 1)) return 1;
  if ((r12 === 0 && r21 === -1) || (r12 === -1 && r21 === 0)) return 0.5;
  return 0;
}

const GANA_MATRIX: Record<'Deva' | 'Manushya' | 'Rakshasa', Record<'Deva' | 'Manushya' | 'Rakshasa', number>> = {
  // [boy][girl]
  Deva:     { Deva: 6, Manushya: 6, Rakshasa: 1 },
  Manushya: { Deva: 5, Manushya: 6, Rakshasa: 0 },
  Rakshasa: { Deva: 0, Manushya: 0, Rakshasa: 6 },
};

export function computeAshtakootaMatch(boy: KundaliBundle, girl: KundaliBundle): MatchResult {
  const bMoon = boy.vedicPlanets.find((p) => p.id === 'Moon')!;
  const gMoon = girl.vedicPlanets.find((p) => p.id === 'Moon')!;
  const bNak = NAKSHATRAS[bMoon.nakshatraIndex];
  const gNak = NAKSHATRAS[gMoon.nakshatraIndex];
  const bRashiHi = RASHIS[bMoon.rashiIndex].hi;
  const gRashiHi = RASHIS[gMoon.rashiIndex].hi;

  const kootas: KootaScore[] = [];

  // 1. Varna (1 pt)
  const bVarna = VARNA_BY_RASHI[bMoon.rashiIndex];
  const gVarna = VARNA_BY_RASHI[gMoon.rashiIndex];
  const varnaScore = bVarna.rank >= gVarna.rank ? 1 : 0;
  kootas.push({
    name: 'Varna',
    hindiName: 'वर्ण',
    maxPoints: 1,
    obtained: varnaScore,
    boyValue: bVarna.name,
    boyValueHi: bVarna.hi,
    girlValue: gVarna.name,
    girlValueHi: gVarna.hi,
    status: varnaScore === 1 ? 'Excellent' : 'Average',
    note: varnaScore === 1 ? 'Spiritual temperament and ego alignment harmonize.' : 'Different Varna tiers; minor ego adjustment advised.',
    noteHi: varnaScore === 1 ? 'वैचारिक प्रवृत्ति एवं स्वाभिमान में सामंजस्य है।' : 'वर्ण स्तर भिन्न है; आपसी समझदारी व विनम्रता लाभप्रद रहेगी।',
  });

  // 2. Vashya (2 pts)
  const bVashya = getVashya(bMoon.rashiIndex, bMoon.degreeInRashi);
  const gVashya = getVashya(gMoon.rashiIndex, gMoon.degreeInRashi);
  const vashyaScore = VASHYA_MATRIX[bVashya][gVashya];
  kootas.push({
    name: 'Vashya',
    hindiName: 'वश्य',
    maxPoints: 2,
    obtained: vashyaScore,
    boyValue: bVashya,
    boyValueHi: VASHYA_HI[bVashya],
    girlValue: gVashya,
    girlValueHi: VASHYA_HI[gVashya],
    status: vashyaScore >= 1.5 ? 'Excellent' : vashyaScore >= 1 ? 'Good' : 'Average',
    note: 'Measures mutual magnetic rapport and cooperative influence.',
    noteHi: 'परस्पर आकर्षण, सहयोग और अनुकूल प्रभाव का मूल्यांकन करता है।',
  });

  // 3. Tara (3 pts)
  const bFromG = ((bMoon.nakshatraIndex - gMoon.nakshatraIndex + 27) % 9) + 1;
  const gFromB = ((gMoon.nakshatraIndex - bMoon.nakshatraIndex + 27) % 9) + 1;
  const inauspiciousTaras = [3, 5, 7]; // Vipat, Pratyari, Vadha
  const bGood = !inauspiciousTaras.includes(bFromG);
  const gGood = !inauspiciousTaras.includes(gFromB);
  const taraScore = bGood && gGood ? 3 : bGood || gGood ? 1.5 : 0;
  kootas.push({
    name: 'Tara',
    hindiName: 'तारा',
    maxPoints: 3,
    obtained: taraScore,
    boyValue: `${bNak.en} (Tara #${bFromG})`,
    boyValueHi: `${bNak.hi} (तारा #${bFromG})`,
    girlValue: `${gNak.en} (Tara #${gFromB})`,
    girlValueHi: `${gNak.hi} (तारा #${gFromB})`,
    status: taraScore === 3 ? 'Excellent' : taraScore === 1.5 ? 'Good' : 'Dosha',
    note: 'Evaluates mutual luck, health resilience, and timing synergy across birth stars.',
    noteHi: 'जन्म नक्षत्रों के माध्यम से भाग्य, स्वास्थ्य और समय-सामंजस्य का आकलन करता है।',
  });

  // 4. Yoni (4 pts)
  const yoniScore = scoreYoni(bNak.yoni, gNak.yoni);
  const genderHi = (g: 'M' | 'F') => (g === 'M' ? 'पु.' : 'स्त्री');
  kootas.push({
    name: 'Yoni',
    hindiName: 'योनि',
    maxPoints: 4,
    obtained: yoniScore,
    boyValue: `${bNak.yoni} (${bNak.yoniGender})`,
    boyValueHi: `${YONI_HI[bNak.yoni] ?? bNak.yoni} (${genderHi(bNak.yoniGender)})`,
    girlValue: `${gNak.yoni} (${gNak.yoniGender})`,
    girlValueHi: `${YONI_HI[gNak.yoni] ?? gNak.yoni} (${genderHi(gNak.yoniGender)})`,
    status: yoniScore >= 3 ? 'Excellent' : yoniScore === 2 ? 'Good' : 'Dosha',
    note: 'Reflects biological temperament, intimacy comfort, and instinctive affinity.',
    noteHi: 'स्वाभाविक आत्मीयता, दांपत्य अनुकूलता और सहज तालमेल को दर्शाता है।',
  });

  // 5. Graha Maitri (5 pts)
  const bLord = RASHIS[bMoon.rashiIndex].lord as SevenPlanetId;
  const gLord = RASHIS[gMoon.rashiIndex].lord as SevenPlanetId;
  const maitriScore = scoreGrahaMaitri(bLord, gLord);
  kootas.push({
    name: 'Graha Maitri',
    hindiName: 'ग्रह मैत्री',
    maxPoints: 5,
    obtained: maitriScore,
    boyValue: `${RASHIS[bMoon.rashiIndex].en} (${bLord})`,
    boyValueHi: `${bRashiHi} (${PLANET_META[bLord].hi})`,
    girlValue: `${RASHIS[gMoon.rashiIndex].en} (${gLord})`,
    girlValueHi: `${gRashiHi} (${PLANET_META[gLord].hi})`,
    status: maitriScore >= 4 ? 'Excellent' : maitriScore >= 3 ? 'Good' : maitriScore >= 1 ? 'Average' : 'Dosha',
    note: 'Governs intellectual friendship, mental wavelength, and emotional understanding.',
    noteHi: 'बौद्धिक मैत्री, मानसिक तालमेल और भावनात्मक समझ का प्रमुख आधार है।',
  });

  // 6. Gana (6 pts)
  const ganaScore = GANA_MATRIX[bNak.gana][gNak.gana];
  kootas.push({
    name: 'Gana',
    hindiName: 'गण',
    maxPoints: 6,
    obtained: ganaScore,
    boyValue: bNak.gana,
    boyValueHi: GANA_HI[bNak.gana],
    girlValue: gNak.gana,
    girlValueHi: GANA_HI[gNak.gana],
    status: ganaScore >= 5 ? 'Excellent' : ganaScore >= 1 ? 'Average' : 'Dosha',
    note: 'Assesses daily behavioral rhythm and lifestyle temperament.',
    noteHi: 'दैनिक व्यवहार, स्वभाव और जीवनशैली की अनुरूपता को दर्शाता है।',
  });

  // 7. Bhakoot (7 pts) + Classical Cancellation (Muhurta Chintamani / Brihat Daivajna Ranjan)
  const rashiRel = ((gMoon.rashiIndex - bMoon.rashiIndex + 12) % 12) + 1;
  const partnerRel = rashiRel === 1 ? 1 : 14 - rashiRel;
  const bhakootBadPairs = [2, 12, 5, 9, 6, 8];
  const bhakootRawDosha = bhakootBadPairs.includes(rashiRel);
  const sameMoonLord = bLord === gLord;
  const isShadashtaka = rashiRel === 6 || rashiRel === 8;
  const bhakootCancelled = bhakootRawDosha && (sameMoonLord || maitriScore >= 4);
  const bhakootScore = bhakootRawDosha ? 0 : 7;

  let bhakootCancelReason = 'No Bhakoot Dosha.';
  let bhakootCancelReasonHi = 'भकूट दोष नहीं है।';
  if (bhakootRawDosha) {
    if (sameMoonLord) {
      bhakootCancelReason = `Bhakoot ${rashiRel}/${partnerRel} cancelled: both Moon signs share the same lord (${bLord}).`;
      bhakootCancelReasonHi = `भकूट ${rashiRel}/${partnerRel} भंग: दोनों चंद्र राशियों के स्वामी एक ही (${PLANET_META[bLord].hi}) हैं।`;
    } else if (maitriScore >= 4) {
      bhakootCancelReason = `Bhakoot ${rashiRel}/${partnerRel} cancelled via mutual Graha Maitri (${bLord}–${gLord}, ${maitriScore}/5).`;
      bhakootCancelReasonHi = `भकूट ${rashiRel}/${partnerRel} भंग: राशि स्वामियों (${PLANET_META[bLord].hi}–${PLANET_META[gLord].hi}) में उच्च ग्रह मैत्री (${maitriScore}/5) है।`;
    } else if (isShadashtaka) {
      bhakootCancelReason = `Unmitigated Enemy/Neutral Shadashtaka (${rashiRel}/${partnerRel}) — Moon lords ${bLord} & ${gLord} lack friendship (${maitriScore}/5).`;
      bhakootCancelReasonHi = `सक्रिय षडाष्टक भकूट दोष (${rashiRel}/${partnerRel}) — राशि स्वामियों ${PLANET_META[bLord].hi} व ${PLANET_META[gLord].hi} में मित्रता का अभाव (${maitriScore}/5)।`;
    } else {
      bhakootCancelReason = `Classical Bhakoot Dosha (${rashiRel}/${partnerRel} lunar separation) without Graha Maitri cancellation (${maitriScore}/5).`;
      bhakootCancelReasonHi = `शास्त्रीय भकूट दोष (${rashiRel}/${partnerRel} राशि संबंध) — ग्रह मैत्री परिहार अनुपस्थित (${maitriScore}/5)।`;
    }
  }

  kootas.push({
    name: 'Bhakoot',
    hindiName: 'भकूट',
    maxPoints: 7,
    obtained: bhakootScore,
    boyValue: RASHIS[bMoon.rashiIndex].en,
    boyValueHi: bRashiHi,
    girlValue: `${RASHIS[gMoon.rashiIndex].en} (${rashiRel}/${partnerRel})`,
    girlValueHi: `${gRashiHi} (${rashiRel}/${partnerRel})`,
    status: !bhakootRawDosha ? 'Excellent' : bhakootCancelled ? 'Cancelled' : 'Dosha',
    note: !bhakootRawDosha
      ? 'Harmonious lunar axis supporting prosperity and family stability.'
      : bhakootCancelReason,
    noteHi: !bhakootRawDosha
      ? 'सौहार्दपूर्ण चंद्र राशि संबंध जो पारिवारिक स्थिरता एवं समृद्धि का सहायक है।'
      : bhakootCancelReasonHi,
  });

  // 8. Nadi (8 pts) + Classical Muhurta Chintamani Cancellations (including Pada-differentiation)
  const sameNadi = bNak.nadi === gNak.nadi;
  const sameRashiDiffNak =
    bMoon.rashiIndex === gMoon.rashiIndex && bMoon.nakshatraIndex !== gMoon.nakshatraIndex;
  const sameNakDiffRashi =
    bMoon.nakshatraIndex === gMoon.nakshatraIndex && bMoon.rashiIndex !== gMoon.rashiIndex;
  const sameNakSameRashiDiffPada =
    bMoon.nakshatraIndex === gMoon.nakshatraIndex &&
    bMoon.rashiIndex === gMoon.rashiIndex &&
    bMoon.pada !== gMoon.pada;
  const nadiCancelled =
    sameNadi && (sameRashiDiffNak || sameNakDiffRashi || sameNakSameRashiDiffPada);
  const nadiScore = sameNadi ? 0 : 8;

  let nadiReason = 'No Nadi Dosha.';
  let nadiReasonHi = 'नाड़ी दोष नहीं है।';
  if (sameNadi) {
    if (sameRashiDiffNak) {
      nadiReason = `Cancelled (Muhurta Chintamani): Same Moon Rashi (${RASHIS[bMoon.rashiIndex].en}) with different Nakshatras (${bNak.en} vs ${gNak.en}).`;
      nadiReasonHi = `नाड़ी दोष भंग (मुहूर्त चिंतामणि): समान चंद्र राशि (${bRashiHi}) किंतु भिन्न नक्षत्र (${bNak.hi} बनाम ${gNak.hi})।`;
    } else if (sameNakDiffRashi) {
      nadiReason = `Cancelled (Muhurta Chintamani): Same Nakshatra (${bNak.en}) in different Rashis (${RASHIS[bMoon.rashiIndex].en} vs ${RASHIS[gMoon.rashiIndex].en}).`;
      nadiReasonHi = `नाड़ी दोष भंग (मुहूर्त चिंतामणि): समान नक्षत्र (${bNak.hi}) किंतु भिन्न राशियाँ (${bRashiHi} बनाम ${gRashiHi})।`;
    } else if (sameNakSameRashiDiffPada) {
      nadiReason = `Cancelled (Muhurta Chintamani Pada exception): Same ${bNak.en} / ${RASHIS[bMoon.rashiIndex].en} but distinct Padas (Pada ${bMoon.pada} vs Pada ${gMoon.pada}).`;
      nadiReasonHi = `नाड़ी दोष भंग (चरण भेद परिहार): समान ${bNak.hi} / ${bRashiHi} किंतु भिन्न चरण (चरण ${bMoon.pada} बनाम चरण ${gMoon.pada})।`;
    } else {
      nadiReason = `Active ${bNak.nadi} Nadi Dosha (${bNak.en} P${bMoon.pada} & ${gNak.en} P${gMoon.pada}) without Muhurta Chintamani cancellation.`;
      nadiReasonHi = `सक्रिय ${NADI_HI[bNak.nadi]} नाड़ी दोष (${bNak.hi} चरण ${bMoon.pada} एवं ${gNak.hi} चरण ${gMoon.pada}) — कोई परिहार लागू नहीं।`;
    }
  }

  kootas.push({
    name: 'Nadi',
    hindiName: 'नाड़ी',
    maxPoints: 8,
    obtained: nadiScore,
    boyValue: `${bNak.nadi} (${bNak.en} P${bMoon.pada})`,
    boyValueHi: `${NADI_HI[bNak.nadi]} (${bNak.hi} च.${bMoon.pada})`,
    girlValue: `${gNak.nadi} (${gNak.en} P${gMoon.pada})`,
    girlValueHi: `${NADI_HI[gNak.nadi]} (${gNak.hi} च.${gMoon.pada})`,
    status: !sameNadi ? 'Excellent' : nadiCancelled ? 'Cancelled' : 'Dosha',
    note: !sameNadi
      ? 'Distinct Nadi constitutions support vitality and healthy progeny.'
      : nadiReason,
    noteHi: !sameNadi
      ? 'भिन्न नाड़ी प्रकृति उत्तम स्वास्थ्य, ऊर्जा और स्वस्थ संतति का समर्थन करती है।'
      : nadiReasonHi,
  });

  const totalScore = Number(kootas.reduce((acc, k) => acc + k.obtained, 0).toFixed(1));
  const percentage = Number(((totalScore / 36) * 100).toFixed(1));

  // Mangal Dosha & Paap Samya Balancing (Strict Lagna-only, active North/South house convention)
  const school = boy.settings.mangalDoshaSchool ?? 'north';
  const manglikHouses = school === 'south' ? [1, 2, 4, 7, 8, 12] : [1, 4, 7, 8, 12];
  const schoolLabel = school === 'south' ? 'South Indian (1,2,4,7,8,12)' : 'North Indian (1,4,7,8,12)';
  const schoolLabelHi = school === 'south' ? 'दक्षिण भारतीय (1,2,4,7,8,12)' : 'उत्तर भारतीय (1,4,7,8,12)';

  const boyMangalItem = boy.yogas.find((y) => y.id === 'DOSHA-MANGAL-13')!;
  const girlMangalItem = girl.yogas.find((y) => y.id === 'DOSHA-MANGAL-13')!;
  const boyCancelled = Boolean(boyMangalItem.present && boyMangalItem.cancelled);
  const girlCancelled = Boolean(girlMangalItem.present && girlMangalItem.cancelled);
  const boyManglik = boyMangalItem.present && !boyCancelled;
  const girlManglik = girlMangalItem.present && !girlCancelled;

  let paapSamyaBalanced = false;
  let balancingSummary = '';
  let balancingSummaryHi = '';
  if (boyManglik !== girlManglik) {
    const counterPartner = boyManglik ? girl : boy;
    const balancingMalefics = counterPartner.vedicPlanets.filter(
      (p) =>
        (p.id === 'Saturn' || p.id === 'Rahu' || p.id === 'Ketu' || p.id === 'Sun') &&
        manglikHouses.includes(p.houseWholeSign),
    );
    if (balancingMalefics.length > 0) {
      paapSamyaBalanced = true;
      balancingSummary = balancingMalefics.map((p) => `${p.id} (H${p.houseWholeSign})`).join(', ');
      balancingSummaryHi = balancingMalefics.map((p) => `${PLANET_META[p.id].hi} (भाव ${p.houseWholeSign})`).join(', ');
    }
  }

  const mutualMangalCancel =
    (!boyManglik && !girlManglik) || (boyManglik && girlManglik) || paapSamyaBalanced;

  let cancellationReason = `Neither partner carries active uncanceled Mangal Dosha (${schoolLabel} Lagna rules).`;
  let cancellationReasonHi = `दोनों में से किसी की कुंडली में सक्रिय मंगल दोष नहीं है (${schoolLabelHi} लग्न नियम)।`;
  if (!boyManglik && !girlManglik && (boyCancelled || girlCancelled)) {
    const notes: string[] = [];
    const notesHi: string[] = [];
    if (boyCancelled) {
      notes.push(`${boy.input.name} cancelled via natal Bhanga`);
      notesHi.push(`${boy.input.name} का दोष जन्म भंग से शांत`);
    }
    if (girlCancelled) {
      notes.push(`${girl.input.name} cancelled via natal Bhanga`);
      notesHi.push(`${girl.input.name} का दोष जन्म भंग से शांत`);
    }
    cancellationReason = `No active Mangal mismatch (${notes.join('; ')}).`;
    cancellationReasonHi = `कोई सक्रिय मंगल असंतुलन नहीं (${notesHi.join('; ')})।`;
  } else if (boyManglik && girlManglik) {
    cancellationReason = `Both partners carry active Mangal Dosha (${schoolLabel}) — mutual Kuja Dosha neutralizes marital imbalance.`;
    cancellationReasonHi = `दोनों साथी सक्रिय मांगलिक हैं (${schoolLabelHi}) — परस्पर कुज दोष से वैवाहिक संतुलन स्थापित होता है।`;
  } else if (paapSamyaBalanced) {
    const activeName = boyManglik ? boy.input.name : girl.input.name;
    const counterName = boyManglik ? girl.input.name : boy.input.name;
    cancellationReason = `Paap Samya balanced: ${counterName} has ${balancingSummary} in Lagna Manglik house(s), neutralizing ${activeName}'s Mangal Dosha.`;
    cancellationReasonHi = `पापसाम्य संतुलित: ${counterName} के लग्न मांगलिक भाव में ${balancingSummaryHi} होने से ${activeName} का मंगल दोष शांत होता है।`;
  } else if (boyManglik !== girlManglik) {
    const activeName = boyManglik ? boy.input.name : girl.input.name;
    const counterName = boyManglik ? girl.input.name : boy.input.name;
    cancellationReason = `Unbalanced Mangal Dosha: ${activeName} is active Manglik (${schoolLabel}) and ${counterName} has no balancing malefic (Saturn/Rahu/Ketu/Sun) in Lagna houses ${manglikHouses.join(', ')}.`;
    cancellationReasonHi = `असंतुलित मंगल दोष: ${activeName} सक्रिय मांगलिक हैं (${schoolLabelHi}) और ${counterName} के लग्न भाव ${manglikHouses.join(', ')} में कोई संतुलनकारी पापग्रह (शनि/राहु/केतु/सूर्य) नहीं है।`;
  }

  let verdict: MatchResult['verdict'] = 'Compatible';
  if (
    totalScore >= 25 &&
    (!sameNadi || nadiCancelled) &&
    (!bhakootRawDosha || bhakootCancelled) &&
    mutualMangalCancel
  ) {
    verdict = 'Highly Compatible';
  } else if (totalScore >= 18 && (!sameNadi || nadiCancelled) && mutualMangalCancel) {
    verdict = 'Compatible';
  } else if (totalScore >= 18) {
    verdict = 'Moderate — Review Doshas';
  } else {
    verdict = 'Not Recommended';
  }

  const activeMangalPartner = boyManglik ? boy.input.name : girl.input.name;

  return {
    boyName: boy.input.name,
    girlName: girl.input.name,
    kootas,
    totalScore,
    maxScore: 36,
    percentage,
    verdict,
    nadiDosha: {
      present: sameNadi,
      cancelled: nadiCancelled,
      reason: nadiReason,
      reasonHi: nadiReasonHi,
      remedy: sameNadi && !nadiCancelled ? getMatchNadiRemedy(bNak.nadi) : undefined,
    },
    bhakootDosha: {
      present: bhakootRawDosha,
      cancelled: bhakootCancelled,
      reason: bhakootCancelReason,
      reasonHi: bhakootCancelReasonHi,
      remedy: bhakootRawDosha && !bhakootCancelled ? getMatchBhakootRemedy(`${rashiRel}/${partnerRel}`, bLord, gLord) : undefined,
    },
    mangalDosha: {
      school,
      boyManglik,
      girlManglik,
      boyCancelled,
      girlCancelled,
      paapSamyaBalanced,
      boyDetail: boyMangalItem.conditionsMet,
      girlDetail: girlMangalItem.conditionsMet,
      cancelled: mutualMangalCancel,
      cancellationReason,
      cancellationReasonHi,
      remedy: !mutualMangalCancel ? getMatchMangalRemedy(activeMangalPartner) : undefined,
    },
    summary: `Ashtakoota Milan scores ${totalScore} / 36 (${percentage}%). Verdict: ${verdict}. ${cancellationReason}`,
    summaryHi: `अष्टकूट गुण मिलान: ${totalScore} / 36 (${percentage}%)। निष्कर्ष: ${VERDICT_HI[verdict]}। ${cancellationReasonHi}`,
  };
}
