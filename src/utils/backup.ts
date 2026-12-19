import { Site } from '../types';
import { toDateInputValue } from './life';

export const BACKUP_APP = 'remaining-weeks';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
}

export interface Milestone {
  id: string;
  title: string;
  date: string;
  description?: string;
  color?: string;
}

export type ThemeSchedule = 'manual' | 'auto';

export interface ImportedSettings {
  /** ISO date string of the birthdate. */
  birthdate: string;
  name: string;
  lifeExpectancy: number;
  customSites: Site[];
  hiddenTopSites: string[];
  themeId?: string;
  pinnedOrder?: string[];
  milestones?: Milestone[];
  customAccent?: string | null;
  themeSchedule?: ThemeSchedule;
}

export type BackupValidationResult =
  | { ok: true; data: ImportedSettings }
  | { ok: false; error: string };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function createBackup(
  storage: Record<string, unknown>,
  now: Date = new Date(),
): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    data: { ...storage },
  };
}

export function getBackupFilename(now: Date = new Date()): string {
  return `remaining-weeks-backup-${toDateInputValue(now)}.json`;
}

export function downloadBackup(
  backup: BackupFile,
  now: Date = new Date(),
): void {
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = getBackupFilename(now);
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser a moment to start the download before revoking the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function validateSites(
  value: unknown,
  fieldName: string,
): { ok: true; sites: Site[] } | { ok: false; error: string } {
  if (!Array.isArray(value)) {
    return { ok: false, error: `Backup field "${fieldName}" must be a list.` };
  }

  const sites: Site[] = [];
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    if (
      !isPlainObject(item) ||
      typeof item.url !== 'string' ||
      item.url.trim().length === 0 ||
      typeof item.title !== 'string'
    ) {
      return {
        ok: false,
        error: `Backup field "${fieldName}" contains an invalid site at position ${
          i + 1
        }.`,
      };
    }
    sites.push({ url: item.url, title: item.title });
  }
  return { ok: true, sites };
}

export function validateBackup(
  input: unknown,
  now: Date = new Date(),
): BackupValidationResult {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      error: 'Invalid backup file: expected a JSON object.',
    };
  }

  if (input.app !== BACKUP_APP) {
    return {
      ok: false,
      error: 'Invalid backup file: this is not a Remaining Weeks backup.',
    };
  }

  if (input.version !== BACKUP_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup version: expected version ${BACKUP_VERSION}.`,
    };
  }

  if (!isPlainObject(input.data)) {
    return {
      ok: false,
      error: 'Invalid backup file: missing backup data.',
    };
  }

  const data = input.data;

  if (typeof data.birthdate !== 'string' || data.birthdate.trim() === '') {
    return {
      ok: false,
      error: 'Backup is missing a valid birth date.',
    };
  }

  const parsedBirthdate = new Date(data.birthdate);
  if (Number.isNaN(parsedBirthdate.getTime())) {
    return {
      ok: false,
      error: 'Backup contains an unreadable birth date.',
    };
  }

  if (parsedBirthdate.getTime() > now.getTime()) {
    return {
      ok: false,
      error: 'Backup birth date cannot be in the future.',
    };
  }

  if (data.name !== undefined && typeof data.name !== 'string') {
    return {
      ok: false,
      error: 'Backup contains an invalid name.',
    };
  }

  let lifeExpectancy = 80;
  if (data.lifeExpectancy !== undefined) {
    if (
      typeof data.lifeExpectancy !== 'number' ||
      !Number.isFinite(data.lifeExpectancy) ||
      data.lifeExpectancy < 1 ||
      data.lifeExpectancy > 150
    ) {
      return {
        ok: false,
        error: 'Backup life expectancy must be a number between 1 and 150.',
      };
    }
    lifeExpectancy = data.lifeExpectancy;
  }

  let customSites: Site[] = [];
  if (data.customSites !== undefined) {
    const result = validateSites(data.customSites, 'customSites');
    if (!result.ok) {
      return { ok: false, error: result.error };
    }
    customSites = result.sites;
  }

  let hiddenTopSites: string[] = [];
  if (data.hiddenTopSites !== undefined) {
    if (
      !Array.isArray(data.hiddenTopSites) ||
      !data.hiddenTopSites.every((site) => typeof site === 'string')
    ) {
      return {
        ok: false,
        error: 'Backup field "hiddenTopSites" must be a list of URLs.',
      };
    }
    hiddenTopSites = [...data.hiddenTopSites];
  }

  let themeId: string | undefined;
  if (data.themeId !== undefined) {
    if (typeof data.themeId !== 'string' || data.themeId.trim() === '') {
      return {
        ok: false,
        error: 'Backup contains an invalid theme.',
      };
    }
    themeId = data.themeId;
  }

  let pinnedOrder: string[] | undefined;
  if (data.pinnedOrder !== undefined) {
    if (
      !Array.isArray(data.pinnedOrder) ||
      !data.pinnedOrder.every(
        (url) => typeof url === 'string' && url.trim().length > 0,
      )
    ) {
      return {
        ok: false,
        error: 'Backup field "pinnedOrder" must be a list of URLs.',
      };
    }
    pinnedOrder = [...data.pinnedOrder];
  }

  let milestones: Milestone[] | undefined;
  if (data.milestones !== undefined) {
    if (!Array.isArray(data.milestones)) {
      return {
        ok: false,
        error: 'Backup field "milestones" must be a list.',
      };
    }

    const validatedMilestones: Milestone[] = [];
    for (let i = 0; i < data.milestones.length; i++) {
      const item = data.milestones[i];
      if (
        !isPlainObject(item) ||
        typeof item.id !== 'string' ||
        item.id.trim() === '' ||
        typeof item.title !== 'string' ||
        item.title.trim() === '' ||
        typeof item.date !== 'string' ||
        item.date.trim() === '' ||
        (item.description !== undefined &&
          typeof item.description !== 'string') ||
        (item.color !== undefined && typeof item.color !== 'string')
      ) {
        return {
          ok: false,
          error: `Backup field "milestones" contains an invalid milestone at position ${
            i + 1
          }.`,
        };
      }

      const milestone: Milestone = {
        id: item.id,
        title: item.title,
        date: item.date,
      };
      if (item.description !== undefined) {
        milestone.description = item.description;
      }
      if (item.color !== undefined) {
        milestone.color = item.color;
      }
      validatedMilestones.push(milestone);
    }
    milestones = validatedMilestones;
  }

  let customAccent: string | null | undefined;
  if (data.customAccent !== undefined) {
    if (data.customAccent === null) {
      customAccent = null;
    } else if (
      typeof data.customAccent !== 'string' ||
      !/^#[0-9a-fA-F]{6}$/.test(data.customAccent)
    ) {
      return {
        ok: false,
        error:
          'Backup field "customAccent" must be a hex color like #rrggbb or null.',
      };
    } else {
      customAccent = data.customAccent;
    }
  }

  let themeSchedule: ThemeSchedule | undefined;
  if (data.themeSchedule !== undefined) {
    if (data.themeSchedule !== 'manual' && data.themeSchedule !== 'auto') {
      return {
        ok: false,
        error:
          'Backup field "themeSchedule" must be either "manual" or "auto".',
      };
    }
    themeSchedule = data.themeSchedule;
  }

  return {
    ok: true,
    data: {
      birthdate: parsedBirthdate.toISOString(),
      name: typeof data.name === 'string' ? data.name : '',
      lifeExpectancy,
      customSites,
      hiddenTopSites,
      ...(themeId !== undefined ? { themeId } : {}),
      ...(pinnedOrder !== undefined ? { pinnedOrder } : {}),
      ...(milestones !== undefined ? { milestones } : {}),
      ...(customAccent !== undefined ? { customAccent } : {}),
      ...(themeSchedule !== undefined ? { themeSchedule } : {}),
    },
  };
}
