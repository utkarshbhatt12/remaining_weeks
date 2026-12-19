import { expect, test, type Page } from '@playwright/test';

import { installChromeMock, type ChromeMockOptions } from './helpers/chrome-mock';

const BIRTHDATE_ISO = '1990-01-01T00:00:00.000Z';

interface MockStore {
  themeId?: string;
  themeSchedule?: string;
  customAccent?: string | null;
}

async function getStore(page: Page): Promise<MockStore> {
  return page.evaluate(
    () => (window as unknown as { __mockStore: MockStore }).__mockStore,
  );
}

async function openApp(
  page: Page,
  options: ChromeMockOptions = {},
  now: string = '2026-01-01T12:00:00.000Z',
) {
  await installChromeMock(page, options);
  await page.clock.setFixedTime(new Date(now));
  await page.goto('/index.html');
}

async function openAppearance(page: Page) {
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'Appearance' }).click();
}

async function getThemeState(page: Page) {
  return page.evaluate(() => ({
    primary: document.documentElement.style.getPropertyValue('--primary'),
    primaryForeground: document.documentElement.style.getPropertyValue(
      '--primaryForeground',
    ),
    background: document.documentElement.style.getPropertyValue('--background'),
    isDark: document.documentElement.classList.contains('dark'),
  }));
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

test('selecting High Contrast applies and persists it', async ({ page }) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_ISO } });
  await openAppearance(page);

  await page.getByRole('button', { name: 'High Contrast' }).click();

  let state = await getThemeState(page);
  expect(state.background).toBe('#000000');
  expect(state.isDark).toBe(false);
  expect((await getStore(page)).themeId).toBe('light-high-contrast');

  await page.reload();
  state = await getThemeState(page);
  expect(state.background).toBe('#000000');
  expect(state.isDark).toBe(false);

  await openAppearance(page);
  await expect(
    page.getByRole('button', { name: 'High Contrast' }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('custom accent overrides primary, persists, and reset restores theme color', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, themeId: 'light-default' },
  });
  expect((await getThemeState(page)).primary).toBe('#0f766e');

  await openAppearance(page);

  const accentInput = page.getByLabel('Custom accent color');
  await accentInput.fill('#ff0000');

  let state = await getThemeState(page);
  expect(state.primary).toBe('#ff0000');
  expect(contrast(state.primaryForeground, state.primary)).toBeGreaterThanOrEqual(
    4.5,
  );
  expect((await getStore(page)).customAccent).toBe('#ff0000');

  await page.reload();
  state = await getThemeState(page);
  expect(state.primary).toBe('#ff0000');
  expect(contrast(state.primaryForeground, state.primary)).toBeGreaterThanOrEqual(
    4.5,
  );
  expect((await getStore(page)).customAccent).toBe('#ff0000');

  await openAppearance(page);
  await page.getByRole('button', { name: 'Reset accent' }).click();

  state = await getThemeState(page);
  expect(state.primary).toBe('#0f766e');
  expect((await getStore(page)).customAccent).toBeNull();
});

test('preset accent swatches override primary', async ({ page }) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, themeId: 'light-default' },
  });
  await openAppearance(page);

  const preset = page.getByRole('button', { name: 'Use accent #e11d48' });
  await expect(preset).toBeVisible();
  await preset.click();

  const state = await getThemeState(page);
  expect(state.primary).toBe('#e11d48');
  expect((await getStore(page)).customAccent).toBe('#e11d48');
});

test('invalid stored customAccent is ignored', async ({ page }) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      themeId: 'light-default',
      customAccent: 'not-a-color',
    },
  });

  const state = await getThemeState(page);
  expect(state.primary).toBe('#0f766e');
});

test('auto schedule applies dark theme at night', async ({ page }) => {
  await openApp(
    page,
    { storage: { birthdate: BIRTHDATE_ISO, themeSchedule: 'auto' } },
    '2026-01-01T22:00:00.000Z',
  );

  const state = await getThemeState(page);
  expect(state.isDark).toBe(true);
  expect(state.background).toBe('#111827');
});

test('auto schedule applies light theme during the day', async ({ page }) => {
  await openApp(
    page,
    { storage: { birthdate: BIRTHDATE_ISO, themeSchedule: 'auto' } },
    '2026-01-01T10:00:00.000Z',
  );

  const state = await getThemeState(page);
  expect(state.isDark).toBe(false);
  expect(state.background).toBe('#f8f9fa');
});

test('manual schedule keeps saved theme regardless of time of day', async ({
  page,
}) => {
  await openApp(
    page,
    {
      storage: {
        birthdate: BIRTHDATE_ISO,
        themeId: 'dark-midnight',
      },
    },
    '2026-01-01T10:00:00.000Z',
  );

  const state = await getThemeState(page);
  expect(state.isDark).toBe(true);
  expect(state.primary).toBe('#4f46e5');

  await openAppearance(page);
  await expect(page.getByRole('radio', { name: 'Manual' })).toBeChecked();
});

test('auto schedule toggle persists and picking a theme returns to manual', async ({
  page,
}) => {
  await openApp(
    page,
    {
      storage: {
        birthdate: BIRTHDATE_ISO,
        themeId: 'light-default',
      },
    },
    '2026-01-01T22:00:00.000Z',
  );
  await openAppearance(page);

  await page.getByRole('radio', { name: 'Auto (day & night)' }).check();

  let state = await getThemeState(page);
  expect(state.isDark).toBe(true);
  expect(state.background).toBe('#111827');
  expect((await getStore(page)).themeSchedule).toBe('auto');

  await page.getByRole('button', { name: 'Sepia' }).click();

  state = await getThemeState(page);
  expect(state.primary).toBe('#8a4b23');
  expect(state.isDark).toBe(false);
  await expect(page.getByRole('radio', { name: 'Manual' })).toBeChecked();

  const store = await getStore(page);
  expect(store.themeSchedule).toBe('manual');
  expect(store.themeId).toBe('light-sepia');
});

test('rw:theme-changed reloads theme, accent, and schedule from storage', async ({
  page,
}) => {
  await openApp(
    page,
    {
      storage: {
        birthdate: BIRTHDATE_ISO,
        themeId: 'light-default',
      },
    },
    '2026-01-01T12:00:00.000Z',
  );
  expect((await getThemeState(page)).primary).toBe('#0f766e');

  // Simulate a backup import writing new theme values, then signal the app.
  await page.evaluate(() => {
    const store = (
      window as unknown as {
        __mockStore: Record<string, unknown>;
      }
    ).__mockStore;
    store.themeId = 'dark-midnight';
    store.themeSchedule = 'manual';
    delete store.customAccent;
    window.dispatchEvent(new Event('rw:theme-changed'));
  });

  let state = await getThemeState(page);
  expect(state.isDark).toBe(true);
  expect(state.primary).toBe('#4f46e5');

  // Custom accent and auto schedule imported in a second update also apply.
  await page.evaluate(() => {
    const store = (
      window as unknown as {
        __mockStore: Record<string, unknown>;
      }
    ).__mockStore;
    store.customAccent = '#00ff00';
    window.dispatchEvent(new Event('rw:theme-changed'));
  });

  state = await getThemeState(page);
  expect(state.primary).toBe('#00ff00');
  expect(state.isDark).toBe(true);

  await page.evaluate(() => {
    const store = (
      window as unknown as {
        __mockStore: Record<string, unknown>;
      }
    ).__mockStore;
    store.themeSchedule = 'auto';
    delete store.customAccent;
    window.dispatchEvent(new Event('rw:theme-changed'));
  });

  state = await getThemeState(page);
  // Fixed clock is 12:00 UTC, so auto schedule selects the light theme.
  expect(state.isDark).toBe(false);
  expect(state.primary).toBe('#0f766e');

  await openAppearance(page);
  await expect(page.getByRole('radio', { name: 'Auto (day & night)' })).toBeChecked();
});
