import { Site } from '../types';

export const MAX_PINNED_SITES = 20;

/**
 * Normalizes a site URL for duplicate detection.
 * Ignores protocol (http/https), a leading "www.", a trailing slash, and hash.
 */
export function normalizeSiteUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);
    const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    if (!hostname || !hostname.includes('.')) return null;

    const port =
      url.port && url.port !== '80' && url.port !== '443' ? `:${url.port}` : '';
    const pathname = url.pathname.replace(/\/+$/, '');
    return `${hostname}${port}${pathname}${url.search}`;
  } catch {
    return null;
  }
}

export function areSameSite(urlA: string, urlB: string): boolean {
  const normalizedA = normalizeSiteUrl(urlA);
  const normalizedB = normalizeSiteUrl(urlB);
  return normalizedA !== null && normalizedA === normalizedB;
}

/**
 * Applies a saved URL order to a combined list of sites. URLs present in the
 * order come first in that order; unknown/new URLs keep their relative order
 * and are appended at the end.
 */
export function applySiteOrder(sites: Site[], order: string[]): Site[] {
  if (order.length === 0) return [...sites];

  const remaining = [...sites];
  const ordered: Site[] = [];

  for (const url of order) {
    const index = remaining.findIndex((site) => site.url === url);
    if (index !== -1) {
      ordered.push(...remaining.splice(index, 1));
    }
  }

  return [...ordered, ...remaining];
}

export function reorderItems<T>(
  items: T[],
  fromIndex: number,
  toIndex: number,
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    fromIndex >= items.length ||
    toIndex < 0 ||
    toIndex >= items.length
  ) {
    return [...items];
  }

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
