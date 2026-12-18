'use client';

import { Edit, Settings } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import BirthdateForm from './components/BirthdateForm';
import LifeGrid from './components/LifeGrid';
import PinnedSites from './components/PinnedSites';
import SettingsModal from './components/SettingsModal';
import StatsSummary from './components/StatsSummary';
import { ThemeProvider } from './components/ThemeProvider';
import { Site } from './types';
import { getLifeStats } from './utils/life';
import { storageGet, storageSet } from './utils/storage';

const MAX_TOP_SITES = 8;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.closest('[contenteditable="true"]') !== null
  );
}

export default function App() {
  const [birthdate, setBirthdate] = useState<Date | null>(null);
  const [name, setName] = useState<string>('');
  const [lifeExpectancy, setLifeExpectancy] = useState<number>(80);
  const [chromeSites, setChromeSites] = useState<Site[]>([]);
  const [customSites, setCustomSites] = useState<Site[]>([]);
  const [hiddenTopSites, setHiddenTopSites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingSites, setEditingSites] = useState(false);

  const allSites = [...chromeSites, ...customSites];

  const weeksRemaining = birthdate
    ? getLifeStats(birthdate, lifeExpectancy).weeksRemaining
    : 0;

  useEffect(() => {
    if (!birthdate) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }
      if (isEditableTarget(e.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (e.key === 's') {
        e.preventDefault();
        setIsSettingsOpen(true);
      } else if (e.key === 'e') {
        e.preventDefault();
        setEditingSites((editing) => !editing);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [birthdate]);

  const handleSkipToGrid = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const grid = document.getElementById('life-grid');
    if (grid) {
      grid.focus({ preventScroll: true });
      grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    storageGet<{
      birthdate?: string;
      name?: string;
      customSites?: Site[];
      lifeExpectancy?: number;
      hiddenTopSites?: string[];
    }>(
      ['birthdate', 'name', 'customSites', 'lifeExpectancy', 'hiddenTopSites'],
      (result) => {
        if (result.birthdate) {
          setBirthdate(new Date(result.birthdate));
        }
        if (result.name) {
          setName(result.name);
        }
        if (result.customSites) {
          setCustomSites(result.customSites);
        }
        if (result.lifeExpectancy) {
          setLifeExpectancy(result.lifeExpectancy);
        }

        const hidden = result.hiddenTopSites ?? [];
        setHiddenTopSites(hidden);

        try {
          window.chrome?.topSites?.get((sites) => {
            setChromeSites(
              sites
                .filter((site) => !hidden.includes(site.url))
                .slice(0, MAX_TOP_SITES)
                .map((site) => {
                  return {
                    url: site.url,
                    title: site.title,
                  };
                }),
            );
          });
        } catch (e) {
          console.error('Failed to read top sites:', e);
        }

        setLoading(false);
      },
    );
  }, []);

  const handleBirthdateSubmit = (date: Date, submittedName: string) => {
    setBirthdate(date);
    setName(submittedName);

    storageSet({
      birthdate: date.toISOString(),
      ...(submittedName ? { name: submittedName } : {}),
    });
  };

  const handleSettingsSave = (
    newName: string,
    newBirthdate: Date,
    newLifeExpectancy: number,
  ) => {
    setName(newName);
    setBirthdate(newBirthdate);
    setLifeExpectancy(newLifeExpectancy);

    storageSet({
      name: newName,
      birthdate: newBirthdate.toISOString(),
      lifeExpectancy: newLifeExpectancy,
    });
  };

  const handleRemoveSite = (index: number) => {
    const isChromeSite = index < chromeSites.length;

    if (isChromeSite) {
      const site = chromeSites[index];
      const updatedHidden = [...hiddenTopSites, site.url];

      setHiddenTopSites(updatedHidden);
      setChromeSites(chromeSites.filter((_, i) => i !== index));
      storageSet({ hiddenTopSites: updatedHidden });
      return;
    }

    const customIndex = index - chromeSites.length;
    const updatedSites = customSites.filter((_, i) => i !== customIndex);

    setCustomSites(updatedSites);
    storageSet({ customSites: updatedSites });
  };

  const handleAddSite = (site: Site) => {
    const newCustomSites = [...customSites, site];
    setCustomSites(newCustomSites);

    storageSet({ customSites: newCustomSites });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background text-foreground">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-background text-foreground p-4 px-6">
        <div className="max-w-full mx-auto">
          {!birthdate ? (
            <div className="flex items-center justify-center h-screen">
              <BirthdateForm onSubmit={handleBirthdateSubmit} />
            </div>
          ) : (
            <div className="space-y-6">
              <a
                href="#life-grid"
                onClick={handleSkipToGrid}
                className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
              >
                Skip to life grid
              </a>

              <header className="flex justify-between items-center">
                <div className="text-center flex-1">
                  <h1 className="text-2xl font-bold mb-1">Life in Weeks</h1>
                  <p className="text-sm text-muted-foreground">
                    {name
                      ? `Hey, ${name}, only ${weeksRemaining.toLocaleString()} Sundays remain.`
                      : `Only ${weeksRemaining.toLocaleString()} Sundays remain.`}
                  </p>
                </div>
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="p-2 rounded-full hover:bg-muted transition-colors"
                  title="Settings (S)"
                  aria-label="Open settings"
                  aria-keyshortcuts="s"
                >
                  <Settings
                    size={24}
                    aria-hidden="true"
                    className="text-muted-foreground hover:text-foreground"
                  />
                </button>
              </header>

              <StatsSummary
                birthDate={birthdate}
                lifeExpectancy={lifeExpectancy}
              />

              {/* Pinned Sites at the top */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <h2 className="text-lg font-semibold">Your Favorite Sites</h2>
                  <button
                    onClick={() => setEditingSites(!editingSites)}
                    className={`p-1.5 rounded-md transition-colors ${
                      editingSites
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                    title={`${
                      editingSites ? 'Done editing' : 'Edit sites'
                    } (E)`}
                    aria-label={
                      editingSites ? 'Done editing sites' : 'Edit sites'
                    }
                    aria-keyshortcuts="e"
                  >
                    <Edit size={18} aria-hidden="true" />
                  </button>
                </div>
                <PinnedSites
                  sites={allSites}
                  onRemoveSite={editingSites ? handleRemoveSite : undefined}
                  onAddSite={editingSites ? handleAddSite : undefined}
                  editable={editingSites}
                />
              </div>

              {/* LifeGrid below */}
              <div className="mt-6" id="life-grid" tabIndex={-1}>
                <h2 className="text-lg font-semibold mb-3">
                  Your Life in Weeks
                </h2>
                <LifeGrid
                  birthDate={birthdate}
                  lifeExpectancy={lifeExpectancy}
                />
              </div>

              {/* Settings Modal */}
              <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSave={handleSettingsSave}
                initialName={name}
                initialBirthDate={birthdate}
                initialLifeExpectancy={lifeExpectancy}
              />
            </div>
          )}
        </div>
      </div>
    </ThemeProvider>
  );
}
