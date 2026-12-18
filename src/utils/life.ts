export const MILLISECONDS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
export const WEEKS_PER_YEAR = 52;

export interface LifeStats {
  weeksLived: number;
  weeksRemaining: number;
  totalWeeks: number;
  currentYear: number;
}

export function getLifeStats(
  birthDate: Date,
  lifeExpectancy: number,
  now: Date = new Date(),
): LifeStats {
  const totalWeeks = Math.max(0, Math.round(lifeExpectancy * WEEKS_PER_YEAR));
  const weeksLived = Math.max(
    0,
    Math.floor((now.getTime() - birthDate.getTime()) / MILLISECONDS_PER_WEEK),
  );
  const weeksRemaining = Math.max(0, totalWeeks - weeksLived);

  return {
    weeksLived,
    weeksRemaining,
    totalWeeks,
    currentYear: now.getFullYear(),
  };
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Formats a date as `YYYY-MM-DD` using local calendar fields, so `<input
 * type="date">` values never shift a day due to UTC conversion.
 */
export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
