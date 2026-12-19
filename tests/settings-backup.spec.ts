import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';

import { installChromeMock, type ChromeMockOptions } from './helpers/chrome-mock';

const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');
const BIRTHDATE_ISO = '1990-01-01T00:00:00.000Z';

interface MockStore {
  birthdate?: string;
  name?: string;
  lifeExpectancy?: number;
  themeId?: string;
  customSites?: Array<{ url: string; title: string }>;
  hiddenTopSites?: string[];
  pinnedOrder?: string[];
  milestones?: Array<{
    id: string;
    title: string;
    date: string;
    description?: string;
    color?: string;
  }>;
  customAccent?: string | null;
  themeSchedule?: string;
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

function makeBackup(data: Record<string, unknown>) {
  return {
    app: 'remaining-weeks',
    version: 1,
    exportedAt: FIXED_NOW.toISOString(),
    data,
  };
}

async function uploadBackup(page: Page, contents: string) {
  await page.locator('input[type="file"]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(contents, 'utf8'),
  });
}

test('export downloads a JSON backup with the stored settings', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Ada',
      lifeExpectancy: 85,
      customSites: [{ url: 'https://example.com/', title: 'Example' }],
      hiddenTopSites: ['https://github.com/'],
      themeId: 'dark-midnight',
    },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export Data' }).click(),
  ]);

  expect(download.suggestedFilename()).toBe(
    'remaining-weeks-backup-2026-01-01.json',
  );

  const reportPath = await download.path();
  expect(reportPath).toBeTruthy();
  const parsed = JSON.parse(fs.readFileSync(reportPath!, 'utf8'));

  expect(parsed.app).toBe('remaining-weeks');
  expect(parsed.version).toBe(1);
  expect(parsed.exportedAt).toBe(FIXED_NOW.toISOString());
  expect(parsed.data).toMatchObject({
    birthdate: BIRTHDATE_ISO,
    name: 'Ada',
    lifeExpectancy: 85,
    customSites: [{ url: 'https://example.com/', title: 'Example' }],
    hiddenTopSites: ['https://github.com/'],
    themeId: 'dark-midnight',
  });

  await expect(page.getByText('Backup downloaded.')).toBeVisible();
});

test('importing a valid backup updates the UI, applies the theme, and persists', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Old',
      lifeExpectancy: 80,
    },
    topSites: [
      { url: 'https://github.com/', title: 'GitHub' },
      { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
    ],
  });

  await page.getByRole('button', { name: 'Open settings' }).click();

  const backup = makeBackup({
    birthdate: '1985-05-15T00:00:00.000Z',
    name: 'Imported',
    lifeExpectancy: 95,
    customSites: [{ url: 'https://example.com/', title: 'Example Docs' }],
    hiddenTopSites: ['https://github.com/'],
    themeId: 'dark-midnight',
  });
  await uploadBackup(page, JSON.stringify(backup));

  await expect(page.getByText('Data imported successfully.')).toBeVisible();
  await page.getByRole('button', { name: 'Close settings' }).click();

  await expect(page.getByText(/Hey, Imported/)).toBeVisible();
  await expect(page.locator('[data-week]')).toHaveCount(95 * 52);
  await expect(page.getByText('Example Docs')).toBeVisible();
  await expect(page.getByText('Hacker News')).toBeVisible();
  await expect(page.getByText('GitHub')).toHaveCount(0);

  const themeState = await page.evaluate(() => ({
    primary: document.documentElement.style.getPropertyValue('--primary'),
    isDark: document.documentElement.classList.contains('dark'),
  }));
  expect(themeState.primary).toBe('#4f46e5');
  expect(themeState.isDark).toBe(true);

  const store = await getStore(page);
  expect(store).toMatchObject({
    birthdate: '1985-05-15T00:00:00.000Z',
    name: 'Imported',
    lifeExpectancy: 95,
    customSites: [{ url: 'https://example.com/', title: 'Example Docs' }],
    hiddenTopSites: ['https://github.com/'],
    themeId: 'dark-midnight',
  });
});

test('invalid backup files show an error and keep existing state intact', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Old',
      lifeExpectancy: 80,
    },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');

  await uploadBackup(page, '{ definitely not json');
  await expect(dialog.getByRole('alert')).toContainText(
    /does not contain valid JSON/i,
  );

  await uploadBackup(
    page,
    JSON.stringify(
      makeBackup({
        birthdate: '2999-01-01T00:00:00.000Z',
        name: 'Future',
        lifeExpectancy: 80,
      }),
    ),
  );
  await expect(dialog.getByRole('alert')).toContainText(/future/i);

  await uploadBackup(
    page,
    JSON.stringify(
      makeBackup({
        birthdate: BIRTHDATE_ISO,
        name: 'Bad Life',
        lifeExpectancy: 200,
      }),
    ),
  );
  await expect(dialog.getByRole('alert')).toContainText(/between 1 and 150/i);

  await uploadBackup(
    page,
    JSON.stringify(
      makeBackup({
        birthdate: BIRTHDATE_ISO,
        customSites: [{ url: 42, title: 'Broken' }],
      }),
    ),
  );
  await expect(dialog.getByRole('alert')).toContainText(/customSites/i);

  expect(await getStore(page)).toMatchObject({
    birthdate: BIRTHDATE_ISO,
    name: 'Old',
    lifeExpectancy: 80,
  });
  await expect(page.getByText(/Hey, Old/)).toBeVisible();
  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);
});

test('importing a valid backup preserves optional feature settings', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Old',
      lifeExpectancy: 80,
    },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();

  const milestones = [
    {
      id: 'launch',
      title: 'Launch day',
      date: '2026-06-01',
      description: 'Ship the new tab',
      color: '#ffafcc',
    },
    { id: 'trip', title: 'Big trip', date: '2026-09-15' },
  ];
  const pinnedOrder = [
    'https://news.ycombinator.com/',
    'https://github.com/',
  ];

  await uploadBackup(
    page,
    JSON.stringify(
      makeBackup({
        birthdate: BIRTHDATE_ISO,
        name: 'Ada',
        lifeExpectancy: 80,
        pinnedOrder,
        milestones,
        customAccent: '#12ab34',
        themeSchedule: 'auto',
      }),
    ),
  );
  await expect(page.getByText('Data imported successfully.')).toBeVisible();
  await expect
    .poll(async () => getStore(page))
    .toMatchObject({
      pinnedOrder,
      milestones,
      customAccent: '#12ab34',
      themeSchedule: 'auto',
    });

  await uploadBackup(
    page,
    JSON.stringify(
      makeBackup({
        birthdate: BIRTHDATE_ISO,
        name: 'Ada',
        lifeExpectancy: 80,
        pinnedOrder: [],
        milestones: [],
        customAccent: null,
        themeSchedule: 'manual',
      }),
    ),
  );
  await expect
    .poll(async () => getStore(page))
    .toMatchObject({
      pinnedOrder: [],
      milestones: [],
      customAccent: null,
      themeSchedule: 'manual',
    });
});

test('malformed optional feature settings are rejected without changing state', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Old',
      lifeExpectancy: 80,
    },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');

  const invalidBackups: Array<{ data: Record<string, unknown>; error: RegExp }> =
    [
      { data: { pinnedOrder: 'https://example.com/' }, error: /pinnedOrder/i },
      { data: { pinnedOrder: ['https://example.com/', 42] }, error: /pinnedOrder/i },
      { data: { milestones: 'not-a-list' }, error: /milestones/i },
      {
        data: {
          milestones: [{ id: 'm1', title: 'Missing date' }],
        },
        error: /milestones/i,
      },
      {
        data: {
          milestones: [
            { id: 'm1', title: 'Bad description', date: '2026-01-01', description: 9 },
          ],
        },
        error: /milestones/i,
      },
      { data: { customAccent: 'red' }, error: /customAccent/i },
      { data: { customAccent: '#12345' }, error: /customAccent/i },
      { data: { customAccent: 123 }, error: /customAccent/i },
      { data: { themeSchedule: 'sometimes' }, error: /themeSchedule/i },
      { data: { themeSchedule: true }, error: /themeSchedule/i },
    ];

  for (const invalid of invalidBackups) {
    await uploadBackup(
      page,
      JSON.stringify(
        makeBackup({
          birthdate: BIRTHDATE_ISO,
          name: 'Should Not Apply',
          lifeExpectancy: 90,
          ...invalid.data,
        }),
      ),
    );
    await expect(dialog.getByRole('alert')).toContainText(invalid.error);
  }

  const store = await getStore(page);
  expect(store).toMatchObject({
    birthdate: BIRTHDATE_ISO,
    name: 'Old',
    lifeExpectancy: 80,
  });
  expect(store.pinnedOrder).toBeUndefined();
  expect(store.milestones).toBeUndefined();
  expect(store.customAccent).toBeUndefined();
  expect(store.themeSchedule).toBeUndefined();
  await expect(page.getByText(/Hey, Old/)).toBeVisible();
});

test('reset all data requires two-step confirmation, clears storage, and returns to onboarding', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Ada',
      lifeExpectancy: 85,
      customSites: [{ url: 'https://example.com/', title: 'Example' }],
      hiddenTopSites: ['https://github.com/'],
      themeId: 'dark-midnight',
    },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');

  await dialog.getByRole('button', { name: 'Reset All Data' }).click();
  const confirmPanel = dialog.getByTestId('reset-confirm');
  await expect(confirmPanel).toBeVisible();
  await expect(
    confirmPanel.getByRole('button', { name: 'Confirm reset' }),
  ).toBeVisible();

  // Nothing is deleted until the user confirms.
  expect((await getStore(page)).name).toBe('Ada');
  await confirmPanel.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmPanel).toBeHidden();
  expect((await getStore(page)).name).toBe('Ada');

  await dialog.getByRole('button', { name: 'Reset All Data' }).click();
  await confirmPanel.getByRole('button', { name: 'Confirm reset' }).click();

  await expect(
    page.getByRole('heading', { name: 'Welcome to Remaining Weeks' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await getStore(page)).toEqual({});

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Welcome to Remaining Weeks' }),
  ).toBeVisible();
  expect((await getStore(page)).birthdate).toBeUndefined();
});

test('what-if preview updates live as the life expectancy and birthdate change', async ({
  page,
}) => {
  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      name: 'Ada',
      lifeExpectancy: 80,
    },
  });

  await page.getByRole('button', { name: 'Open settings' }).click();
  const dialog = page.getByRole('dialog');
  const preview = dialog.getByTestId('life-preview');

  await expect(preview).toBeVisible();
  await expect(preview.getByTestId('preview-total')).toHaveText('4,160');
  await expect(preview.getByTestId('preview-lived')).toHaveText('1,878');
  await expect(preview.getByTestId('preview-remaining')).toHaveText('2,282');
  await expect(preview.getByTestId('preview-percent')).toHaveText('45.1%');
  await expect(preview.getByTestId('preview-comparison')).toContainText(
    'At 80 years: 4,160 weeks total',
  );
  await expect(preview.getByTestId('preview-comparison')).toContainText(
    'same as 80',
  );

  await dialog.locator('#lifeExpectancy').fill('85');
  await expect(preview.getByTestId('preview-total')).toHaveText('4,420');
  await expect(preview.getByTestId('preview-remaining')).toHaveText('2,542');
  await expect(preview.getByTestId('preview-percent')).toHaveText('42.5%');
  await expect(preview.getByTestId('preview-comparison')).toContainText(
    'At 85 years: 4,420 weeks total · 2,542 remaining · +260 more weeks than 80',
  );

  await dialog.locator('#lifeExpectancy').fill('70');
  await expect(preview.getByTestId('preview-comparison')).toContainText(
    '-520 fewer weeks than 80',
  );

  await dialog.locator('#lifeExpectancy').fill('200');
  await expect(preview).toContainText(/between 1 and 150/i);

  await dialog.locator('#lifeExpectancy').fill('85');
  await dialog.locator('#birthdate').fill('2000-01-01');
  await expect(preview.getByTestId('preview-lived')).toHaveText('1,356');

  await dialog.locator('#name').fill('Grace');
  await expect(preview.getByTestId('preview-total')).toHaveText('4,420');
});
