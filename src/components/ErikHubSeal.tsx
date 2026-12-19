import React, { useId } from 'react';
import { cn } from '../lib/utils.ts';

export interface ErikHubSealProps {
  size?: number;
  className?: string;
}

/**
 * Small engraved circular seal for ERIK HUB Developers.
 * Styled to match the macOS Liquid Glass neutral light/dark palette.
 */
export const ErikHubSeal: React.FC<ErikHubSealProps> = ({
  size = 38,
  className,
}) => {
  const uid = useId().replace(/:/g, '');
  const topArcId = `${uid}-top`;
  const bottomArcId = `${uid}-bot`;

  return (
    <span
      role="img"
      aria-label="ERIK HUB Developers seal"
      title="ERIK HUB Developers"
      style={{ width: size, height: size }}
      className={cn(
        'relative inline-flex items-center justify-center rounded-full shrink-0 select-none',
        'bg-white/55 dark:bg-white/[0.08] backdrop-blur-md',
        'border border-zinc-900/18 dark:border-white/24',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_2px_6px_-2px_rgba(15,23,42,0.18)]',
        'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_8px_-2px_rgba(0,0,0,0.48)]',
        'text-zinc-800 dark:text-zinc-100',
        className,
      )}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          {/* Top arc left-to-right for upright ERIK HUB text */}
          <path id={topArcId} d="M 16,50 A 34,34 0 1,1 84,50" />
          {/* Bottom arc left-to-right (counter-clockwise) for upright DEVELOPERS text */}
          <path id={bottomArcId} d="M 12,52 A 38,38 0 0,0 88,52" />
        </defs>

        {/* Outer dotted coin border */}
        <circle
          cx="50"
          cy="50"
          r="45.5"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.28"
          strokeWidth="1"
          strokeDasharray="1.8 2.4"
        />

        {/* Inner ring framing monogram */}
        <circle
          cx="50"
          cy="50"
          r="24.5"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.32"
          strokeWidth="1.1"
        />

        {/* Subtle divider dots at 9 and 3 o'clock */}
        <circle cx="13" cy="50" r="1.5" fill="currentColor" fillOpacity="0.55" />
        <circle cx="87" cy="50" r="1.5" fill="currentColor" fillOpacity="0.55" />

        {/* Curved studio name */}
        <text
          fill="currentColor"
          fontSize="10.2"
          fontWeight="700"
          letterSpacing="1.6"
          className="font-sans"
        >
          <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
            ERIK HUB
          </textPath>
        </text>

        <text
          fill="currentColor"
          fillOpacity="0.82"
          fontSize="8.4"
          fontWeight="600"
          letterSpacing="1.25"
          className="font-sans"
        >
          <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
            DEVELOPERS
          </textPath>
        </text>

        {/* Center monogram */}
        <text
          x="50"
          y="55.5"
          textAnchor="middle"
          fill="currentColor"
          fontSize="20"
          fontWeight="700"
          letterSpacing="-0.5"
          className="font-serif"
        >
          EH
        </text>
      </svg>
    </span>
  );
};
