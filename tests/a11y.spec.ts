import { expect, test, type Locator, type Page } from '@playwright/test';

import { installChromeMock, type ChromeMockOptions } from './helpers/chrome-mock';

const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');
const BIRTHDATE_JAN = '1990-01-01T00:00:00.000Z';
const BIRTHDATE_JUN = '1990-06-15T00:00:00.000Z';

async function getDialogFocusState(dialog: Locator) {
  return dialog.evaluate((element) => {
    const selector = [
      'a[href]',
      'area[href]',
      'button:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'iframe',
      'object',
      'embed',
      '[contenteditable]:not([contenteditable="false"])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(',');
    const focusables = Array.from(
      element.querySelectorAll<HTMLElement>(selector),
    ).filter((candidate) => {
      if (candidate.hasAttribute('disabled')) return false;
      if (candidate.getAttribute('aria-hidden') === 'true') return false;
      if (candidate.getAttribute('tabindex') === '-1') return false;
      if (candidate.getClientRects().length === 0) return false;
      const style = window.getComputedStyle(candidate);
      return style.visibility !== 'hidden' && style.display !== 'none';
    });
    const first = focusables[0] ?? null;
    const last = focusables[focusables.length - 1] ?? null;
    const active = document.activeElement;

    return {
      count: focusables.length,
      activeIsFirst: active === first,
      activeIsLast: active === last,
      firstLabel:
        first?.getAttribute('aria-label') ?? first?.textContent?.trim() ?? '',
      lastLabel:
        last?.getAttribute('aria-label') ?? last?.textContent?.trim() ?? '',
    };
  });
}

async function openApp(
  page: Page,
  options: ChromeMockOptions = {},
  now: Date = FIXED_NOW,
) {
  await installChromeMock(page, options);
  await page.clock.setFixedTime(now);
  await page.goto('/index.html');
}

test('stats summary shows age, life progress, weeks and next birthday today', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_JAN, lifeExpectancy: 80, name: 'Ada' },
  });

  const stats = page.getByTestId('stats-summary');
  await expect(stats).toBeVisible();
  await expect(stats.getByTestId('stats-age')).toHaveText('36 years, 0 months');
  await expect(stats.getByTestId('stats-percent')).toHaveText('45%');
  await expect(stats.getByTestId('stats-weeks-lived')).toHaveText('1,878');
  await expect(stats.getByTestId('stats-total-weeks')).toHaveText('4,160');
  await expect(stats.getByTestId('stats-weeks-remaining')).toHaveText('2,282');

  await expect(stats.getByTestId('next-birthday-date')).toHaveText(
    'January 1, 2026',
  );
  await expect(stats.getByTestId('next-birthday-date')).toHaveAttribute(
    'datetime',
    '2026-01-01',
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '0 days away',
  );
  await expect(stats.getByTestId('next-birthday-weeks')).toHaveText(
    '0 weeks away',
  );
  await expect(stats.getByTestId('next-birthday-today')).toHaveText('Today');

  const progress = page.getByRole('progressbar', { name: 'Life lived' });
  await expect(progress).toHaveAttribute('aria-valuemin', '0');
  await expect(progress).toHaveAttribute('aria-valuemax', '100');
  await expect(progress).toHaveAttribute('aria-valuenow', '45');

  // Existing header greeting must remain intact.
  await expect(page.getByText(/Hey, Ada/)).toBeVisible();
  await expect(
    page.getByText('Hey, Ada, only 2,282 Sundays remain.'),
  ).toBeVisible();
});

test('stats summary shows a future next-birthday countdown', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_JUN, lifeExpectancy: 80 },
  });

  const stats = page.getByTestId('stats-summary');
  await expect(stats.getByTestId('stats-age')).toHaveText('35 years, 6 months');
  await expect(stats.getByTestId('next-birthday-date')).toHaveText(
    'June 15, 2026',
  );
  await expect(stats.getByTestId('next-birthday-date')).toHaveAttribute(
    'datetime',
    '2026-06-15',
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '165 days away',
  );
  await expect(stats.getByTestId('next-birthday-weeks')).toHaveText(
    '23 weeks away',
  );
  await expect(stats.getByTestId('next-birthday-today')).toHaveCount(0);
});

test('stats summary handles leap-day birthdays in non-leap years', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: '1992-02-29T00:00:00.000Z', lifeExpectancy: 80 },
  });

  const stats = page.getByTestId('stats-summary');
  await expect(stats.getByTestId('next-birthday-date')).toHaveText(
    'February 28, 2026',
  );
  await expect(stats.getByTestId('next-birthday-date')).toHaveAttribute(
    'datetime',
    '2026-02-28',
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '58 days away',
  );
});

test('stats summary updates live when settings change', async ({ page }) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_JAN, lifeExpectancy: 80 },
  });

  await expect(page.getByTestId('stats-total-weeks')).toHaveText('4,160');

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#lifeExpectancy').fill('90');
  await dialog.getByRole('button', { name: 'Save Changes' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('stats-total-weeks')).toHaveText('4,680');
  await expect(page.getByTestId('stats-weeks-remaining')).toHaveText('2,802');
  await expect(page.getByTestId('stats-percent')).toHaveText('40%');
  await expect(
    page.getByRole('progressbar', { name: 'Life lived' }),
  ).toHaveAttribute('aria-valuenow', '40');
});

test('stats summary refreshes at local midnight when the day changes', async ({
  page,
}) => {
  await installChromeMock(page, {
    storage: {
      birthdate: '1990-01-02T00:00:00.000Z',
      lifeExpectancy: 80,
    },
  });
  await page.clock.install({ time: new Date('2026-01-01T23:59:00.000Z') });
  await page.goto('/index.html');
  await page.clock.runFor(1000);

  const stats = page.getByTestId('stats-summary');
  await expect(stats.getByTestId('stats-age')).toHaveText('35 years, 11 months');
  await expect(stats.getByTestId('next-birthday-date')).toHaveText(
    'January 2, 2026',
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '1 day away',
  );

  await page.clock.fastForward(120_000);

  await expect(stats.getByTestId('stats-age')).toHaveText('36 years, 0 months');
  await expect(stats.getByTestId('next-birthday-date')).toHaveText(
    'January 2, 2026',
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '0 days away',
  );
  await expect(stats.getByTestId('next-birthday-today')).toHaveText('Today');
});

test('stats summary refreshes on focus and visibilitychange after the day changes', async ({
  page,
}) => {
  await installChromeMock(page, {
    storage: {
      birthdate: '1990-01-02T00:00:00.000Z',
      lifeExpectancy: 80,
    },
  });
  await page.clock.install({ time: new Date('2026-01-01T12:00:00.000Z') });
  await page.goto('/index.html');
  await page.clock.runFor(1000);

  const stats = page.getByTestId('stats-summary');
  await expect(stats.getByTestId('stats-age')).toHaveText('35 years, 11 months');

  // Change the day without firing timers, then simulate window focus.
  await page.clock.setSystemTime(new Date('2026-01-02T12:00:00.000Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(stats.getByTestId('stats-age')).toHaveText('36 years, 0 months');
  await expect(stats.getByTestId('next-birthday-today')).toHaveText('Today');

  // Change the day again and simulate the tab becoming visible.
  await page.clock.setSystemTime(new Date('2026-01-03T12:00:00.000Z'));
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '364 days away',
  );
});

test('leap-day birthday age matches the Feb 28 fallback in non-leap years', async ({
  page,
}) => {
  await openApp(
    page,
    {
      storage: {
        birthdate: '2000-02-29T00:00:00.000Z',
        lifeExpectancy: 80,
      },
    },
    new Date('2025-02-28T12:00:00.000Z'),
  );

  const stats = page.getByTestId('stats-summary');
  await expect(stats.getByTestId('stats-age')).toHaveText('25 years, 0 months');
  await expect(stats.getByTestId('next-birthday-date')).toHaveText(
    'February 28, 2025',
  );
  await expect(stats.getByTestId('next-birthday-days')).toHaveText(
    '0 days away',
  );
  await expect(stats.getByTestId('next-birthday-today')).toHaveText('Today');
});

test('leap-day birthday age rolls over on Mar 28 after the Feb 28 fallback', async ({
  page,
}) => {
  await openApp(
    page,
    {
      storage: {
        birthdate: '2000-02-29T00:00:00.000Z',
        lifeExpectancy: 80,
      },
    },
    new Date('2025-03-27T12:00:00.000Z'),
  );

  const stats = page.getByTestId('stats-summary');
  await expect(stats.getByTestId('stats-age')).toHaveText('25 years, 0 months');

  await page.clock.setSystemTime(new Date('2025-03-28T12:00:00.000Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(stats.getByTestId('stats-age')).toHaveText('25 years, 1 month');
});

test('settings dialog traps focus and restores it on close and Escape', async ({
  page,
}) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_JAN } });

  const trigger = page.getByRole('button', { name: 'Open settings' });
  await trigger.focus();
  await trigger.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#name')).toBeFocused();

  const closeButton = dialog.getByRole('button', { name: 'Close settings' });
  const initialFocusState = await getDialogFocusState(dialog);
  expect(initialFocusState.count).toBeGreaterThan(1);

  // Shift+Tab from the first focusable wraps to the actual last focusable,
  // wherever that happens to be in the dialog's current contents.
  await closeButton.focus();
  await expect(closeButton).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect
    .poll(async () => (await getDialogFocusState(dialog)).activeIsLast)
    .toBe(true);

  // Tab from the last focusable wraps back to the first one.
  await page.keyboard.press('Tab');
  await expect
    .poll(async () => (await getDialogFocusState(dialog)).activeIsFirst)
    .toBe(true);
  await expect(closeButton).toBeFocused();

  // Tabbing repeatedly never leaves the dialog.
  for (let i = 0; i < initialFocusState.count + 2; i += 1) {
    await page.keyboard.press('Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('add site dialog traps focus, closes with Escape and restores focus', async ({
  page,
}) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_JAN } });

  await page.getByRole('button', { name: 'Edit sites' }).click();
  const addTrigger = page.getByRole('button', { name: 'Add Site' }).first();
  await addTrigger.focus();
  await addTrigger.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#site-url')).toBeFocused();

  const closeButton = dialog.getByRole('button', {
    name: 'Close add site dialog',
  });
  const submitButton = dialog.getByRole('button', {
    name: 'Add Site',
    exact: true,
  });

  await closeButton.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(submitButton).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(closeButton).toBeFocused();

  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press('Tab');
    await expect(dialog.locator(':focus')).toHaveCount(1);
  }

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(addTrigger).toBeFocused();
});

test('keyboard shortcuts open settings and toggle site editing, but not while typing or with modifiers', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_JAN, name: 'Ada' },
  });

  const settingsButton = page.getByRole('button', { name: 'Open settings' });
  await expect(settingsButton).toHaveAttribute('aria-keyshortcuts', 's');
  await expect(page.getByRole('button', { name: 'Edit sites' })).toHaveAttribute(
    'aria-keyshortcuts',
    'e',
  );

  // "s" opens settings.
  await page.keyboard.press('s');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#name')).toBeFocused();

  // Shortcuts are ignored while typing in an input.
  await dialog.locator('#name').fill('');
  await page.keyboard.type('se');
  await expect(dialog.locator('#name')).toHaveValue('se');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Edit sites' })).toBeVisible();

  // "e" toggles editing pinned sites.
  await page.keyboard.press('e');
  await expect(
    page.getByRole('button', { name: 'Done editing sites' }),
  ).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByRole('button', { name: 'Edit sites' })).toBeVisible();

  // Modifier combinations do not trigger shortcuts.
  await page.keyboard.press('Control+e');
  await page.keyboard.press('Meta+e');
  await page.keyboard.press('Alt+e');
  await expect(page.getByRole('button', { name: 'Edit sites' })).toBeVisible();

  // "s" still opens settings after closing via the trigger/escape.
  await page.keyboard.press('s');
  await expect(dialog).toBeVisible();
});

test('skip link moves focus to the life grid', async ({ page }) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_JAN } });

  const skipLink = page.getByRole('link', { name: 'Skip to life grid' });
  await expect(skipLink).toHaveCount(1);
  await expect(skipLink).toHaveClass(/sr-only/);

  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.locator('#life-grid')).toBeFocused();
});

test('decorative icons are hidden from assistive technology', async ({
  page,
}) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_JAN } });

  await expect(
    page
      .getByRole('button', { name: 'Open settings' })
      .locator('svg[aria-hidden="true"]'),
  ).toHaveCount(1);

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog
      .getByRole('button', { name: 'Close settings' })
      .locator('svg[aria-hidden="true"]'),
  ).toHaveCount(1);

  await dialog.getByRole('button', { name: 'Appearance' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Edit sites' }).click();
  await page.getByRole('button', { name: 'Add Site' }).first().click();
  const addDialog = page.getByRole('dialog');
  await expect(
    addDialog
      .getByRole('button', { name: 'Close add site dialog' })
      .locator('svg[aria-hidden="true"]'),
  ).toHaveCount(1);
});
