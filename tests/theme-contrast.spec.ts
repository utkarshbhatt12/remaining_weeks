import { expect, test } from '@playwright/test';

import { themes } from '../src/types/theme';

type RGB = [number, number, number];

function hexToRgb(hex: string): RGB {
  const value = hex.replace('#', '');
  const full =
    value.length === 3
      ? value
          .split('')
          .map((c) => c + c)
          .join('')
      : value;

  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance([r, g, b]: RGB): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// Composites a foreground at `alpha` over an opaque background.
function over(foreground: RGB, background: RGB, alpha: number): RGB {
  return [
    Math.round(foreground[0] * alpha + background[0] * (1 - alpha)),
    Math.round(foreground[1] * alpha + background[1] * (1 - alpha)),
    Math.round(foreground[2] * alpha + background[2] * (1 - alpha)),
  ];
}

const AA_TEXT = 4.5;

for (const theme of themes) {
  test(`theme "${theme.name}" meets WCAG AA text contrast`, () => {
    const colors = Object.fromEntries(
      Object.entries(theme.colors).map(([key, value]) => [key, hexToRgb(value)]),
    ) as Record<keyof typeof theme.colors, RGB>;

    expect(
      contrast(colors.foreground, colors.background),
      'foreground on background',
    ).toBeGreaterThanOrEqual(AA_TEXT);

    expect(
      contrast(colors.cardForeground, colors.card),
      'card foreground on card',
    ).toBeGreaterThanOrEqual(AA_TEXT);

    expect(
      contrast(colors.primaryForeground, colors.primary),
      'primary foreground on primary',
    ).toBeGreaterThanOrEqual(AA_TEXT);

    expect(
      contrast(over(colors.foreground, colors.card, 0.7), colors.card),
      'muted foreground on card',
    ).toBeGreaterThanOrEqual(AA_TEXT);

    for (const key of ['weekLived', 'weekRemaining', 'currentYear'] as const) {
      expect(
        contrast(over(colors[key], colors.foreground, 0.6), colors.card),
        `${key} stat text on card`,
      ).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });
}
