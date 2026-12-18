import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { formatDMS } from '../engine/astronomy.ts';
import {
  EXALTATION_DEG,
  MOOLATRIKONA,
  NATURAL_FRIENDS,
  OWN_SIGNS,
  PLANET_META,
  RASHIS,
} from '../engine/constants.ts';
import type {
  ChartStyle,
  LanguageCode,
  PlanetPosition,
  SevenPlanetId,
  VedicPlanetId,
} from '../engine/types.ts';
import { trDignity, trNakshatra, trPlanet, trRashi } from '../lib/i18n.ts';
import { LiquidButton } from './ui/button.tsx';

export interface ChartPlanetToken {
  id: VedicPlanetId;
  rashiIndex: number; // 0..11
  house?: number; // 1..12 override (used for Bhava Chalit / Lal Kitab)
  degree?: number; // 0..30 within rashi
  siderealLongitude?: number; // 0..360
  nakshatraIndex?: number; // 0..26
  pada?: number; // 1..4
  dignity?: PlanetPosition['dignity'];
  isRetrograde?: boolean;
  isCombust?: boolean;
}

interface KundaliChartSVGProps {
  title: string;
  subtitle?: string;
  style: ChartStyle;
  ascendantSign: number; // 0..11
  planets: ChartPlanetToken[];
  language?: LanguageCode;
  size?: number;
  selectedHouse?: number | null;
  onSelectHouse?: (house: number, signIndex: number) => void;
  useHouseOverride?: boolean;
  /** Force archival light-paper ink/stroke colors (used inside PDF & Print dossier regardless of Dark Mode). */
  forceLight?: boolean;
}

type TooltipState =
  | {
      kind: 'house';
      house: number;
      signIndex: number;
      ax: number;
      ay: number;
      pinned: boolean;
    }
  | {
      kind: 'planet';
      token: ChartPlanetToken;
      house: number;
      signIndex: number;
      ax: number;
      ay: number;
      pinned: boolean;
    };

// North Indian 12-house geometric centers & Rashi number anchor points in 300x300 viewBox
const NORTH_HOUSES: Array<{
  house: number;
  polygon: string;
  cx: number;
  cy: number;
  numX: number;
  numY: number;
}> = [
  { house: 1, polygon: '150,10 220,80 150,150 80,80', cx: 150, cy: 80, numX: 150, numY: 136 },
  { house: 2, polygon: '10,10 150,10 80,80', cx: 80, cy: 35, numX: 80, numY: 66 },
  { house: 3, polygon: '10,10 80,80 10,150', cx: 38, cy: 80, numX: 64, numY: 80 },
  { house: 4, polygon: '80,80 150,150 80,220 10,150', cx: 78, cy: 150, numX: 132, numY: 150 },
  { house: 5, polygon: '10,150 80,220 10,290', cx: 38, cy: 220, numX: 64, numY: 220 },
  { house: 6, polygon: '10,290 80,220 150,290', cx: 80, cy: 265, numX: 80, numY: 234 },
  { house: 7, polygon: '150,150 220,220 150,290 80,220', cx: 150, cy: 220, numX: 150, numY: 168 },
  { house: 8, polygon: '150,290 220,220 290,290', cx: 220, cy: 265, numX: 220, numY: 234 },
  { house: 9, polygon: '290,290 220,220 290,150', cx: 262, cy: 220, numX: 236, numY: 220 },
  { house: 10, polygon: '220,80 290,150 220,220 150,150', cx: 222, cy: 150, numX: 168, numY: 150 },
  { house: 11, polygon: '290,10 290,150 220,80', cx: 262, cy: 80, numX: 236, numY: 80 },
  { house: 12, polygon: '150,10 290,10 220,80', cx: 220, cy: 35, numX: 220, numY: 66 },
];

// South Indian fixed Rashi cell positions (col 0..3, row 0..3)
const SOUTH_CELLS: Array<{ sign: number; col: number; row: number }> = [
  { sign: 11, col: 0, row: 0 }, // Pisces
  { sign: 0, col: 1, row: 0 },  // Aries
  { sign: 1, col: 2, row: 0 },  // Taurus
  { sign: 2, col: 3, row: 0 },  // Gemini
  { sign: 3, col: 3, row: 1 },  // Cancer
  { sign: 4, col: 3, row: 2 },  // Leo
  { sign: 5, col: 3, row: 3 },  // Virgo
  { sign: 6, col: 2, row: 3 },  // Libra
  { sign: 7, col: 1, row: 3 },  // Scorpio
  { sign: 8, col: 0, row: 3 },  // Sagittarius
  { sign: 9, col: 0, row: 2 },  // Capricorn
  { sign: 10, col: 0, row: 1 }, // Aquarius
];

// East Indian (Bengali/Maithili) fixed sign regions in 300x300 viewBox
const EAST_CELLS: Array<{ sign: number; polygon: string; cx: number; cy: number }> = [
  { sign: 0, polygon: '105,10 195,10 195,105 105,105', cx: 150, cy: 58 },   // Aries top-center
  { sign: 1, polygon: '10,10 105,10 105,105', cx: 70, cy: 42 },             // Taurus top-left upper
  { sign: 2, polygon: '10,10 105,105 10,105', cx: 42, cy: 76 },             // Gemini top-left lower
  { sign: 3, polygon: '10,105 105,105 105,195 10,195', cx: 58, cy: 150 },   // Cancer mid-left
  { sign: 4, polygon: '10,195 105,195 10,290', cx: 42, cy: 224 },           // Leo bottom-left upper
  { sign: 5, polygon: '105,195 105,290 10,290', cx: 72, cy: 262 },          // Virgo bottom-left lower
  { sign: 6, polygon: '105,195 195,195 195,290 105,290', cx: 150, cy: 242 },// Libra bottom-center
  { sign: 7, polygon: '195,195 290,290 195,290', cx: 228, cy: 262 },        // Scorpio bottom-right lower
  { sign: 8, polygon: '195,195 290,195 290,290', cx: 258, cy: 224 },        // Sagittarius bottom-right upper
  { sign: 9, polygon: '195,105 290,105 290,195 195,195', cx: 242, cy: 150 },// Capricorn mid-right
  { sign: 10, polygon: '195,105 290,10 290,105', cx: 258, cy: 76 },         // Aquarius top-right lower
  { sign: 11, polygon: '195,10 290,10 195,105', cx: 228, cy: 42 },          // Pisces top-right upper
];

const CELL_STAGGER = [
  'kundali-d0',
  'kundali-d1',
  'kundali-d2',
  'kundali-d3',
  'kundali-d4',
  'kundali-d5',
  'kundali-d6',
  'kundali-d7',
  'kundali-d8',
  'kundali-d9',
  'kundali-d10',
  'kundali-d11',
] as const;

const TOKEN_STAGGER = [
  'kundali-t0',
  'kundali-t1',
  'kundali-t2',
  'kundali-t3',
  'kundali-t4',
  'kundali-t5',
  'kundali-t6',
  'kundali-t7',
  'kundali-t8',
  'kundali-t9',
  'kundali-t10',
  'kundali-t11',
] as const;

function formatToken(t: ChartPlanetToken, lang: LanguageCode): string {
  const meta = PLANET_META[t.id];
  const base = lang === 'hi' ? meta.hiShort : meta.short;
  const retro = t.isRetrograde && t.id !== 'Rahu' && t.id !== 'Ketu' ? (lang === 'hi' ? '(व)' : '(R)') : '';
  const comb = t.isCombust ? '^' : '';
  const deg = typeof t.degree === 'number' ? `${Math.floor(t.degree)}°` : '';
  return `${base}${retro}${comb}${deg ? ` ${deg}` : ''}`;
}

function computeSignDignity(
  id: VedicPlanetId,
  rashiIndex: number,
  degree?: number,
): PlanetPosition['dignity'] {
  const normSign = ((rashiIndex % 12) + 12) % 12;
  const ex = EXALTATION_DEG[id];
  if (normSign === ex.sign) return 'Exalted';
  if (normSign === ex.debilSign) return 'Debilitated';

  if (id !== 'Rahu' && id !== 'Ketu' && typeof degree === 'number') {
    const mt = MOOLATRIKONA[id];
    if (normSign === mt.sign && degree >= mt.start && degree < mt.end) {
      return 'Moolatrikona';
    }
  }

  if (OWN_SIGNS[id].includes(normSign)) return 'Own Sign';

  if (id !== 'Rahu' && id !== 'Ketu') {
    const signLord = RASHIS[normSign].lord;
    if (signLord === id) return 'Own Sign';
    if (signLord !== 'Rahu' && signLord !== 'Ketu') {
      const nf = NATURAL_FRIENDS[id];
      if (nf.friends.includes(signLord as SevenPlanetId)) return 'Friend';
      if (nf.enemies.includes(signLord as SevenPlanetId)) return 'Enemy';
    }
  }

  return 'Neutral';
}

function resolveNakshatraPada(t: ChartPlanetToken): { nakIndex: number; pada: number } | null {
  if (typeof t.nakshatraIndex === 'number') {
    return {
      nakIndex: ((t.nakshatraIndex % 27) + 27) % 27,
      pada: t.pada ? Math.min(4, Math.max(1, t.pada)) : 1,
    };
  }
  const hasLon = typeof t.siderealLongitude === 'number' || typeof t.degree === 'number';
  if (!hasLon) return null;
  const rawLon =
    typeof t.siderealLongitude === 'number'
      ? t.siderealLongitude
      : ((t.rashiIndex % 12) + 12) % 12 * 30 + (t.degree ?? 0);
  const lon = ((rawLon % 360) + 360) % 360;
  const nakSpan = 360 / 27;
  const nakIndex = Math.floor(lon / nakSpan) % 27;
  const pada = Math.min(4, Math.max(1, Math.floor((lon % nakSpan) / (nakSpan / 4)) + 1));
  return { nakIndex, pada };
}

function getRuledHouses(id: VedicPlanetId, ascendantSign: number): number[] {
  const ruled: number[] = [];
  for (let h = 1; h <= 12; h++) {
    const signIdx = (ascendantSign + h - 1) % 12;
    if (RASHIS[signIdx].lord === id) {
      ruled.push(h);
    }
  }
  return ruled;
}

function getDignityToneClass(dignity: PlanetPosition['dignity']): string {
  switch (dignity) {
    case 'Exalted':
    case 'Moolatrikona':
    case 'Own Sign':
      return 'text-[#15803D] dark:text-[#4ADE80] font-semibold';
    case 'Great Friend':
    case 'Friend':
      return 'text-[#9A3412] dark:text-[#F59E0B] font-medium';
    case 'Debilitated':
    case 'Great Enemy':
    case 'Enemy':
      return 'text-[#B91C1C] dark:text-[#F87171] font-medium';
    default:
      return 'text-[#575047] dark:text-[#B8AFA3] font-medium';
  }
}

function getPopoverPositionClasses(ax: number, ay: number): string {
  const horiz =
    ax < 108 ? 'left-1.5' : ax > 192 ? 'right-1.5' : 'left-1/2 -translate-x-1/2';
  const vert =
    ay < 98
      ? 'top-[32%]'
      : ay < 152
        ? 'top-[53%]'
        : ay > 202
          ? 'bottom-[32%]'
          : 'bottom-[53%]';
  return `${horiz} ${vert}`;
}

export const KundaliChartSVG: React.FC<KundaliChartSVGProps> = ({
  title,
  subtitle,
  style,
  ascendantSign,
  planets,
  language = 'en',
  size = 320,
  selectedHouse = null,
  onSelectHouse,
  useHouseOverride = false,
  forceLight = false,
}) => {
  const isHi = language === 'hi';
  const maxWidthClass = size <= 260 ? 'max-w-[290px]' : 'max-w-[390px]';
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  // Dismiss pinned mobile popover on outside tap or Escape
  useEffect(() => {
    if (!tooltip?.pinned || forceLight) return;

    const handlePointerDown = (ev: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setTooltip(null);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setTooltip(null);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [tooltip?.pinned, forceLight]);

  // Clear tooltip when chart style or ascendant changes
  useEffect(() => {
    setTooltip(null);
  }, [style, ascendantSign, title]);

  const getPlanetHouse = (p: ChartPlanetToken): number =>
    useHouseOverride && p.house ? p.house : ((p.rashiIndex - ascendantSign + 12) % 12) + 1;

  const planetsByHouse = (house: number) =>
    planets.filter((p) => getPlanetHouse(p) === house);

  const planetsBySign = (sign: number) =>
    planets.filter((p) => {
      if (useHouseOverride && p.house) {
        return (ascendantSign + p.house - 1) % 12 === sign;
      }
      return p.rashiIndex === sign;
    });

  const inkFill = forceLight ? 'fill-[#1C1917]' : 'fill-[#1C1917] dark:fill-[#F2EDE4]';
  const mutedFill = forceLight ? 'fill-[#6B6257]' : 'fill-[#6B6257] dark:fill-[#A39A8E]';
  const accentFill = forceLight ? 'fill-[#9A3412]' : 'fill-[#9A3412] dark:fill-[#F59E0B]';
  const accentStroke = forceLight ? 'stroke-[#9A3412]' : 'stroke-[#9A3412] dark:stroke-[#F59E0B]';
  const lineStroke = forceLight ? 'stroke-[#B6A78F]' : 'stroke-[#B6A78F] dark:stroke-[#4A4238]';
  const outerStroke = forceLight ? 'stroke-[#8C7B65]' : 'stroke-[#8C7B65] dark:stroke-[#5C5347]';
  const centerFill = forceLight
    ? 'fill-[#F3EFE6]/70 stroke-[#B6A78F]'
    : 'fill-[#F3EFE6]/70 dark:fill-[#1F1C18] stroke-[#B6A78F] dark:stroke-[#4A4238]';

  const handleHoverHouse = (house: number, signIndex: number, ax: number, ay: number) => {
    if (forceLight) return;
    setTooltip((prev) => {
      if (prev?.pinned) return prev;
      return { kind: 'house', house, signIndex, ax, ay, pinned: false };
    });
  };

  const handleHoverPlanet = (
    token: ChartPlanetToken,
    house: number,
    signIndex: number,
    ax: number,
    ay: number,
  ) => {
    if (forceLight) return;
    setTooltip((prev) => {
      if (prev?.pinned) return prev;
      return { kind: 'planet', token, house, signIndex, ax, ay, pinned: false };
    });
  };

  const handleClearHover = () => {
    if (forceLight) return;
    setTooltip((prev) => (prev?.pinned ? prev : null));
  };

  const handleTapHouse = (house: number, signIndex: number, ax: number, ay: number) => {
    if (forceLight) return;
    setTooltip((prev) => {
      if (prev?.pinned && prev.kind === 'house' && prev.house === house) {
        return null;
      }
      return { kind: 'house', house, signIndex, ax, ay, pinned: true };
    });
  };

  const handleTapPlanet = (
    token: ChartPlanetToken,
    house: number,
    signIndex: number,
    ax: number,
    ay: number,
  ) => {
    if (forceLight) return;
    setTooltip((prev) => {
      if (prev?.pinned && prev.kind === 'planet' && prev.token.id === token.id && prev.house === house) {
        return null;
      }
      return { kind: 'planet', token, house, signIndex, ax, ay, pinned: true };
    });
  };

  const renderInteractivePlanets = (
    items: ChartPlanetToken[],
    cx: number,
    cy: number,
    houseNum: number,
    signIdx: number,
    cellOrderIdx: number,
    maxPerRow = 2,
    fontSize = 11.5,
    customColSpread?: number,
  ) => {
    if (items.length === 0) return null;
    const rows: ChartPlanetToken[][] = [];
    for (let i = 0; i < items.length; i += maxPerRow) {
      rows.push(items.slice(i, i + maxPerRow));
    }
    const lineH = fontSize + 3.4;
    const startY = cy - ((rows.length - 1) * lineH) / 2;
    const tokenStaggerClass = !forceLight ? `kundali-anim-token ${TOKEN_STAGGER[cellOrderIdx % 12]}` : '';
    const colSpread = customColSpread ?? fontSize * 1.85;

    return rows.map((rowItems, rIdx) => {
      const ty = startY + rIdx * lineH;

      return rowItems.map((token, cIdx) => {
        const tx =
          rowItems.length === 1
            ? cx
            : cx + (cIdx === 0 ? -colSpread : colSpread);
        const label = formatToken(token, language);
        const hitW = Math.max(26, label.length * (fontSize * 0.58) + 6);
        const hitH = lineH + 1;
        const isHighlighted =
          tooltip?.kind === 'planet' &&
          tooltip.token.id === token.id &&
          tooltip.house === houseNum;
        const planetName = trPlanet(token.id, language);

        if (forceLight) {
          return (
            <text
              key={`${token.id}-${rIdx}-${cIdx}`}
              x={tx}
              y={ty}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fontSize}
              fontWeight={600}
              className={`${inkFill} font-sans tabular-nums select-none pointer-events-none`}
            >
              {label}
            </text>
          );
        }

        return (
          <g
            key={`${token.id}-${rIdx}-${cIdx}`}
            role="button"
            tabIndex={0}
            aria-label={`${planetName} — ${trRashi(token.rashiIndex, language)}`}
            className={`cursor-pointer touch-manipulation focus:outline-none ${tokenStaggerClass}`}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch') {
                handleHoverPlanet(token, houseNum, signIdx, tx, ty);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'touch') {
                handleHoverHouse(houseNum, signIdx, cx, cy);
              }
            }}
            onFocus={() => handleHoverPlanet(token, houseNum, signIdx, tx, ty)}
            onBlur={handleClearHover}
            onClick={(e) => {
              e.stopPropagation();
              handleTapPlanet(token, houseNum, signIdx, tx, ty);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                handleTapPlanet(token, houseNum, signIdx, tx, ty);
              }
            }}
          >
            <rect
              x={tx - hitW / 2}
              y={ty - hitH / 2}
              width={hitW}
              height={hitH}
              rx={2.5}
              className={`transition-colors duration-150 ${
                isHighlighted
                  ? 'fill-[#9A3412]/18 dark:fill-[#F59E0B]/24'
                  : 'fill-transparent hover:fill-[#9A3412]/12 dark:hover:fill-[#F59E0B]/15'
              }`}
            />
            <text
              x={tx}
              y={ty}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fontSize}
              fontWeight={isHighlighted ? 700 : 600}
              className={`font-sans tabular-nums select-none pointer-events-none transition-colors duration-150 ${
                isHighlighted
                  ? 'fill-[#9A3412] dark:fill-[#F59E0B]'
                  : inkFill
              }`}
            >
              {label}
            </text>
          </g>
        );
      });
    });
  };

  const renderTooltipCard = () => {
    if (!tooltip || forceLight) return null;
    const posClass = getPopoverPositionClasses(tooltip.ax, tooltip.ay);

    if (tooltip.kind === 'planet') {
      const p = tooltip.token;
      const placedSign = useHouseOverride && p.house ? (ascendantSign + p.house - 1) % 12 : p.rashiIndex;
      const zodiacSign = p.rashiIndex;
      const dignity = p.dignity ?? computeSignDignity(p.id, zodiacSign, p.degree);
      const nak = resolveNakshatraPada(p);
      const ruledHouses = getRuledHouses(p.id, ascendantSign);
      const ruledLabel =
        ruledHouses.length > 0
          ? isHi
            ? `भाव ${ruledHouses.join(', ')} स्वामी`
            : `Lord of H${ruledHouses.join(', H')}`
          : isHi
            ? 'छाया ग्रह'
            : 'Shadow Node';
      const statusNotes: string[] = [];
      if (p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu') {
        statusNotes.push(isHi ? 'वक्री' : 'Retrograde');
      }
      if (p.isCombust) {
        statusNotes.push(isHi ? 'अस्त' : 'Combust');
      }

      return (
        <div
          role="dialog"
          aria-label={trPlanet(p.id, language)}
          onClick={(e) => e.stopPropagation()}
          className={`kundali-anim-tooltip no-print absolute z-30 w-[268px] max-w-[calc(100%-12px)] rounded-xl border border-[#D8CEBC] dark:border-[#3A332B] bg-[#FBF9F5]/96 dark:bg-[#1C1917]/96 backdrop-blur-sm p-3.5 shadow-lg text-left ${posClass} ${
            tooltip.pinned ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E7DFD1] dark:border-[#2E2923]">
            <div className="min-w-0">
              <div className="font-serif text-xl font-semibold leading-tight text-[#1C1917] dark:text-[#F2EDE4] truncate">
                {trPlanet(p.id, language)}
              </div>
              <div className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-0.5 leading-snug">
                {isHi ? `भाव ${tooltip.house}` : `House ${tooltip.house}`}
                <span aria-hidden="true"> · </span>
                <span>{ruledLabel}</span>
                {statusNotes.length > 0 && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#9A3412] dark:text-[#F59E0B] font-medium">
                      {statusNotes.join(' · ')}
                    </span>
                  </>
                )}
              </div>
            </div>
            {tooltip.pinned && (
              <LiquidButton
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setTooltip(null)}
                aria-label={isHi ? 'बंद करें' : 'Close'}
                className="-mr-1 -mt-1 h-8 w-8 shrink-0"
              >
                <X className="w-4 h-4" />
              </LiquidButton>
            )}
          </div>

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 pt-2 text-xs leading-snug">
            <dt className="text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap">
              {isHi ? 'राशि' : 'Sign'}
            </dt>
            <dd className="text-right font-medium text-[#1C1917] dark:text-[#F2EDE4]">
              {trRashi(zodiacSign, language)}
              {useHouseOverride && placedSign !== zodiacSign && (
                <span className="text-[#6B6257] dark:text-[#A39A8E]">
                  {' '}({isHi ? `भाव राशि ${trRashi(placedSign, language)}` : `Bhava ${trRashi(placedSign, language)}`})
                </span>
              )}
            </dd>

            <dt className="text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap">
              {isHi ? 'अंश' : 'Degree'}
            </dt>
            <dd className="text-right font-mono tabular-nums font-medium text-[#1C1917] dark:text-[#F2EDE4]">
              {typeof p.degree === 'number' ? formatDMS(p.degree) : '—'}
            </dd>

            <dt className="text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap">
              {isHi ? 'नक्षत्र' : 'Nakshatra'}
            </dt>
            <dd className="text-right font-medium text-[#1C1917] dark:text-[#F2EDE4]">
              {nak
                ? `${trNakshatra(nak.nakIndex, language)} · ${isHi ? `पद ${nak.pada}` : `P${nak.pada}`}`
                : '—'}
            </dd>

            <dt className="text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap">
              {isHi ? 'अवस्था' : 'Dignity'}
            </dt>
            <dd className={`text-right ${getDignityToneClass(dignity)}`}>
              {trDignity(dignity, language)}
            </dd>
          </dl>
        </div>
      );
    }

    // House tooltip
    const signIdx = ((tooltip.signIndex % 12) + 12) % 12;
    const houseLord = RASHIS[signIdx].lord;
    const lordToken = planets.find((pl) => pl.id === houseLord);
    const lordHouse = lordToken ? getPlanetHouse(lordToken) : null;
    const occupants = planetsByHouse(tooltip.house);

    return (
      <div
        role="dialog"
        aria-label={isHi ? `भाव ${tooltip.house}` : `House ${tooltip.house}`}
        onClick={(e) => e.stopPropagation()}
        className={`kundali-anim-tooltip no-print absolute z-30 w-[268px] max-w-[calc(100%-12px)] rounded-xl border border-[#D8CEBC] dark:border-[#3A332B] bg-[#FBF9F5]/96 dark:bg-[#1C1917]/96 backdrop-blur-sm p-3.5 shadow-lg text-left ${posClass} ${
          tooltip.pinned ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E7DFD1] dark:border-[#2E2923]">
          <div className="min-w-0">
            <div className="font-serif text-xl font-semibold leading-tight text-[#1C1917] dark:text-[#F2EDE4]">
              {isHi ? `भाव ${tooltip.house}` : `House ${tooltip.house}`}
              {tooltip.house === 1 && (
                <span className="text-[#9A3412] dark:text-[#F59E0B] text-xs font-sans font-semibold ml-1.5">
                  · {isHi ? 'लग्न' : 'Lagna'}
                </span>
              )}
            </div>
            <div className="text-xs text-[#6B6257] dark:text-[#A39A8E] mt-0.5">
              {trRashi(signIdx, language)} ({RASHIS[signIdx].sanskrit})
            </div>
          </div>
          {tooltip.pinned && (
            <LiquidButton
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setTooltip(null)}
              aria-label={isHi ? 'बंद करें' : 'Close'}
              className="-mr-1 -mt-1 h-8 w-8 shrink-0"
            >
              <X className="w-4 h-4" />
            </LiquidButton>
          )}
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 pt-2 text-xs leading-snug">
          <dt className="text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap">
            {isHi ? 'भावेश' : 'House Lord'}
          </dt>
          <dd className="text-right font-medium text-[#1C1917] dark:text-[#F2EDE4]">
            {trPlanet(houseLord, language)}
            {lordHouse && (
              <span className="text-[#6B6257] dark:text-[#A39A8E] font-mono tabular-nums">
                {' '}· {isHi ? `भाव ${lordHouse}` : `in H${lordHouse}`}
              </span>
            )}
          </dd>

          <dt className="text-[#6B6257] dark:text-[#A39A8E] whitespace-nowrap">
            {isHi ? 'स्थित ग्रह' : 'Planets'}
          </dt>
          <dd className="text-right font-medium text-[#1C1917] dark:text-[#F2EDE4]">
            {occupants.length > 0
              ? occupants
                  .map((o) =>
                    typeof o.degree === 'number'
                      ? `${trPlanet(o.id, language)} ${Math.floor(o.degree)}°`
                      : trPlanet(o.id, language),
                  )
                  .join(' · ')
              : isHi
                ? 'रिक्त'
                : 'Empty'}
          </dd>
        </dl>
      </div>
    );
  };

  const animGroupKey = forceLight ? 'static' : `${style}-${title}`;
  const frameClass = forceLight ? '' : 'kundali-anim-frame';

  return (
    <div ref={containerRef} className="relative flex flex-col items-center w-full">
      <div className={`w-full ${maxWidthClass} mx-auto flex items-baseline justify-between gap-2 mb-2 px-0.5`}>
        <h3
          className={`font-serif ${
            size <= 260 ? 'text-lg' : 'text-xl'
          } font-semibold truncate ${forceLight ? 'text-[#1C1917]' : 'text-[#1C1917] dark:text-[#F2EDE4]'}`}
        >
          {title}
        </h3>
        {subtitle && (
          <span className={`text-xs font-mono font-medium tabular-nums whitespace-nowrap shrink-0 ${forceLight ? 'text-[#6B6257]' : 'text-[#6B6257] dark:text-[#A39A8E]'}`}>
            {subtitle}
          </span>
        )}
      </div>

      <div className={`relative w-full ${maxWidthClass} mx-auto ${frameClass}`}>
        <svg
          viewBox="0 0 300 300"
          className={`w-full aspect-square h-auto rounded-sm border ${
            forceLight
              ? 'border-[#D8CEBC] bg-[#FBF9F5]'
              : 'border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#171512]'
          }`}
          role="img"
          aria-label={`${title} ${style} Indian Kundali chart`}
          onPointerLeave={() => {
            handleClearHover();
          }}
        >
          {style === 'north' && (
            <g key={animGroupKey}>
              {NORTH_HOUSES.map((h, idx) => {
                const signIdx = (ascendantSign + h.house - 1) % 12;
                const isSelected = selectedHouse === h.house;
                const isHovered =
                  tooltip?.kind === 'house' && tooltip.house === h.house;
                const items = planetsByHouse(h.house);
                const cellAnimClass = forceLight
                  ? ''
                  : `kundali-anim-cell ${CELL_STAGGER[idx]}`;

                return (
                  <g
                    key={h.house}
                    onClick={() => {
                      onSelectHouse?.(h.house, signIdx);
                      handleTapHouse(h.house, signIdx, h.cx, h.cy);
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') {
                        handleHoverHouse(h.house, signIdx, h.cx, h.cy);
                      }
                    }}
                    className={`${cellAnimClass} ${!forceLight || onSelectHouse ? 'cursor-pointer touch-manipulation' : ''}`}
                  >
                    <polygon
                      points={h.polygon}
                      className={`transition-colors duration-150 ${lineStroke} stroke-[1.1] ${
                        isSelected
                          ? forceLight
                            ? 'fill-[#B45309]/15'
                            : 'fill-[#B45309]/15 dark:fill-[#D97706]/20'
                          : isHovered
                            ? 'fill-[#B45309]/10 dark:fill-[#D97706]/14'
                            : forceLight
                              ? 'fill-transparent'
                              : 'fill-transparent hover:fill-[#B45309]/8 dark:hover:fill-[#D97706]/10'
                      }`}
                    />
                    <text
                      x={h.numX}
                      y={h.numY}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={12.5}
                      fontWeight={700}
                      className={`${accentFill} font-mono select-none pointer-events-none`}
                    >
                      {signIdx + 1}
                    </text>
                    {h.house === 1 && (
                      <text
                        x={150}
                        y={25}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={700}
                        className={`${accentFill} font-sans select-none pointer-events-none`}
                      >
                        {isHi ? 'लग्न' : 'Asc'}
                      </text>
                    )}
                    {(() => {
                      const isSideTriangle =
                        h.house === 3 || h.house === 5 || h.house === 9 || h.house === 11;
                      const maxCols = isSideTriangle
                        ? items.length > 4
                          ? 2
                          : 1
                        : items.length > 3
                          ? 2
                          : 1;
                      const pFontSize = isSideTriangle
                        ? items.length > 4
                          ? 9.8
                          : items.length === 4
                            ? 10.4
                            : items.length === 3
                              ? 11.2
                              : 12.2
                        : items.length > 4
                          ? 10.6
                          : items.length > 2
                            ? 11.4
                            : 12.6;
                      const spread = isSideTriangle ? 16 : items.length > 4 ? 21 : 23;
                      return renderInteractivePlanets(
                        items,
                        h.cx,
                        h.cy,
                        h.house,
                        signIdx,
                        idx,
                        maxCols,
                        pFontSize,
                        spread,
                      );
                    })()}
                  </g>
                );
              })}
              <rect
                x={10}
                y={10}
                width={280}
                height={280}
                fill="none"
                className={`${outerStroke} stroke-[1.6] pointer-events-none`}
              />
            </g>
          )}

          {style === 'south' && (
            <g key={animGroupKey}>
              {SOUTH_CELLS.map((cell, idx) => {
                const x = 10 + cell.col * 70;
                const y = 10 + cell.row * 70;
                const cx = x + 35;
                const cy = y + 33;
                const houseNum = ((cell.sign - ascendantSign + 12) % 12) + 1;
                const isSelected = selectedHouse === houseNum;
                const isHovered =
                  tooltip?.kind === 'house' && tooltip.house === houseNum;
                const isAsc = cell.sign === ascendantSign;
                const items = planetsBySign(cell.sign);
                const cellAnimClass = forceLight
                  ? ''
                  : `kundali-anim-cell ${CELL_STAGGER[idx]}`;

                return (
                  <g
                    key={cell.sign}
                    onClick={() => {
                      onSelectHouse?.(houseNum, cell.sign);
                      handleTapHouse(houseNum, cell.sign, cx, cy);
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') {
                        handleHoverHouse(houseNum, cell.sign, cx, cy);
                      }
                    }}
                    className={`${cellAnimClass} ${!forceLight || onSelectHouse ? 'cursor-pointer touch-manipulation' : ''}`}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={70}
                      height={70}
                      className={`transition-colors duration-150 ${lineStroke} stroke-[1.1] ${
                        isSelected
                          ? forceLight
                            ? 'fill-[#B45309]/15'
                            : 'fill-[#B45309]/15 dark:fill-[#D97706]/20'
                          : isHovered
                            ? 'fill-[#B45309]/10 dark:fill-[#D97706]/14'
                            : forceLight
                              ? 'fill-transparent'
                              : 'fill-transparent hover:fill-[#B45309]/8 dark:hover:fill-[#D97706]/10'
                      }`}
                    />
                    {isAsc && (
                      <>
                        <line
                          x1={x}
                          y1={y + 16}
                          x2={x + 16}
                          y2={y}
                          className={`${accentStroke} stroke-[1.2] pointer-events-none`}
                        />
                        <text
                          x={x + 63}
                          y={y + 13}
                          textAnchor="end"
                          fontSize={10.2}
                          fontWeight={700}
                          className={`${accentFill} font-sans select-none pointer-events-none`}
                        >
                          {isHi ? 'लग्न' : 'Asc'}
                        </text>
                      </>
                    )}
                    <text
                      x={x + 5}
                      y={y + 63}
                      fontSize={10}
                      fontWeight={600}
                      className={`${mutedFill} font-mono select-none pointer-events-none`}
                    >
                      {isHi ? `${RASHIS[cell.sign].hi}·भा${houseNum}` : `${RASHIS[cell.sign].short}·H${houseNum}`}
                    </text>
                    {renderInteractivePlanets(
                      items,
                      cx,
                      cy,
                      houseNum,
                      cell.sign,
                      idx,
                      items.length > 2 ? 2 : 1,
                      items.length > 4 ? 9.6 : items.length > 2 ? 10.4 : 11.8,
                      17.5,
                    )}
                  </g>
                );
              })}
              {/* Center title plaque */}
              <rect
                x={80}
                y={80}
                width={140}
                height={140}
                className={`${centerFill} stroke-[1.1] pointer-events-none`}
              />
              <text
                x={150}
                y={142}
                textAnchor="middle"
                fontSize={title.length > 16 ? 13.5 : 15}
                fontWeight={700}
                className={`${inkFill} font-serif select-none pointer-events-none`}
              >
                {title}
              </text>
              <text
                x={150}
                y={163}
                textAnchor="middle"
                fontSize={11.8}
                fontWeight={600}
                className={`${mutedFill} font-sans select-none pointer-events-none`}
              >
                {isHi ? `${RASHIS[ascendantSign].hi} लग्न` : `${RASHIS[ascendantSign].en} Lagna`}
              </text>
              <rect
                x={10}
                y={10}
                width={280}
                height={280}
                fill="none"
                className={`${outerStroke} stroke-[1.6] pointer-events-none`}
              />
            </g>
          )}

          {style === 'east' && (
            <g key={animGroupKey}>
              {EAST_CELLS.map((cell, idx) => {
                const houseNum = ((cell.sign - ascendantSign + 12) % 12) + 1;
                const isSelected = selectedHouse === houseNum;
                const isHovered =
                  tooltip?.kind === 'house' && tooltip.house === houseNum;
                const isAsc = cell.sign === ascendantSign;
                const items = planetsBySign(cell.sign);
                const cellAnimClass = forceLight
                  ? ''
                  : `kundali-anim-cell ${CELL_STAGGER[idx]}`;
                const isSquareBox =
                  cell.sign === 0 || cell.sign === 3 || cell.sign === 6 || cell.sign === 9;

                return (
                  <g
                    key={cell.sign}
                    onClick={() => {
                      onSelectHouse?.(houseNum, cell.sign);
                      handleTapHouse(houseNum, cell.sign, cell.cx, cell.cy);
                    }}
                    onPointerEnter={(e) => {
                      if (e.pointerType !== 'touch') {
                        handleHoverHouse(houseNum, cell.sign, cell.cx, cell.cy);
                      }
                    }}
                    className={`${cellAnimClass} ${!forceLight || onSelectHouse ? 'cursor-pointer touch-manipulation' : ''}`}
                  >
                    <polygon
                      points={cell.polygon}
                      className={`transition-colors duration-150 ${lineStroke} stroke-[1.1] ${
                        isSelected
                          ? forceLight
                            ? 'fill-[#B45309]/15'
                            : 'fill-[#B45309]/15 dark:fill-[#D97706]/20'
                          : isHovered
                            ? 'fill-[#B45309]/10 dark:fill-[#D97706]/14'
                            : forceLight
                              ? 'fill-transparent'
                              : 'fill-transparent hover:fill-[#B45309]/8 dark:hover:fill-[#D97706]/10'
                      }`}
                    />
                    {isAsc && (
                      <text
                        x={cell.cx}
                        y={cell.cy - 19}
                        textAnchor="middle"
                        fontSize={10.2}
                        fontWeight={700}
                        className={`${accentFill} font-sans select-none pointer-events-none`}
                      >
                        {isHi ? 'लग्न' : 'Asc'}
                      </text>
                    )}
                    {renderInteractivePlanets(
                      items,
                      cell.cx,
                      cell.cy,
                      houseNum,
                      cell.sign,
                      idx,
                      items.length > 3 ? 2 : 1,
                      isSquareBox
                        ? items.length > 4
                          ? 10.2
                          : items.length > 2
                            ? 11.2
                            : 12.2
                        : items.length > 3
                          ? 9.6
                          : items.length > 1
                            ? 10.8
                            : 11.6,
                      isSquareBox ? 21 : 17,
                    )}
                  </g>
                );
              })}
              <rect
                x={105}
                y={105}
                width={90}
                height={90}
                className={`${centerFill} stroke-[1.1] pointer-events-none`}
              />
              <text
                x={150}
                y={145}
                textAnchor="middle"
                fontSize={title.length > 13 ? 12 : 13.5}
                fontWeight={700}
                className={`${inkFill} font-serif select-none pointer-events-none`}
              >
                {title}
              </text>
              <text
                x={150}
                y={164}
                textAnchor="middle"
                fontSize={11}
                fontWeight={600}
                className={`${mutedFill} font-sans select-none pointer-events-none`}
              >
                {isHi ? `${RASHIS[ascendantSign].hi} लग्न` : `${RASHIS[ascendantSign].short} Asc`}
              </text>
              <rect
                x={10}
                y={10}
                width={280}
                height={280}
                fill="none"
                className={`${outerStroke} stroke-[1.6] pointer-events-none`}
              />
            </g>
          )}
        </svg>

        {renderTooltipCard()}
      </div>
    </div>
  );
};
