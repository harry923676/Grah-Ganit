import * as Astronomy from 'astronomy-engine';
import {
  computeAyanamsa,
  computeBodyApparentEcliptic,
  getDeviceLocalDateIso,
  norm360,
} from './astronomy.ts';
import { PLANET_META, RASHIS } from './constants.ts';
import { expandVimshottariChildren } from './dasha.ts';
import type {
  AstronomicalContext,
  BirthInput,
  CalculationSettings,
  DashaSummary,
  DivisionalChart,
  DivisionalCode,
  JaiminiData,
  KPData,
  MarriageTimingAnalysis,
  MarriageTimingWindow,
  PlanetPosition,
  ShadbalaEntry,
  VedicPlanetId,
  YogaDoshaItem,
} from './types.ts';

function shiftIsoYears(birthDate: string, addYears: number): string {
  const [yStr, mStr, dStr] = birthDate.split('-');
  const y = (Number(yStr) || 1990) + addYears;
  const m = Number(mStr) || 1;
  let d = Number(dStr) || 1;
  if (m === 2 && d === 29) {
    const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    if (!isLeap) d = 28;
  }
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getHouseDiff(fromSign: number, toSign: number): number {
  return ((toSign - fromSign + 12) % 12) + 1;
}

function jupiterAspects(jupSign: number, targetSign: number): boolean {
  const diff = getHouseDiff(jupSign, targetSign);
  return diff === 1 || diff === 5 || diff === 7 || diff === 9;
}

function saturnAspects(satSign: number, targetSign: number): boolean {
  const diff = getHouseDiff(satSign, targetSign);
  return diff === 1 || diff === 3 || diff === 7 || diff === 10;
}

function planetAspectsSign(id: VedicPlanetId, fromSign: number, targetSign: number): boolean {
  const diff = getHouseDiff(fromSign, targetSign);
  if (diff === 7) return true;
  if (id === 'Jupiter' || id === 'Rahu' || id === 'Ketu') return diff === 5 || diff === 9;
  if (id === 'Saturn') return diff === 3 || diff === 10;
  if (id === 'Mars') return diff === 4 || diff === 8;
  return false;
}

function pHi(id: VedicPlanetId): string {
  return PLANET_META[id].hi;
}

function rHi(idx: number): string {
  return RASHIS[idx].hi;
}

export function computeMarriageTimingAnalysis(params: {
  input: BirthInput;
  settings: CalculationSettings;
  astro: AstronomicalContext;
  vedicPlanets: PlanetPosition[];
  divisionals: Record<DivisionalCode, DivisionalChart>;
  shadbala: ShadbalaEntry[];
  dashas: DashaSummary;
  kp: KPData;
  jaimini: JaiminiData;
  yogas: YogaDoshaItem[];
  referenceDateIso?: string;
}): MarriageTimingAnalysis {
  const {
    input,
    settings,
    astro,
    vedicPlanets,
    divisionals,
    shadbala,
    dashas,
    kp,
    jaimini,
    yogas,
    referenceDateIso = getDeviceLocalDateIso(),
  } = params;

  const getP = (id: VedicPlanetId) => vedicPlanets.find((p) => p.id === id)!;
  const ascSign = Math.floor(astro.ascendantSidereal / 30) % 12;
  const s7 = (ascSign + 6) % 12;
  const s2 = (ascSign + 1) % 12;
  const s5 = (ascSign + 4) % 12;
  const s9 = (ascSign + 8) % 12;
  const s11 = (ascSign + 10) % 12;

  const seventhLord = RASHIS[s7].lord;
  const secondLord = RASHIS[s2].lord;
  const eleventhLord = RASHIS[s11].lord;
  const fifthLord = RASHIS[s5].lord;
  const ninthLord = RASHIS[s9].lord;
  const lagnaLord = RASHIS[ascSign].lord;

  const seventhLordPos = getP(seventhLord);
  const venus = getP('Venus');
  const jupiter = getP('Jupiter');
  const moon = getP('Moon');

  const d9AscSign = divisionals.D9.ascendantSign;
  const d9SeventhSign = (d9AscSign + 6) % 12;
  const d9SeventhLord = RASHIS[d9SeventhSign].lord;

  const darakaraka = jaimini.charaKarakas.find((c) => c.karaka === 'DK')?.planet ?? 'Venus';
  const upapadaSign = jaimini.upapadaLagna;
  const upapadaLord = RASHIS[upapadaSign].lord;

  const kp7Cusp = kp.cusps[6]; // house 7 cusp
  const kpTwoSevenElevenStrong = kp.planetSignificators
    .filter(
      (ps) =>
        ps.combinedHouses.includes(7) &&
        (ps.combinedHouses.includes(2) || ps.combinedHouses.includes(11)),
    )
    .map((ps) => ps.planet);

  // Assess overall marriage promise
  const l7Shad = shadbala.find((s) => s.planet === seventhLord);
  const venShad = shadbala.find((s) => s.planet === 'Venus');
  const mangalDosha = yogas.find((y) => y.id === 'DOSHA-MANGAL-13');
  const activeUnmitigatedMangal = Boolean(mangalDosha?.present && !mangalDosha?.cancelled);
  const h7Occupants = vedicPlanets.filter((p) => p.houseWholeSign === 7);

  let promisePoints = 50;
  if (['Exalted', 'Moolatrikona', 'Own Sign', 'Great Friend', 'Friend'].includes(seventhLordPos.dignity)) {
    promisePoints += 15;
  }
  if ((l7Shad?.ratio ?? 1) >= 1) promisePoints += 10;
  if (['Exalted', 'Moolatrikona', 'Own Sign', 'Friend'].includes(venus.dignity)) promisePoints += 10;
  if ((venShad?.ratio ?? 1) >= 1) promisePoints += 8;
  if ([1, 2, 4, 5, 7, 9, 10, 11].includes(seventhLordPos.houseWholeSign)) promisePoints += 8;
  if ([6, 8, 12].includes(seventhLordPos.houseWholeSign)) promisePoints -= 14;
  if (seventhLordPos.isCombust || seventhLordPos.dignity === 'Debilitated') promisePoints -= 10;
  if (kpTwoSevenElevenStrong.includes(kp7Cusp.subLord)) promisePoints += 12;
  if (activeUnmitigatedMangal) promisePoints -= 6;
  if (h7Occupants.some((p) => p.id === 'Saturn' || p.id === 'Rahu' || p.id === 'Ketu')) promisePoints -= 6;

  const promiseLevel: MarriageTimingAnalysis['promiseLevel'] =
    promisePoints >= 72 ? 'Strong' : promisePoints >= 52 ? 'Moderate' : 'Delayed / Conditional';

  const promiseSummaryEn =
    promiseLevel === 'Strong'
      ? `7th lord ${seventhLord} (in H${seventhLordPos.houseWholeSign}, ${seventhLordPos.dignity}), Kalatrakaraka Venus (in H${venus.houseWholeSign}), D9 Lagna ${RASHIS[d9AscSign].en}, and KP 7th Cusp Sub Lord ${kp7Cusp.subLord} indicate supportive marital fruition during favorable Dasha and Jupiter–Saturn transits.`
      : promiseLevel === 'Moderate'
        ? `7th lord ${seventhLord} in H${seventhLordPos.houseWholeSign} and Venus in H${venus.houseWholeSign} promise steady marriage prospects; matching Dasha–Antardasha periods amplified by Jupiter & Saturn double transits provide the clearest openings.`
        : `Indicators around H7 (${seventhLord} in H${seventhLordPos.houseWholeSign}) or Venus suggest deliberate maturity, thoughtful timing, or waiting for dual Jupiter–Saturn transit activation across ages 18–50.`;

  const promiseSummaryHi =
    promiseLevel === 'Strong'
      ? `सप्तमेश ${pHi(seventhLord)} (भाव ${seventhLordPos.houseWholeSign}, ${seventhLordPos.dignity}), विवाह कारक शुक्र (भाव ${venus.houseWholeSign}), नवांश लग्न ${rHi(d9AscSign)} तथा केपी सप्तम भाव उपस्वामी ${pHi(kp7Cusp.subLord)} शुभ दशा व गुरु–शनि गोचर में प्रबल विवाह योग बनाते हैं।`
      : promiseLevel === 'Moderate'
        ? `सप्तमेश ${pHi(seventhLord)} (भाव ${seventhLordPos.houseWholeSign}) एवं शुक्र (भाव ${venus.houseWholeSign}) संतुलित विवाह योग दर्शाते हैं; अनुकूल दशा–अंतर्दशा व द्वि-गोचर वर्ष सर्वाधिक सहायक हैं।`
        : `सप्तम भाव/सप्तमेश (${pHi(seventhLord)} भाव ${seventhLordPos.houseWholeSign}) अथवा शुक्र की स्थिति परिपक्वता व धैर्यपूर्वक उचित दशा एवं गुरु–शनि द्वि-गोचर की प्रतीक्षा का संकेत देती है।`;

  // Per-planet natal marriage affinity evaluator
  const evalPlanetAffinity = (pId: VedicPlanetId) => {
    const pos = getP(pId);
    const kpSig = kp.planetSignificators.find((ps) => ps.planet === pId);
    let score = 12;
    const reasonsEn: string[] = [];
    const reasonsHi: string[] = [];

    if (pId === seventhLord) {
      score += 26;
      reasonsEn.push(`Natal 7th lord (${RASHIS[s7].en})`);
      reasonsHi.push(`जन्म सप्तमेश (${rHi(s7)})`);
    }
    if (pos.houseWholeSign === 7) {
      score += 22;
      reasonsEn.push('Occupies 7th house of marriage');
      reasonsHi.push('सप्तम विवाह भाव में स्थित');
    } else if (planetAspectsSign(pId, pos.rashiIndex, s7)) {
      score += 10;
      reasonsEn.push('Aspects natal 7th house');
      reasonsHi.push('सप्तम भाव पर पूर्ण दृष्टि');
    }
    if (pId === 'Venus') {
      score += 20;
      reasonsEn.push('Natural Kalatrakaraka (marriage significator)');
      reasonsHi.push('नैसर्गिक कलत्रकारक शुक्र');
    } else if (pId === 'Jupiter') {
      score += 14;
      reasonsEn.push('Natural benefic & auspicious partnership Karaka');
      reasonsHi.push('नैसर्गिक शुभ ग्रह एवं मांगल्य कारक गुरु');
    } else if (pId === 'Rahu') {
      if ([1, 2, 5, 7, 11].includes(pos.houseWholeSign) || pos.rashiIndex === seventhLordPos.rashiIndex || pos.rashiIndex === venus.rashiIndex) {
        score += 13;
        reasonsEn.push('Nodal link to 7th/Venus triggers sudden alliance');
        reasonsHi.push('सप्तम/शुक्र से राहु संबंध त्वरित विवाह योग बनाता है');
      }
    }
    if (pId === d9SeventhLord) {
      score += 14;
      reasonsEn.push(`Navamsha (D9) 7th lord`);
      reasonsHi.push(`नवांश (D9) सप्तमेश`);
    }
    if (pId === darakaraka) {
      score += 15;
      reasonsEn.push('Jaimini Darakaraka (spouse significator)');
      reasonsHi.push('जैमिनी दारकारक (जीवनसाथी कारक)');
    }
    if (pId === upapadaLord) {
      score += 11;
      reasonsEn.push(`Lord of Upapada Lagna (${RASHIS[upapadaSign].en})`);
      reasonsHi.push(`उपपद लग्न (${rHi(upapadaSign)}) के स्वामी`);
    }
    if (pId === secondLord || pId === eleventhLord) {
      score += 12;
      reasonsEn.push(`Lord of ${pId === secondLord ? '2nd (family)' : '11th (fulfillment)'}`);
      reasonsHi.push(`${pId === secondLord ? 'द्वितीय (कुटुंब)' : 'एकादश (लाभ/सिद्धि)'} भावेश`);
    } else if (pId === fifthLord || pId === ninthLord || pId === lagnaLord) {
      score += 6;
    }
    if ([1, 2, 5, 9, 11].includes(pos.houseWholeSign)) {
      score += 6;
    }
    if (pId === kp7Cusp.subLord) {
      score += 16;
      reasonsEn.push('KP 7th Cusp Sub Lord');
      reasonsHi.push('केपी सप्तम भाव उपस्वामी');
    } else if (pId === kp7Cusp.starLord) {
      score += 9;
      reasonsEn.push('KP 7th Cusp Star Lord');
      reasonsHi.push('केपी सप्तम नक्षत्र स्वामी');
    }
    if (kpSig) {
      const has7 = kpSig.combinedHouses.includes(7);
      const has2or11 = kpSig.combinedHouses.includes(2) || kpSig.combinedHouses.includes(11);
      if (has7 && has2or11) {
        score += 14;
        reasonsEn.push(`KP houses [${kpSig.nadiCoords}] link 2/7/11`);
        reasonsHi.push(`केपी कार्येश भाव [${kpSig.nadiCoords}] (2/7/11 योग)`);
      } else if (has7 || has2or11) {
        score += 6;
      }
    }
    if (['Exalted', 'Moolatrikona', 'Own Sign'].includes(pos.dignity)) score += 5;
    if ([6, 8, 12].includes(pos.houseWholeSign) && pId !== seventhLord && pId !== 'Venus') score -= 4;

    return {
      score: Math.min(95, Math.max(8, score)),
      reasonsEn: reasonsEn.slice(0, 3),
      reasonsHi: reasonsHi.slice(0, 3),
    };
  };

  // Scan all Vimshottari Mahadasha x Antardasha combinations inside Age 18..50
  const horizonStartDate = shiftIsoYears(input.birthDate, 18);
  const horizonEndDate = shiftIsoYears(input.birthDate, 50);

  const candidates: Array<MarriageTimingWindow & { yearScores: Map<number, number> }> = [];

  for (const md of dashas.vimshottariMahadashas) {
    if (md.endDate <= horizonStartDate || md.startDate >= horizonEndDate) continue;
    const ads = expandVimshottariChildren(md, referenceDateIso);
    const mdLord = md.lord as VedicPlanetId;
    const mdAff = evalPlanetAffinity(mdLord);

    for (const ad of ads) {
      const effStart = ad.startDate > horizonStartDate ? ad.startDate : horizonStartDate;
      const effEnd = ad.endDate < horizonEndDate ? ad.endDate : horizonEndDate;
      if (effEnd <= effStart) continue;

      const durDays = (Date.parse(effEnd) - Date.parse(effStart)) / 86400000;
      if (durDays < 45) continue;

      const adLord = ad.lord as VedicPlanetId;
      const adAff = evalPlanetAffinity(adLord);

      // Mutual house relation between MD & AD in D1
      const mdPos = getP(mdLord);
      const adPos = getP(adLord);
      const mdAdDist = getHouseDiff(mdPos.rashiIndex, adPos.rashiIndex);
      const harmonicRel = [1, 3, 4, 5, 7, 9, 10, 11].includes(mdAdDist);
      const relBonus = harmonicRel ? 6 : mdAdDist === 6 || mdAdDist === 8 || mdAdDist === 12 ? -5 : 0;

      const baseDashaScore = mdAff.score * 0.36 + adAff.score * 0.64 + relBonus;

      // Sample Gochara (Jupiter & Saturn sidereal transits) every ~150 days inside [effStart, effEnd]
      const startMs = Date.parse(`${effStart}T12:00:00Z`);
      const endMs = Date.parse(`${effEnd}T12:00:00Z`);
      const stepDays = Math.max(90, Math.min(165, durDays / 3));
      const sampleMs: number[] = [];
      for (let t = startMs + 15 * 86400000; t <= endMs - 5 * 86400000; t += stepDays * 86400000) {
        sampleMs.push(t);
        if (sampleMs.length >= 10) break;
      }
      if (sampleMs.length === 0) {
        sampleMs.push((startMs + endMs) / 2);
      }

      let bestTransitScore = 0;
      let doubleTransitAchieved = false;
      let bestJupSign = jupiter.rashiIndex;
      let bestSatSign = getP('Saturn').rashiIndex;
      let bestJupTargetsEn: string[] = [];
      let bestSatTargetsEn: string[] = [];
      const yearScores = new Map<number, number>();

      for (const tMs of sampleMs) {
        const dt = new Date(tMs);
        const yr = dt.getUTCFullYear();
        const astroT = Astronomy.MakeTime(dt);
        const ay = computeAyanamsa(astroT, settings.ayanamsa);
        const jupLon = norm360(computeBodyApparentEcliptic('Jupiter', astroT, settings.nodeMode).lon - ay);
        const satLon = norm360(computeBodyApparentEcliptic('Saturn', astroT, settings.nodeMode).lon - ay);
        const jSign = Math.floor(jupLon / 30) % 12;
        const sSign = Math.floor(satLon / 30) % 12;

        let tScore = 0;
        const jTargets: string[] = [];
        const sTargets: string[] = [];

        if (jupiterAspects(jSign, s7)) {
          tScore += 14;
          jTargets.push('7th house');
        }
        if (jupiterAspects(jSign, ascSign)) {
          tScore += 10;
          jTargets.push('Lagna');
        }
        if (jupiterAspects(jSign, seventhLordPos.rashiIndex)) {
          tScore += 11;
          jTargets.push(`7th lord ${seventhLord}`);
        }
        if (jupiterAspects(jSign, venus.rashiIndex)) {
          tScore += 8;
          jTargets.push('natal Venus');
        }
        if (jupiterAspects(jSign, s11)) {
          tScore += 6;
          jTargets.push('11th house');
        }
        const jFromMoon = getHouseDiff(moon.rashiIndex, jSign);
        if ([2, 5, 7, 9, 11].includes(jFromMoon)) {
          tScore += 6;
        }

        if (saturnAspects(sSign, s7)) {
          tScore += 8;
          sTargets.push('7th house');
        }
        if (saturnAspects(sSign, ascSign)) {
          tScore += 6;
          sTargets.push('Lagna');
        }
        if (saturnAspects(sSign, seventhLordPos.rashiIndex)) {
          tScore += 7;
          sTargets.push(`7th lord ${seventhLord}`);
        }
        if (saturnAspects(sSign, s11)) {
          tScore += 4;
          sTargets.push('11th house');
        }

        const dtCore =
          (jupiterAspects(jSign, s7) && saturnAspects(sSign, s7)) ||
          (jupiterAspects(jSign, ascSign) && saturnAspects(sSign, ascSign)) ||
          (jupiterAspects(jSign, seventhLordPos.rashiIndex) && saturnAspects(sSign, seventhLordPos.rashiIndex));

        if (dtCore) {
          tScore += 12;
          doubleTransitAchieved = true;
        }

        const combinedInstant = Math.min(98, Math.round(baseDashaScore * 0.72 + tScore * 0.85));
        yearScores.set(yr, Math.max(yearScores.get(yr) ?? 0, combinedInstant));

        if (tScore > bestTransitScore) {
          bestTransitScore = tScore;
          bestJupSign = jSign;
          bestSatSign = sSign;
          bestJupTargetsEn = Array.from(new Set(jTargets)).slice(0, 3);
          bestSatTargetsEn = Array.from(new Set(sTargets)).slice(0, 3);
        }
      }

      const rawScore = baseDashaScore * 0.72 + bestTransitScore * 0.82;
      const finalScore = Math.min(98, Math.max(32, Math.round(rawScore)));

      const birthYear = Number(input.birthDate.slice(0, 4)) || 1990;
      const startAge = Math.max(18, Math.floor(Number(effStart.slice(0, 4)) - birthYear));
      const endAge = Math.min(50, Math.max(startAge, Math.round(Number(effEnd.slice(0, 4)) - birthYear)));
      const ageRangeLabel = startAge === endAge ? `Age ${startAge}` : `Age ${startAge}–${endAge}`;

      const peakYears = Array.from(yearScores.entries())
        .sort((a, b) => b[1] - a[1] || a[0] - b[0])
        .slice(0, 3)
        .map(([yr]) => yr)
        .sort((a, b) => a - b);

      const mergedFactorsEn = Array.from(
        new Set([
          ...adAff.reasonsEn.map((r) => `${adLord}: ${r}`),
          ...mdAff.reasonsEn.map((r) => `${mdLord} MD: ${r}`),
        ]),
      ).slice(0, 4);

      const mergedFactorsHi = Array.from(
        new Set([
          ...adAff.reasonsHi.map((r) => `${pHi(adLord)}: ${r}`),
          ...mdAff.reasonsHi.map((r) => `${pHi(mdLord)} महादशा: ${r}`),
        ]),
      ).slice(0, 4);

      if (mergedFactorsEn.length === 0) {
        mergedFactorsEn.push(`${mdLord}–${adLord} harmonic activation across marriage axis`);
        mergedFactorsHi.push(`${pHi(mdLord)}–${pHi(adLord)} दशा का विवाह अक्ष से संबंध`);
      }

      const jTargetsHi = bestJupTargetsEn.map((lbl) =>
        lbl === '7th house'
          ? 'सप्तम भाव'
          : lbl === 'Lagna'
            ? 'लग्न'
            : lbl === 'natal Venus'
              ? 'जन्म शुक्र'
              : lbl === '11th house'
                ? 'एकादश भाव'
                : `सप्तमेश ${pHi(seventhLord)}`,
      );
      const sTargetsHi = bestSatTargetsEn.map((lbl) =>
        lbl === '7th house'
          ? 'सप्तम भाव'
          : lbl === 'Lagna'
            ? 'लग्न'
            : lbl === '11th house'
              ? 'एकादश भाव'
              : `सप्तमेश ${pHi(seventhLord)}`,
      );

      const transitSummaryEn = doubleTransitAchieved
        ? `Double Transit aligned: Jupiter in ${RASHIS[bestJupSign].en} aspects ${bestJupTargetsEn.join(', ') || 'key signs'} while Saturn in ${RASHIS[bestSatSign].en} reinforces ${bestSatTargetsEn.join(', ') || 'marriage axis'}.`
        : bestJupTargetsEn.length > 0
          ? `Jupiter Gochara through ${RASHIS[bestJupSign].en} activates ${bestJupTargetsEn.join(', ')}; Saturn in ${RASHIS[bestSatSign].en} supports gradual commitment.`
          : `Moderate transit backdrop (Jupiter in ${RASHIS[bestJupSign].en}, Saturn in ${RASHIS[bestSatSign].en}) — Dasha significators carry primary weight.`;

      const transitSummaryHi = doubleTransitAchieved
        ? `द्वि-गोचर संयोग: ${rHi(bestJupSign)} में गोचर बृहस्पति (${jTargetsHi.join(', ') || 'प्रमुख स्थान'}) व ${rHi(bestSatSign)} में शनि (${sTargetsHi.join(', ') || 'विवाह अक्ष'}) दोनों एक साथ सक्रिय हैं।`
        : jTargetsHi.length > 0
          ? `${rHi(bestJupSign)} में गुरु गोचर ${jTargetsHi.join(', ')} को सक्रिय करता है; ${rHi(bestSatSign)} में शनि स्थायी संबंध में सहायक हैं।`
          : `मध्यम गोचर स्थिति (गुरु ${rHi(bestJupSign)}, शनि ${rHi(bestSatSign)}) — मुख्य बल दशा–अंतर्दशा से प्राप्त होता है।`;

      const status: MarriageTimingWindow['status'] =
        referenceDateIso >= effStart && referenceDateIso <= effEnd
          ? 'Active'
          : referenceDateIso < effStart
            ? 'Upcoming'
            : 'Past';

      const strength: MarriageTimingWindow['strength'] =
        finalScore >= 76 ? 'Prime' : finalScore >= 64 ? 'Strong' : 'Supportive';

      const dashaRationaleEn = `${mdLord} Mahadasha / ${adLord} Antardasha scores ${finalScore}/100 combining natal 7th/Venus/D9/KP links with Gochara activation${doubleTransitAchieved ? ' (Double Transit peak)' : ''}.`;
      const dashaRationaleHi = `${pHi(mdLord)} महादशा / ${pHi(adLord)} अंतर्दशा को जन्म सप्तम/शुक्र/D9/केपी तथा गोचर संयोग से ${finalScore}/100 अंक प्राप्त हुए${doubleTransitAchieved ? ' (द्वि-गोचर शिखर)' : ''}।`;

      candidates.push({
        id: `MAR-${mdLord}-${adLord}-${effStart}`,
        mahadasha: mdLord,
        antardasha: adLord,
        startDate: effStart,
        endDate: effEnd,
        ageRangeLabel,
        peakYears,
        score: finalScore,
        strength,
        status,
        natalFactorsEn: mergedFactorsEn,
        natalFactorsHi: mergedFactorsHi,
        transitSummaryEn,
        transitSummaryHi,
        dashaRationaleEn,
        dashaRationaleHi,
        yearScores,
      });
    }
  }

  // Pick top 9 ranked windows by score, then sort chronologically across age 18–50
  const rankedTop = [...candidates]
    .sort((a, b) => b.score - a.score || a.startDate.localeCompare(b.startDate))
    .slice(0, 9);

  // Rank distinct calendar years across all windows
  const globalYearMax = new Map<number, number>();
  for (const w of rankedTop) {
    for (const [yr, sc] of w.yearScores.entries()) {
      globalYearMax.set(yr, Math.max(globalYearMax.get(yr) ?? 0, sc));
    }
  }
  const topYears = Array.from(globalYearMax.entries())
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 6)
    .map(([yr]) => yr)
    .sort((a, b) => a - b);

  const chronologicalWindows: MarriageTimingWindow[] = rankedTop
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map(({ yearScores: _ys, ...rest }) => rest);

  return {
    promiseLevel,
    promiseSummaryEn,
    promiseSummaryHi,
    keySignificators: {
      seventhLord,
      kalatraKaraka: 'Venus',
      d9AscendantSign: RASHIS[d9AscSign].en,
      d9SeventhLord,
      darakaraka,
      upapadaSign: RASHIS[upapadaSign].en,
      kpSeventhCuspSubLord: kp7Cusp.subLord,
      kpTwoSevenElevenStrong,
    },
    horizonStartDate,
    horizonEndDate,
    topYears,
    windows: chronologicalWindows,
  };
}
