import type { ThemeSchedule } from '../types/theme';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

/** Validate and normalize a #rrggbb color; returns null for invalid values. */
export function normalizeAccentColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return HEX_COLOR_RE.test(value) ? value.toLowerCase() : null;
}

export function normalizeThemeSchedule(value: unknown): ThemeSchedule {
  return value === 'auto' ? 'auto' : 'manual';
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(l1: number, l2: number): number {
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Choose black or white text for a custom accent background so button text
 * keeps the highest possible WCAG contrast.
 */
export function getAccentForeground(accent: string): string {
  const normalized = normalizeAccentColor(accent);
  if (!normalized) return '#ffffff';

  const luminance = relativeLuminance(hexToRgb(normalized));
  const contrastWithWhite = contrastRatio(1, luminance);
  const contrastWithBlack = contrastRatio(luminance, 0);

  return contrastWithWhite >= contrastWithBlack ? '#ffffff' : '#000000';
}

export const AUTO_LIGHT_START_HOUR = 7;
export const AUTO_LIGHT_END_HOUR = 19;

export type AutoPeriod = 'day' | 'night';

export function getAutoPeriod(date: Date = new Date()): AutoPeriod {
  const hour = date.getHours();
  return hour >= AUTO_LIGHT_START_HOUR && hour < AUTO_LIGHT_END_HOUR
    ? 'day'
    : 'night';
}

/** Default theme id for auto scheduling: light during the day, dark at night. */
export function getScheduledThemeId(date: Date = new Date()): string {
  return getAutoPeriod(date) === 'day' ? 'light-default' : 'dark-default';
}
