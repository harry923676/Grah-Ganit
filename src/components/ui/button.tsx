import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils.ts';

const buttonVariants = cva(
  'inline-flex items-center cursor-pointer justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive:
          'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        cool: 'dark:inset-shadow-2xs dark:inset-shadow-white/10 bg-linear-to-t border border-b-2 border-zinc-950/40 from-primary to-primary/85 shadow-md shadow-primary/20 ring-1 ring-inset ring-white/25 transition-[filter] duration-200 hover:brightness-110 active:brightness-90 dark:border-x-0 text-primary-foreground dark:border-t-0 dark:border-primary/50 dark:ring-white/5',
        outline:
          'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-md px-8',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';

const liquidbuttonVariants = cva(
  'liquid-glass-btn relative isolate inline-flex items-center justify-center cursor-pointer gap-1.5 whitespace-nowrap rounded-md text-xs font-medium overflow-hidden transition-[color,box-shadow,transform,background-color] duration-200 select-none outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-white/75 text-zinc-900 hover:bg-white/90 hover:scale-[1.02] active:scale-[0.98] dark:bg-white/[0.09] dark:text-zinc-100 dark:hover:bg-white/[0.16]',
        primary:
          'bg-zinc-900/90 text-white hover:bg-zinc-900 hover:scale-[1.02] active:scale-[0.98] dark:bg-zinc-100/92 dark:text-zinc-950 dark:hover:bg-white',
        destructive:
          'bg-destructive/90 text-destructive-foreground hover:bg-destructive hover:scale-[1.02] active:scale-[0.98]',
        outline:
          'border border-input bg-white/55 text-zinc-900 hover:bg-white/85 dark:bg-white/[0.04] dark:text-zinc-100 dark:hover:bg-white/[0.11]',
        secondary:
          'bg-zinc-200/72 text-zinc-900 hover:bg-zinc-200/92 dark:bg-zinc-800/78 dark:text-zinc-100 dark:hover:bg-zinc-700/86',
        ghost:
          'bg-transparent text-zinc-700 hover:bg-white/65 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/[0.09] dark:hover:text-white',
        link: 'bg-transparent text-primary underline-offset-4 hover:underline shadow-none',
      },
      size: {
        default: 'h-9 px-4 py-2 text-xs sm:text-sm',
        sm: 'min-h-[34px] h-auto px-3 py-1.5 text-xs',
        lg: 'h-10 rounded-md px-6 text-sm',
        xl: 'h-12 rounded-md px-8 text-sm',
        xxl: 'h-14 rounded-md px-10 text-base',
        icon: 'h-9 w-9 p-0',
      },
      active: {
        true: 'bg-zinc-900/92 text-white hover:bg-zinc-900 dark:bg-white/92 dark:text-zinc-950 dark:hover:bg-white font-semibold',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
      active: false,
    },
  },
);

export interface LiquidButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof liquidbuttonVariants> {
  asChild?: boolean;
  /** Keep glass sheen visible even on ghost/link buttons when active or hovered. */
  subtle?: boolean;
}

const LiquidButton = React.forwardRef<HTMLButtonElement, LiquidButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      active = false,
      asChild = false,
      subtle = false,
      children,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const Comp = asChild ? Slot : 'button';
    const isPlainLink = variant === 'link';
    const isQuietGhost = variant === 'ghost' && !active;

    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        data-slot="liquid-button"
        data-active={active ? 'true' : undefined}
        className={cn(
          liquidbuttonVariants({ variant, size, active }),
          className,
        )}
        {...props}
      >
        {!isPlainLink && (
          <>
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-0 z-0 rounded-[inherit] transition-shadow duration-200',
                active
                  ? 'liquid-glass-shadow-active'
                  : isQuietGhost || subtle
                    ? 'shadow-none'
                    : 'liquid-glass-shadow',
              )}
            />
            {!isQuietGhost && !subtle && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 isolate -z-10 overflow-hidden rounded-[inherit] liquid-glass-backdrop"
              />
            )}
          </>
        )}
        <span className="relative z-10 inline-flex min-w-0 max-w-full items-center justify-center gap-1.5">
          {children}
        </span>
      </Comp>
    );
  },
);
LiquidButton.displayName = 'LiquidButton';

type MetalColorVariant = 'default' | 'primary' | 'success' | 'error' | 'gold' | 'bronze';

const METAL_VARIANT_MAP: Record<
  MetalColorVariant,
  { outer: string; inner: string; text: string }
> = {
  default: {
    outer: 'bg-gradient-to-b from-[#171717] via-[#71717A] to-[#D4D4D8] dark:from-[#E4E4E7] dark:via-[#71717A] dark:to-[#27272A]',
    inner: 'bg-gradient-to-b from-[#FAFAFA] via-[#D4D4D8] to-[#E4E4E7] dark:from-[#3F3F46] dark:via-[#27272A] dark:to-[#18181B]',
    text: 'text-zinc-900 dark:text-zinc-100',
  },
  primary: {
    outer: 'bg-gradient-to-b from-[#09090B] via-[#3F3F46] to-[#A1A1AA]',
    inner: 'bg-gradient-to-b from-[#52525B] via-[#27272A] to-[#18181B]',
    text: 'text-white',
  },
  success: {
    outer: 'bg-gradient-to-b from-[#064E3B] via-[#059669] to-[#6EE7B7]',
    inner: 'bg-gradient-to-b from-[#10B981] via-[#047857] to-[#065F46]',
    text: 'text-white',
  },
  error: {
    outer: 'bg-gradient-to-b from-[#7F1D1D] via-[#DC2626] to-[#FCA5A5]',
    inner: 'bg-gradient-to-b from-[#EF4444] via-[#B91C1C] to-[#991B1B]',
    text: 'text-white',
  },
  gold: {
    outer: 'bg-gradient-to-b from-[#78350F] via-[#D97706] to-[#FDE68A]',
    inner: 'bg-gradient-to-b from-[#F59E0B] via-[#B45309] to-[#92400E]',
    text: 'text-amber-50',
  },
  bronze: {
    outer: 'bg-gradient-to-b from-[#431407] via-[#9A3412] to-[#FDBA74]',
    inner: 'bg-gradient-to-b from-[#C2410C] via-[#9A3412] to-[#7C2D12]',
    text: 'text-orange-50',
  },
};

export interface MetalButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: MetalColorVariant;
}

const MetalButton = React.forwardRef<HTMLButtonElement, MetalButtonProps>(
  ({ children, className, variant = 'default', type = 'button', ...props }, ref) => {
    const palette = METAL_VARIANT_MAP[variant] ?? METAL_VARIANT_MAP.default;

    return (
      <div
        className={cn(
          'relative inline-flex rounded-md p-[1.25px] shadow-[0_3px_8px_rgba(0,0,0,0.2)] transition-transform duration-200 hover:scale-[1.01] active:scale-[0.98]',
          palette.outer,
        )}
      >
        <button
          ref={ref}
          type={type}
          className={cn(
            'relative inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[5px] px-4 text-xs sm:text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_2px_rgba(0,0,0,0.28)] transition-[filter] duration-200 hover:brightness-105 active:brightness-95',
            palette.inner,
            palette.text,
            className,
          )}
          {...props}
        >
          {children}
        </button>
      </div>
    );
  },
);
MetalButton.displayName = 'MetalButton';

/**
 * Shared SVG refraction filter mounted once at the application root.
 * Keeping a single global instance prevents duplicate SVG IDs and avoids
 * Android WebView overhead across ~90 LiquidButton controls.
 */
function LiquidGlassFilter() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 overflow-hidden opacity-0"
      focusable="false"
    >
      <defs>
        <filter
          id="container-glass"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.05 0.05"
            numOctaves="1"
            seed="1"
            result="turbulence"
          />
          <feGaussianBlur in="turbulence" stdDeviation="2" result="blurredNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="blurredNoise"
            scale="70"
            xChannelSelector="R"
            yChannelSelector="B"
            result="displaced"
          />
          <feGaussianBlur in="displaced" stdDeviation="4" result="finalBlur" />
          <feComposite in="finalBlur" in2="finalBlur" operator="over" />
        </filter>
      </defs>
    </svg>
  );
}

export {
  Button,
  buttonVariants,
  LiquidButton,
  liquidbuttonVariants,
  MetalButton,
  LiquidGlassFilter,
};
