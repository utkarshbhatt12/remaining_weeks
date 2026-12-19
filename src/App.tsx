'use client';

import { Edit, Settings } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import BirthdateForm from './components/BirthdateForm';
import LifeGrid from './components/LifeGrid';
import Milestones from './components/Milestones';
import PinnedSites from './components/PinnedSites';
import SettingsModal from './components/SettingsModal';
import StatsSummary from './components/StatsSummary';
import { ThemeProvider } from './components/ThemeProvider';
import { useNow } from './hooks/useNow';
import { Milestone, Site } from './types';
import { ImportedSettings } from './utils/backup';
import { getLifeStats } from './utils/life';
import { sanitizeMilestones } from './utils/milestones';
import {
  applySiteOrder,
  MAX_PINNED_SITES,
  reorderItems,
} from './utils/sites';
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
  const [pinnedOrder, setPinnedOrder] = useState<string[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingSites, setEditingSites] = useState(false);

  const allSites = applySiteOrder(
    [...chromeSites, ...customSites],
    pinnedOrder,
  );
  const now = useNow();

  const weeksRemaining = useMemo(() => {
    if (!birthdate) return 0;
    return getLifeStats(birthdate, lifeExpectancy, now).weeksRemaining;
  }, [birthdate, lifeExpectancy, now]);

  const loadChromeSites = (hidden: string[]) => {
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
  };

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
      pinnedOrder?: string[];
      milestones?: Milestone[];
    }>(
      [
        'birthdate',
        'name',
        'customSites',
        'lifeExpectancy',
        'hiddenTopSites',
        'pinnedOrder',
        'milestones',
      ],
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
        if (result.milestones) {
          setMilestones(sanitizeMilestones(result.milestones));
        }

        const hidden = result.hiddenTopSites ?? [];
        setHiddenTopSites(hidden);
        if (result.pinnedOrder) {
          setPinnedOrder(result.pinnedOrder);
        }

        loadChromeSites(hidden);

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
    const site = allSites[index];
    if (!site) return;

    if (pinnedOrder.includes(site.url)) {
      const updatedOrder = pinnedOrder.filter((url) => url !== site.url);
      setPinnedOrder(updatedOrder);
      storageSet({ pinnedOrder: updatedOrder });
    }

    const isChromeSite = chromeSites.some((s) => s.url === site.url);

    if (isChromeSite) {
      const updatedHidden = [...hiddenTopSites, site.url];

      setHiddenTopSites(updatedHidden);
      setChromeSites(chromeSites.filter((s) => s.url !== site.url));
      storageSet({ hiddenTopSites: updatedHidden });
      return;
    }

    const updatedSites = customSites.filter((s) => s.url !== site.url);

    setCustomSites(updatedSites);
    storageSet({ customSites: updatedSites });
  };

  const handleReorderSite = (fromIndex: number, toIndex: number) => {
    const reordered = reorderItems(allSites, fromIndex, toIndex);
    const updatedOrder = reordered.map((site) => site.url);
    setPinnedOrder(updatedOrder);
    storageSet({ pinnedOrder: updatedOrder });
  };

  const handleAddSite = (site: Site) => {
    if (allSites.length >= MAX_PINNED_SITES) return;
    const newCustomSites = [...customSites, site];
    setCustomSites(newCustomSites);

    storageSet({ customSites: newCustomSites });
  };

  const handleImport = (data: ImportedSettings) => {
    const nextBirthdate = new Date(data.birthdate);
    setName(data.name);
    setBirthdate(nextBirthdate);
    setLifeExpectancy(data.lifeExpectancy);
    setCustomSites(data.customSites);
    setHiddenTopSites(data.hiddenTopSites);
    setPinnedOrder(data.pinnedOrder ?? []);
    setMilestones(
      data.milestones ? sanitizeMilestones(data.milestones) : [],
    );
    loadChromeSites(data.hiddenTopSites);

    const updates: Record<string, unknown> = {
      birthdate: nextBirthdate.toISOString(),
      name: data.name,
      lifeExpectancy: data.lifeExpectancy,
      customSites: data.customSites,
      hiddenTopSites: data.hiddenTopSites,
    };
    if (data.themeId !== undefined) {
      updates.themeId = data.themeId;
    }
    if (data.pinnedOrder !== undefined) {
      updates.pinnedOrder = data.pinnedOrder;
    }
    if (data.milestones !== undefined) {
      updates.milestones = data.milestones;
    }
    if (data.customAccent !== undefined) {
      updates.customAccent = data.customAccent;
    }
    if (data.themeSchedule !== undefined) {
      updates.themeSchedule = data.themeSchedule;
    }

    storageSet(updates, () => {
      // ThemeProvider listens for this and re-applies the stored theme.
      window.dispatchEvent(new Event('rw:theme-changed'));
    });
  };

  const handleReset = () => {
    setBirthdate(null);
    setName('');
    setLifeExpectancy(80);
    setChromeSites([]);
    setCustomSites([]);
    setHiddenTopSites([]);
    setPinnedOrder([]);
    setMilestones([]);
    setEditingSites(false);
    setIsSettingsOpen(false);
  };

  const handleAddMilestone = (milestone: Milestone) => {
    const updatedMilestones = [...milestones, milestone];
    setMilestones(updatedMilestones);
    storageSet({ milestones: updatedMilestones });
  };

  const handleUpdateMilestone = (updatedMilestone: Milestone) => {
    const updatedMilestones = milestones.map((milestone) =>
      milestone.id === updatedMilestone.id ? updatedMilestone : milestone,
    );
    setMilestones(updatedMilestones);
    storageSet({ milestones: updatedMilestones });
  };

  const handleDeleteMilestone = (id: string) => {
    const updatedMilestones = milestones.filter(
      (milestone) => milestone.id !== id,
    );
    setMilestones(updatedMilestones);
    storageSet({ milestones: updatedMilestones });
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
                  onReorderSite={editingSites ? handleReorderSite : undefined}
                  editable={editingSites}
                />
              </div>

              {/* Milestones */}
              <Milestones
                milestones={milestones}
                onAdd={handleAddMilestone}
                onUpdate={handleUpdateMilestone}
                onDelete={handleDeleteMilestone}
              />

              {/* LifeGrid below */}
              <div className="mt-6" id="life-grid" tabIndex={-1}>
                <h2 className="text-lg font-semibold mb-3">
                  Your Life in Weeks
                </h2>
                <LifeGrid
                  birthDate={birthdate}
                  lifeExpectancy={lifeExpectancy}
                  milestones={milestones}
                />
              </div>

              {/* Settings Modal */}
              <SettingsModal
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSave={handleSettingsSave}
                onImport={handleImport}
                onReset={handleReset}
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
