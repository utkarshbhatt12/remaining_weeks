import { expect, test } from '@playwright/test';

import {
  addDays,
  getLifeStats,
  MILLISECONDS_PER_WEEK,
  toDateInputValue,
  WEEKS_PER_YEAR,
} from '../src/utils/life';

const DAY_MS = 24 * 60 * 60 * 1000;

test.describe('life constants', () => {
  test('MILLISECONDS_PER_WEEK equals 7 days in milliseconds', () => {
    expect(MILLISECONDS_PER_WEEK).toBe(7 * DAY_MS);
    expect(MILLISECONDS_PER_WEEK).toBe(604_800_000);
  });

  test('WEEKS_PER_YEAR is 52', () => {
    expect(WEEKS_PER_YEAR).toBe(52);
  });
});

test.describe('getLifeStats totals', () => {
  test('totalWeeks rounds integer life expectancy times 52', () => {
    const birth = new Date('2000-01-01T00:00:00Z');
    const now = new Date('2024-01-01T00:00:00Z');

    expect(getLifeStats(birth, 80, now).totalWeeks).toBe(4160);
    expect(getLifeStats(birth, 1, now).totalWeeks).toBe(52);
    expect(getLifeStats(birth, 0, now).totalWeeks).toBe(0);
  });

  test('totalWeeks rounds fractional life expectancy', () => {
    const birth = new Date('2000-01-01T00:00:00Z');
    const now = new Date('2000-01-01T00:00:00Z');

    // Fractional expectancies round to the nearest week.
    expect(getLifeStats(birth, 1.009, now).totalWeeks).toBe(52); // 52.468
    expect(getLifeStats(birth, 1.01, now).totalWeeks).toBe(53); // 52.52
    expect(getLifeStats(birth, 80.5, now).totalWeeks).toBe(4186); // 4186.0
  });

  test('totalWeeks is clamped to zero for negative life expectancy', () => {
    const birth = new Date('2000-01-01T00:00:00Z');
    const now = new Date('2000-01-01T00:00:00Z');

    expect(getLifeStats(birth, -5, now).totalWeeks).toBe(0);
    expect(getLifeStats(birth, -0.01, now).totalWeeks).toBe(0);
  });
});

test.describe('getLifeStats weeksLived', () => {
  const birth = new Date('2024-01-01T00:00:00Z');

  test('is zero at the exact birth week start and for 6 full days', () => {
    expect(getLifeStats(birth, 80, birth).weeksLived).toBe(0);
    expect(getLifeStats(birth, 80, new Date(birth.getTime() + 6 * DAY_MS)).weeksLived).toBe(0);
    expect(
      getLifeStats(birth, 80, new Date(birth.getTime() + MILLISECONDS_PER_WEEK - 1)).weeksLived,
    ).toBe(0);
  });

  test('floors at the exact 7-day boundary', () => {
    const now = new Date(birth.getTime() + MILLISECONDS_PER_WEEK);
    expect(getLifeStats(birth, 80, now).weeksLived).toBe(1);
  });

  test('floors 13 days to 1 week and 14 days to 2 weeks', () => {
    expect(getLifeStats(birth, 80, new Date(birth.getTime() + 13 * DAY_MS)).weeksLived).toBe(1);
    expect(getLifeStats(birth, 80, new Date(birth.getTime() + 14 * DAY_MS)).weeksLived).toBe(2);
  });

  test('clamps weeksLived to zero when now is before birthDate', () => {
    const now = new Date(birth.getTime() - 30 * DAY_MS);
    expect(getLifeStats(birth, 80, now).weeksLived).toBe(0);
  });
});

test.describe('getLifeStats weeksRemaining', () => {
  const birth = new Date('2024-01-01T00:00:00Z');

  test('equals totalWeeks minus weeksLived', () => {
    const now = new Date(birth.getTime() + 10 * MILLISECONDS_PER_WEEK);
    const stats = getLifeStats(birth, 1, now);

    expect(stats.totalWeeks).toBe(52);
    expect(stats.weeksLived).toBe(10);
    expect(stats.weeksRemaining).toBe(42);
  });

  test('clamps to zero once life expectancy has passed', () => {
    const now = new Date(birth.getTime() + 60 * MILLISECONDS_PER_WEEK);
    const stats = getLifeStats(birth, 1, now);

    expect(stats.weeksLived).toBe(60);
    expect(stats.totalWeeks).toBe(52);
    expect(stats.weeksRemaining).toBe(0);
  });

  test('is totalWeeks at birth and zero when life expectancy is zero', () => {
    expect(getLifeStats(birth, 2, birth).weeksRemaining).toBe(104);
    expect(getLifeStats(birth, 0, birth).weeksRemaining).toBe(0);
  });
});

test.describe('getLifeStats currentYear', () => {
  test('uses the local calendar year of now', () => {
    const birth = new Date(2000, 0, 1);
    const now = new Date(2024, 5, 15, 12, 0, 0);

    expect(getLifeStats(birth, 80, now).currentYear).toBe(2024);
    expect(getLifeStats(birth, 80, new Date(1999, 11, 31, 23, 59, 59)).currentYear).toBe(1999);
  });
});

test.describe('getLifeStats leap years and spans', () => {
  test('counts weeks across a leap-day span from 2000-02-29 to 2024-02-29', () => {
    const birth = new Date('2000-02-29T00:00:00Z');
    const now = new Date('2024-02-29T00:00:00Z');
    const expectedWeeks = Math.floor(
      (now.getTime() - birth.getTime()) / MILLISECONDS_PER_WEEK,
    );

    const stats = getLifeStats(birth, 80, now);
    expect(stats.weeksLived).toBe(expectedWeeks);
    expect(stats.weeksRemaining).toBe(stats.totalWeeks - expectedWeeks);
  });

  test('handles a span crossing leap day 2024-02-29', () => {
    const birth = new Date('2024-02-28T00:00:00Z');
    const now = new Date('2024-03-06T00:00:00Z');

    // 2024 is a leap year: 2024-02-28 -> 2024-03-06 is 7 days.
    expect((now.getTime() - birth.getTime()) / DAY_MS).toBe(7);
    expect(getLifeStats(birth, 80, now).weeksLived).toBe(1);
  });
});

test.describe('getLifeStats default now parameter', () => {
  test('defaults to the current date when now is omitted', () => {
    const before = Date.now();
    const birth = new Date(before - 10 * MILLISECONDS_PER_WEEK);
    const stats = getLifeStats(birth, 80);
    const after = Date.now();

    expect(stats.weeksLived).toBeGreaterThanOrEqual(10);
    expect(stats.weeksLived).toBeLessThanOrEqual(11);
    expect([new Date(before).getFullYear(), new Date(after).getFullYear()]).toContain(
      stats.currentYear,
    );
  });
});

test.describe('addDays', () => {
  test('adds one day across a leap-year February boundary', () => {
    const feb28 = new Date(2024, 1, 28, 12, 30);
    const result = addDays(feb28, 1);

    expect(result.getFullYear()).toBe(2024);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(29);
    expect(result.getHours()).toBe(12);
    expect(result.getMinutes()).toBe(30);

    const mar1 = addDays(feb28, 2);
    expect(mar1.getFullYear()).toBe(2024);
    expect(mar1.getMonth()).toBe(2);
    expect(mar1.getDate()).toBe(1);
  });

  test('adds one day across a non-leap-year February boundary', () => {
    const feb28 = new Date(2023, 1, 28);
    const result = addDays(feb28, 1);

    expect(result.getFullYear()).toBe(2023);
    expect(result.getMonth()).toBe(2);
    expect(result.getDate()).toBe(1);
  });

  test('adds one day across a year boundary', () => {
    const dec31 = new Date(2024, 11, 31);
    const result = addDays(dec31, 1);

    expect(result.getFullYear()).toBe(2025);
    expect(result.getMonth()).toBe(0);
    expect(result.getDate()).toBe(1);
  });

  test('subtracts days with negative values', () => {
    const jan1 = new Date(2024, 0, 1);
    const result = addDays(jan1, -1);

    expect(result.getFullYear()).toBe(2023);
    expect(result.getMonth()).toBe(11);
    expect(result.getDate()).toBe(31);

    const weekEarlier = addDays(new Date(2024, 0, 15), -7);
    expect(weekEarlier.getFullYear()).toBe(2024);
    expect(weekEarlier.getMonth()).toBe(0);
    expect(weekEarlier.getDate()).toBe(8);
  });

  test('returns a new Date and does not mutate the original', () => {
    const original = new Date(2024, 0, 10, 8, 15, 0, 0);
    const originalTime = original.getTime();
    const result = addDays(original, 5);

    expect(result).not.toBe(original);
    expect(original.getTime()).toBe(originalTime);
    expect(result.getDate()).toBe(15);
    expect(result.getHours()).toBe(8);
    expect(result.getMinutes()).toBe(15);
  });
});

test.describe('toDateInputValue', () => {
  test('formats local dates as zero-padded YYYY-MM-DD', () => {
    expect(toDateInputValue(new Date(2024, 0, 5))).toBe('2024-01-05');
    expect(toDateInputValue(new Date(2024, 11, 31))).toBe('2024-12-31');
    expect(toDateInputValue(new Date(2023, 8, 9, 23, 59, 59))).toBe('2023-09-09');
    expect(toDateInputValue(new Date(2000, 1, 29))).toBe('2000-02-29');
  });

  test('preserves local midnight dates without shifting a day', () => {
    const midnight = new Date(2024, 0, 1, 0, 0, 0, 0);
    expect(toDateInputValue(midnight)).toBe('2024-01-01');

    const lateEvening = new Date(2024, 5, 15, 23, 59, 59, 999);
    expect(toDateInputValue(lateEvening)).toBe('2024-06-15');
  });

  test('matches the local calendar fields of the date', () => {
    const date = new Date(2025, 3, 7, 12, 0, 0);
    const expected = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');

    expect(toDateInputValue(date)).toBe(expected);
  });
});
