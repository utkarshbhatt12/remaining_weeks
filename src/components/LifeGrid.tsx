'use client';

import type React from 'react';
import { memo, useEffect, useMemo, useRef, useState } from 'react';

import { useNow } from '../hooks/useNow';
import type { Milestone } from '../types';
import {
  addDays,
  getLifeStats,
  toDateInputValue,
  WEEKS_PER_YEAR,
} from '../utils/life';
import {
  addMonthsClamped,
  completedMonths,
  completedYears,
  getAnniversaryDate,
  getCalendarDays,
  MONTHS_PER_YEAR,
} from '../utils/lifeCalendar';
import {
  getMilestoneWeekIndex,
  normalizeMilestoneColor,
} from '../utils/milestones';

interface LifeGridProps {
  birthDate: Date;
  lifeExpectancy?: number;
  milestones?: Milestone[];
}

type TimelineView = 'weeks' | 'months' | 'years';

interface WeekCell {
  /** Global 0-based week index across the whole life. */
  week: number;
  localIndex: number;
  lived: boolean;
  dateRange: string;
  startDate: string;
  endDate: string;
}

interface MonthCell {
  /** Global 0-based month index across the whole life. */
  month: number;
  localIndex: number;
  lived: boolean;
  dateRange: string;
  startDate: string;
  endDate: string;
}

interface YearCardData {
  age: number;
  year: number;
  startYear: number;
  endYear: number;
  label: string;
  startDate: string;
  endDate: string;
  dateRange: string;
  isCurrentYear: boolean;
  lived: boolean;
  weeks: WeekCell[];
  months: MonthCell[];
}

interface PopoverState {
  key: string;
  kind: TimelineView;
  title: string;
  dateRange: string;
  lived: boolean;
  ageText: string;
  relative: string;
  left: number;
  top: number;
  placement: 'above' | 'below';
}

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

const formatDate = (date: Date): string => dateFormatter.format(date);

const formatRelative = (
  delta: number,
  unit: 'week' | 'month' | 'year',
): string => {
  if (delta === 0) {
    return `This ${unit}`;
  }

  const amount = Math.abs(delta);
  const unitLabel = `${unit}${amount === 1 ? '' : 's'}`;
  return delta < 0
    ? `${amount} ${unitLabel} ago`
    : `in ${amount} ${unitLabel}`;
};

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

const getCellIndex = (cell: HTMLElement): number | null => {
  if (cell.dataset.week) {
    return Number(cell.dataset.week) - 1;
  }
  if (cell.dataset.month) {
    return Number(cell.dataset.month) - 1;
  }
  if (cell.dataset.year) {
    return Number(cell.dataset.year) - 1;
  }
  return null;
};

interface LifeYearCardProps {
  card: YearCardData;
  view: TimelineView;
  activeLocalIndex: number;
  isHighlighted: boolean;
  milestonesByWeek: Map<number, Milestone[]>;
}

const LifeYearCard = memo(function LifeYearCard({
  card,
  view,
  activeLocalIndex,
  isHighlighted,
  milestonesByWeek,
}: LifeYearCardProps) {
  return (
    <div
      data-year-card={card.startYear}
      data-year-index={card.year}
      data-age={card.age}
      data-start-date={card.startDate}
      data-end-date={card.endDate}
      data-date-range={card.dateRange}
      data-highlighted={isHighlighted ? 'true' : undefined}
      className={`border rounded-lg p-3 flex flex-col items-center bg-card overflow-hidden transition-shadow ${
        card.isCurrentYear
          ? 'border-currentYear ring-2 ring-currentYear/50'
          : 'border-border'
      } ${isHighlighted ? 'ring-2 ring-primary ring-offset-2 ring-offset-card' : ''}`}
    >
      <div
        className={`text-sm font-semibold mb-3 ${
          card.isCurrentYear ? 'text-currentYear' : 'text-muted-foreground'
        }`}
      >
        {card.label}
      </div>

      {view === 'weeks' && (
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: 'repeat(13, 1fr)',
            gridTemplateRows: 'repeat(4, 1fr)',
          }}
        >
          {card.weeks.map((weekData) => {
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
                className={`relative h-3 w-3 border border-background focus:outline-none focus:z-10 focus:ring-2 focus:ring-primary ${
                  weekData.lived ? 'bg-weekLived' : 'bg-weekRemaining'
                }`}
                data-week={weekData.week + 1}
                data-date-range={weekData.dateRange}
                data-start-date={weekData.startDate}
                data-end-date={weekData.endDate}
                data-age={card.age}
                data-lived={weekData.lived ? 'true' : 'false'}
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
                tabIndex={
                  weekData.localIndex === activeLocalIndex ? 0 : -1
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
      )}

      {view === 'months' && (
        <div
          className="grid gap-1"
          style={{
            gridTemplateColumns: 'repeat(12, 1fr)',
            gridTemplateRows: 'repeat(1, 1fr)',
          }}
        >
          {card.months.map((monthData) => (
            <div
              key={monthData.month}
              role="img"
              aria-label={`Month ${monthData.month + 1}, ${
                monthData.lived ? 'lived' : 'remaining'
              } (${monthData.dateRange})`}
              className={`relative h-3 w-3 border border-background focus:outline-none focus:z-10 focus:ring-2 focus:ring-primary ${
                monthData.lived ? 'bg-weekLived' : 'bg-weekRemaining'
              }`}
              data-month={monthData.month + 1}
              data-month-of-year={monthData.localIndex + 1}
              data-date-range={monthData.dateRange}
              data-start-date={monthData.startDate}
              data-end-date={monthData.endDate}
              data-age={card.age}
              data-lived={monthData.lived ? 'true' : 'false'}
              tabIndex={
                monthData.localIndex === activeLocalIndex ? 0 : -1
              }
            />
          ))}
        </div>
      )}

      {view === 'years' && (
        <div
          role="img"
          aria-label={`Year ${card.year}, ${
            card.lived ? 'lived' : 'remaining'
          } (${card.dateRange})`}
          className={`relative h-10 w-full max-w-[9rem] rounded-sm border border-background focus:outline-none focus:z-10 focus:ring-2 focus:ring-primary ${
            card.lived ? 'bg-weekLived' : 'bg-weekRemaining'
          }`}
          data-year={card.year}
          data-calendar-year={card.startYear}
          data-date-range={card.dateRange}
          data-start-date={card.startDate}
          data-end-date={card.endDate}
          data-age={card.age}
          data-lived={card.lived ? 'true' : 'false'}
          tabIndex={activeLocalIndex === 0 ? 0 : -1}
        />
      )}
    </div>
  );
});

const LifeGrid: React.FC<LifeGridProps> = ({
  birthDate,
  lifeExpectancy = 80,
  milestones = [],
}) => {
  const now = useNow();
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const highlightTimeoutRef = useRef<number | null>(null);

  const [view, setView] = useState<TimelineView>('weeks');
  const [highlightedYear, setHighlightedYear] = useState<number | null>(null);
  const [popover, setPopover] = useState<PopoverState | null>(null);
  const [jumpYear, setJumpYear] = useState('');

  const { weeksLived, weeksRemaining, currentYear } = useMemo(
    () => getLifeStats(birthDate, lifeExpectancy, now),
    [birthDate, lifeExpectancy, now],
  );

  const monthsLived = useMemo(
    () => completedMonths(birthDate, now),
    [birthDate, now],
  );

  const yearsLived = useMemo(
    () => completedYears(birthDate, now),
    [birthDate, now],
  );

  const years = useMemo<YearCardData[]>(() => {
    const cards: YearCardData[] = [];

    for (let age = 0; age < lifeExpectancy; age++) {
      const cardStart = getAnniversaryDate(birthDate, age);
      const nextStart = getAnniversaryDate(birthDate, age + 1);
      const cardEnd = addDays(nextStart, -1);
      const startYear = cardStart.getFullYear();
      const endYear = cardEnd.getFullYear();
      const label =
        startYear === endYear ? String(startYear) : `${startYear}–${endYear}`;
      const dateRange = `${formatDate(cardStart)} - ${formatDate(cardEnd)}`;
      const daysInYear = getCalendarDays(cardStart, nextStart);

      const weeks: WeekCell[] = [];
      for (let week = 0; week < WEEKS_PER_YEAR; week++) {
        const startOffset = Math.floor(
          (week * daysInYear) / WEEKS_PER_YEAR,
        );
        const endOffset =
          Math.floor(((week + 1) * daysInYear) / WEEKS_PER_YEAR) - 1;
        const weekStart = addDays(cardStart, startOffset);
        const weekEnd = addDays(cardStart, Math.max(startOffset, endOffset));
        const globalWeek = age * WEEKS_PER_YEAR + week;

        weeks.push({
          week: globalWeek,
          localIndex: week,
          lived: globalWeek < weeksLived,
          dateRange: `${formatDate(weekStart)} - ${formatDate(weekEnd)}`,
          startDate: toDateInputValue(weekStart),
          endDate: toDateInputValue(weekEnd),
        });
      }

      const months: MonthCell[] = [];
      for (let month = 0; month < MONTHS_PER_YEAR; month++) {
        const monthStart =
          month === 0
            ? new Date(cardStart)
            : addMonthsClamped(cardStart, month);
        const monthEndExclusive =
          month === MONTHS_PER_YEAR - 1
            ? nextStart
            : addMonthsClamped(cardStart, month + 1);
        const monthEnd = addDays(monthEndExclusive, -1);
        const globalMonth = age * MONTHS_PER_YEAR + month;

        months.push({
          month: globalMonth,
          localIndex: month,
          lived: monthStart.getTime() < now.getTime(),
          dateRange: `${formatDate(monthStart)} - ${formatDate(monthEnd)}`,
          startDate: toDateInputValue(monthStart),
          endDate: toDateInputValue(monthEnd),
        });
      }

      cards.push({
        age,
        year: age + 1,
        startYear,
        endYear,
        label,
        startDate: toDateInputValue(cardStart),
        endDate: toDateInputValue(cardEnd),
        dateRange,
        isCurrentYear:
          now.getTime() >= cardStart.getTime() &&
          now.getTime() < nextStart.getTime(),
        lived: cardStart.getTime() < now.getTime(),
        weeks,
        months,
      });
    }

    return cards;
  }, [birthDate, lifeExpectancy, now, weeksLived]);

  const totalWeeks = years.length * WEEKS_PER_YEAR;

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

  const totalMonths = years.length * MONTHS_PER_YEAR;
  const totalCells =
    view === 'weeks'
      ? totalWeeks
      : view === 'months'
        ? totalMonths
        : years.length;

  const currentIndexForView =
    view === 'weeks'
      ? clamp(weeksLived, 0, Math.max(0, totalWeeks - 1))
      : view === 'months'
        ? clamp(monthsLived, 0, Math.max(0, totalMonths - 1))
        : clamp(yearsLived, 0, Math.max(0, years.length - 1));

  const [activeIndex, setActiveIndex] = useState<number>(() =>
    clamp(weeksLived, 0, Math.max(0, totalWeeks - 1)),
  );

  useEffect(() => {
    setActiveIndex((previous) =>
      clamp(previous, 0, Math.max(0, totalCells - 1)),
    );
  }, [totalCells]);

  useEffect(() => {
    setPopover(null);
  }, [view]);

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, []);

  const scrollToCard = (startYear: number) => {
    const cardElement = containerRef.current?.querySelector<HTMLElement>(
      `[data-year-card="${startYear}"]`,
    );
    if (!cardElement) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    cardElement.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'center',
      inline: 'center',
    });

    setHighlightedYear(startYear);
    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightedYear(null);
      highlightTimeoutRef.current = null;
    }, 2000);
  };

  const handleToday = () => {
    const currentCard =
      years.find((card) => card.isCurrentYear) ??
      years[clamp(yearsLived, 0, Math.max(0, years.length - 1))];
    if (!currentCard) return;

    setActiveIndex(currentIndexForView);
    setJumpYear(String(currentCard.startYear));
    scrollToCard(currentCard.startYear);
  };

  const handleJumpYear = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    setJumpYear(value);
    if (!value) return;

    const startYear = Number(value);
    const target = years.find((card) => card.startYear === startYear);
    if (!target) return;

    const cellsPerYear =
      view === 'weeks'
        ? WEEKS_PER_YEAR
        : view === 'months'
          ? MONTHS_PER_YEAR
          : 1;
    setActiveIndex(target.age * cellsPerYear);
    scrollToCard(target.startYear);
  };

  const handleViewChange = (nextView: TimelineView) => {
    if (nextView === view) return;

    setView(nextView);
    const nextTotal =
      nextView === 'weeks'
        ? totalWeeks
        : nextView === 'months'
          ? totalMonths
          : years.length;
    const nextActive =
      nextView === 'weeks'
        ? weeksLived
        : nextView === 'months'
          ? monthsLived
          : yearsLived;
    setActiveIndex(clamp(nextActive, 0, Math.max(0, nextTotal - 1)));
  };

  const openPopoverForElement = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    const dateRange = element.dataset.dateRange ?? '';
    const lived = element.dataset.lived === 'true';
    const age = Number(element.dataset.age ?? 0);
    const keyFromDataset = element.dataset.week
      ? `week-${element.dataset.week}`
      : element.dataset.month
        ? `month-${element.dataset.month}`
        : `year-${element.dataset.year}`;

    let next: PopoverState;
    if (element.dataset.week) {
      const weekNumber = Number(element.dataset.week);
      const index = weekNumber - 1;
      next = {
        key: keyFromDataset,
        kind: 'weeks',
        title: `Week ${weekNumber} of ${totalWeeks}`,
        dateRange,
        lived,
        ageText: `Age ${age}`,
        relative: formatRelative(index - weeksLived, 'week'),
        left: 0,
        top: 0,
        placement: 'above',
      };
    } else if (element.dataset.month) {
      const monthNumber = Number(element.dataset.month);
      const index = monthNumber - 1;
      next = {
        key: keyFromDataset,
        kind: 'months',
        title: `Month ${monthNumber} of ${totalMonths}`,
        dateRange,
        lived,
        ageText: `Age ${age}`,
        relative: formatRelative(index - monthsLived, 'month'),
        left: 0,
        top: 0,
        placement: 'above',
      };
    } else if (element.dataset.year) {
      const yearNumber = Number(element.dataset.year);
      const index = yearNumber - 1;
      next = {
        key: keyFromDataset,
        kind: 'years',
        title: `Year ${yearNumber} of ${years.length}`,
        dateRange,
        lived,
        ageText: `Age ${age}–${age + 1}`,
        relative: formatRelative(index - yearsLived, 'year'),
        left: 0,
        top: 0,
        placement: 'above',
      };
    } else {
      return;
    }

    const tooltipHalfWidth = 135;
    const left = clamp(
      rect.left + rect.width / 2,
      tooltipHalfWidth,
      Math.max(tooltipHalfWidth, window.innerWidth - tooltipHalfWidth),
    );
    const placement = rect.top < 160 ? 'below' : 'above';
    const top = placement === 'below' ? rect.bottom + 8 : rect.top - 8;

    next = { ...next, left, top, placement };

    setPopover((previous) =>
      previous && previous.key === next.key ? previous : next,
    );
  };

  const handleGridMouseOver = (event: React.MouseEvent<HTMLDivElement>) => {
    const cell = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-week], [data-month], [data-year]',
    );
    if (cell) {
      openPopoverForElement(cell);
    }
  };

  const handleGridFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    const cell = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-week], [data-month], [data-year]',
    );
    if (cell) {
      const cellIndex = getCellIndex(cell);
      if (cellIndex !== null) {
        setActiveIndex(cellIndex);
      }
      openPopoverForElement(cell);
    }
  };

  const handleGridBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = event.relatedTarget as Node | null;
    if (!nextFocused || !event.currentTarget.contains(nextFocused)) {
      setPopover(null);
    }
  };

  const handleGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const cell = target.closest<HTMLElement>(
      '[data-week], [data-month], [data-year]',
    );
    if (!cell) return;

    const verticalStep =
      view === 'weeks' ? 13 : view === 'months' ? MONTHS_PER_YEAR : 1;
    const focusedIndex = getCellIndex(cell) ?? activeIndex;
    let nextIndex = focusedIndex;

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = Math.min(totalCells - 1, focusedIndex + 1);
        break;
      case 'ArrowLeft':
        nextIndex = Math.max(0, focusedIndex - 1);
        break;
      case 'ArrowDown':
        nextIndex = Math.min(totalCells - 1, focusedIndex + verticalStep);
        break;
      case 'ArrowUp':
        nextIndex = Math.max(0, focusedIndex - verticalStep);
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = Math.max(0, totalCells - 1);
        break;
      default:
        return;
    }

    event.preventDefault();
    setActiveIndex(nextIndex);
    const attribute =
      view === 'weeks'
        ? 'data-week'
        : view === 'months'
          ? 'data-month'
          : 'data-year';
    const nextElement = gridRef.current?.querySelector<HTMLElement>(
      `[${attribute}="${nextIndex + 1}"]`,
    );
    nextElement?.focus();
  };

  const cellsPerYear =
    view === 'weeks'
      ? WEEKS_PER_YEAR
      : view === 'months'
        ? MONTHS_PER_YEAR
        : 1;

  return (
    <div
      ref={containerRef}
      className="w-full max-w-full mx-auto bg-card text-card-foreground rounded-lg shadow-lg px-6"
    >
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

        <div
          role="toolbar"
          aria-label="Grid navigation and view controls"
          className="flex flex-wrap items-center gap-2 px-4 py-1"
        >
          <button
            type="button"
            onClick={handleToday}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-background text-foreground hover:bg-muted transition-colors"
          >
            Today
          </button>

          <select
            aria-label="Jump to year"
            value={jumpYear}
            onChange={handleJumpYear}
            className="text-xs rounded-md border border-border bg-background text-foreground px-2 py-1.5"
          >
            <option value="">Jump to year…</option>
            {years.map((card) => (
              <option key={card.year} value={String(card.startYear)}>
                {card.label} (age {card.age})
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Timeline view"
            className="inline-flex rounded-md border border-border overflow-hidden"
          >
            {(['weeks', 'months', 'years'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleViewChange(option)}
                aria-current={view === option ? 'true' : undefined}
                data-view={option}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === option
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {option === 'weeks'
                  ? 'Weeks'
                  : option === 'months'
                    ? 'Months'
                    : 'Years'}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={gridRef}
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3 p-2"
          onMouseOver={handleGridMouseOver}
          onMouseLeave={() => setPopover(null)}
          onFocus={handleGridFocus}
          onBlur={handleGridBlur}
          onKeyDown={handleGridKeyDown}
        >
          {years.map((yearData) => {
            const cardStartIndex = yearData.age * cellsPerYear;
            const activeLocalIndex =
              activeIndex >= cardStartIndex &&
              activeIndex < cardStartIndex + cellsPerYear
                ? activeIndex - cardStartIndex
                : -1;

            return (
              <LifeYearCard
                key={yearData.year}
                card={yearData}
                view={view}
                activeLocalIndex={activeLocalIndex}
                isHighlighted={highlightedYear === yearData.startYear}
                milestonesByWeek={milestonesByWeek}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground px-2 pb-2">
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-weekLived" /> Lived
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm bg-weekRemaining" /> Remaining
          </span>
          <span>
            {view === 'weeks' && (
              <>
                Each box represents one week of your life (based on{' '}
                {lifeExpectancy}-year expectancy)
              </>
            )}
            {view === 'months' && (
              <>
                Each box represents one month of your life (based on{' '}
                {lifeExpectancy}-year expectancy)
              </>
            )}
            {view === 'years' && (
              <>
                Each box represents one year of your life (based on{' '}
                {lifeExpectancy}-year expectancy)
              </>
            )}
          </span>
        </div>

        {popover && (
          <div
            id="life-grid-tooltip"
            role="tooltip"
            data-tooltip-kind={popover.kind}
            className="fixed z-50 pointer-events-none w-max max-w-[270px] rounded-md border border-border bg-card text-card-foreground px-3 py-2 text-xs shadow-lg"
            style={{
              left: popover.left,
              top: popover.top,
              transform:
                popover.placement === 'above'
                  ? 'translate(-50%, -100%)'
                  : 'translate(-50%, 0)',
            }}
          >
            <div className="font-semibold">{popover.title}</div>
            <div className="text-muted-foreground">{popover.dateRange}</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-semibold">
                {popover.lived ? 'Lived' : 'Remaining'}
              </span>
              <span className="text-muted-foreground">·</span>
              <span>{popover.ageText}</span>
            </div>
            <div className="text-muted-foreground">{popover.relative}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default memo(LifeGrid);
