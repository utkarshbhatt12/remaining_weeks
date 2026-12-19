'use client';

import type React from 'react';
import { useEffect, useState } from 'react';

import { getLifeStats, toDateInputValue } from '../utils/life';

interface StatsSummaryProps {
  birthDate: Date;
  lifeExpectancy: number;
}

const DAYS_PER_WEEK = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const longDateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function birthdayInYear(birthDate: Date, year: number): Date {
  const month = birthDate.getMonth();
  const day = birthDate.getDate();

  // Leap-day birthdays fall back to Feb 28 in non-leap years.
  if (month === 1 && day === 29 && !isLeapYear(year)) {
    return new Date(year, 1, 28);
  }

  return new Date(year, month, day);
}

function utcDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

interface NextBirthdayInfo {
  date: Date;
  isoDate: string;
  daysAway: number;
  weeksAway: number;
  isToday: boolean;
}

export function getNextBirthdayInfo(
  birthDate: Date,
  now: Date,
): NextBirthdayInfo {
  const todayDayNumber = utcDayNumber(now);
  let year = now.getFullYear();
  let next = birthdayInYear(birthDate, year);

  if (utcDayNumber(next) < todayDayNumber) {
    year += 1;
    next = birthdayInYear(birthDate, year);
  }

  const daysAway = Math.max(
    0,
    Math.round((utcDayNumber(next) - todayDayNumber) / MS_PER_DAY),
  );

  return {
    date: next,
    isoDate: toDateInputValue(next),
    daysAway,
    weeksAway: Math.floor(daysAway / DAYS_PER_WEEK),
    isToday: daysAway === 0,
  };
}

function getAge(birthDate: Date, now: Date): { years: number; months: number } {
  // Match the birthday fallback used by the countdown so leap-day birthdays
  // count Feb 28 as their birthday in non-leap years.
  const effectiveBirthDate = birthdayInYear(birthDate, now.getFullYear());
  const totalMonths =
    (now.getFullYear() - birthDate.getFullYear()) * 12 +
    (now.getMonth() - birthDate.getMonth()) -
    (now.getDate() < effectiveBirthDate.getDate() ? 1 : 0);

  if (totalMonths < 0) {
    return { years: 0, months: 0 };
  }

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
  };
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

const StatsSummary: React.FC<StatsSummaryProps> = ({
  birthDate,
  lifeExpectancy,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout>;

    const scheduleMidnightRefresh = () => {
      const current = new Date();
      const nextMidnight = new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate() + 1,
      );
      const delay = Math.max(
        50,
        nextMidnight.getTime() - current.getTime() + 50,
      );
      midnightTimer = setTimeout(() => {
        setNow(new Date());
        scheduleMidnightRefresh();
      }, delay);
    };

    const refreshIfDayChanged = () => {
      setNow((previous) => {
        const current = new Date();
        const sameDay =
          previous.getFullYear() === current.getFullYear() &&
          previous.getMonth() === current.getMonth() &&
          previous.getDate() === current.getDate();
        return sameDay ? previous : current;
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshIfDayChanged();
      }
    };

    scheduleMidnightRefresh();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', refreshIfDayChanged);

    return () => {
      clearTimeout(midnightTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', refreshIfDayChanged);
    };
  }, []);

  const stats = getLifeStats(birthDate, lifeExpectancy, now);

  const { years, months } = getAge(birthDate, now);
  const nextBirthday = getNextBirthdayInfo(birthDate, now);

  const livedPercent =
    stats.totalWeeks > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((stats.weeksLived / stats.totalWeeks) * 100)),
        )
      : 0;
  const remainingPercent = 100 - livedPercent;

  return (
    <section
      aria-labelledby="stats-summary-heading"
      data-testid="stats-summary"
      className="bg-card text-card-foreground rounded-lg shadow-md border border-border p-4 space-y-4"
    >
      <h2 id="stats-summary-heading" className="text-lg font-semibold">
        Life Statistics
      </h2>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <div className="rounded-md border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Age
          </p>
          <p className="mt-1 text-lg font-semibold" data-testid="stats-age">
            {pluralize(years, 'year', 'years')},{' '}
            {pluralize(months, 'month', 'months')}
          </p>
        </div>

        <div className="rounded-md border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Life lived
          </p>
          <p className="mt-1 text-lg font-semibold">
            <span data-testid="stats-percent">{livedPercent}%</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {remainingPercent}% remaining
          </p>
        </div>

        <div className="rounded-md border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Weeks lived
          </p>
          <p className="mt-1 text-lg font-semibold">
            <span data-testid="stats-weeks-lived">
              {stats.weeksLived.toLocaleString()}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            of{' '}
            <span data-testid="stats-total-weeks">
              {stats.totalWeeks.toLocaleString()}
            </span>{' '}
            total weeks
          </p>
        </div>

        <div className="rounded-md border border-border bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Weeks remaining
          </p>
          <p className="mt-1 text-lg font-semibold">
            <span data-testid="stats-weeks-remaining">
              {stats.weeksRemaining.toLocaleString()}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            at {lifeExpectancy} years
          </p>
        </div>

        <div
          className="rounded-md border border-border bg-background p-3 col-span-2 md:col-span-1"
          data-testid="next-birthday"
        >
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Next birthday
          </p>
          <p className="mt-1 text-lg font-semibold">
            <time
              dateTime={nextBirthday.isoDate}
              data-testid="next-birthday-date"
            >
              {longDateFormatter.format(nextBirthday.date)}
            </time>
          </p>
          <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2">
            <span data-testid="next-birthday-days">
              {pluralize(nextBirthday.daysAway, 'day', 'days')} away
            </span>
            <span aria-hidden="true">·</span>
            <span data-testid="next-birthday-weeks">
              {pluralize(nextBirthday.weeksAway, 'week', 'weeks')} away
            </span>
            {nextBirthday.isToday && (
              <span
                data-testid="next-birthday-today"
                className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-foreground"
              >
                Today
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <div
          role="progressbar"
          aria-label="Life lived"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={livedPercent}
          aria-valuetext={`${livedPercent}% lived, ${remainingPercent}% remaining`}
          data-testid="life-progress"
          className="h-3 w-full overflow-hidden rounded-full border border-border bg-muted"
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${livedPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{livedPercent}% lived</span>
          <span>{remainingPercent}% remaining</span>
        </div>
      </div>
    </section>
  );
};

export default StatsSummary;
