import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
} from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import { LiquidButton } from './ui/button.tsx';

const MONTH_NAMES_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const MONTH_SHORT_HI = [
  'जन', 'फर', 'मार्च', 'अप्रै', 'मई', 'जून',
  'जुल', 'अग', 'सित', 'अक्टू', 'नव', 'दिस',
];
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_HI = ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'];

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((iso || '').trim());
  if (!m) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
  }
  const year = Math.max(1800, Math.min(2200, Number(m[1])));
  const month = Math.max(0, Math.min(11, Number(m[2]) - 1));
  const maxDay = new Date(year, month + 1, 0).getDate();
  const day = Math.max(1, Math.min(maxDay, Number(m[3])));
  return { year, month, day };
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month + 1)}-${pad2(day)}`;
}

function parseTimeString(raw: string): { hour: number; minute: number; second: number } {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec((raw || '').trim());
  if (!m) return { hour: 12, minute: 0, second: 0 };
  const hour = Math.max(0, Math.min(23, Number(m[1])));
  const minute = Math.max(0, Math.min(59, Number(m[2])));
  const second = m[3] !== undefined ? Math.max(0, Math.min(59, Number(m[3]))) : 0;
  return { hour, minute, second };
}

function formatTime24(hour: number, minute: number, second: number): string {
  return `${pad2(hour)}:${pad2(minute)}:${pad2(second)}`;
}

function formatTime12Display(hour: number, minute: number, second: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${pad2(h12)}:${pad2(minute)}:${pad2(second)} ${period}`;
}

interface PopoverCoords {
  top: number;
  left: number;
  placement: 'bottom' | 'top';
}

function useFloatingPopover(
  open: boolean,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
  popoverWidth: number,
  popoverHeight: number,
): PopoverCoords | null {
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const compute = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placement: 'bottom' | 'top' =
      spaceBelow >= popoverHeight || spaceBelow >= spaceAbove ? 'bottom' : 'top';

    const top =
      placement === 'bottom'
        ? Math.min(vh - popoverHeight - margin, rect.bottom + 8)
        : Math.max(margin, rect.top - popoverHeight - 8);

    let left = rect.left;
    if (left + popoverWidth > vw - margin) {
      left = Math.max(margin, rect.right - popoverWidth);
    }
    if (left + popoverWidth > vw - margin) {
      left = Math.max(margin, vw - popoverWidth - margin);
    }

    setCoords({ top, left, placement });
  }, [triggerRef, popoverWidth, popoverHeight]);

  useLayoutEffect(() => {
    if (!open) return;
    compute();
  }, [open, compute]);

  useEffect(() => {
    if (!open) return;
    const handleReposition = () => compute();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, compute]);

  return coords;
}

// ============================================================================
// MODERN DATE PICKER
// ============================================================================

export interface ModernDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextIso: string) => void;
  label?: string;
  compact?: boolean;
  language?: LanguageCode;
  className?: string;
}

export const ModernDatePicker: React.FC<ModernDatePickerProps> = ({
  value,
  onChange,
  label,
  compact = false,
  language = 'en',
  className = '',
}) => {
  const parsed = useMemo(() => parseIsoDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months' | 'years'>('days');
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const [decadeStart, setDecadeStart] = useState(Math.floor(parsed.year / 12) * 12);
  const [quickInput, setQuickInput] = useState(value);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const POPOVER_W = 312;
  const POPOVER_H = 368;
  const coords = useFloatingPopover(open, triggerRef, POPOVER_W, POPOVER_H);

  useEffect(() => {
    if (open) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setDecadeStart(Math.floor(parsed.year / 12) * 12);
      setViewMode('days');
      setQuickInput(value);
    }
  }, [open, parsed.year, parsed.month, value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ year: number; month: number; day: number; inMonth: boolean }> = [];

    for (let i = firstWeekday - 1; i >= 0; i--) {
      const pm = viewMonth === 0 ? 11 : viewMonth - 1;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ year: py, month: pm, day: prevMonthDays - i, inMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ year: viewYear, month: viewMonth, day: d, inMonth: true });
    }

    while (cells.length < 42) {
      const nextDay = cells.length - firstWeekday - daysInMonth + 1;
      const nm = viewMonth === 11 ? 0 : viewMonth + 1;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ year: ny, month: nm, day: nextDay, inMonth: false });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const today = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
  }, []);

  const displayLabel = useMemo(() => {
    const months = language === 'hi' ? MONTH_SHORT_HI : MONTH_SHORT_EN;
    return `${pad2(parsed.day)} ${months[parsed.month]} ${parsed.year}`;
  }, [parsed, language]);

  const weekdayLabel = useMemo(() => {
    const d = new Date(parsed.year, parsed.month, parsed.day);
    return d.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-US', { weekday: 'short' });
  }, [parsed, language]);

  const selectDate = (y: number, m: number, d: number) => {
    onChange(formatIsoDate(y, m, d));
    setOpen(false);
  };

  const handleQuickInputCommit = () => {
    const trimmed = quickInput.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const p = parseIsoDate(trimmed);
      onChange(formatIsoDate(p.year, p.month, p.day));
      setViewYear(p.year);
      setViewMonth(p.month);
      setOpen(false);
    }
  };

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const weekdays = language === 'hi' ? WEEKDAYS_HI : WEEKDAYS_EN;
  const monthShorts = language === 'hi' ? MONTH_SHORT_HI : MONTH_SHORT_EN;

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
          {label}
        </label>
      )}
      <LiquidButton
        ref={triggerRef}
        type="button"
        variant="outline"
        size={compact ? 'sm' : 'default'}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`w-full justify-between text-left font-normal [&>span:last-child]:w-full [&>span:last-child]:justify-between ${
          compact ? 'min-h-[32px] px-2.5 py-1 text-xs' : 'h-9 px-3 py-2 text-sm'
        } ${open ? 'ring-2 ring-ring' : ''}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarIcon className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300 shrink-0" />
          <span className="font-mono tabular-nums font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">
            {displayLabel}
          </span>
        </span>
        {!compact && (
          <span className="text-xs text-[#7C7163] dark:text-[#8F867A] whitespace-nowrap shrink-0">
            {weekdayLabel}
          </span>
        )}
      </LiquidButton>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label="Select date"
                initial={{ opacity: 0, scale: 0.96, y: coords.placement === 'bottom' ? -6 : 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: coords.placement === 'bottom' ? -4 : 4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                style={{ top: coords.top, left: coords.left, width: POPOVER_W }}
                className="fixed z-[100] rounded-xl border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5]/95 dark:bg-[#171411]/95 backdrop-blur-md shadow-2xl overflow-hidden text-[#1C1917] dark:text-[#F2EDE4]"
              >
                {/* Popover Header */}
                <div className="px-3.5 pt-3.5 pb-2.5 border-b border-[#E8E0D2] dark:border-[#2A2520] flex items-center justify-between gap-2">
                  <LiquidButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Previous"
                    onClick={() => {
                      if (viewMode === 'days') stepMonth(-1);
                      else if (viewMode === 'months') setViewYear((y) => y - 1);
                      else setDecadeStart((d) => Math.max(1800, d - 12));
                    }}
                    className="h-8 w-8"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </LiquidButton>

                  <div className="flex items-center gap-1">
                    <LiquidButton
                      type="button"
                      variant={viewMode === 'months' ? 'primary' : 'ghost'}
                      active={viewMode === 'months'}
                      size="sm"
                      onClick={() => setViewMode(viewMode === 'months' ? 'days' : 'months')}
                      className="min-h-0 h-7 px-2 py-1 text-xs font-semibold"
                    >
                      {MONTH_NAMES_EN[viewMonth]}
                    </LiquidButton>
                    <LiquidButton
                      type="button"
                      variant={viewMode === 'years' ? 'primary' : 'ghost'}
                      active={viewMode === 'years'}
                      size="sm"
                      onClick={() => {
                        setDecadeStart(Math.floor(viewYear / 12) * 12);
                        setViewMode(viewMode === 'years' ? 'days' : 'years');
                      }}
                      className="min-h-0 h-7 px-2 py-1 text-xs font-mono tabular-nums font-semibold"
                    >
                      {viewMode === 'years' ? `${decadeStart}–${decadeStart + 11}` : viewYear}
                    </LiquidButton>
                  </div>

                  <LiquidButton
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Next"
                    onClick={() => {
                      if (viewMode === 'days') stepMonth(1);
                      else if (viewMode === 'months') setViewYear((y) => y + 1);
                      else setDecadeStart((d) => Math.min(2188, d + 12));
                    }}
                    className="h-8 w-8"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </LiquidButton>
                </div>

                {/* Body */}
                <div className="p-3">
                  {viewMode === 'days' && (
                    <>
                      <div className="grid grid-cols-7 mb-1.5">
                        {weekdays.map((wd) => (
                          <div
                            key={wd}
                            className="h-7 flex items-center justify-center text-xs font-medium text-[#7C7163] dark:text-[#8F867A]"
                          >
                            {wd}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-0.5">
                        {calendarCells.map((cell, idx) => {
                          const isSelected =
                            cell.year === parsed.year &&
                            cell.month === parsed.month &&
                            cell.day === parsed.day;
                          const isToday =
                            cell.year === today.year &&
                            cell.month === today.month &&
                            cell.day === today.day;

                          return (
                            <LiquidButton
                              key={`${cell.year}-${cell.month}-${cell.day}-${idx}`}
                              type="button"
                              variant={isSelected ? 'primary' : 'ghost'}
                              active={isSelected}
                              size="sm"
                              onClick={() => selectDate(cell.year, cell.month, cell.day)}
                              className={`min-h-0 h-8 w-full px-0 py-0 text-xs font-mono tabular-nums ${
                                !isSelected && !cell.inMonth
                                  ? 'text-[#A39A8E] dark:text-[#575047]'
                                  : ''
                              } ${
                                isToday && !isSelected
                                  ? 'ring-1 ring-inset ring-zinc-900/45 dark:ring-zinc-100/45 font-semibold text-zinc-900 dark:text-zinc-100'
                                  : ''
                              }`}
                            >
                              {cell.day}
                            </LiquidButton>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {viewMode === 'months' && (
                    <div className="grid grid-cols-3 gap-2 py-2">
                      {monthShorts.map((mName, idx) => {
                        const isActive = idx === viewMonth && viewYear === parsed.year;
                        return (
                          <LiquidButton
                            key={mName}
                            type="button"
                            variant={isActive ? 'primary' : 'default'}
                            active={isActive}
                            size="sm"
                            onClick={() => {
                              setViewMonth(idx);
                              setViewMode('days');
                            }}
                            className="min-h-0 w-full py-2 text-xs font-medium"
                          >
                            {mName}
                          </LiquidButton>
                        );
                      })}
                    </div>
                  )}

                  {viewMode === 'years' && (
                    <div className="space-y-2.5 py-1">
                      <div className="grid grid-cols-3 gap-1.5">
                        {Array.from({ length: 12 }, (_, i) => decadeStart + i).map((yr) => {
                          const isActive = yr === parsed.year;
                          return (
                            <LiquidButton
                              key={yr}
                              type="button"
                              variant={isActive ? 'primary' : 'default'}
                              active={isActive}
                              size="sm"
                              onClick={() => {
                                setViewYear(yr);
                                setViewMode('months');
                              }}
                              className="min-h-0 w-full py-1.5 text-xs font-mono tabular-nums"
                            >
                              {yr}
                            </LiquidButton>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1 pt-1 border-t border-[#E8E0D2] dark:border-[#2A2520]">
                        {[1950, 1970, 1985, 1995, 2005, 2020].map((jumpYr) => (
                          <LiquidButton
                            key={jumpYr}
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setDecadeStart(jumpYr)}
                            className="min-h-0 h-6 px-2 py-0.5 text-xs font-mono tabular-nums"
                          >
                            {jumpYr}s
                          </LiquidButton>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer: Quick ISO Type + Today */}
                <div className="px-3 py-2.5 border-t border-[#E8E0D2] dark:border-[#2A2520] bg-[#F3EFE6]/60 dark:bg-[#1C1915] flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={quickInput}
                    onChange={(e) => setQuickInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickInputCommit();
                      }
                    }}
                    onBlur={handleQuickInputCommit}
                    placeholder="YYYY-MM-DD"
                    aria-label="Type date YYYY-MM-DD"
                    className="w-32 px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#F2EDE4]"
                  />
                  <LiquidButton
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => selectDate(today.year, today.month, today.day)}
                    className="min-h-0 h-7 px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
                  >
                    {language === 'hi' ? 'आज' : 'Today'}
                  </LiquidButton>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
};

// ============================================================================
// MODERN TIME PICKER (Precision HH:MM:SS + 12H/24H Segmented Toggle + Wheels)
// ============================================================================

export interface ModernTimePickerProps {
  value: string; // HH:MM:SS or HH:MM
  onChange: (nextTime24: string) => void; // always emits HH:MM:SS
  label?: string;
  compact?: boolean;
  language?: LanguageCode;
  className?: string;
}

interface WheelColumnProps {
  label: string;
  values: number[];
  selected: number;
  onSelect: (v: number) => void;
  onStep: (delta: number) => void;
}

const TimeWheelColumn: React.FC<WheelColumnProps> = ({
  label,
  values,
  selected,
  onSelect,
  onStep,
}) => {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLButtonElement>(`[data-val="${selected}"]`);
    if (activeBtn) {
      const targetTop = activeBtn.offsetTop - el.clientHeight / 2 + activeBtn.clientHeight / 2;
      el.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    }
  }, [selected]);

  return (
    <div className="flex flex-col items-center">
      <div className="text-xs font-medium text-[#7C7163] dark:text-[#8F867A] mb-1">
        {label}
      </div>
      <LiquidButton
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Increment ${label}`}
        onClick={() => onStep(1)}
        className="w-full h-6"
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </LiquidButton>
      <div
        ref={listRef}
        className="w-full h-36 overflow-y-auto py-1 space-y-0.5 scroll-smooth rounded-lg bg-[#F3EFE6]/60 dark:bg-[#1D1915] border border-[#E8E0D2] dark:border-[#2A2520] px-1 my-1"
      >
        {values.map((v) => {
          const isSelected = v === selected;
          return (
            <LiquidButton
              key={v}
              type="button"
              data-val={v}
              variant={isSelected ? 'primary' : 'ghost'}
              active={isSelected}
              size="sm"
              onClick={() => onSelect(v)}
              className="w-full min-h-0 h-7 px-0 py-0 font-mono tabular-nums text-xs"
            >
              {pad2(v)}
            </LiquidButton>
          );
        })}
      </div>
      <LiquidButton
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Decrement ${label}`}
        onClick={() => onStep(-1)}
        className="w-full h-6"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </LiquidButton>
    </div>
  );
};

const HOURS_24 = Array.from({ length: 24 }, (_, i) => i);
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);
const SECONDS_60 = Array.from({ length: 60 }, (_, i) => i);

export const ModernTimePicker: React.FC<ModernTimePickerProps> = ({
  value,
  onChange,
  label,
  compact = false,
  language = 'en',
  className = '',
}) => {
  const parsed = useMemo(() => parseTimeString(value), [value]);
  const [open, setOpen] = useState(false);
  const [use24Hour, setUse24Hour] = useState(false);
  const [quickInput, setQuickInput] = useState(formatTime24(parsed.hour, parsed.minute, parsed.second));

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const POPOVER_W = 304;
  const POPOVER_H = 350;
  const coords = useFloatingPopover(open, triggerRef, POPOVER_W, POPOVER_H);

  useEffect(() => {
    setQuickInput(formatTime24(parsed.hour, parsed.minute, parsed.second));
  }, [parsed.hour, parsed.minute, parsed.second]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const isPM = parsed.hour >= 12;
  const hour12 = parsed.hour % 12 === 0 ? 12 : parsed.hour % 12;

  const commit = (h: number, m: number, s: number) => {
    const safeH = ((h % 24) + 24) % 24;
    const safeM = ((m % 60) + 60) % 60;
    const safeS = ((s % 60) + 60) % 60;
    onChange(formatTime24(safeH, safeM, safeS));
  };

  const setHourFrom12 = (h12: number, pm: boolean) => {
    const h24 = pm ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
    commit(h24, parsed.minute, parsed.second);
  };

  const handleQuickTimeCommit = () => {
    const trimmed = quickInput.trim();
    if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(trimmed)) {
      const p = parseTimeString(trimmed);
      commit(p.hour, p.minute, p.second);
    }
  };

  const triggerDisplay = use24Hour
    ? formatTime24(parsed.hour, parsed.minute, parsed.second)
    : formatTime12Display(parsed.hour, parsed.minute, parsed.second);

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="block text-xs font-medium text-[#575047] dark:text-[#B8AFA3] mb-1">
          {label}
        </label>
      )}
      <LiquidButton
        ref={triggerRef}
        type="button"
        variant="outline"
        size={compact ? 'sm' : 'default'}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`w-full justify-between text-left font-normal [&>span:last-child]:w-full [&>span:last-child]:justify-between ${
          compact ? 'min-h-[32px] px-2.5 py-1 text-xs' : 'h-9 px-3 py-2 text-sm'
        } ${open ? 'ring-2 ring-ring' : ''}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Clock className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300 shrink-0" />
          <span className="font-mono tabular-nums font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">
            {triggerDisplay}
          </span>
        </span>
        {!compact && (
          <span className="text-xs font-mono tabular-nums text-[#7C7163] dark:text-[#8F867A] whitespace-nowrap shrink-0">
            {use24Hour ? '24h' : formatTime24(parsed.hour, parsed.minute, parsed.second).slice(0, 5)}
          </span>
        )}
      </LiquidButton>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && coords && (
              <motion.div
                ref={popoverRef}
                role="dialog"
                aria-label="Select time"
                initial={{ opacity: 0, scale: 0.96, y: coords.placement === 'bottom' ? -6 : 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: coords.placement === 'bottom' ? -4 : 4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                style={{ top: coords.top, left: coords.left, width: POPOVER_W }}
                className="fixed z-[100] rounded-xl border border-[#D8CEBC] dark:border-[#342E27] bg-[#FBF9F5]/95 dark:bg-[#171411]/95 backdrop-blur-md shadow-2xl overflow-hidden text-[#1C1917] dark:text-[#F2EDE4]"
              >
                {/* Digital Readout + Mode Switch */}
                <div className="px-3.5 pt-3.5 pb-2.5 border-b border-[#E8E0D2] dark:border-[#2A2520] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono tabular-nums text-lg font-semibold tracking-tight text-[#1C1917] dark:text-[#F2EDE4]">
                      {use24Hour
                        ? formatTime24(parsed.hour, parsed.minute, parsed.second)
                        : formatTime12Display(parsed.hour, parsed.minute, parsed.second)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!use24Hour && (
                      <div className="inline-flex gap-0.5 p-0.5 rounded-md bg-zinc-200/60 dark:bg-zinc-800/60">
                        {(['AM', 'PM'] as const).map((p) => {
                          const active = (p === 'PM') === isPM;
                          return (
                            <LiquidButton
                              key={p}
                              type="button"
                              variant={active ? 'primary' : 'ghost'}
                              active={active}
                              size="sm"
                              onClick={() => setHourFrom12(hour12, p === 'PM')}
                              className="min-h-0 h-6 px-2 py-0.5 text-xs font-semibold"
                            >
                              {p}
                            </LiquidButton>
                          );
                        })}
                      </div>
                    )}
                    <LiquidButton
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setUse24Hour((prev) => !prev)}
                      className="min-h-0 h-7 px-2 py-1 text-xs font-mono font-medium"
                    >
                      {use24Hour ? '24H' : '12H'}
                    </LiquidButton>
                  </div>
                </div>

                {/* 3 Precision Scroll Wheels */}
                <div className="p-3 grid grid-cols-3 gap-2">
                  <TimeWheelColumn
                    label={language === 'hi' ? 'घंटा' : 'Hour'}
                    values={use24Hour ? HOURS_24 : HOURS_12}
                    selected={use24Hour ? parsed.hour : hour12}
                    onSelect={(v) => {
                      if (use24Hour) commit(v, parsed.minute, parsed.second);
                      else setHourFrom12(v, isPM);
                    }}
                    onStep={(d) => commit(parsed.hour + d, parsed.minute, parsed.second)}
                  />
                  <TimeWheelColumn
                    label={language === 'hi' ? 'मिनट' : 'Min'}
                    values={MINUTES_60}
                    selected={parsed.minute}
                    onSelect={(v) => commit(parsed.hour, v, parsed.second)}
                    onStep={(d) => commit(parsed.hour, parsed.minute + d, parsed.second)}
                  />
                  <TimeWheelColumn
                    label={language === 'hi' ? 'सेकंड' : 'Sec'}
                    values={SECONDS_60}
                    selected={parsed.second}
                    onSelect={(v) => commit(parsed.hour, parsed.minute, v)}
                    onStep={(d) => commit(parsed.hour, parsed.minute, parsed.second + d)}
                  />
                </div>

                {/* Quick Presets + Exact 24h Input + Done */}
                <div className="px-3 py-2 border-t border-[#E8E0D2] dark:border-[#2A2520] bg-[#F3EFE6]/60 dark:bg-[#1C1915] space-y-2">
                  <div className="flex items-center justify-between gap-1 text-xs">
                    {[
                      { label: language === 'hi' ? 'अभी' : 'Now', fn: () => {
                        const n = new Date();
                        commit(n.getHours(), n.getMinutes(), n.getSeconds());
                      }},
                      { label: '06:00', fn: () => commit(6, 0, 0) },
                      { label: '12:00', fn: () => commit(12, 0, 0) },
                      { label: '18:00', fn: () => commit(18, 0, 0) },
                    ].map((preset) => (
                      <LiquidButton
                        key={preset.label}
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={preset.fn}
                        className="min-h-0 h-7 px-2 py-1 text-xs font-mono"
                      >
                        {preset.label}
                      </LiquidButton>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={quickInput}
                      onChange={(e) => setQuickInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickTimeCommit();
                          setOpen(false);
                        }
                      }}
                      onBlur={handleQuickTimeCommit}
                      placeholder="HH:MM:SS"
                      aria-label="Type 24-hour time HH:MM:SS"
                      className="w-28 px-2 py-1 text-xs font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#F2EDE4]"
                    />
                    <LiquidButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setOpen(false)}
                      className="min-h-0 h-7 px-3 py-1 text-xs font-semibold"
                    >
                      <Check className="w-3 h-3" />
                      {language === 'hi' ? 'पूर्ण' : 'Done'}
                    </LiquidButton>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
};
