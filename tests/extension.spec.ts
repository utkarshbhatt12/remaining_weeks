import { chromium, expect, test, type BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { computeExtensionId } from './helpers/extension-id';

const DIST = path.resolve(process.cwd(), 'dist');

test.describe('real extension (Chromium + unpacked dist)', () => {
  let context: BrowserContext;
  let extensionId: string;

  test.beforeAll(async () => {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-ext-'));
    context = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${DIST}`,
        `--load-extension=${DIST}`,
      ],
    });
    extensionId = computeExtensionId(DIST);
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('new-tab page runs against real chrome.* APIs and persists state', async () => {
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-01-01T00:00:00.000Z'));

    await page.goto(`chrome-extension://${extensionId}/index.html`);

    // The computed unpacked ID should match the browser's own runtime id.
    const runtimeId = await page.evaluate(() =>
      (globalThis as unknown as { chrome: { runtime: { id: string } } }).chrome
        .runtime.id,
    );
    expect(runtimeId).toBe(extensionId);

    await expect(
      page.getByRole('heading', { name: 'Welcome to Remaining Weeks' }),
    ).toBeVisible();

    await page.locator('#name').fill('Grace');
    await page.locator('#birthdate').fill('1990-01-01');
    await page.getByRole('button', { name: 'Get Started' }).click();

    await expect(page.getByText(/Hey, Grace/)).toBeVisible();
    await expect(page.locator('[data-week]')).toHaveCount(80 * 52);

    // Reload: data must survive via the real chrome.storage.local.
    await page.reload();
    await expect(page.getByText(/Hey, Grace/)).toBeVisible();
    await expect(page.locator('[data-week]')).toHaveCount(80 * 52);

    // A custom site must also survive a reload via real local storage.
    await page.getByRole('button', { name: 'Edit sites' }).click();
    await page.getByRole('button', { name: 'Add Site' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#site-url').fill('example.com');
    await dialog.getByRole('button', { name: 'Add Site', exact: true }).click();
    await expect(page.getByText('example.com', { exact: true })).toBeVisible();

    await page.reload();
    await expect(page.getByText('example.com', { exact: true })).toBeVisible();
  });
});
