import { formatDisplayDate, getDeviceLocalDateIso } from '../engine/astronomy.ts';
import type { DoshaRitualRecord, LanguageCode, YogaDoshaItem } from '../engine/types.ts';

export const ALLOWED_DOSHA_RITUAL_IDS = [
  'DOSHA-KEMA-12',
  'DOSHA-MANGAL-13',
  'DOSHA-KSD-14',
  'DOSHA-GC-15',
  'DOSHA-PITRA-16',
  'DOSHA-SADESATI-17',
  'DOSHA-GANDMOOL-18',
  'DOSHA-GRAHAN-19',
  'DOSHA-SHRAPIT-20',
] as const;

const ALLOWED_DOSHA_ID_SET = new Set<string>(ALLOWED_DOSHA_RITUAL_IDS);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeDoshaRituals(
  raw: unknown,
): Record<string, DoshaRitualRecord> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Record<string, unknown>;
  const cleaned: Record<string, DoshaRitualRecord> = {};
  let count = 0;

  for (const [key, val] of Object.entries(src)) {
    if (!ALLOWED_DOSHA_ID_SET.has(key)) continue;
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const item = val as Record<string, unknown>;
    const performed = Boolean(item.performed);
    const rawDate = typeof item.performedDate === 'string' ? item.performedDate.trim() : '';
    const performedDate =
      rawDate === ''
        ? performed
          ? getDeviceLocalDateIso()
          : ''
        : ISO_DATE_RE.test(rawDate)
          ? rawDate
          : getDeviceLocalDateIso();
    const remarks =
      typeof item.remarks === 'string' ? item.remarks.trim().slice(0, 1000) : '';
    const rawUpdated = typeof item.updatedAt === 'string' ? item.updatedAt.trim() : '';
    const updatedAt = rawUpdated ? rawUpdated.slice(0, 40) : new Date().toISOString();

    cleaned[key] = {
      performed,
      performedDate,
      remarks,
      updatedAt,
    };
    count++;
  }

  return count > 0 ? cleaned : undefined;
}

export function buildDoshaPostRitualSummary(
  dosha: YogaDoshaItem,
  ritual: DoshaRitualRecord,
  language: LanguageCode,
): {
  headline: string;
  statusNote: string;
  reliefFocus: string;
  outcomes: string[];
  scriptureRef: string;
} {
  const isHi = language === 'hi';
  const dateLabel = ritual.performedDate ? formatDisplayDate(ritual.performedDate) : formatDisplayDate(getDeviceLocalDateIso());
  const remedy = dosha.remedy;

  const statusTagEn = dosha.cancelled
    ? 'Cancelled (Bhanga) + Voluntary Shanti Recorded'
    : dosha.subStatus === 'Partial'
      ? 'Partial (Anshik) Dosha Pacified'
      : 'Active Dosha Pacified';

  const statusTagHi = dosha.cancelled
    ? 'दोष भंग (निरस्त) + ऐच्छिक शांति संपन्न'
    : dosha.subStatus === 'Partial'
      ? 'आंशिक दोष शांत'
      : 'सक्रिय दोष शांत';

  const headline = isHi
    ? `${dosha.nameHi ?? dosha.name} — शांति अनुष्ठान उपरांत संभावित जीवन एवं कुंडली फल (${dateLabel})`
    : `${dosha.name} — Post-Ritual Life & Chart Outcomes (${dateLabel})`;

  const statusNote = isHi
    ? `${statusTagHi} · कुंडली प्रभाव क्षेत्र: ${dosha.metricsSummaryHi ?? dosha.metricsSummary ?? ''}`
    : `${statusTagEn} · Chart Focus: ${dosha.metricsSummary ?? ''}`;

  const reliefFocus =
    (isHi ? remedy?.reliefFocusHi ?? remedy?.reliefFocusEn : remedy?.reliefFocusEn) ??
    (isHi ? dosha.subtypeHi ?? dosha.subtype ?? 'संबंधित भाव एवं ग्रह बल' : dosha.subtype ?? 'Affected Natal House & Planetary Axis');

  const outcomes =
    (isHi ? remedy?.outcomesHi : remedy?.outcomesEn) ??
    (isHi
      ? [
          'संबंधित भाव एवं ग्रह की अशुभ तीव्रता में क्रमिक शांति और मानसिक संतुलन प्राप्त होता है।',
          'निरंतर सदाचार, मंत्र जप और संकल्प निष्ठा से कर्म अवरोध कम होते हैं।',
        ]
      : [
          'Gradually pacifies planetary friction around the affected house axis and restores emotional clarity.',
          'Sustained ethical conduct and Sankalpa discipline help convert karmic resistance into steady growth.',
        ]);

  const scriptureRef =
    (isHi ? remedy?.scriptureRefHi : remedy?.scriptureRefEn) ?? dosha.sourceRef;

  return {
    headline,
    statusNote,
    reliefFocus,
    outcomes,
    scriptureRef,
  };
}
