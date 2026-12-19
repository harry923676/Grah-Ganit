import * as Astronomy from 'astronomy-engine';
import {
  computeAstronomicalContext,
  computeAyanamsa,
  computeBodyApparentEcliptic,
  computeHouseCusps,
  findAngularCrossing,
  formatUtcToLocalDateIso,
  formatUtcToLocalShortDate,
  formatUtcToLocalTime,
  norm360,
} from './astronomy.ts';
import { KARANA_MOVABLE, NAKSHATRAS, NITYA_YOGA_NAMES, RASHIS, TITHI_NAMES, VARA_LIST, VEDIC_PLANETS } from './constants.ts';
import { computeAllPlanets } from './vedic.ts';
import type { AyanamsaId, BirthInput, CalculationSettings, PanchangData, VedicPlanetId } from './types.ts';

// Rahu Kaal, Yamaganda, Gulika octant indices (1-based of 8 daytime segments, Sun=0..Sat=6)
const RAHU_KAAL_OCTANT = [8, 2, 7, 5, 6, 4, 3];
const YAMAGANDA_OCTANT = [5, 4, 3, 2, 1, 7, 6];
const GULIKA_OCTANT = [7, 6, 5, 4, 3, 2, 1];

function getKaranaNameByIndex(karanaNum: number): string {
  const k = ((karanaNum % 60) + 60) % 60;
  if (k === 0) return 'Kimstughna';
  if (k === 57) return 'Shakuni';
  if (k === 58) return 'Chatushpada';
  if (k === 59) return 'Naga';
  return KARANA_MOVABLE[(k - 1) % 7];
}

function formatCrossing(
  utcDate: Date | null,
  timezone: string,
  baseDateIso: string,
): { time: string | null; dateTime: string | null; isSameDay: boolean } {
  if (!utcDate) return { time: null, dateTime: null, isSameDay: false };
  const time = formatUtcToLocalTime(utcDate, timezone);
  const crossingDateIso = formatUtcToLocalDateIso(utcDate, timezone);
  const isSameDay = crossingDateIso === baseDateIso;
  const dateTime = isSameDay ? time : `${formatUtcToLocalShortDate(utcDate, timezone)}, ${time}`;
  return { time, dateTime, isSameDay };
}

export function computePanchang(
  dateIso: string,
  placeName: string,
  latitude: number,
  longitude: number,
  timezone: string,
  ayanamsa: AyanamsaId = 'lahiri',
  natalMoonRashiIndex?: number,
  referenceDate?: Date,
): PanchangData {
  const input: BirthInput = {
    name: 'Panchang Moment',
    gender: 'unspecified',
    birthDate: dateIso,
    birthTime: '06:00:00',
    placeName,
    latitude,
    longitude,
    timezone,
  };
  const settings: CalculationSettings = {
    ayanamsa,
    houseSystem: 'placidus',
    nodeMode: 'true',
    dashaYearDays: 365.25,
    chartStyle: 'north',
  };

  const { astro, time: initialTime, ramcDeg } = computeAstronomicalContext(input, settings);

  // Anchor solar/lunar timings, Vara & Muhurat octants to local sunrise (authentic Vedic rule)
  const sunriseDate = astro.sunriseUtc ? new Date(astro.sunriseUtc) : astro.utcDate;
  const sunsetDate = astro.sunsetUtc ? new Date(astro.sunsetUtc) : new Date(sunriseDate.getTime() + 12 * 3600000);

  // When a live referenceDate is provided for today's date, evaluate running limbs at that exact moment
  const evaluationMode: 'live' | 'sunrise' = referenceDate ? 'live' : 'sunrise';
  const evalDate = referenceDate ?? sunriseDate;
  const evalTime = Astronomy.MakeTime(evalDate);

  const ay = computeAyanamsa(evalTime, ayanamsa);
  const sunTrop = computeBodyApparentEcliptic('Sun', evalTime, 'true').lon;
  const moonTrop = computeBodyApparentEcliptic('Moon', evalTime, 'true').lon;
  const sunSid = norm360(sunTrop - ay);
  const moonSid = norm360(moonTrop - ay);

  // 1. Vara (Weekday at local date)
  const localDayNum = new Date(
    Date.UTC(Number(dateIso.slice(0, 4)), Number(dateIso.slice(5, 7)) - 1, Number(dateIso.slice(8, 10))),
  ).getUTCDay();
  const varaObj = VARA_LIST[localDayNum];

  // 2. Tithi (Moon - Sun) / 12°
  const tithiAngle = norm360(moonSid - sunSid);
  const tithiIdx = Math.floor(tithiAngle / 12) % 30;
  const nextTithiIdx = (tithiIdx + 1) % 30;
  const tithiElapsed = ((tithiAngle % 12) / 12) * 100;
  const nextTithiTarget = ((tithiIdx + 1) * 12) % 360;
  const tithiEndUtc = findAngularCrossing(evalDate, 36, nextTithiTarget, (t) => {
    const m = computeBodyApparentEcliptic('Moon', t, 'true').lon;
    const s = computeBodyApparentEcliptic('Sun', t, 'true').lon;
    return norm360(m - s);
  });
  const tithiCross = formatCrossing(tithiEndUtc, timezone, dateIso);

  // 3. Nakshatra (Moon sidereal / 13°20')
  const nakSpan = 360 / 27;
  const nakIdx = Math.floor(moonSid / nakSpan) % 27;
  const nextNakIdx = (nakIdx + 1) % 27;
  const nakPos = moonSid - nakIdx * nakSpan;
  const nakElapsed = (nakPos / nakSpan) * 100;
  const pada = Math.min(4, Math.floor(nakPos / (nakSpan / 4)) + 1);
  const nextNakTarget = norm360((nakIdx + 1) * nakSpan);
  const nakEndUtc = findAngularCrossing(evalDate, 36, nextNakTarget, (t) => {
    const m = computeBodyApparentEcliptic('Moon', t, 'true').lon;
    const a = computeAyanamsa(t, ayanamsa);
    return norm360(m - a);
  });
  const nakCross = formatCrossing(nakEndUtc, timezone, dateIso);

  // 4. Nitya Yoga (Sun + Moon sidereal) / 13°20'
  const yogaAngle = norm360(sunSid + moonSid);
  const yogaIdx = Math.floor(yogaAngle / nakSpan) % 27;
  const nextYogaIdx = (yogaIdx + 1) % 27;
  const yogaElapsed = ((yogaAngle % nakSpan) / nakSpan) * 100;
  const nextYogaTarget = norm360((yogaIdx + 1) * nakSpan);
  const yogaEndUtc = findAngularCrossing(evalDate, 36, nextYogaTarget, (t) => {
    const m = computeBodyApparentEcliptic('Moon', t, 'true').lon;
    const s = computeBodyApparentEcliptic('Sun', t, 'true').lon;
    const a = computeAyanamsa(t, ayanamsa);
    return norm360(m + s - 2 * a);
  });
  const yogaCross = formatCrossing(yogaEndUtc, timezone, dateIso);

  // 5. Karana (half-Tithi = 6°)
  const karanaNum = Math.floor(tithiAngle / 6) % 60; // 0..59
  const karanaName = getKaranaNameByIndex(karanaNum);
  const nextKaranaName = getKaranaNameByIndex(karanaNum + 1);
  const karanaElapsed = ((tithiAngle % 6) / 6) * 100;
  const nextKaranaTarget = ((karanaNum + 1) * 6) % 360;
  const karanaEndUtc = findAngularCrossing(evalDate, 24, nextKaranaTarget, (t) => {
    const m = computeBodyApparentEcliptic('Moon', t, 'true').lon;
    const s = computeBodyApparentEcliptic('Sun', t, 'true').lon;
    return norm360(m - s);
  });
  const karanaCross = formatCrossing(karanaEndUtc, timezone, dateIso);

  // 5b. Moon Rashi & Sun Rashi ingress transitions
  const moonRashiIdx = Math.floor(moonSid / 30) % 12;
  const nextMoonRashiIdx = (moonRashiIdx + 1) % 12;
  const moonRashiElapsed = ((moonSid % 30) / 30) * 100;
  const moonRashiEndUtc = findAngularCrossing(evalDate, 72, (nextMoonRashiIdx * 30) % 360, (t) => {
    const m = computeBodyApparentEcliptic('Moon', t, 'true').lon;
    const a = computeAyanamsa(t, ayanamsa);
    return norm360(m - a);
  });
  const moonRashiCross = formatCrossing(moonRashiEndUtc, timezone, dateIso);

  const sunRashiIdx = Math.floor(sunSid / 30) % 12;
  const nextSunRashiIdx = (sunRashiIdx + 1) % 12;
  const sunRashiElapsed = ((sunSid % 30) / 30) * 100;
  const sunRashiEndUtc = findAngularCrossing(
    evalDate,
    840, // up to 35 days ahead for Sankranti
    (nextSunRashiIdx * 30) % 360,
    (t) => {
      const s = computeBodyApparentEcliptic('Sun', t, 'true').lon;
      const a = computeAyanamsa(t, ayanamsa);
      return norm360(s - a);
    },
    12,
  );
  const sunRashiCross = formatCrossing(sunRashiEndUtc, timezone, dateIso);

  // 6. Octant timings (Rahu Kaal, Yamaganda, Gulika)
  const dayMs = Math.max(3600000, sunsetDate.getTime() - sunriseDate.getTime());
  const octMs = dayMs / 8;
  const fmtOctant = (oct1Based: number) => {
    const s = new Date(sunriseDate.getTime() + (oct1Based - 1) * octMs);
    const e = new Date(sunriseDate.getTime() + oct1Based * octMs);
    return {
      start: formatUtcToLocalTime(s, timezone) ?? '',
      end: formatUtcToLocalTime(e, timezone) ?? '',
    };
  };

  // Abhijit Muhurat (8th of 15 daytime Muhurtas, centered on solar noon)
  const muhurtaMs = dayMs / 15;
  const abhijitStart = new Date(sunriseDate.getTime() + 7 * muhurtaMs);
  const abhijitEnd = new Date(sunriseDate.getTime() + 8 * muhurtaMs);
  const brahmaStart = new Date(sunriseDate.getTime() - 96 * 60000);
  const brahmaEnd = new Date(sunriseDate.getTime() - 48 * 60000);

  // Live Transits at noon local
  const cusps = computeHouseCusps(
    astro.ascendantTropical,
    astro.mcTropical,
    ramcDeg,
    astro.obliquityTrueDeg,
    latitude,
    astro.ayanamsaDeg,
    'placidus',
  );
  const { planets } = computeAllPlanets(initialTime, astro, cusps, 'true');
  const transits = planets.filter((p) => VEDIC_PLANETS.includes(p.id as VedicPlanetId));

  // Sade Sati & Dhaiya (Panoti) relative to natal Moon
  let sadeSati: PanchangData['sadeSati'] = null;
  if (typeof natalMoonRashiIndex === 'number') {
    const satTransit = transits.find((p) => p.id === 'Saturn')!;
    const hFromMoon = ((satTransit.rashiIndex - natalMoonRashiIndex + 12) % 12) + 1;
    let phase: NonNullable<PanchangData['sadeSati']>['phase'] = 'None';
    let active = false;
    let description = `Transit Saturn occupies house ${hFromMoon} (${satTransit.rashiName}) from natal Moon (${RASHIS[natalMoonRashiIndex].en}). Neither Sade Sati nor Dhaiya is active.`;
    let descriptionHi = `गोचर शनि जन्म चंद्र (${RASHIS[natalMoonRashiIndex].hi}) से ${hFromMoon}वें भाव (${RASHIS[satTransit.rashiIndex].hi}) में स्थित हैं। वर्तमान में न साढ़ेसाती है न ढैय्या।`;

    if (hFromMoon === 12) {
      phase = 'Rising (1st)';
      active = true;
      description = 'Sade Sati Phase 1 (Rising): Saturn transits the 12th sign from natal Moon — emphasizes financial discipline, reflection, and long-term restructuring.';
      descriptionHi = 'साढ़ेसाती प्रथम चरण (उदय): शनि जन्म चंद्र से 12वें भाव में गोचर कर रहे हैं — यह वित्तीय अनुशासन, आत्मचिंतन और दीर्घकालिक पुनर्गठन का समय है।';
    } else if (hFromMoon === 1) {
      phase = 'Peak (2nd)';
      active = true;
      description = 'Sade Sati Phase 2 (Peak): Saturn transits directly over natal Moon — intensifies responsibility, maturity, and methodical career consolidation.';
      descriptionHi = 'साढ़ेसाती द्वितीय चरण (शिखर / जन्म शनि): शनि सीधे जन्म चंद्र के ऊपर गोचर कर रहे हैं — यह उत्तरदायित्व, परिपक्वता और कर्मक्षेत्र की सुदृढ़ता का चरण है।';
    } else if (hFromMoon === 2) {
      phase = 'Setting (3rd)';
      active = true;
      description = 'Sade Sati Phase 3 (Setting): Saturn transits the 2nd sign from natal Moon — focuses on family obligations, careful budgeting, and harvesting prior discipline.';
      descriptionHi = 'साढ़ेसाती तृतीय चरण (अस्त): शनि जन्म चंद्र से द्वितीय भाव में गोचर कर रहे हैं — यह पारिवारिक दायित्व, संतुलित व्यय और पूर्व परिश्रम के फल का समय है।';
    } else if (hFromMoon === 4) {
      phase = 'Small Panoti / Dhaiya (4th)';
      active = true;
      description = 'Kantaka Shani / 4th-House Dhaiya: Saturn transits the 4th sign from natal Moon — invites patience in domestic and property matters.';
      descriptionHi = 'कंटक शनि / चतुर्थ ढैय्या: शनि जन्म चंद्र से चतुर्थ भाव में गोचर कर रहे हैं — गृह व संपत्ति विषयों में धैर्य और संयम लाभदायक रहेगा।';
    } else if (hFromMoon === 8) {
      phase = 'Small Panoti / Dhaiya (8th)';
      active = true;
      description = 'Ashtama Shani / 8th-House Dhaiya: Saturn transits the 8th sign from natal Moon — rewards prudent risk management and steady perseverance.';
      descriptionHi = 'अष्टम शनि / अष्टम ढैय्या: शनि जन्म चंद्र से अष्टम भाव में गोचर कर रहे हैं — जोखिम प्रबंधन और धैर्यपूर्ण निरंतरता से सफलता मिलेगी।';
    }

    sadeSati = {
      active,
      phase,
      natalMoonRashi: RASHIS[natalMoonRashiIndex].en,
      transitSaturnRashi: satTransit.rashiName,
      houseFromMoon: hFromMoon,
      description,
      descriptionHi,
    };
  }

  return {
    dateIso,
    placeName,
    latitude,
    longitude,
    timezone,
    evaluationMode,
    evaluatedAtLocal: formatUtcToLocalTime(evalDate, timezone),
    vara: { index: varaObj.index, name: varaObj.name, hindiName: varaObj.hi, lord: varaObj.lord },
    tithi: {
      index: tithiIdx + 1,
      name: TITHI_NAMES[tithiIdx],
      nextName: TITHI_NAMES[nextTithiIdx],
      paksha: tithiIdx < 15 ? 'Shukla' : 'Krishna',
      percentElapsed: Number(tithiElapsed.toFixed(1)),
      endTimeLocal: tithiCross.time,
      endDateTimeLocal: tithiCross.dateTime,
      endIsSameDay: tithiCross.isSameDay,
    },
    nakshatra: {
      index: nakIdx + 1,
      name: NAKSHATRAS[nakIdx].en,
      nextName: NAKSHATRAS[nextNakIdx].en,
      pada,
      lord: NAKSHATRAS[nakIdx].lord,
      percentElapsed: Number(nakElapsed.toFixed(1)),
      endTimeLocal: nakCross.time,
      endDateTimeLocal: nakCross.dateTime,
      endIsSameDay: nakCross.isSameDay,
    },
    yoga: {
      index: yogaIdx + 1,
      name: NITYA_YOGA_NAMES[yogaIdx],
      nextName: NITYA_YOGA_NAMES[nextYogaIdx],
      percentElapsed: Number(yogaElapsed.toFixed(1)),
      endTimeLocal: yogaCross.time,
      endDateTimeLocal: yogaCross.dateTime,
      endIsSameDay: yogaCross.isSameDay,
    },
    karana: {
      index: karanaNum + 1,
      name: karanaName,
      nextName: nextKaranaName,
      percentElapsed: Number(karanaElapsed.toFixed(1)),
      endTimeLocal: karanaCross.time,
      endDateTimeLocal: karanaCross.dateTime,
      endIsSameDay: karanaCross.isSameDay,
    },
    moonRashi: RASHIS[moonRashiIdx].en,
    sunRashi: RASHIS[sunRashiIdx].en,
    moonRashiTransition: {
      current: RASHIS[moonRashiIdx].en,
      next: RASHIS[nextMoonRashiIdx].en,
      percentElapsed: Number(moonRashiElapsed.toFixed(1)),
      endTimeLocal: moonRashiCross.time,
      endDateTimeLocal: moonRashiCross.dateTime,
      isSameDay: moonRashiCross.isSameDay,
    },
    sunRashiTransition: {
      current: RASHIS[sunRashiIdx].en,
      next: RASHIS[nextSunRashiIdx].en,
      percentElapsed: Number(sunRashiElapsed.toFixed(1)),
      endTimeLocal: sunRashiCross.time,
      endDateTimeLocal: sunRashiCross.dateTime,
      isSameDay: sunRashiCross.isSameDay,
    },
    sunriseLocal: formatUtcToLocalTime(sunriseDate, timezone),
    sunsetLocal: formatUtcToLocalTime(sunsetDate, timezone),
    moonriseLocal: formatUtcToLocalTime(astro.moonriseUtc ? new Date(astro.moonriseUtc) : null, timezone),
    moonsetLocal: formatUtcToLocalTime(astro.moonsetUtc ? new Date(astro.moonsetUtc) : null, timezone),
    rahuKaal: fmtOctant(RAHU_KAAL_OCTANT[localDayNum]),
    yamaganda: fmtOctant(YAMAGANDA_OCTANT[localDayNum]),
    gulikaKaal: fmtOctant(GULIKA_OCTANT[localDayNum]),
    abhijitMuhurat: {
      start: formatUtcToLocalTime(abhijitStart, timezone) ?? '',
      end: formatUtcToLocalTime(abhijitEnd, timezone) ?? '',
    },
    brahmaMuhurat: {
      start: formatUtcToLocalTime(brahmaStart, timezone) ?? '',
      end: formatUtcToLocalTime(brahmaEnd, timezone) ?? '',
    },
    transits,
    sadeSati,
  };
}
