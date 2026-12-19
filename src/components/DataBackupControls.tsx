'use client';

import type React from 'react';
import { useRef, useState } from 'react';

import {
  type ImportedSettings,
  createBackup,
  downloadBackup,
  validateBackup,
} from '../utils/backup';
import { storageClear, storageGet } from '../utils/storage';

interface DataBackupControlsProps {
  onImport: (data: ImportedSettings) => void;
  onReset: () => void;
}

const buttonClass =
  'px-4 py-2 rounded-md bg-muted hover:bg-muted/80 transition-colors';

const DataBackupControls: React.FC<DataBackupControlsProps> = ({
  onImport,
  onReset,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExport = () => {
    setError('');
    setSuccess('');
    setConfirmReset(false);

    storageGet<Record<string, unknown>>(null, (all) => {
      const backup = createBackup(all);
      downloadBackup(backup);
      setSuccess('Backup downloaded.');
    });
  };

  const handleImportClick = () => {
    setError('');
    setSuccess('');
    setConfirmReset(false);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset the input so selecting the same file again still fires onChange.
    e.target.value = '';
    if (!file) return;

    setError('');
    setSuccess('');
    setConfirmReset(false);

    let parsed: unknown;
    try {
      const text = await file.text();
      try {
        parsed = JSON.parse(text);
      } catch {
        setError('Invalid backup file: the file does not contain valid JSON.');
        return;
      }
    } catch {
      setError('Could not read the selected file.');
      return;
    }

    const result = validateBackup(parsed);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    onImport(result.data);
    setSuccess('Data imported successfully.');
  };

  const handleConfirmReset = () => {
    setError('');
    setSuccess('');
    storageClear(() => {
      setConfirmReset(false);
      onReset();
      // Let ThemeProvider re-read the now-empty storage and reset theme,
      // accent, and schedule state immediately.
      window.dispatchEvent(new Event('rw:theme-changed'));
    });
  };

  return (
    <div
      className="border-t border-border pt-4 space-y-3"
      data-testid="data-management"
    >
      <h3 className="text-sm font-medium">Data Management</h3>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleExport} className={buttonClass}>
          Export Data
        </button>
        <button
          type="button"
          onClick={handleImportClick}
          className={buttonClass}
        >
          Import Data
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          aria-label="Import backup file"
          className="sr-only"
          tabIndex={-1}
        />
      </div>

      {!confirmReset ? (
        <button
          type="button"
          onClick={() => {
            setError('');
            setSuccess('');
            setConfirmReset(true);
          }}
          className="px-4 py-2 rounded-md border border-red-500 text-red-500 hover:bg-red-500/10 transition-colors"
        >
          Reset All Data
        </button>
      ) : (
        <div
          data-testid="reset-confirm"
          className="rounded-md border border-red-500/40 p-3 space-y-2"
        >
          <p className="text-sm">
            This will permanently delete all saved data, including your birth
            date, name, life expectancy, sites, and theme. This cannot be
            undone.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleConfirmReset}
              className="px-3 py-1.5 rounded-md bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors"
            >
              Confirm reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-md bg-muted hover:bg-muted/80 text-sm transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-red-500 text-sm">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="text-primary text-sm">
          {success}
        </p>
      )}
    </div>
  );
};

export default DataBackupControls;
