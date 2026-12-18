import { createHash } from 'node:crypto';
import path from 'node:path';

/**
 * Reproduces Chrome's deterministic ID for an unpacked extension: the first 16
 * bytes of sha256(absolutePath), with each hex nibble mapped 0-f -> a-p.
 */
export function computeExtensionId(extensionPath: string): string {
  const absolutePath = path.resolve(extensionPath);
  const hash = createHash('sha256').update(absolutePath).digest('hex');

  return hash
    .slice(0, 32)
    .split('')
    .map((nibble) => String.fromCharCode(97 + Number.parseInt(nibble, 16)))
    .join('');
}
