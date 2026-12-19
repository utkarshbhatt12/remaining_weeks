'use client';

import { Palette, X } from 'lucide-react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';

import DataBackupControls from './DataBackupControls';
import LifePreview from './LifePreview';
import ThemeSelector from './ThemeSelector';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { type ImportedSettings } from '../utils/backup';
import { toDateInputValue } from '../utils/life';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string, birthDate: Date, lifeExpectancy: number) => void;
  onImport: (data: ImportedSettings) => void;
  onReset: () => void;
  initialName: string;
  initialBirthDate: Date;
  initialLifeExpectancy: number;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onImport,
  onReset,
  initialName,
  initialBirthDate,
  initialLifeExpectancy = 80,
}) => {
  const [name, setName] = useState(initialName);
  const [birthDate, setBirthDate] = useState(
    toDateInputValue(initialBirthDate),
  );
  const [lifeExpectancy, setLifeExpectancy] = useState(
    initialLifeExpectancy.toString(),
  );
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'general' | 'appearance'>(
    'general',
  );
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(dialogRef, isOpen);

  useEffect(() => {
    // Reset form when modal opens
    if (isOpen) {
      setName(initialName);
      setBirthDate(toDateInputValue(initialBirthDate));
      setLifeExpectancy(initialLifeExpectancy.toString());
      setError('');
      setActiveTab('general');
    }
  }, [isOpen, initialName, initialBirthDate, initialLifeExpectancy]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!birthDate) {
      setError('Please enter your birth date');
      return;
    }

    const birthDateObj = new Date(birthDate);
    const today = new Date();

    if (birthDateObj > today) {
      setError('Birth date cannot be in the future');
      return;
    }

    // Validate life expectancy
    const lifeExpectancyNum = Number.parseInt(lifeExpectancy, 10);
    if (
      isNaN(lifeExpectancyNum) ||
      lifeExpectancyNum <= 0 ||
      lifeExpectancyNum > 150
    ) {
      setError('Please enter a valid life expectancy between 1 and 150');
      return;
    }

    onSave(name.trim(), birthDateObj, lifeExpectancyNum);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="bg-card rounded-lg shadow-lg max-w-md w-full max-h-[calc(100vh-2rem)] overflow-y-auto text-card-foreground"
      >
        <div className="flex justify-between items-center p-4 border-b border-border">
          <h2 id="settings-modal-title" className="text-xl font-bold">
            Settings
          </h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="text-muted-foreground hover:text-foreground"
          >
            <X size={24} aria-hidden="true" />
          </button>
        </div>

        <div className="flex border-b border-border">
          <button
            className={`px-4 py-2 font-medium text-sm ${
              activeTab === 'general'
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => {
              setActiveTab('general');
              setError('');
            }}
          >
            General
          </button>
          <button
            className={`px-4 py-2 font-medium text-sm flex items-center ${
              activeTab === 'appearance'
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => {
              setActiveTab('appearance');
              setError('');
            }}
          >
            <Palette size={16} className="mr-1" aria-hidden="true" /> Appearance
          </button>
        </div>

        <div className="p-4">
          {activeTab === 'general' ? (
            <div className="space-y-4">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium mb-1"
                  >
                    Your Name (optional)
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError('');
                    }}
                    className="w-full px-4 py-2 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="Enter your name"
                    autoFocus
                  />
                </div>

                <div>
                  <label
                    htmlFor="birthdate"
                    className="block text-sm font-medium mb-1"
                  >
                    Birth Date
                  </label>
                  <input
                    type="date"
                    id="birthdate"
                    value={birthDate}
                    onChange={(e) => {
                      setBirthDate(e.target.value);
                      setError('');
                    }}
                    className="w-full px-4 py-2 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    max={toDateInputValue(new Date())}
                  />
                </div>

                <div>
                  <label
                    htmlFor="lifeExpectancy"
                    className="block text-sm font-medium mb-1"
                  >
                    Life Expectancy (years)
                  </label>
                  <input
                    type="number"
                    id="lifeExpectancy"
                    value={lifeExpectancy}
                    onChange={(e) => {
                      setLifeExpectancy(e.target.value);
                      setError('');
                    }}
                    className="w-full px-4 py-2 rounded-md border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    min="1"
                    max="150"
                    step="1"
                  />
                </div>

                <LifePreview
                  birthDateInput={birthDate}
                  lifeExpectancyInput={lifeExpectancy}
                  savedLifeExpectancy={initialLifeExpectancy}
                  initialBirthDate={initialBirthDate}
                />

                {error && (
                  <p role="alert" className="text-red-500 text-sm">
                    {error}
                  </p>
                )}

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-md bg-muted hover:bg-muted/80 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground hover:text-primary-foreground transition-colors"
                  >
                    Save Changes
                  </button>
                </div>
              </form>

              <DataBackupControls onImport={onImport} onReset={onReset} />
            </div>
          ) : (
            <ThemeSelector />
          )}
        </div>
      </div>
    </div>
  );
};

export default SettingsModal;
