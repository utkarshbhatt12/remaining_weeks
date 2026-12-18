import { expect, test, type Page } from '@playwright/test';

import { installChromeMock, type ChromeMockOptions } from './helpers/chrome-mock';

const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');
const BIRTHDATE_ISO = '1990-01-01T00:00:00.000Z';

// 1990-01-01 -> 2026-01-01 is 13149 days => floor(13149 / 7) = 1878 weeks.
const EXPECTED_LIVED_WEEKS = 1878;
const EXPECTED_TOTAL_WEEKS = 80 * 52;
const EXPECTED_REMAINING_WEEKS = EXPECTED_TOTAL_WEEKS - EXPECTED_LIVED_WEEKS;

interface MockStore {
  name?: string;
  lifeExpectancy?: number;
  themeId?: string;
  customSites?: Array<{ url: string; title: string }>;
  hiddenTopSites?: string[];
}

async function getStore(page: Page): Promise<MockStore> {
  return page.evaluate(
    () => (window as unknown as { __mockStore: MockStore }).__mockStore,
  );
}

async function openApp(page: Page, options: ChromeMockOptions = {}) {
  await installChromeMock(page, options);
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('/index.html');
}

test('shows onboarding when no birthdate is stored', async ({ page }) => {
  await openApp(page);

  await expect(
    page.getByRole('heading', { name: 'Welcome to Remaining Weeks' }),
  ).toBeVisible();
  await expect(page.locator('[data-week]')).toHaveCount(0);
});

test('renders the life grid with exact week math', async ({ page }) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await expect(page.locator('[data-week]')).toHaveCount(EXPECTED_TOTAL_WEEKS);
  await expect(page.locator('[data-week].bg-weekLived')).toHaveCount(
    EXPECTED_LIVED_WEEKS,
  );
  await expect(page.locator('[data-week].bg-weekRemaining')).toHaveCount(
    EXPECTED_REMAINING_WEEKS,
  );
  await expect(page.locator('.text-weekLived')).toHaveText(
    String(EXPECTED_LIVED_WEEKS),
  );
  await expect(page.locator('.text-weekRemaining')).toHaveText(
    String(EXPECTED_REMAINING_WEEKS),
  );
  await expect(page.getByText('Current year: 2026')).toBeVisible();
  await expect(page.getByText('2026', { exact: true })).toBeVisible();
  await expect(page.locator('.border-currentYear')).toHaveCount(1);
});

test('renders chrome top sites as pinned chips', async ({ page }) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO },
    topSites: [
      { url: 'https://github.com/', title: 'GitHub' },
      { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
    ],
  });

  await expect(page.getByText('GitHub')).toBeVisible();
  await expect(page.getByText('Hacker News')).toBeVisible();
});

test('saves settings, updates the greeting and resizes the grid', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, name: 'Old', lifeExpectancy: 80 },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.locator('#name').fill('Ada');
  await dialog.locator('#lifeExpectancy').fill('90');
  await dialog.getByRole('button', { name: 'Save Changes' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Hey, Ada/)).toBeVisible();
  await expect(page.locator('[data-week]')).toHaveCount(90 * 52);

  const store = await getStore(page);
  expect(store.name).toBe('Ada');
  expect(store.lifeExpectancy).toBe(90);
});

test('switches theme and persists the choice', async ({ page }) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_ISO } });

  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('button', { name: 'Midnight' }).click();

  const state = await page.evaluate(() => ({
    primary: document.documentElement.style.getPropertyValue('--primary'),
    isDark: document.documentElement.classList.contains('dark'),
  }));

  expect(state.primary).toBe('#4f46e5');
  expect(state.isDark).toBe(true);
  expect((await getStore(page)).themeId).toBe('dark-midnight');
});

test('adding and removing a custom site survives reloads', async ({ page }) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_ISO } });

  await page.getByRole('button', { name: 'Edit sites' }).click();
  await page.getByRole('button', { name: 'Add Site' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#site-url').fill('example.com');
  await dialog.getByRole('button', { name: 'Add Site', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('example.com', { exact: true })).toBeVisible();
  expect((await getStore(page)).customSites).toHaveLength(1);

  await page.reload();
  await expect(page.getByText('example.com', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Edit sites' }).click();
  await page.getByRole('button', { name: 'Remove example.com' }).click();
  await expect(page.getByText('example.com', { exact: true })).toHaveCount(0);
  expect((await getStore(page)).customSites).toHaveLength(0);

  await page.reload();
  await expect(page.getByText('example.com', { exact: true })).toHaveCount(0);
});

test('hiding a top site survives reloads and keeps the others', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO },
    topSites: [
      { url: 'https://github.com/', title: 'GitHub' },
      { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
    ],
  });

  await expect(page.getByText('GitHub')).toBeVisible();

  await page.getByRole('button', { name: 'Edit sites' }).click();
  await page.getByRole('button', { name: 'Remove GitHub' }).click();
  await expect(page.getByText('GitHub')).toHaveCount(0);
  expect((await getStore(page)).hiddenTopSites).toContain(
    'https://github.com/',
  );

  await page.reload();
  await expect(page.getByText('GitHub')).toHaveCount(0);
  await expect(page.getByText('Hacker News')).toBeVisible();
});

test('makes no external network requests', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    const { hostname, protocol } = new URL(request.url());
    const isLocal =
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      protocol === 'data:';
    if (!isLocal) {
      externalRequests.push(request.url());
    }
  });

  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO },
    topSites: [{ url: 'https://github.com/', title: 'GitHub' }],
  });
  await expect(page.getByText('GitHub')).toBeVisible();

  expect(externalRequests).toEqual([]);
});

test('saves settings without a name (name is optional)', async ({ page }) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('#lifeExpectancy').fill('85');
  await dialog.getByRole('button', { name: 'Save Changes' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText('Please enter your name')).toHaveCount(0);
  await expect(page.locator('[data-week]')).toHaveCount(85 * 52);
  expect((await getStore(page)).lifeExpectancy).toBe(85);
});

test('appearance tab lists every theme with one selected', async ({ page }) => {
  await openApp(page, { storage: { birthdate: BIRTHDATE_ISO } });

  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByRole('button', { name: 'Appearance' }).click();

  await expect(page.getByRole('button', { pressed: true })).toHaveCount(1);

  for (const name of [
    'Light',
    'Sepia',
    'Ocean',
    'Solarized',
    'Dark',
    'Midnight',
    'Matrix',
    'Nord',
    'Rosé',
    'Forest',
  ]) {
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
});
