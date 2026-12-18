import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'screenshots', 'store');
const PORT = 4174;

fs.mkdirSync(outDir, { recursive: true });

const BIRTHDATE = '1990-01-01T00:00:00.000Z';
const NOW = new Date('2026-01-01T00:00:00.000Z');
const TOP_SITES = [
  { url: 'https://github.com/', title: 'GitHub' },
  { url: 'https://news.ycombinator.com/', title: 'Hacker News' },
  { url: 'https://developer.mozilla.org/', title: 'MDN' },
  { url: 'https://www.figma.com/', title: 'Figma' },
  { url: 'https://mail.google.com/', title: 'Gmail' },
  { url: 'https://calendar.google.com/', title: 'Calendar' },
  { url: 'https://stackoverflow.com/', title: 'Stack Overflow' },
  { url: 'https://www.notion.so/', title: 'Notion' },
];

// In-page shim for chrome.storage.local / chrome.topSites.
function chromeMock({ seedStorage, seedTopSites }) {
  const store = { ...seedStorage };
  const local = {
    get(keys, cb) {
      const result = {};
      if (keys == null) Object.assign(result, store);
      else
        for (const k of Array.isArray(keys) ? keys : [keys])
          if (k in store) result[k] = store[k];
      setTimeout(() => cb(result), 0);
    },
    set(items, cb) {
      Object.assign(store, items);
      setTimeout(() => cb && cb(), 0);
    },
  };
  window.chrome = {
    storage: {
      local,
      onChanged: { addListener() {}, removeListener() {} },
    },
    topSites: { get: (cb) => setTimeout(() => cb(seedTopSites), 0) },
    runtime: {
      get lastError() {
        return undefined;
      },
    },
  };
  window.__mockStore = store;
}

const server = await preview({
  root,
  preview: { port: PORT, strictPort: true, open: false },
});
const base = server.resolvedUrls?.local?.[0] ?? `http://localhost:${PORT}/`;

const browser = await chromium.launch();

async function withPage(storage, run) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    timezoneId: 'UTC',
    colorScheme: 'light',
  });
  const page = await context.newPage();
  await page.addInitScript(chromeMock, {
    seedStorage: storage,
    seedTopSites: TOP_SITES,
  });
  await page.clock.setFixedTime(NOW);
  await page.goto(`${base}index.html`);
  // Wait for ThemeProvider to paint the stored theme (it loads asynchronously).
  await page.waitForFunction(
    () => document.documentElement.style.getPropertyValue('--primary') !== '',
  );
  await run(page);
  await context.close();
}

const shots = [
  {
    file: '01-new-tab-light.png',
    storage: { birthdate: BIRTHDATE, lifeExpectancy: 80, themeId: 'light-default' },
    run: async (page) => {
      await page.waitForSelector('[data-week]');
    },
  },
  {
    file: '02-new-tab-dark.png',
    storage: { birthdate: BIRTHDATE, lifeExpectancy: 80, themeId: 'dark-midnight' },
    run: async (page) => {
      await page.waitForSelector('[data-week]');
      await page
        .locator('.border-currentYear')
        .evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(150);
    },
  },
  {
    file: '03-theme-picker.png',
    storage: { birthdate: BIRTHDATE, lifeExpectancy: 80, themeId: 'dark-default' },
    run: async (page) => {
      await page.waitForSelector('[data-week]');
      await page.getByRole('button', { name: 'Open settings' }).click();
      await page.getByRole('button', { name: 'Appearance' }).click();
    },
  },
  {
    file: '04-settings.png',
    storage: {
      birthdate: BIRTHDATE,
      lifeExpectancy: 80,
      name: 'Alex',
      themeId: 'light-default',
    },
    run: async (page) => {
      await page.waitForSelector('[data-week]');
      await page.getByRole('button', { name: 'Open settings' }).click();
    },
  },
  {
    file: '05-welcome.png',
    storage: { themeId: 'light-default' },
    run: async (page) => {
      await page
        .getByRole('heading', { name: 'Welcome to Remaining Weeks' })
        .waitFor();
    },
  },
];

for (const shot of shots) {
  await withPage(shot.storage, async (page) => {
    await shot.run(page);
    await page.screenshot({ path: path.join(outDir, shot.file) });
    console.log(`wrote screenshots/store/${shot.file}`);
  });
}

await browser.close();
await server.close();
