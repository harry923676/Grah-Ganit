import { computeAstronomicalContext, computeHouseCusps } from './astronomy.ts';
import { VEDIC_PLANETS } from './constants.ts';
import { computeAllDashas } from './dasha.ts';
import { computeJaimini } from './jaimini.ts';
import { computeKPData } from './kp.ts';
import { computeLalKitab } from './lalkitab.ts';
import { computeMarriageTimingAnalysis } from './marriageTiming.ts';
import { runDeterministicPredictions } from './predictions.ts';
import {
  computeAllDivisionals,
  computeAllPlanets,
  computeAshtakavarga,
  computeBhavabala,
  computeBTRHelper,
  computePlanetaryAspects,
  computeShadbala,
  computeYogasAndDoshas,
} from './vedic.ts';
import type { BirthInput, CalculationSettings, KundaliBundle, VedicPlanetId } from './types.ts';

export const DEFAULT_BIRTH_INPUT: BirthInput = {
  name: 'Reference Native (New Delhi)',
  gender: 'unspecified',
  birthDate: '1992-08-15',
  birthTime: '10:30:00',
  placeName: 'New Delhi, India',
  latitude: 28.6139,
  longitude: 77.2090,
  timezone: 'Asia/Kolkata',
  utcOffsetMinutes: null,
  notes: 'Default sample Kundali for immediate exploration',
  tags: 'Sample',
};

export const DEFAULT_SETTINGS: CalculationSettings = {
  ayanamsa: 'lahiri',
  houseSystem: 'placidus',
  nodeMode: 'true',
  dashaYearDays: 365.25,
  chartStyle: 'north',
  mangalDoshaSchool: 'north',
};

/**
 * Centralized calculation orchestrator for all GrahaGanita astrology modules.
 * Guarantees identical internal precision and consistent settings across every view.
 */
export function computeKundali(
  input: BirthInput,
  settings: CalculationSettings,
  referenceYear = new Date().getFullYear(),
): KundaliBundle {
  const { astro, time, ramcDeg } = computeAstronomicalContext(input, settings);

  const cusps = computeHouseCusps(
    astro.ascendantTropical,
    astro.mcTropical,
    ramcDeg,
    astro.obliquityTrueDeg,
    input.latitude,
    astro.ayanamsaDeg,
    settings.houseSystem,
  );

  const { planets, friendships } = computeAllPlanets(time, astro, cusps, settings.nodeMode);
  const vedicPlanets = planets.filter((p) => VEDIC_PLANETS.includes(p.id as VedicPlanetId));

  const divisionals = computeAllDivisionals(astro.ascendantSidereal, vedicPlanets);

  // Chandra Kundali & Surya Kundali house placements
  const moonSign = vedicPlanets.find((p) => p.id === 'Moon')!.rashiIndex;
  const sunSign = vedicPlanets.find((p) => p.id === 'Sun')!.rashiIndex;
  const chandraChart = {} as Record<VedicPlanetId, number>;
  const suryaChart = {} as Record<VedicPlanetId, number>;
  for (const p of vedicPlanets) {
    const id = p.id as VedicPlanetId;
    chandraChart[id] = ((p.rashiIndex - moonSign + 12) % 12) + 1;
    suryaChart[id] = ((p.rashiIndex - sunSign + 12) % 12) + 1;
  }

  const aspects = computePlanetaryAspects(vedicPlanets);
  const shadbala = computeShadbala(astro, vedicPlanets, divisionals, cusps);
  const bhavabala = computeBhavabala(cusps, shadbala, vedicPlanets);
  const ashtakavarga = computeAshtakavarga(astro.ascendantSidereal, vedicPlanets);
  const yogas = computeYogasAndDoshas(astro.ascendantSidereal, vedicPlanets, {
    mangalSchool: settings.mangalDoshaSchool ?? 'north',
    ayanamsa: settings.ayanamsa,
  });
  const dashas = computeAllDashas(astro, vedicPlanets, settings.dashaYearDays);

  // Always compute KP using Placidus cusps for strict KP authenticity
  const kpCusps =
    settings.houseSystem === 'placidus'
      ? cusps
      : computeHouseCusps(
          astro.ascendantTropical,
          astro.mcTropical,
          ramcDeg,
          astro.obliquityTrueDeg,
          input.latitude,
          astro.ayanamsaDeg,
          'placidus',
        );
  const kp = computeKPData(kpCusps, vedicPlanets, input.latitude, input.longitude, settings.ayanamsa);

  const birthYear = Number(input.birthDate.slice(0, 4)) || 1990;
  const lalKitab = computeLalKitab(vedicPlanets, birthYear, referenceYear);
  const jaimini = computeJaimini(astro.ascendantSidereal, vedicPlanets, divisionals.D9);
  const btrHelper = computeBTRHelper(astro, vedicPlanets);

  const marriageTiming = computeMarriageTimingAnalysis({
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
  });

  const predictions = runDeterministicPredictions({
    astro,
    vedicPlanets,
    divisionals,
    shadbala,
    ashtakavarga,
    yogas,
    dashas,
    kp,
    marriageTiming,
  });

  return {
    input,
    settings,
    astro,
    planets,
    vedicPlanets,
    cusps,
    divisionals,
    chandraChart,
    suryaChart,
    aspects,
    friendships,
    shadbala,
    bhavabala,
    ashtakavarga,
    yogas,
    dashas,
    kp,
    lalKitab,
    jaimini,
    predictions,
    marriageTiming,
    btrHelper,
  };
}
