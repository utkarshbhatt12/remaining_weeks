import { useEffect, useState } from 'react';

const isSameLocalDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/**
 * Returns the current time, refreshing at local midnight and whenever the tab
 * becomes visible/focused again after the calendar day has changed.
 */
export function useNow(): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    let timerId: number | undefined;

    const scheduleMidnightRefresh = () => {
      const current = new Date();
      const nextMidnight = new Date(current);
      nextMidnight.setHours(24, 0, 0, 0);
      const delay = Math.max(
        1000,
        nextMidnight.getTime() - current.getTime() + 100,
      );

      timerId = window.setTimeout(() => {
        setNow(new Date());
        scheduleMidnightRefresh();
      }, delay);
    };

    scheduleMidnightRefresh();

    const refreshIfDayChanged = () => {
      const current = new Date();
      setNow((previous) =>
        isSameLocalDay(previous, current) ? previous : current,
      );
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshIfDayChanged();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', refreshIfDayChanged);

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', refreshIfDayChanged);
    };
  }, []);

  return now;
}
