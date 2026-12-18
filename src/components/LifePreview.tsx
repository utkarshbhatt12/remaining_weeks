'use client';

import type React from 'react';
import { useMemo } from 'react';

import { getLifeStats } from '../utils/life';

interface LifePreviewProps {
  birthDateInput: string;
  lifeExpectancyInput: string;
  savedLifeExpectancy: number;
  initialBirthDate: Date;
}

function parseLocalDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function parseLifeExpectancyInput(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) return null;
  if (parsed < 1 || parsed > 150) return null;

  return parsed;
}

const formatNumber = (value: number): string =>
  value.toLocaleString('en-US');

const LifePreview: React.FC<LifePreviewProps> = ({
  birthDateInput,
  lifeExpectancyInput,
  savedLifeExpectancy,
  initialBirthDate,
}) => {
  const parsedBirthDate = parseLocalDateInput(birthDateInput);
  const parsedExpectancy = parseLifeExpectancyInput(lifeExpectancyInput);

  const preview = useMemo(() => {
    if (parsedExpectancy === null) return null;

    const today = new Date();
    const effectiveBirthDate =
      parsedBirthDate && parsedBirthDate <= today
        ? parsedBirthDate
        : initialBirthDate;

    const stats = getLifeStats(effectiveBirthDate, parsedExpectancy);
    const savedStats = getLifeStats(effectiveBirthDate, savedLifeExpectancy);
    const diffWeeks = stats.totalWeeks - savedStats.totalWeeks;

    let comparison: string;
    if (diffWeeks > 0) {
      comparison = `+${formatNumber(diffWeeks)} more weeks than ${savedLifeExpectancy}`;
    } else if (diffWeeks < 0) {
      comparison = `${formatNumber(diffWeeks)} fewer weeks than ${savedLifeExpectancy}`;
    } else {
      comparison = `same as ${savedLifeExpectancy}`;
    }

    const percentLived =
      stats.totalWeeks > 0
        ? Math.min(100, (stats.weeksLived / stats.totalWeeks) * 100)
        : 0;

    return {
      stats,
      comparison,
      percentText: `${percentLived.toFixed(1)}%`,
    };
  }, [parsedBirthDate, parsedExpectancy, initialBirthDate, savedLifeExpectancy]);

  return (
    <div
      role="region"
      aria-label="Life expectancy preview"
      data-testid="life-preview"
      className="rounded-md border border-border bg-background p-3 space-y-2"
    >
      <h3 className="text-sm font-medium">What-if preview</h3>

      {preview === null ? (
        <p className="text-xs text-muted-foreground" role="status">
          Enter a life expectancy between 1 and 150 to see a preview.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border bg-card p-2">
              <div className="text-xs text-muted-foreground">Total weeks</div>
              <div
                className="text-sm font-semibold"
                data-testid="preview-total"
              >
                {formatNumber(preview.stats.totalWeeks)}
              </div>
            </div>
            <div className="rounded-md border border-border bg-card p-2">
              <div className="text-xs text-muted-foreground">Weeks lived</div>
              <div
                className="text-sm font-semibold text-weekLived"
                data-testid="preview-lived"
              >
                {formatNumber(preview.stats.weeksLived)}
              </div>
            </div>
            <div className="rounded-md border border-border bg-card p-2">
              <div className="text-xs text-muted-foreground">
                Weeks remaining
              </div>
              <div
                className="text-sm font-semibold text-weekRemaining"
                data-testid="preview-remaining"
              >
                {formatNumber(preview.stats.weeksRemaining)}
              </div>
            </div>
            <div className="rounded-md border border-border bg-card p-2">
              <div className="text-xs text-muted-foreground">
                % of life lived
              </div>
              <div
                className="text-sm font-semibold"
                data-testid="preview-percent"
              >
                {preview.percentText}
              </div>
            </div>
          </div>

          <p
            className="text-xs text-muted-foreground"
            data-testid="preview-comparison"
          >
            At {parsedExpectancy} years:{' '}
            {formatNumber(preview.stats.totalWeeks)} weeks total &middot;{' '}
            {formatNumber(preview.stats.weeksRemaining)} remaining &middot;{' '}
            {preview.comparison}
          </p>
        </>
      )}
    </div>
  );
};

export default LifePreview;
