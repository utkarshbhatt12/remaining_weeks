import { useEffect, useState } from 'react';

function getLocalDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function getDelayUntilNextLocalMidnight(now: Date): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0,
  );
  return Math.max(0, nextMidnight.getTime() - now.getTime());
}

/**
 * Returns the current date and refreshes it whenever the local calendar day
 * changes: at midnight via a timer, and on visibility/focus changes after the
 * tab has been backgrounded or the machine has slept across midnight.
 */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let currentDayKey = getLocalDayKey(new Date());

    const scheduleMidnightRefresh = () => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      const now = new Date();
      timeoutId = setTimeout(() => {
        const current = new Date();
        const nextDayKey = getLocalDayKey(current);
        if (nextDayKey !== currentDayKey) {
          currentDayKey = nextDayKey;
          setToday(current);
        }
        scheduleMidnightRefresh();
      }, getDelayUntilNextLocalMidnight(now));
    };

    const refreshIfDayChanged = () => {
      const current = new Date();
      const nextDayKey = getLocalDayKey(current);
      if (nextDayKey !== currentDayKey) {
        currentDayKey = nextDayKey;
        setToday(current);
        scheduleMidnightRefresh();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshIfDayChanged();
      }
    };

    const handleFocus = () => {
      refreshIfDayChanged();
    };

    scheduleMidnightRefresh();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  return today;
}
