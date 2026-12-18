import type { Milestone } from '../types';
import { MILLISECONDS_PER_WEEK } from './life';

export const MILESTONE_TITLE_MAX_LENGTH = 80;
export const DEFAULT_MILESTONE_COLOR = '#4fa0b8';

export const MILESTONE_COLORS = [
  '#4fa0b8',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
];

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export interface MilestoneDraft {
  title: string;
  date: string;
  description?: string;
  color?: string;
}

export interface MilestoneValidationErrors {
  title?: string;
  date?: string;
}

/**
 * Parses a milestone date.
 *
 * Date-only strings (`YYYY-MM-DD`, as produced by `<input type="date">`) are
 * interpreted as noon UTC. Using noon UTC keeps the calendar day stable in
 * every timezone and makes week-index math line up cleanly with birthdates
 * stored as UTC ISO timestamps. Full ISO timestamps are parsed directly.
 */
export function parseMilestoneDate(dateString: string): Date | null {
  if (typeof dateString !== 'string') return null;
  const value = dateString.trim();
  if (!value) return null;

  const match = DATE_ONLY_PATTERN.exec(value);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }
    return date;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isDateOnlyString(dateString: string): boolean {
  return DATE_ONLY_PATTERN.test(dateString.trim());
}

export function isValidMilestoneDate(dateString: string): boolean {
  return parseMilestoneDate(dateString) !== null;
}

export function formatMilestoneDate(dateString: string): string {
  const date = parseMilestoneDate(dateString);
  if (!date) return dateString;
  if (isDateOnlyString(dateString)) {
    return dateFormatter.format(date);
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

/** Converts a stored milestone date into a `YYYY-MM-DD` value for the date input. */
export function toMilestoneDateInputValue(dateString: string): string {
  const trimmed = dateString.trim();
  if (DATE_ONLY_PATTERN.test(trimmed) && isValidMilestoneDate(trimmed)) {
    return trimmed;
  }
  const date = parseMilestoneDate(trimmed);
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeMilestoneColor(color?: string): string {
  if (typeof color === 'string' && HEX_COLOR_PATTERN.test(color.trim())) {
    return color.trim();
  }
  return DEFAULT_MILESTONE_COLOR;
}

export function validateMilestoneDraft(
  draft: Pick<MilestoneDraft, 'title' | 'date'>,
): MilestoneValidationErrors {
  const errors: MilestoneValidationErrors = {};
  const title = draft.title.trim();
  const date = draft.date.trim();

  if (!title) {
    errors.title = 'Title is required';
  } else if (title.length > MILESTONE_TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${MILESTONE_TITLE_MAX_LENGTH} characters or fewer`;
  }

  if (!date) {
    errors.date = 'Date is required';
  } else if (!isValidMilestoneDate(date)) {
    errors.date = 'Please enter a valid date';
  }

  return errors;
}

export function createMilestoneId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the non-crypto fallback.
  }
  return `milestone-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Computes the 0-based week index of a milestone within the life grid.
 *
 * Formula: floor((milestoneDate - birthDate) / MS_PER_WEEK), clamped to
 * [0, totalWeeks - 1]. Date-only milestone strings are parsed at noon UTC, so
 * they stay on the expected side of week boundaries regardless of timezone.
 */
export function getMilestoneWeekIndex(
  milestone: Pick<Milestone, 'date'>,
  birthDate: Date,
  totalWeeks: number,
): number | null {
  if (!Number.isFinite(birthDate.getTime()) || totalWeeks <= 0) {
    return null;
  }
  const milestoneDate = parseMilestoneDate(milestone.date);
  if (!milestoneDate) return null;
  const raw = Math.floor(
    (milestoneDate.getTime() - birthDate.getTime()) / MILLISECONDS_PER_WEEK,
  );
  return Math.min(Math.max(raw, 0), totalWeeks - 1);
}

/**
 * Returns the signed number of calendar days from today to the milestone date.
 * Positive = future, 0 = today, negative = past.
 */
export function getMilestoneDayOffset(
  dateString: string,
  now: Date = new Date(),
): number | null {
  const value = dateString.trim();
  const match = DATE_ONLY_PATTERN.exec(value);
  let milestoneUtc: number;

  if (match) {
    if (!isValidMilestoneDate(value)) return null;
    milestoneUtc = Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );
  } else {
    const parsed = parseMilestoneDate(value);
    if (!parsed) return null;
    milestoneUtc = Date.UTC(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate(),
    );
  }

  const todayUtc = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  return Math.round((milestoneUtc - todayUtc) / (24 * 60 * 60 * 1000));
}

export function getRelativeMilestoneLabel(
  dateString: string,
  now: Date = new Date(),
): string {
  const offset = getMilestoneDayOffset(dateString, now);
  if (offset === null) return '';
  if (offset === 0) return 'Today';

  if (offset > 0) {
    if (offset < 7) {
      return offset === 1 ? 'in 1 day' : `in ${offset} days`;
    }
    const weeks = Math.max(1, Math.floor(offset / 7));
    return weeks === 1 ? 'in 1 week' : `in ${weeks} weeks`;
  }

  const daysAgo = Math.abs(offset);
  if (daysAgo < 7) {
    return daysAgo === 1 ? '1 day ago' : `${daysAgo} days ago`;
  }
  const weeksAgo = Math.max(1, Math.floor(daysAgo / 7));
  return weeksAgo === 1 ? '1 week ago' : `${weeksAgo} weeks ago`;
}

/** "This week" tag for milestones within the next 7 calendar days. */
export function getRelativeMilestoneTag(
  dateString: string,
  now: Date = new Date(),
): string | null {
  const offset = getMilestoneDayOffset(dateString, now);
  if (offset === null) return null;
  return offset >= 0 && offset <= 6 ? 'This week' : null;
}

export function isPastMilestone(
  dateString: string,
  now: Date = new Date(),
): boolean {
  const offset = getMilestoneDayOffset(dateString, now);
  return offset !== null && offset < 0;
}

export function compareMilestonesByDate(a: Milestone, b: Milestone): number {
  const aTime = parseMilestoneDate(a.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
  const bTime = parseMilestoneDate(b.date)?.getTime() ?? Number.MAX_SAFE_INTEGER;
  if (aTime !== bTime) return aTime - bTime;
  return a.title.localeCompare(b.title);
}

export function sanitizeMilestones(raw: unknown): Milestone[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: Milestone[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<Milestone>;
    if (
      typeof candidate.title !== 'string' ||
      !candidate.title.trim() ||
      candidate.title.trim().length > MILESTONE_TITLE_MAX_LENGTH ||
      typeof candidate.date !== 'string' ||
      !isValidMilestoneDate(candidate.date)
    ) {
      continue;
    }

    let id =
      typeof candidate.id === 'string' && candidate.id.trim()
        ? candidate.id
        : createMilestoneId();
    if (seenIds.has(id)) {
      id = createMilestoneId();
    }
    seenIds.add(id);

    const milestone: Milestone = {
      id,
      title: candidate.title.trim(),
      date: candidate.date.trim(),
    };
    if (typeof candidate.description === 'string' && candidate.description.trim()) {
      milestone.description = candidate.description;
    }
    if (typeof candidate.color === 'string') {
      milestone.color = normalizeMilestoneColor(candidate.color);
    }
    result.push(milestone);
  }

  return result;
}
