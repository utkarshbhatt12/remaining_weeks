import type { Page } from '@playwright/test';

export interface MockTopSite {
  url: string;
  title: string;
}

export interface ChromeMockOptions {
  storage?: Record<string, unknown>;
  topSites?: MockTopSite[];
}

// localStorage survives reloads, so the mock can verify persistence.
const STORAGE_KEY = '__rw_chrome_local_store__';

/**
 * Installs an in-memory `window.chrome` shim before any page script runs so the
 * built app can be exercised in a plain browser (no extension environment).
 * Backed by localStorage so values survive `page.reload()`.
 */
export async function installChromeMock(
  page: Page,
  options: ChromeMockOptions = {},
): Promise<void> {
  await page.addInitScript(
    ({ seedStorage, seedTopSites, storageKey }) => {
      let store: Record<string, unknown>;
      try {
        const raw = window.localStorage.getItem(storageKey);
        store = raw ? JSON.parse(raw) : { ...seedStorage };
      } catch {
        store = { ...seedStorage };
      }

      const persist = () => {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(store));
        } catch {
          // ignore quota/serialization failures in the mock
        }
      };
      persist();

      const local = {
        get(
          keys: string | string[] | null,
          callback: (items: Record<string, unknown>) => void,
        ) {
          const result: Record<string, unknown> = {};
          if (keys == null) {
            Object.assign(result, store);
          } else {
            for (const key of Array.isArray(keys) ? keys : [keys]) {
              if (key in store) {
                result[key] = store[key];
              }
            }
          }
          setTimeout(() => callback(result), 0);
        },
        set(items: Record<string, unknown>, callback?: () => void) {
          Object.assign(store, items);
          persist();
          setTimeout(() => callback?.(), 0);
        },
        clear(callback?: () => void) {
          for (const key of Object.keys(store)) {
            delete store[key];
          }
          persist();
          setTimeout(() => callback?.(), 0);
        },
      };

      const chromeMock = {
        storage: {
          local,
          onChanged: { addListener() {}, removeListener() {} },
        },
        topSites: {
          get(callback: (sites: MockTopSite[]) => void) {
            setTimeout(() => callback(seedTopSites), 0);
          },
        },
        runtime: {
          get lastError() {
            return undefined;
          },
        },
      };

      Object.defineProperty(window, 'chrome', {
        value: chromeMock,
        writable: true,
        configurable: true,
      });

      Object.defineProperty(window, '__mockStore', {
        value: store,
        writable: true,
        configurable: true,
      });
    },
    {
      seedStorage: options.storage ?? {},
      seedTopSites: options.topSites ?? [],
      storageKey: STORAGE_KEY,
    },
  );
}
