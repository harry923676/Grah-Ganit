import React, { forwardRef, useCallback } from 'react';
import { useTimescape, type Options } from 'timescape/react';
import { SHORT_MONTHS_EN } from '../../engine/astronomy.ts';
import { cn } from '../../lib/utils.ts';
import { Input } from './input.tsx';

const timePickerInputBase =
  'p-1 inline tabular-nums h-fit border-none outline-none select-none content-box caret-transparent rounded-sm min-w-8 text-center text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 shadow-none focus:bg-zinc-900/15 dark:focus:bg-white/20 focus-visible:ring-0 focus-visible:outline-none';
const timePickerSeparatorBase =
  'text-xs text-zinc-400 dark:text-zinc-500 select-none shrink-0';

export type DateFormat = 'days' | 'months' | 'years';
export type TimeFormat = 'hours' | 'minutes' | 'seconds' | 'am/pm';

export type DateTimeArray<T extends DateFormat | TimeFormat> = T[];
export type DateTimeFormatDefaults = [
  DateTimeArray<DateFormat>,
  DateTimeArray<TimeFormat>,
];

const DEFAULTS: DateTimeFormatDefaults = [
  ['days', 'months', 'years'],
  ['hours', 'minutes', 'am/pm'],
];

type TimescapeReturn = ReturnType<typeof useTimescape>;
export type InputPlaceholders = Record<DateFormat | TimeFormat, string>;

const INPUT_PLACEHOLDERS: InputPlaceholders = {
  months: 'MMM',
  days: 'DD',
  years: 'YYYY',
  hours: 'HH',
  minutes: 'MM',
  seconds: 'SS',
  'am/pm': 'AM/PM',
};

function setMonthSafe(base: Date, nextMonthIdx: number): Date {
  const year = base.getFullYear();
  const maxDay = new Date(year, nextMonthIdx + 1, 0).getDate();
  const day = Math.min(base.getDate(), maxDay);
  const updated = new Date(
    year,
    nextMonthIdx,
    day,
    base.getHours(),
    base.getMinutes(),
    base.getSeconds(),
    base.getMilliseconds(),
  );
  if (year >= 0 && year < 100) updated.setFullYear(year);
  return updated;
}

const DatetimeGrid = forwardRef<
  HTMLDivElement,
  {
    format: DateTimeFormatDefaults;
    className?: string;
    timescape: Pick<TimescapeReturn, 'getRootProps' | 'getInputProps'>;
    placeholders: InputPlaceholders;
    ariaLabel?: string;
    shortMonths?: boolean;
    value?: Date | null;
    onMonthSelect?: (monthIdx: number) => void;
  }
>(
  (
    {
      format,
      className,
      timescape,
      placeholders,
      ariaLabel,
      shortMonths = false,
      value,
      onMonthSelect,
    },
    ref,
  ) => {
    const rootProps = timescape.getRootProps();

    const mergedRef = useCallback(
      (node: HTMLDivElement | null) => {
        rootProps.ref(node);
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      },
      [rootProps, ref],
    );

    const activeMonthIdx = value ? value.getMonth() : 0;

    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(
          'inline-flex flex-wrap sm:flex-nowrap items-center w-fit max-w-full px-1.5 py-1 border border-white/70 dark:border-white/16 bg-white/45 dark:bg-white/[0.07] backdrop-blur-xl backdrop-saturate-150 rounded-xl gap-0.5 sm:gap-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_2px_8px_-3px_rgba(15,23,42,0.12)] focus-within:border-blue-500/45 dark:focus-within:border-blue-400/50 focus-within:ring-2 focus-within:ring-blue-500/20 dark:focus-within:ring-blue-400/25 transition-colors selection:bg-transparent selection:text-foreground',
          className,
        )}
        ref={mergedRef}
      >
        {format?.length
          ? format.map((group, i) => (
              <React.Fragment key={i === 0 ? 'dates' : 'times'}>
                {group?.length
                  ? group.map((unit, j) => {
                      const showDateSep = i === 0 && j < group.length - 1;
                      const showTimeColon =
                        i === 1 &&
                        j < group.length - 1 &&
                        group[j + 1] !== 'am/pm';
                      const renderShortMonthSelect =
                        i === 0 && unit === 'months' && shortMonths && onMonthSelect;
                      return (
                        <React.Fragment key={unit}>
                          {renderShortMonthSelect ? (
                            <select
                              aria-label="months"
                              value={activeMonthIdx}
                              onChange={(e) => onMonthSelect(Number(e.target.value))}
                              className={cn(
                                timePickerInputBase,
                                'bg-transparent appearance-none cursor-pointer px-1 min-w-[2.95rem] font-medium',
                              )}
                            >
                              {SHORT_MONTHS_EN.map((m, idx) => (
                                <option
                                  key={m}
                                  value={idx}
                                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                                >
                                  {m}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <Input
                              aria-label={unit}
                              className={cn(timePickerInputBase, 'px-0.5 sm:px-1 min-w-[2.05rem]', {
                                'min-w-[3.15rem]': unit === 'years',
                                'min-w-[2.65rem] bg-zinc-900/10 dark:bg-white/12 font-semibold text-zinc-900 dark:text-zinc-100 px-1.5':
                                  unit === 'am/pm',
                              })}
                              {...timescape.getInputProps(unit)}
                              placeholder={placeholders[unit]}
                            />
                          )}
                          {showDateSep ? (
                            <span aria-hidden="true" className={timePickerSeparatorBase}>
                              :
                            </span>
                          ) : showTimeColon ? (
                            <span aria-hidden="true" className={timePickerSeparatorBase}>
                              :
                            </span>
                          ) : null}
                        </React.Fragment>
                      );
                    })
                  : null}
                {format[0]?.length && format[1]?.length && i === 0 ? (
                  <span
                    aria-hidden="true"
                    className={cn(timePickerSeparatorBase, 'opacity-35 text-lg px-0.5')}
                  >
                    |
                  </span>
                ) : null}
              </React.Fragment>
            ))
          : null}
      </div>
    );
  },
);

DatetimeGrid.displayName = 'DatetimeGrid';

export interface DatetimePickerProps {
  value?: Date | null;
  format?: DateTimeFormatDefaults;
  placeholders?: InputPlaceholders;
  onChange?: (date: Date | undefined) => void;
  dtOptions?: Omit<Options, 'onDateChange'>;
  className?: string;
  ariaLabel?: string;
  shortMonths?: boolean;
}

const DEFAULT_TS_OPTIONS: Omit<Options, 'onDateChange'> = {
  hour12: true,
  digits: '2-digit',
  wrapAround: true,
  wheelControl: true,
};

export const DatetimePicker = forwardRef<HTMLDivElement, DatetimePickerProps>(
  (
    {
      value,
      format = DEFAULTS,
      placeholders,
      dtOptions,
      onChange,
      className,
      ariaLabel,
      shortMonths = true,
    },
    ref,
  ) => {
    const handleDateChange = useCallback(
      (nextDate: Date | null) => {
        onChange?.(nextDate ?? undefined);
      },
      [onChange],
    );

    const handleMonthSelect = useCallback(
      (monthIdx: number) => {
        const base = value ?? new Date();
        onChange?.(setMonthSafe(base, monthIdx));
      },
      [value, onChange],
    );

    const timescape = useTimescape({
      ...DEFAULT_TS_OPTIONS,
      ...dtOptions,
      ...(value !== undefined ? { date: value } : {}),
      onDateChange: handleDateChange,
    });

    return (
      <DatetimeGrid
        format={format}
        className={className}
        timescape={timescape}
        placeholders={placeholders ?? INPUT_PLACEHOLDERS}
        ariaLabel={ariaLabel}
        shortMonths={shortMonths}
        value={value}
        onMonthSelect={handleMonthSelect}
        ref={ref}
      />
    );
  },
);

DatetimePicker.displayName = 'DatetimePicker';
