import React from 'react';
import { PLANET_META, RASHIS } from '../engine/constants.ts';
import type { ChartStyle, LanguageCode, VedicPlanetId } from '../engine/types.ts';

export interface ChartPlanetToken {
  id: VedicPlanetId;
  rashiIndex: number; // 0..11
  house?: number; // 1..12 override (used for Bhava Chalit / Lal Kitab)
  degree?: number;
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

// North Indian 12-house geometric centers & Rashi number anchor points in 300x300 viewBox
const NORTH_HOUSES: Array<{
  house: number;
  polygon: string;
  cx: number;
  cy: number;
  numX: number;
  numY: number;
}> = [
  { house: 1, polygon: '150,10 220,80 150,150 80,80', cx: 150, cy: 76, numX: 150, numY: 136 },
  { house: 2, polygon: '10,10 150,10 80,80', cx: 80, cy: 36, numX: 80, numY: 68 },
  { house: 3, polygon: '10,10 80,80 10,150', cx: 36, cy: 80, numX: 66, numY: 84 },
  { house: 4, polygon: '80,80 150,150 80,220 10,150', cx: 78, cy: 150, numX: 134, numY: 154 },
  { house: 5, polygon: '10,150 80,220 10,290', cx: 36, cy: 220, numX: 66, numY: 224 },
  { house: 6, polygon: '10,290 80,220 150,290', cx: 80, cy: 266, numX: 80, numY: 238 },
  { house: 7, polygon: '150,150 220,220 150,290 80,220', cx: 150, cy: 224, numX: 150, numY: 170 },
  { house: 8, polygon: '150,290 220,220 290,290', cx: 220, cy: 266, numX: 220, numY: 238 },
  { house: 9, polygon: '290,290 220,220 290,150', cx: 264, cy: 220, numX: 234, numY: 224 },
  { house: 10, polygon: '220,80 290,150 220,220 150,150', cx: 222, cy: 150, numX: 166, numY: 154 },
  { house: 11, polygon: '290,10 290,150 220,80', cx: 264, cy: 80, numX: 234, numY: 84 },
  { house: 12, polygon: '150,10 290,10 220,80', cx: 220, cy: 36, numX: 220, numY: 68 },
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

function formatToken(t: ChartPlanetToken, lang: LanguageCode): string {
  const meta = PLANET_META[t.id];
  const base = lang === 'hi' ? meta.hiShort : meta.short;
  const retro = t.isRetrograde && t.id !== 'Rahu' && t.id !== 'Ketu' ? (lang === 'hi' ? '(व)' : '(R)') : '';
  const comb = t.isCombust ? '^' : '';
  const deg = typeof t.degree === 'number' ? `${Math.floor(t.degree)}°` : '';
  return `${base}${retro}${comb}${deg ? ` ${deg}` : ''}`;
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
  const maxWidthClass = size <= 260 ? 'max-w-[260px]' : 'max-w-[340px]';
  const planetsByHouse = (house: number) =>
    planets.filter((p) => {
      const h = useHouseOverride && p.house ? p.house : ((p.rashiIndex - ascendantSign + 12) % 12) + 1;
      return h === house;
    });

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

  const renderLines = (items: ChartPlanetToken[], cx: number, cy: number, maxPerRow = 2, fontSize = 10) => {
    if (items.length === 0) return null;
    const rows: string[] = [];
    for (let i = 0; i < items.length; i += maxPerRow) {
      rows.push(items.slice(i, i + maxPerRow).map((t) => formatToken(t, language)).join('  '));
    }
    const lineH = fontSize + 3;
    const startY = cy - ((rows.length - 1) * lineH) / 2;
    return rows.map((line, idx) => (
      <text
        key={idx}
        x={cx}
        y={startY + idx * lineH}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={fontSize}
        className={`${inkFill} font-mono font-medium select-none pointer-events-none`}
      >
        {line}
      </text>
    ));
  };

  return (
    <div className="flex flex-col items-center w-full">
      <div className={`w-full ${maxWidthClass} mx-auto flex items-baseline justify-between gap-2 mb-2 px-0.5`}>
        <h3 className={`font-serif text-lg font-semibold truncate ${forceLight ? 'text-[#1C1917]' : 'text-[#1C1917] dark:text-[#F2EDE4]'}`}>
          {title}
        </h3>
        {subtitle && (
          <span className={`text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${forceLight ? 'text-[#6B6257]' : 'text-[#6B6257] dark:text-[#A39A8E]'}`}>
            {subtitle}
          </span>
        )}
      </div>

      <svg
        viewBox="0 0 300 300"
        className={`w-full ${maxWidthClass} aspect-square h-auto rounded-sm border ${
          forceLight
            ? 'border-[#D8CEBC] bg-[#FBF9F5]'
            : 'border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5] dark:bg-[#171512]'
        }`}
        role="img"
        aria-label={`${title} ${style} Indian Kundali chart`}
      >
        {style === 'north' && (
          <g>
            {NORTH_HOUSES.map((h) => {
              const signIdx = (ascendantSign + h.house - 1) % 12;
              const isSelected = selectedHouse === h.house;
              const items = planetsByHouse(h.house);
              return (
                <g
                  key={h.house}
                  onClick={() => onSelectHouse?.(h.house, signIdx)}
                  className={onSelectHouse ? 'cursor-pointer' : ''}
                >
                  <polygon
                    points={h.polygon}
                    className={`transition-colors duration-150 ${lineStroke} stroke-[1.1] ${
                      isSelected
                        ? forceLight
                          ? 'fill-[#B45309]/15'
                          : 'fill-[#B45309]/15 dark:fill-[#D97706]/20'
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
                    fontSize={9.5}
                    className={`${accentFill} font-mono font-semibold select-none pointer-events-none`}
                  >
                    {signIdx + 1}
                  </text>
                  {h.house === 1 && (
                    <text
                      x={150}
                      y={24}
                      textAnchor="middle"
                      fontSize={8.5}
                      className={`${accentFill} font-sans font-semibold select-none pointer-events-none`}
                    >
                      {isHi ? 'लग्न' : 'Asc'}
                    </text>
                  )}
                  {renderLines(items, h.cx, h.cy, items.length > 4 ? 2 : 1, items.length > 3 ? 8.5 : 9.8)}
                </g>
              );
            })}
            <rect
              x={10}
              y={10}
              width={280}
              height={280}
              fill="none"
              className={`${outerStroke} stroke-[1.6]`}
            />
          </g>
        )}

        {style === 'south' && (
          <g>
            {SOUTH_CELLS.map((cell) => {
              const x = 10 + cell.col * 70;
              const y = 10 + cell.row * 70;
              const houseNum = ((cell.sign - ascendantSign + 12) % 12) + 1;
              const isSelected = selectedHouse === houseNum;
              const isAsc = cell.sign === ascendantSign;
              const items = planetsBySign(cell.sign);

              return (
                <g
                  key={cell.sign}
                  onClick={() => onSelectHouse?.(houseNum, cell.sign)}
                  className={onSelectHouse ? 'cursor-pointer' : ''}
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
                        className={`${accentStroke} stroke-[1.2]`}
                      />
                      <text
                        x={x + 58}
                        y={y + 11}
                        textAnchor="end"
                        fontSize={8}
                        className={`${accentFill} font-semibold select-none pointer-events-none`}
                      >
                        {isHi ? 'लग्न' : 'Asc'}
                      </text>
                    </>
                  )}
                  <text
                    x={x + 5}
                    y={y + 64}
                    fontSize={8}
                    className={`${mutedFill} font-mono select-none pointer-events-none`}
                  >
                    {isHi ? `${RASHIS[cell.sign].hi}·भा${houseNum}` : `${RASHIS[cell.sign].short}·H${houseNum}`}
                  </text>
                  {renderLines(items, x + 35, y + 34, 2, items.length > 3 ? 8 : 9.2)}
                </g>
              );
            })}
            {/* Center title plaque */}
            <rect
              x={80}
              y={80}
              width={140}
              height={140}
              className={`${centerFill} stroke-[1.1]`}
            />
            <text
              x={150}
              y={142}
              textAnchor="middle"
              fontSize={13}
              className={`${inkFill} font-serif font-semibold select-none`}
            >
              {title}
            </text>
            <text
              x={150}
              y={162}
              textAnchor="middle"
              fontSize={9.5}
              className={`${mutedFill} font-mono select-none`}
            >
              {isHi ? `${RASHIS[ascendantSign].hi} लग्न` : `${RASHIS[ascendantSign].en} Lagna`}
            </text>
            <rect
              x={10}
              y={10}
              width={280}
              height={280}
              fill="none"
              className={`${outerStroke} stroke-[1.6]`}
            />
          </g>
        )}

        {style === 'east' && (
          <g>
            {EAST_CELLS.map((cell) => {
              const houseNum = ((cell.sign - ascendantSign + 12) % 12) + 1;
              const isSelected = selectedHouse === houseNum;
              const isAsc = cell.sign === ascendantSign;
              const items = planetsBySign(cell.sign);

              return (
                <g
                  key={cell.sign}
                  onClick={() => onSelectHouse?.(houseNum, cell.sign)}
                  className={onSelectHouse ? 'cursor-pointer' : ''}
                >
                  <polygon
                    points={cell.polygon}
                    className={`transition-colors duration-150 ${lineStroke} stroke-[1.1] ${
                      isSelected
                        ? forceLight
                          ? 'fill-[#B45309]/15'
                          : 'fill-[#B45309]/15 dark:fill-[#D97706]/20'
                        : forceLight
                        ? 'fill-transparent'
                        : 'fill-transparent hover:fill-[#B45309]/8 dark:hover:fill-[#D97706]/10'
                    }`}
                  />
                  {isAsc && (
                    <text
                      x={cell.cx}
                      y={cell.cy - 18}
                      textAnchor="middle"
                      fontSize={8}
                      className={`${accentFill} font-semibold select-none pointer-events-none`}
                    >
                      {isHi ? 'लग्न' : 'Asc'}
                    </text>
                  )}
                  {renderLines(items, cell.cx, cell.cy, 2, items.length > 3 ? 8 : 9)}
                </g>
              );
            })}
            <rect
              x={105}
              y={105}
              width={90}
              height={90}
              className={`${centerFill} stroke-[1.1]`}
            />
            <text
              x={150}
              y={145}
              textAnchor="middle"
              fontSize={12}
              className={`${inkFill} font-serif font-semibold select-none`}
            >
              {title}
            </text>
            <text
              x={150}
              y={163}
              textAnchor="middle"
              fontSize={8.5}
              className={`${mutedFill} font-mono select-none`}
            >
              {isHi ? `${RASHIS[ascendantSign].hi} लग्न` : `${RASHIS[ascendantSign].short} Asc`}
            </text>
            <rect
              x={10}
              y={10}
              width={280}
              height={280}
              fill="none"
              className={`${outerStroke} stroke-[1.6]`}
            />
          </g>
        )}
      </svg>
    </div>
  );
};
