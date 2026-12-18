import { expect, test, type Page } from '@playwright/test';

import {
  installChromeMock,
  type ChromeMockOptions,
} from './helpers/chrome-mock';

const FIXED_NOW = new Date('2026-01-01T00:00:00.000Z');
const BIRTHDATE_ISO = '1990-01-01T00:00:00.000Z';
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

interface StoredMilestone {
  id: string;
  title: string;
  date: string;
  description?: string;
  color?: string;
}

interface MockStore {
  milestones?: StoredMilestone[];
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

// Date-only milestones are interpreted at noon UTC, matching the app.
function expectedWeekNumber(dateString: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
  if (!match) throw new Error(`Invalid date: ${dateString}`);
  const milestoneMs = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    12,
  );
  const birthMs = new Date(BIRTHDATE_ISO).getTime();
  return Math.floor((milestoneMs - birthMs) / MS_PER_WEEK) + 1;
}

test('adds a milestone, persists it after reload, and marks the grid week', async ({
  page,
}) => {
  const milestoneDate = '2026-01-15';
  const expectedWeek = expectedWeekNumber(milestoneDate);

  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await expect(
    page.getByRole('heading', { name: 'Milestones' }),
  ).toBeVisible();
  await expect(page.getByText('No milestones yet')).toBeVisible();
  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);

  await page.getByRole('button', { name: 'Add Milestone' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');

  await dialog.getByLabel('Title').fill('Launch Day');
  await dialog.getByLabel('Date').fill(milestoneDate);
  await dialog.getByLabel(/Description/).fill('Ship version 2');
  await dialog.getByRole('radio', { name: /Select color/ }).first().click();
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText('Launch Day')).toBeVisible();
  await expect(page.getByText('Ship version 2')).toBeVisible();
  await expect(page.getByText('in 2 weeks')).toBeVisible();

  const store = await getStore(page);
  expect(store.milestones).toHaveLength(1);
  expect(store.milestones?.[0]).toMatchObject({
    title: 'Launch Day',
    date: milestoneDate,
    description: 'Ship version 2',
  });

  const markerCell = page.locator(`[data-week="${expectedWeek}"]`);
  await expect(markerCell).toHaveAttribute('data-milestone', 'true');
  await expect(markerCell).toHaveAttribute('aria-label', /Launch Day/);
  await expect(markerCell).toHaveAttribute('title', /Launch Day/);
  await expect(page.locator('[data-week][data-milestone]')).toHaveCount(1);

  await page.reload();

  await expect(page.getByText('Launch Day')).toBeVisible();
  await expect(page.getByText('Ship version 2')).toBeVisible();
  await expect(
    page.locator(`[data-week="${expectedWeek}"]`),
  ).toHaveAttribute('data-milestone', 'true');
  await expect(page.locator('[data-week]')).toHaveCount(80 * 52);
});

test('edits a milestone and moves its grid marker; cancel and Escape discard changes', async ({
  page,
}) => {
  const originalDate = '2026-01-15';
  const updatedDate = '2026-02-01';
  const originalWeek = expectedWeekNumber(originalDate);
  const updatedWeek = expectedWeekNumber(updatedDate);

  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      lifeExpectancy: 80,
      milestones: [
        {
          id: 'm1',
          title: 'Old Goal',
          date: originalDate,
          description: 'Old note',
          color: '#0ea5e9',
        },
      ],
    },
  });

  const originalCell = page.locator(`[data-week="${originalWeek}"]`);
  await expect(originalCell).toHaveAttribute('data-milestone', 'true');
  await expect(originalCell).toHaveAttribute('aria-label', /Old Goal/);

  await page.getByRole('button', { name: 'Edit milestone Old Goal' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: 'Edit Milestone' }),
  ).toBeVisible();
  await expect(dialog.getByLabel('Title')).toHaveValue('Old Goal');
  await expect(dialog.getByLabel('Date')).toHaveValue(originalDate);

  // Cancel must not persist anything.
  await dialog.getByLabel('Title').fill('Discarded Title');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Old Goal')).toBeVisible();
  expect((await getStore(page)).milestones?.[0].title).toBe('Old Goal');

  // Escape must close the modal without saving.
  await page.getByRole('button', { name: 'Edit milestone Old Goal' }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Title').fill('Also Discarded');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect((await getStore(page)).milestones?.[0].title).toBe('Old Goal');

  await page.getByRole('button', { name: 'Edit milestone Old Goal' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Title')).toHaveValue('Old Goal');
  await dialog.getByLabel('Title').fill('New Goal');
  await dialog.getByLabel('Date').fill(updatedDate);
  await dialog.getByLabel(/Description/).fill('Updated note');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText('New Goal')).toBeVisible();
  await expect(page.getByText('Updated note')).toBeVisible();
  await expect(page.getByText('Old Goal')).toHaveCount(0);

  const updatedStore = await getStore(page);
  expect(updatedStore.milestones).toHaveLength(1);
  expect(updatedStore.milestones?.[0]).toMatchObject({
    id: 'm1',
    title: 'New Goal',
    date: updatedDate,
    description: 'Updated note',
  });

  await expect(originalCell).not.toHaveAttribute('data-milestone', 'true');
  const updatedCell = page.locator(`[data-week="${updatedWeek}"]`);
  await expect(updatedCell).toHaveAttribute('data-milestone', 'true');
  await expect(updatedCell).toHaveAttribute('aria-label', /New Goal/);
  await expect(page.locator('[data-week][data-milestone]')).toHaveCount(1);
});

test('deletes a milestone, removing its card and grid marker', async ({
  page,
}) => {
  const milestoneDate = '2026-01-15';
  const expectedWeek = expectedWeekNumber(milestoneDate);

  await openApp(page, {
    storage: {
      birthdate: BIRTHDATE_ISO,
      lifeExpectancy: 80,
      milestones: [
        {
          id: 'm1',
          title: 'Trip',
          date: milestoneDate,
          color: '#10b981',
        },
      ],
    },
  });

  await expect(page.getByRole('heading', { name: 'Trip' })).toBeVisible();
  await expect(
    page.locator(`[data-week="${expectedWeek}"]`),
  ).toHaveAttribute('data-milestone', 'true');

  await page.getByRole('button', { name: 'Delete Trip' }).click();

  await expect(page.getByRole('heading', { name: 'Trip' })).toHaveCount(0);
  await expect(page.getByText('No milestones yet')).toBeVisible();
  await expect(page.locator('[data-week][data-milestone]')).toHaveCount(0);
  expect((await getStore(page)).milestones).toEqual([]);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Trip' })).toHaveCount(0);
  await expect(page.locator('[data-week][data-milestone]')).toHaveCount(0);
});

test('shows a validation error for an empty title and resets after cancel', async ({
  page,
}) => {
  await openApp(page, {
    storage: { birthdate: BIRTHDATE_ISO, lifeExpectancy: 80 },
  });

  await page.getByRole('button', { name: 'Add Milestone' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('Date').fill('2026-03-01');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(dialog.getByRole('alert')).toHaveText('Title is required');
  await expect(dialog).toBeVisible();
  expect((await getStore(page)).milestones ?? []).toEqual([]);

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Add Milestone' }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Title')).toHaveValue('');
  await expect(dialog.getByLabel('Date')).toHaveValue('');
  await expect(dialog.getByLabel(/Description/)).toHaveValue('');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});
