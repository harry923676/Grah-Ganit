import * as React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps, type Transition, type Variants } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/utils.ts';

export interface MenuItem {
  id?: string;
  icon: LucideIcon | React.FC<{ className?: string }>;
  label: string;
  href: string;
  gradient: string;
  iconColor: string;
  hoverIconColor?: string;
}

export interface MenuBarProps extends Omit<HTMLMotionProps<'nav'>, 'children'> {
  items: MenuItem[];
  activeItem?: string;
  theme?: 'light' | 'dark';
  compact?: boolean;
  onItemClick?: (label: string, item: MenuItem) => void;
}

const itemVariants: Variants = {
  initial: { rotateX: 0, opacity: 1 },
  hover: { rotateX: -90, opacity: 0 },
};

const backVariants: Variants = {
  initial: { rotateX: 90, opacity: 0 },
  hover: { rotateX: 0, opacity: 1 },
};

const reducedItemVariants: Variants = {
  initial: { opacity: 1 },
  hover: { opacity: 1 },
};

const glowVariants: Variants = {
  initial: { opacity: 0, scale: 0.8 },
  hover: {
    opacity: 1,
    scale: 2,
    transition: {
      opacity: { duration: 0.5, ease: [0.4, 0, 0.2, 1] },
      scale: { duration: 0.5, type: 'spring', stiffness: 300, damping: 25 },
    },
  },
};

const navGlowVariants: Variants = {
  initial: { opacity: 0 },
  hover: {
    opacity: 1,
    transition: {
      duration: 0.5,
      ease: [0.4, 0, 0.2, 1],
    },
  },
};

const sharedTransition: Transition = {
  type: 'spring',
  stiffness: 100,
  damping: 20,
};

export const MenuBar = React.forwardRef<HTMLElement, MenuBarProps>(
  ({ className, items, activeItem, theme, compact = false, onItemClick, ...props }, ref) => {
    const prefersReducedMotion = useReducedMotion();
    const isDarkTheme =
      theme !== undefined
        ? theme === 'dark'
        : typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

    const navRadialGlow = isDarkTheme
      ? 'radial-gradient(circle, transparent 0%, rgba(96,165,250,0.22) 30%, rgba(192,132,252,0.22) 60%, rgba(248,113,113,0.18) 85%, transparent 100%)'
      : 'radial-gradient(circle, transparent 0%, rgba(96,165,250,0.16) 30%, rgba(192,132,252,0.16) 60%, rgba(248,113,113,0.12) 85%, transparent 100%)';

    const padCls = compact
      ? 'px-2.5 py-1.5 gap-1.5 text-xs'
      : 'px-2.5 lg:px-3.5 py-1.5 gap-1.5 lg:gap-2 text-xs lg:text-sm';

    return (
      <motion.nav
        ref={ref}
        className={cn(
          'rounded-2xl bg-gradient-to-b from-white/50 to-white/24 dark:from-white/[0.11] dark:to-white/[0.04] backdrop-blur-2xl backdrop-saturate-150 border border-white/65 dark:border-white/16 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_4px_14px_-6px_rgba(15,23,42,0.16)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_16px_-6px_rgba(0,0,0,0.48)] relative overflow-hidden w-fit max-w-full',
          compact ? 'p-1' : 'p-1.5',
          className,
        )}
        initial="initial"
        whileHover="hover"
        {...props}
      >
        <motion.div
          aria-hidden="true"
          className="absolute -inset-2 rounded-3xl z-0 pointer-events-none"
          style={{ background: navRadialGlow }}
          variants={navGlowVariants}
        />
        <ul className="flex items-center gap-1 lg:gap-1.5 relative z-10 flex-nowrap">
          {items.map((item) => {
            const Icon = item.icon;
            const key = item.id ?? item.label;
            const isActive = item.id === activeItem || item.label === activeItem;

            return (
              <motion.li key={key} className="relative shrink-0">
                <button
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onItemClick?.(item.label, item)}
                  className="block w-full cursor-pointer whitespace-nowrap rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30 dark:focus-visible:ring-white/30"
                >
                  <motion.div
                    className="block rounded-xl overflow-visible group relative"
                    style={{ perspective: '600px' }}
                    whileHover="hover"
                    initial="initial"
                  >
                    <motion.div
                      aria-hidden="true"
                      className="absolute inset-0 z-0 pointer-events-none"
                      variants={glowVariants}
                      animate={isActive ? 'hover' : 'initial'}
                      style={{
                        background: item.gradient,
                        opacity: isActive ? 1 : 0,
                        borderRadius: '16px',
                      }}
                    />
                    <motion.div
                      className={cn(
                        'flex items-center relative z-10 bg-transparent transition-colors rounded-xl font-medium',
                        padCls,
                        isActive
                          ? 'text-zinc-950 dark:text-white font-semibold'
                          : 'text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white',
                      )}
                      variants={prefersReducedMotion ? reducedItemVariants : itemVariants}
                      transition={sharedTransition}
                      style={{
                        transformStyle: 'preserve-3d',
                        transformOrigin: 'center bottom',
                      }}
                    >
                      <span
                        className={cn(
                          'transition-colors duration-300 shrink-0',
                          isActive ? item.iconColor : 'text-zinc-800 dark:text-zinc-200',
                          item.hoverIconColor,
                        )}
                      >
                        <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
                      </span>
                      <span>{item.label}</span>
                    </motion.div>
                    {!prefersReducedMotion && (
                      <motion.div
                        aria-hidden="true"
                        className={cn(
                          'flex items-center absolute inset-0 z-10 bg-transparent transition-colors rounded-xl font-semibold',
                          padCls,
                          isActive
                            ? 'text-zinc-950 dark:text-white'
                            : 'text-zinc-700 dark:text-zinc-200 group-hover:text-zinc-950 dark:group-hover:text-white',
                        )}
                        variants={backVariants}
                        transition={sharedTransition}
                        style={{
                          transformStyle: 'preserve-3d',
                          transformOrigin: 'center top',
                          rotateX: 90,
                        }}
                      >
                        <span
                          className={cn(
                            'transition-colors duration-300 shrink-0',
                            isActive ? item.iconColor : 'text-zinc-800 dark:text-zinc-200',
                            item.hoverIconColor,
                          )}
                        >
                          <Icon className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden="true" />
                        </span>
                        <span>{item.label}</span>
                      </motion.div>
                    )}
                  </motion.div>
                </button>
              </motion.li>
            );
          })}
        </ul>
      </motion.nav>
    );
  },
);

MenuBar.displayName = 'MenuBar';
