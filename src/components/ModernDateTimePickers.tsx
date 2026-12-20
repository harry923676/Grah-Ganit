import React, { useMemo } from 'react';
import { CalendarDays, Clock3 } from 'lucide-react';
import type { LanguageCode } from '../engine/types.ts';
import { cn } from '../lib/utils.ts';
import { DatetimePicker } from './ui/datetime-picker.tsx';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function pad4(n: number): string {
  return String(n).padStart(4, '0');
}

/** Parse YYYY-MM-DD as a local Date without UTC timezone shifting. */
function isoDateToLocalDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!match) return new Date(1991, 4, 14, 12, 0, 0);
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day, 12, 0, 0);
  if (year >= 0 && year < 100) d.setFullYear(year);
  return Number.isNaN(d.getTime()) ? new Date(1991, 4, 14, 12, 0, 0) : d;
}

/** Format a local Date back to YYYY-MM-DD. */
function localDateToIso(date: Date): string {
  return `${pad4(date.getFullYear())}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Parse HH:mm[:ss] as a local Date on a stable reference day. */
function hmsToLocalDate(hms: string): Date {
  const parts = (hms || '08:45:00').split(':').map((p) => Number(p));
  const h = Number.isFinite(parts[0]) ? Math.max(0, Math.min(23, parts[0])) : 8;
  const m = Number.isFinite(parts[1]) ? Math.max(0, Math.min(59, parts[1])) : 45;
  const s = Number.isFinite(parts[2]) ? Math.max(0, Math.min(59, parts[2])) : 0;
  return new Date(2000, 0, 1, h, m, s);
}

/** Format a local Date back to HH:mm:ss (24-hour). */
function localDateToHms(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export interface ModernDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextIso: string) => void;
  language: LanguageCode;
  label?: string;
  compact?: boolean;
  className?: string;
}

export const ModernDatePicker: React.FC<ModernDatePickerProps> = ({
  value,
  onChange,
  language,
  label,
  compact = false,
  className = '',
}) => {
  const isHi = language === 'hi';
  const dateObj = useMemo(() => isoDateToLocalDate(value), [value]);

  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
          <CalendarDays className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </label>
      )}
      <DatetimePicker
        value={dateObj}
        format={[['days', 'months', 'years'], []]}
        shortMonths
        ariaLabel={label || (isHi ? 'तिथि चुनें' : 'Select date')}
        dtOptions={{
          digits: '2-digit',
          wrapAround: true,
          wheelControl: true,
          minDate: new Date(1800, 0, 1),
          maxDate: new Date(2150, 11, 31),
        }}
        onChange={(next) => {
          if (!next) return;
          const nextIso = localDateToIso(next);
          if (nextIso !== value) onChange(nextIso);
        }}
        className={cn(
          'w-full justify-between sm:justify-start sm:w-fit',
          compact ? 'min-h-[34px] py-0.5 px-1.5' : 'min-h-[40px] py-1 px-2',
        )}
      />
    </div>
  );
};

export interface ModernTimePickerProps {
  value: string; // HH:mm:ss or HH:mm
  onChange: (nextTime: string) => void;
  language: LanguageCode;
  label?: string;
  compact?: boolean;
  className?: string;
}

export const ModernTimePicker: React.FC<ModernTimePickerProps> = ({
  value,
  onChange,
  language,
  label,
  compact = false,
  className = '',
}) => {
  const isHi = language === 'hi';
  const timeObj = useMemo(() => hmsToLocalDate(value), [value]);

  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
          <Clock3 className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </label>
      )}
      <DatetimePicker
        value={timeObj}
        format={[[], ['hours', 'minutes', 'seconds', 'am/pm']]}
        ariaLabel={label || (isHi ? 'समय चुनें' : 'Select time')}
        dtOptions={{
          hour12: true,
          digits: '2-digit',
          wrapAround: true,
          wheelControl: true,
        }}
        onChange={(next) => {
          if (!next) return;
          const nextHms = localDateToHms(next);
          if (nextHms !== value) onChange(nextHms);
        }}
        className={cn(
          'w-full justify-between sm:justify-start sm:w-fit',
          compact ? 'min-h-[34px] py-0.5 px-1.5' : 'min-h-[40px] py-1 px-2',
        )}
      />
    </div>
  );
};

export interface ModernDateTimePickerProps {
  dateValue: string; // YYYY-MM-DD
  timeValue: string; // HH:mm:ss or HH:mm
  onChange: (nextDateIso: string, nextTimeHms: string) => void;
  language: LanguageCode;
  label?: string;
  compact?: boolean;
  className?: string;
}

export const ModernDateTimePicker: React.FC<ModernDateTimePickerProps> = ({
  dateValue,
  timeValue,
  onChange,
  language,
  label,
  compact = false,
  className = '',
}) => {
  const isHi = language === 'hi';

  const combinedDate = useMemo(() => {
    const d = isoDateToLocalDate(dateValue);
    const t = hmsToLocalDate(timeValue);
    const merged = new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      t.getHours(),
      t.getMinutes(),
      t.getSeconds(),
    );
    if (d.getFullYear() >= 0 && d.getFullYear() < 100) {
      merged.setFullYear(d.getFullYear());
    }
    return merged;
  }, [dateValue, timeValue]);

  return (
    <div className={cn('min-w-0', className)}>
      {label && (
        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
          <CalendarDays className="w-3.5 h-3.5 opacity-75 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </label>
      )}
      <DatetimePicker
        value={combinedDate}
        format={[
          ['days', 'months', 'years'],
          ['hours', 'minutes', 'seconds', 'am/pm'],
        ]}
        shortMonths
        ariaLabel={label || (isHi ? 'जन्म तिथि एवं समय चुनें' : 'Select date and time')}
        dtOptions={{
          hour12: true,
          digits: '2-digit',
          wrapAround: true,
          wheelControl: true,
          minDate: new Date(1800, 0, 1),
          maxDate: new Date(2150, 11, 31),
        }}
        onChange={(next) => {
          if (!next) return;
          const nextIso = localDateToIso(next);
          const nextHms = localDateToHms(next);
          if (nextIso !== dateValue || nextHms !== timeValue) {
            onChange(nextIso, nextHms);
          }
        }}
        className={cn(
          'max-w-full',
          compact ? 'min-h-[34px] py-0.5 px-1.5' : 'min-h-[40px] py-1 px-2',
        )}
      />
    </div>
  );
};
