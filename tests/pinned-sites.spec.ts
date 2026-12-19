import { expect, test, type Page } from '@playwright/test';

import { installChromeMock, type ChromeMockOptions } from './helpers/chrome-mock';

const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');
const BIRTHDATE_ISO = '1990-01-01T00:00:00.000Z';

interface MockStore {
  customSites?: Array<{ url: string; title: string }>;
  hiddenTopSites?: string[];
  pinnedOrder?: string[];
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

async function visibleSiteUrls(page: Page): Promise<string[]> {
  return page
    .locator('[data-site-url]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-site-url') ?? ''),
    );
}

test('reorders pinned sites with move buttons and persists after reload', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      customSites: [{ url: 'https://example.com/', title: 'Example' }],
    },
    topSites: [
      { url: 'https://github.com/', title: 'GitHub' },
      { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
    ],
  });

  await expect(page.getByText('GitHub')).toBeVisible();
  await page.getByRole('button', { name: 'Edit sites' }).click();

  await page.getByRole('button', { name: 'Move GitHub right' }).click();
  expect(await visibleSiteUrls(page)).toEqual([
    'https://news.ycombinator.com/',
    'https://github.com/',
    'https://example.com/',
  ]);

  await page.getByRole('button', { name: 'Move Example left' }).click();
  const expectedOrder = [
    'https://news.ycombinator.com/',
    'https://example.com/',
    'https://github.com/',
  ];
  expect(await visibleSiteUrls(page)).toEqual(expectedOrder);
  expect((await getStore(page)).pinnedOrder).toEqual(expectedOrder);

  await page.reload();
  await expect(page.getByText('Hacker News')).toBeVisible();
  expect(await visibleSiteUrls(page)).toEqual(expectedOrder);
});

test('reorders pinned sites via drag and drop in edit mode', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      customSites: [{ url: 'https://example.com/', title: 'Example' }],
    },
    topSites: [
      { url: 'https://github.com/', title: 'GitHub' },
      { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
    ],
  });

  await expect(page.getByText('GitHub')).toBeVisible();
  await page.getByRole('button', { name: 'Edit sites' }).click();

  const source = page.locator('[data-site-url="https://github.com/"]');
  const target = page.locator('[data-site-url="https://example.com/"]');

  await source.dragTo(target);

  const expectedOrder = [
    'https://news.ycombinator.com/',
    'https://example.com/',
    'https://github.com/',
  ];
  await expect
    .poll(async () => visibleSiteUrls(page))
    .toEqual(expectedOrder);
  expect((await getStore(page)).pinnedOrder).toEqual(expectedOrder);
});

test('rejects duplicate URLs against top sites and custom sites', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO },
    topSites: [{ url: 'https://github.com/', title: 'GitHub' }],
  });

  await expect(page.getByText('GitHub')).toBeVisible();
  await page.getByRole('button', { name: 'Edit sites' }).click();
  await page.getByRole('button', { name: 'Add Site' }).first().click();

  let dialog = page.getByRole('dialog');
  await dialog.locator('#site-url').fill('github.com');
  await dialog.getByRole('button', { name: 'Add Site', exact: true }).click();

  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert')).toContainText(/already pinned/i);
  expect((await getStore(page)).customSites ?? []).toHaveLength(0);

  await dialog.locator('#site-url').fill('example.com');
  await dialog.getByRole('button', { name: 'Add Site', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('example.com', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Add Site' }).first().click();
  dialog = page.getByRole('dialog');
  await dialog.locator('#site-url').fill('https://www.example.com/#section');
  await dialog.getByRole('button', { name: 'Add Site', exact: true }).click();

  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert')).toContainText(/already pinned/i);
  expect((await getStore(page)).customSites).toHaveLength(1);
});

test('enforces the total pinned site cap', async ({ page }) => {
  const customSites = Array.from({ length: 19 }, (_, index) => ({
    url: `https://site${index + 1}.example.com/`,
    title: `Site ${index + 1}`,
  }));

  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, customSites },
  });

  await page.getByRole('button', { name: 'Edit sites' }).click();
  await expect(page.getByText(/19 \/ 20 sites/)).toBeVisible();

  const addButton = page.getByRole('button', { name: 'Add Site' });
  await expect(addButton).toBeEnabled();
  await addButton.click();

  const dialog = page.getByRole('dialog');
  await dialog.locator('#site-url').fill('site20.example.com');
  await dialog.getByRole('button', { name: 'Add Site', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(addButton).toBeDisabled();
  await expect(page.getByText(/20 \/ 20 sites/)).toBeVisible();
  await expect(page.getByText(/Site limit reached/)).toBeVisible();
  expect((await getStore(page)).customSites).toHaveLength(20);
});

test('filters pinned sites by title or URL and shows an empty state', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      customSites: [{ url: 'https://example.com/', title: 'Example' }],
    },
    topSites: [
      { url: 'https://github.com/', title: 'GitHub' },
      { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
    ],
  });

  await expect(page.getByText('GitHub')).toBeVisible();
  const filterInput = page.getByLabel('Filter sites');
  await expect(filterInput).toBeVisible();
  await expect(filterInput).not.toBeFocused();

  await filterInput.fill('git');
  await expect(
    page.locator('[data-site-url="https://github.com/"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-site-url="https://news.ycombinator.com/"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-site-url="https://example.com/"]'),
  ).toHaveCount(0);

  await filterInput.fill('news.ycombinator');
  await expect(
    page.locator('[data-site-url="https://news.ycombinator.com/"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-site-url="https://github.com/"]'),
  ).toHaveCount(0);

  await filterInput.fill('does-not-exist');
  await expect(page.getByRole('status')).toHaveText(/No sites match/);
  await expect(page.locator('[data-site-url]')).toHaveCount(0);

  await filterInput.fill('');
  await expect(page.locator('[data-site-url]')).toHaveCount(3);
  await expect(page.getByText('GitHub')).toBeVisible();
});
