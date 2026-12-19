import { expect, test, type Page } from '@playwright/test';

import { installChromeMock, type ChromeMockOptions } from './helpers/chrome-mock';

const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');
const BIRTHDATE_ISO = '1990-01-01T00:00:00.000Z';

async function openApp(page: Page, options: ChromeMockOptions = {}) {
  await installChromeMock(page, options);
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('/index.html');
}

async function installScrollSpy(page: Page) {
  await page.evaluate(() => {
    const win = window as unknown as {
      __scrollCalls: Array<{
        year: string | null;
        behavior: string | undefined;
      }>;
    };
    win.__scrollCalls = [];
    Element.prototype.scrollIntoView = function scrollIntoView(
      options?: boolean | ScrollIntoViewOptions,
    ) {
      win.__scrollCalls.push({
        year: this.getAttribute('data-year-card'),
        behavior:
          typeof options === 'object' && options !== null
            ? options.behavior
            : undefined,
      });
    };
  });
}

test('Today scrolls to and briefly highlights the current year card', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });
  await installScrollSpy(page);

  await page.getByRole('button', { name: 'Today' }).click();

  const currentCard = page.locator('[data-year-card="2026"]');
  await expect(currentCard).toHaveAttribute('data-highlighted', 'true');
  await expect(page.locator('[data-year-card="2025"]')).not.toHaveAttribute(
    'data-highlighted',
    'true',
  );

  const calls = await page.evaluate(
    () =>
      (
        window as unknown as {
          __scrollCalls: Array<{
            year: string | null;
            behavior: string | undefined;
          }>;
        }
      ).__scrollCalls,
  );
  expect(calls.at(-1)).toEqual({
    year: '2026',
    behavior: 'smooth',
  });
});

test('year jump control scrolls to and highlights the selected year card', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });
  await installScrollSpy(page);

  const select = page.getByLabel('Jump to year');
  await select.selectOption('2050');

  const targetCard = page.locator('[data-year-card="2050"]');
  await expect(targetCard).toHaveAttribute('data-highlighted', 'true');
  await expect(page.locator('[data-year-card="2026"]')).not.toHaveAttribute(
    'data-highlighted',
    'true',
  );

  const calls = await page.evaluate(
    () =>
      (
        window as unknown as {
          __scrollCalls: Array<{
            year: string | null;
            behavior: string | undefined;
          }>;
        }
      ).__scrollCalls,
  );
  expect(calls.at(-1)?.year).toBe('2050');
});

test('segmented view control switches between weeks, months, and years', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);
  await expect(page.locator('[data-month]')).toHaveCount(0);
  await expect(page.locator('[data-year]')).toHaveCount(0);
  await expect(page.locator('[data-view="weeks"]')).toHaveAttribute(
    'aria-current',
    'true',
  );

  await page.locator('[data-view="months"]').click();
  await expect(page.locator('[data-month]')).toHaveCount(80 * 12);
  await expect(page.locator('[data-week]')).toHaveCount(0);
  await expect(page.locator('[data-year]')).toHaveCount(0);
  await expect(page.locator('[data-view="months"]')).toHaveAttribute(
    'aria-current',
    'true',
  );
  expect(await page.locator('[data-month].bg-weekLived').count()).toBeGreaterThan(
    0,
  );
  expect(
    await page.locator('[data-month].bg-weekRemaining').count(),
  ).toBeGreaterThan(0);
  const firstMonth = page.locator('[data-month]').first();
  await expect(firstMonth).toHaveAttribute('data-date-range', /1990/);

  await page.locator('[data-view="years"]').click();
  await expect(page.locator('[data-year]')).toHaveCount(80);
  await expect(page.locator('[data-week]')).toHaveCount(0);
  await expect(page.locator('[data-month]')).toHaveCount(0);
  expect(await page.locator('[data-year].bg-weekLived').count()).toBeGreaterThan(
    0,
  );
  expect(
    await page.locator('[data-year].bg-weekRemaining').count(),
  ).toBeGreaterThan(0);

  await page.locator('[data-view="weeks"]').click();
  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);
  await expect(page.locator('[data-month]')).toHaveCount(0);
  await expect(page.locator('[data-year]')).toHaveCount(0);
});

test('shared hover and focus popover shows date range, state, age, and relative time', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  const firstWeek = page.locator('[data-week="1"]');
  const firstRange = await firstWeek.getAttribute('data-date-range');
  await firstWeek.hover();

  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveCount(1);
  await expect(tooltip).toContainText('Week 1 of 4160');
  await expect(tooltip).toContainText(firstRange ?? '');
  await expect(tooltip).toContainText('Lived');
  await expect(tooltip).toContainText('Age 0');
  await expect(tooltip).toContainText('weeks ago');

  const futureWeek = page.locator('[data-week="3000"]');
  const futureRange = await futureWeek.getAttribute('data-date-range');
  await futureWeek.focus();
  await expect(page.getByRole('tooltip')).toHaveCount(1);
  await expect(tooltip).toContainText('Week 3000 of 4160');
  await expect(tooltip).toContainText(futureRange ?? '');
  await expect(tooltip).toContainText('Remaining');
  await expect(tooltip).toContainText('Age 57');
  await expect(tooltip).toContainText(/in \d+ weeks/);
});

test('roving tabindex keyboard navigation moves focus between week cells', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await expect(page.locator('[data-week][tabindex="0"]')).toHaveCount(1);
  const start = page.locator('[data-week="1879"]');
  await expect(start).toHaveAttribute('tabindex', '0');
  await start.focus();
  await expect(page.getByRole('tooltip')).toContainText('This week');

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-week="1880"]')).toBeFocused();

  await page.keyboard.press('ArrowLeft');
  await expect(start).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-week="1892"]')).toBeFocused();

  await page.keyboard.press('ArrowUp');
  await expect(start).toBeFocused();

  await page.keyboard.press('End');
  await expect(page.locator('[data-week="4160"]')).toBeFocused();

  await page.keyboard.press('Home');
  await expect(page.locator('[data-week="1"]')).toBeFocused();

  await expect(page.locator('[data-week][tabindex="0"]')).toHaveCount(1);
  await expect(page.locator('[data-week]:not([tabindex="0"])')).toHaveCount(
    80 * 52 - 1,
  );
});

test('keyboard navigation derives position from the directly focused cell', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  const directCell = page.locator('[data-week="10"]');
  await expect(directCell).toHaveAttribute('tabindex', '-1');
  await directCell.focus();

  await expect(directCell).toHaveAttribute('tabindex', '0');
  await expect(page.locator('[data-week][tabindex="0"]')).toHaveCount(1);
  await expect(page.getByRole('tooltip')).toContainText('Week 10 of 4160');

  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-week="11"]')).toBeFocused();

  await page.keyboard.press('ArrowLeft');
  await expect(directCell).toBeFocused();
});

test('cells do not expose native title tooltips', async ({ page }) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await expect(page.locator('[data-week][title]')).toHaveCount(0);

  await page.locator('[data-view="months"]').click();
  await expect(page.locator('[data-month][title]')).toHaveCount(0);

  await page.locator('[data-view="years"]').click();
  await expect(page.locator('[data-year][title]')).toHaveCount(0);
});

test('calendar-aware year cards follow anniversaries for mid-year birthdates', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: '1990-06-15T00:00:00.000Z',
      lifeExpectancy: 80,
    },
  });

  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);
  await expect(page.locator('[data-year-card]')).toHaveCount(80);

  const age36Card = page.locator('[data-year-card="2026"]');
  await expect(age36Card).toHaveAttribute('data-age', '36');
  await expect(age36Card).toHaveAttribute('data-start-date', '2026-06-15');
  await expect(age36Card).toHaveAttribute('data-end-date', '2027-06-14');
  await expect(age36Card).toContainText('2026–2027');
  await expect(age36Card.locator('[data-week]')).toHaveCount(52);

  const firstWeek = age36Card.locator('[data-week]').first();
  await expect(firstWeek).toHaveAttribute('data-start-date', '2026-06-15');
  const firstRange = await firstWeek.getAttribute('data-date-range');
  expect(firstRange).toContain('Jun 15, 2026');

  const firstCard = page.locator('[data-year-card="1990"]');
  await expect(firstCard).toHaveAttribute('data-start-date', '1990-06-15');
  await expect(page.locator('.border-currentYear')).toHaveCount(1);
});

test('leap-day birthdays use clamped calendar anniversaries', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: '1992-02-29T00:00:00.000Z',
      lifeExpectancy: 80,
    },
  });

  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);

  const age1 = page.locator('[data-year-card="1993"]');
  await expect(age1).toHaveAttribute('data-start-date', '1993-02-28');
  await expect(age1).toHaveAttribute('data-end-date', '1994-02-27');

  const age4 = page.locator('[data-year-card="1996"]');
  await expect(age4).toHaveAttribute('data-start-date', '1996-02-29');
});

test('refreshes stats and current-year highlight when the day changes on visibility', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await expect(page.getByText('Current year: 2026')).toBeVisible();
  await expect(page.locator('[data-year-card="2026"]')).toHaveClass(
    /border-currentYear/,
  );

  await page.clock.setFixedTime(new Date('2027-01-01T00:00:00.000Z'));
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });

  await expect(page.getByText('Current year: 2027')).toBeVisible();
  await expect(page.locator('[data-year-card="2027"]')).toHaveClass(
    /border-currentYear/,
  );
  await expect(page.locator('[data-year-card="2026"]')).not.toHaveClass(
    /border-currentYear/,
  );
  await expect(page.locator('.border-currentYear')).toHaveCount(1);
});
