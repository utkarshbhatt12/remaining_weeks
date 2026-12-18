const area = () => chrome.storage.local;

function lastError(): string | undefined {
  try {
    return chrome.runtime?.lastError?.message;
  } catch {
    return undefined;
  }
}

export function storageGet<T extends Record<string, unknown>>(
  keys: string | string[] | null,
  callback: (items: T) => void,
): void {
  try {
    area().get(keys, (items) => {
      const error = lastError();
      if (error) {
        console.error('Failed to read from Chrome storage:', error);
      }
      callback(items as T);
    });
  } catch (e) {
    console.error('Failed to read from Chrome storage:', e);
    callback({} as T);
  }
}

export function storageSet(
  items: Record<string, unknown>,
  callback?: () => void,
): void {
  try {
    area().set(items, () => {
      const error = lastError();
      if (error) {
        console.error('Failed to write to Chrome storage:', error);
      }
      callback?.();
    });
  } catch (e) {
    console.error('Failed to write to Chrome storage:', e);
    callback?.();
  }
}

export function storageClear(callback?: (error?: string) => void): void {
  try {
    area().clear(() => {
      const error = lastError();
      if (error) {
        console.error('Failed to clear Chrome storage:', error);
      }
      callback?.(error);
    });
  } catch (e) {
    console.error('Failed to clear Chrome storage:', e);
    callback?.(e instanceof Error ? e.message : String(e));
  }
}
