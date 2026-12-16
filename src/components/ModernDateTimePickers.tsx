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
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`w-full group flex items-center justify-between gap-2 rounded-lg border transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]/40 dark:focus-visible:ring-[#F59E0B]/40 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
        } ${
          open
            ? 'border-[#9A3412] dark:border-[#D97706] bg-white dark:bg-[#1E1A16] shadow-sm'
            : 'border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815] hover:border-[#B8AA94] dark:hover:border-[#4B4339]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <CalendarIcon className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#F59E0B] shrink-0" />
          <span className="font-mono tabular-nums font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">
            {displayLabel}
          </span>
        </span>
        {!compact && (
          <span className="text-[11px] text-[#7C7163] dark:text-[#8F867A] whitespace-nowrap shrink-0">
            {weekdayLabel}
          </span>
        )}
      </button>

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
                  <button
                    type="button"
                    aria-label="Previous"
                    onClick={() => {
                      if (viewMode === 'days') stepMonth(-1);
                      else if (viewMode === 'months') setViewYear((y) => y - 1);
                      else setDecadeStart((d) => Math.max(1800, d - 12));
                    }}
                    className="p-1.5 rounded-lg hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] text-[#575047] dark:text-[#B8AFA3] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setViewMode(viewMode === 'months' ? 'days' : 'months')}
                      className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors ${
                        viewMode === 'months'
                          ? 'bg-[#9A3412]/12 dark:bg-[#D97706]/20 text-[#9A3412] dark:text-[#F59E0B]'
                          : 'hover:bg-[#EFE9DC] dark:hover:bg-[#26211C]'
                      }`}
                    >
                      {MONTH_NAMES_EN[viewMonth]}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDecadeStart(Math.floor(viewYear / 12) * 12);
                        setViewMode(viewMode === 'years' ? 'days' : 'years');
                      }}
                      className={`px-2 py-1 rounded-md text-xs font-mono tabular-nums font-semibold transition-colors ${
                        viewMode === 'years'
                          ? 'bg-[#9A3412]/12 dark:bg-[#D97706]/20 text-[#9A3412] dark:text-[#F59E0B]'
                          : 'hover:bg-[#EFE9DC] dark:hover:bg-[#26211C]'
                      }`}
                    >
                      {viewMode === 'years' ? `${decadeStart}–${decadeStart + 11}` : viewYear}
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Next"
                    onClick={() => {
                      if (viewMode === 'days') stepMonth(1);
                      else if (viewMode === 'months') setViewYear((y) => y + 1);
                      else setDecadeStart((d) => Math.min(2188, d + 12));
                    }}
                    className="p-1.5 rounded-lg hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] text-[#575047] dark:text-[#B8AFA3] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Body */}
                <div className="p-3">
                  {viewMode === 'days' && (
                    <>
                      <div className="grid grid-cols-7 mb-1.5">
                        {weekdays.map((wd) => (
                          <div
                            key={wd}
                            className="h-7 flex items-center justify-center text-[11px] font-medium text-[#7C7163] dark:text-[#8F867A]"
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
                            <button
                              key={`${cell.year}-${cell.month}-${cell.day}-${idx}`}
                              type="button"
                              onClick={() => selectDate(cell.year, cell.month, cell.day)}
                              className={`h-8 w-full rounded-lg text-xs font-mono tabular-nums transition-all flex items-center justify-center relative ${
                                isSelected
                                  ? 'bg-[#9A3412] dark:bg-[#D97706] text-white font-semibold shadow-sm'
                                  : cell.inMonth
                                    ? 'text-[#1C1917] dark:text-[#F2EDE4] hover:bg-[#EFE9DC] dark:hover:bg-[#26211C]'
                                    : 'text-[#A39A8E] dark:text-[#575047] hover:bg-[#EFE9DC]/60 dark:hover:bg-[#221D18]'
                              } ${
                                isToday && !isSelected
                                  ? 'ring-1 ring-inset ring-[#9A3412]/60 dark:ring-[#F59E0B]/60 font-semibold text-[#9A3412] dark:text-[#F59E0B]'
                                  : ''
                              }`}
                            >
                              {cell.day}
                            </button>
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
                          <button
                            key={mName}
                            type="button"
                            onClick={() => {
                              setViewMonth(idx);
                              setViewMode('days');
                            }}
                            className={`py-2.5 rounded-lg text-xs font-medium transition-colors ${
                              isActive
                                ? 'bg-[#9A3412] dark:bg-[#D97706] text-white font-semibold'
                                : 'bg-[#F3EFE6]/70 dark:bg-[#1F1C18] hover:bg-[#EFE9DC] dark:hover:bg-[#2A2520]'
                            }`}
                          >
                            {mName}
                          </button>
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
                            <button
                              key={yr}
                              type="button"
                              onClick={() => {
                                setViewYear(yr);
                                setViewMode('months');
                              }}
                              className={`py-2 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                                isActive
                                  ? 'bg-[#9A3412] dark:bg-[#D97706] text-white font-semibold'
                                  : 'bg-[#F3EFE6]/70 dark:bg-[#1F1C18] hover:bg-[#EFE9DC] dark:hover:bg-[#2A2520]'
                              }`}
                            >
                              {yr}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1 pt-1 border-t border-[#E8E0D2] dark:border-[#2A2520]">
                        {[1950, 1970, 1985, 1995, 2005, 2020].map((jumpYr) => (
                          <button
                            key={jumpYr}
                            type="button"
                            onClick={() => setDecadeStart(jumpYr)}
                            className="px-2 py-0.5 text-[11px] font-mono tabular-nums rounded text-[#6B6257] dark:text-[#A39A8E] hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] hover:text-[#1C1917] dark:hover:text-[#F2EDE4]"
                          >
                            {jumpYr}s
                          </button>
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
                    className="w-28 px-2 py-1 text-[11px] font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#F2EDE4]"
                  />
                  <button
                    type="button"
                    onClick={() => selectDate(today.year, today.month, today.day)}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-md text-[#9A3412] dark:text-[#F59E0B] hover:bg-[#9A3412]/10 dark:hover:bg-[#D97706]/15 transition-colors whitespace-nowrap"
                  >
                    {language === 'hi' ? 'आज' : 'Today'}
                  </button>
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
      <div className="text-[10px] font-medium text-[#7C7163] dark:text-[#8F867A] mb-1">
        {label}
      </div>
      <button
        type="button"
        aria-label={`Increment ${label}`}
        onClick={() => onStep(1)}
        className="w-full py-0.5 flex items-center justify-center rounded-md text-[#6B6257] dark:text-[#A39A8E] hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] transition-colors"
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
      <div
        ref={listRef}
        className="w-full h-36 overflow-y-auto py-1 space-y-0.5 scroll-smooth rounded-lg bg-[#F3EFE6]/60 dark:bg-[#1D1915] border border-[#E8E0D2] dark:border-[#2A2520] px-1 my-1"
      >
        {values.map((v) => {
          const isSelected = v === selected;
          return (
            <button
              key={v}
              type="button"
              data-val={v}
              onClick={() => onSelect(v)}
              className={`w-full h-7 rounded-md font-mono tabular-nums text-xs transition-all flex items-center justify-center ${
                isSelected
                  ? 'bg-[#9A3412] dark:bg-[#D97706] text-white font-semibold shadow-sm'
                  : 'text-[#575047] dark:text-[#B8AFA3] hover:bg-[#EFE9DC] dark:hover:bg-[#2A241E] hover:text-[#1C1917] dark:hover:text-[#F2EDE4]'
              }`}
            >
              {pad2(v)}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-label={`Decrement ${label}`}
        onClick={() => onStep(-1)}
        className="w-full py-0.5 flex items-center justify-center rounded-md text-[#6B6257] dark:text-[#A39A8E] hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] transition-colors"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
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
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`w-full group flex items-center justify-between gap-2 rounded-lg border transition-all text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]/40 dark:focus-visible:ring-[#F59E0B]/40 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
        } ${
          open
            ? 'border-[#9A3412] dark:border-[#D97706] bg-white dark:bg-[#1E1A16] shadow-sm'
            : 'border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#1B1815] hover:border-[#B8AA94] dark:hover:border-[#4B4339]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Clock className="w-3.5 h-3.5 text-[#9A3412] dark:text-[#F59E0B] shrink-0" />
          <span className="font-mono tabular-nums font-medium text-[#1C1917] dark:text-[#F2EDE4] truncate">
            {triggerDisplay}
          </span>
        </span>
        {!compact && (
          <span className="text-[11px] font-mono tabular-nums text-[#7C7163] dark:text-[#8F867A] whitespace-nowrap shrink-0">
            {use24Hour ? '24h' : formatTime24(parsed.hour, parsed.minute, parsed.second).slice(0, 5)}
          </span>
        )}
      </button>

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
                      <div className="inline-flex p-0.5 rounded-md bg-[#EFE9DC] dark:bg-[#24201B]">
                        {(['AM', 'PM'] as const).map((p) => {
                          const active = (p === 'PM') === isPM;
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setHourFrom12(hour12, p === 'PM')}
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                                active
                                  ? 'bg-[#9A3412] dark:bg-[#D97706] text-white'
                                  : 'text-[#6B6257] dark:text-[#A39A8E]'
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setUse24Hour((prev) => !prev)}
                      className="px-2 py-1 text-[11px] font-mono font-medium rounded-md border border-[#D8CEBC] dark:border-[#342E27] hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] transition-colors"
                    >
                      {use24Hour ? '24H' : '12H'}
                    </button>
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
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    {[
                      { label: language === 'hi' ? 'अभी' : 'Now', fn: () => {
                        const n = new Date();
                        commit(n.getHours(), n.getMinutes(), n.getSeconds());
                      }},
                      { label: '06:00', fn: () => commit(6, 0, 0) },
                      { label: '12:00', fn: () => commit(12, 0, 0) },
                      { label: '18:00', fn: () => commit(18, 0, 0) },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={preset.fn}
                        className="px-2 py-1 rounded-md font-mono text-[#6B6257] dark:text-[#A39A8E] hover:bg-[#EFE9DC] dark:hover:bg-[#26211C] hover:text-[#1C1917] dark:hover:text-[#F2EDE4] transition-colors"
                      >
                        {preset.label}
                      </button>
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
                      className="w-24 px-2 py-1 text-[11px] font-mono tabular-nums rounded-md border border-[#D8CEBC] dark:border-[#342E27] bg-white dark:bg-[#141210] text-[#1C1917] dark:text-[#F2EDE4]"
                    />
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold rounded-md bg-[#9A3412] hover:bg-[#7C2D12] dark:bg-[#D97706] dark:hover:bg-[#B45309] text-white transition-colors"
                    >
                      <Check className="w-3 h-3" />
                      {language === 'hi' ? 'पूर्ण' : 'Done'}
                    </button>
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
