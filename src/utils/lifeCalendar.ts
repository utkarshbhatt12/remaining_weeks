export const DAYS_PER_WEEK = 7;
export const MONTHS_PER_YEAR = 12;

/**
 * Adds a number of calendar months while clamping the day to the last day of
 * the target month (so Jan 31 + 1 month is Feb 28/29, and Feb 29 + 1 year is
 * Feb 28 in non-leap years).
 */
export function addMonthsClamped(date: Date, months: number): Date {
  const monthIndex = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(
    targetYear,
    targetMonth + 1,
    0,
  ).getDate();

  return new Date(
    targetYear,
    targetMonth,
    Math.min(date.getDate(), lastDayOfTargetMonth),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds(),
  );
}

/** Birthday anniversary for a given completed age, leap-year safe. */
export function getAnniversaryDate(birthDate: Date, ageYears: number): Date {
  return addMonthsClamped(birthDate, ageYears * 12);
}

/** Number of calendar days in a [start, endExclusive) range. */
export function getCalendarDays(start: Date, endExclusive: Date): number {
  const startUtc = Date.UTC(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  );
  const endUtc = Date.UTC(
    endExclusive.getFullYear(),
    endExclusive.getMonth(),
    endExclusive.getDate(),
  );
  return Math.max(
    1,
    Math.round((endUtc - startUtc) / (24 * 60 * 60 * 1000)),
  );
}

/** Completed calendar months between birth and now. */
export function completedMonths(birthDate: Date, now: Date): number {
  let months =
    (now.getFullYear() - birthDate.getFullYear()) * 12 +
    (now.getMonth() - birthDate.getMonth());

  if (addMonthsClamped(birthDate, months).getTime() > now.getTime()) {
    months -= 1;
  }

  return Math.max(0, months);
}

/** Completed calendar years between birth and now. */
export function completedYears(birthDate: Date, now: Date): number {
  let years = now.getFullYear() - birthDate.getFullYear();

  if (getAnniversaryDate(birthDate, years).getTime() > now.getTime()) {
    years -= 1;
  }

  return Math.max(0, years);
}
