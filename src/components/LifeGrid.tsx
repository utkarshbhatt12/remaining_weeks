'use client';

import type React from 'react';
import { memo, useMemo } from 'react';

import type { Milestone } from '../types';
import { addDays, getLifeStats, WEEKS_PER_YEAR } from '../utils/life';
import {
  getMilestoneWeekIndex,
  normalizeMilestoneColor,
} from '../utils/milestones';

interface LifeGridProps {
  birthDate: Date;
  lifeExpectancy?: number;
  milestones?: Milestone[];
}

interface WeekCell {
  week: number;
  lived: boolean;
  dateRange: string;
}

interface YearCard {
  year: number;
  actualYear: number;
  isCurrentYear: boolean;
  weeks: WeekCell[];
}

const DAYS_PER_WEEK = 7;

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

const formatDate = (date: Date): string => dateFormatter.format(date);

const LifeGrid: React.FC<LifeGridProps> = ({
  birthDate,
  lifeExpectancy = 80,
  milestones = [],
}) => {
  const { weeksLived, weeksRemaining, totalWeeks, currentYear } = useMemo(
    () => getLifeStats(birthDate, lifeExpectancy),
    [birthDate, lifeExpectancy],
  );

  const milestonesByWeek = useMemo(() => {
    const map = new Map<number, Milestone[]>();
    if (!milestones.length) return map;
    for (const milestone of milestones) {
      const weekIndex = getMilestoneWeekIndex(
        milestone,
        birthDate,
        totalWeeks,
      );
      if (weekIndex === null) continue;
      const existing = map.get(weekIndex);
      if (existing) {
        existing.push(milestone);
      } else {
        map.set(weekIndex, [milestone]);
      }
    }
    return map;
  }, [milestones, birthDate, totalWeeks]);

  const years = useMemo<YearCard[]>(() => {
    const today = new Date();
    const cards: YearCard[] = [];

    for (let yearIndex = 0; yearIndex < lifeExpectancy; yearIndex++) {
      const cardStart = addDays(
        birthDate,
        yearIndex * WEEKS_PER_YEAR * DAYS_PER_WEEK,
      );
      const cardEnd = addDays(
        cardStart,
        (WEEKS_PER_YEAR - 1) * DAYS_PER_WEEK,
      );

      const weeks: WeekCell[] = [];
      let weekStart = new Date(cardStart);

      for (let week = 0; week < WEEKS_PER_YEAR; week++) {
        const currentWeek = yearIndex * WEEKS_PER_YEAR + week;
        const weekEnd = addDays(weekStart, DAYS_PER_WEEK - 1);

        weeks.push({
          week: currentWeek,
          lived: currentWeek < weeksLived,
          dateRange: `${formatDate(weekStart)} - ${formatDate(weekEnd)}`,
        });

        weekStart = addDays(weekStart, DAYS_PER_WEEK);
      }

      cards.push({
        year: yearIndex + 1,
        actualYear: birthDate.getFullYear() + yearIndex,
        isCurrentYear: today >= cardStart && today <= cardEnd,
        weeks,
      });
    }

    return cards;
  }, [birthDate, lifeExpectancy, weeksLived]);

  return (
    <div className="w-full max-w-full mx-auto bg-card text-card-foreground rounded-lg shadow-lg px-6">
      <div className="space-y-2">
        <div className="flex justify-between px-4 py-2">
          <p className="text-sm">
            <span className="font-bold text-weekLived">{weeksLived}</span> weeks
            lived
          </p>
          <p className="text-sm">
            <span className="font-bold text-weekRemaining">
              {weeksRemaining}
            </span>{' '}
            {weeksRemaining === 1 ? 'week' : 'weeks'} remaining
          </p>
          <p className="text-sm">
            <span className="font-bold text-currentYear">
              Current year: {currentYear}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 p-2">
          {years.map((yearData) => (
            <div
              key={yearData.year}
              className={`border rounded-lg p-3 flex flex-col items-center bg-card overflow-hidden ${
                yearData.isCurrentYear
                  ? 'border-currentYear ring-2 ring-currentYear/50'
                  : 'border-border'
              }`}
            >
              <div
                className={`text-sm font-semibold mb-3 ${
                  yearData.isCurrentYear
                    ? 'text-currentYear'
                    : 'text-muted-foreground'
                }`}
              >
                {yearData.actualYear}
              </div>
              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: 'repeat(13, 1fr)', // 13 columns
                  gridTemplateRows: 'repeat(4, 1fr)', // 4 rows
                }}
              >
                {yearData.weeks.map((weekData) => {
                  const weekMilestones =
                    milestonesByWeek.get(weekData.week) ?? [];
                  const milestoneTitles = weekMilestones
                    .map((milestone) => milestone.title)
                    .join(', ');
                  const milestoneSuffix = milestoneTitles
                    ? `, milestones: ${milestoneTitles}`
                    : '';
                  const firstColor = weekMilestones.length
                    ? normalizeMilestoneColor(weekMilestones[0].color)
                    : undefined;
                  return (
                    <div
                      key={weekData.week}
                      role="img"
                      aria-label={`Week ${weekData.week + 1}, ${
                        weekData.lived ? 'lived' : 'remaining'
                      } (${weekData.dateRange})${milestoneSuffix}`}
                      className={`relative h-3 w-3 border border-background ${
                        weekData.lived ? 'bg-weekLived' : 'bg-weekRemaining'
                      }`}
                      title={`Week ${weekData.week + 1} (${weekData.dateRange})${milestoneSuffix}`}
                      data-week={weekData.week + 1}
                      data-date-range={weekData.dateRange}
                      data-milestone={
                        weekMilestones.length > 0 ? 'true' : undefined
                      }
                      data-milestone-ids={
                        weekMilestones.length > 0
                          ? weekMilestones.map((m) => m.id).join(' ')
                          : undefined
                      }
                      data-milestone-titles={
                        weekMilestones.length > 0 ? milestoneTitles : undefined
                      }
                    >
                      {weekMilestones.length > 0 && (
                        <span
                          className="pointer-events-none absolute inset-0 flex items-center justify-center"
                          aria-hidden="true"
                        >
                          <span
                            className="block h-1.5 w-1.5 rounded-full ring-1 ring-background"
                            style={{ backgroundColor: firstColor }}
                          />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground px-2 pb-2">
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-weekLived" /> Lived
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-weekRemaining" /> Remaining
          </span>
          <span>
            Each box represents one week of your life (based on{' '}
            {lifeExpectancy}-year expectancy)
          </span>
        </div>
      </div>
    </div>
  );
};

export default memo(LifeGrid);
