'use client';

import { Check, RotateCcw } from 'lucide-react';
import type React from 'react';

import { themes } from '../types/theme';
import { useTheme } from './ThemeProvider';

const ACCENT_PRESETS = [
  '#e11d48',
  '#f97316',
  '#22c55e',
  '#0ea5e9',
  '#8b5cf6',
  '#ec4899',
];

const ThemeSelector: React.FC = () => {
  const {
    theme: currentTheme,
    setThemeById,
    customAccent,
    setCustomAccent,
    schedule,
    setSchedule,
  } = useTheme();

  const accentValue = customAccent ?? currentTheme.colors.primary;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-medium mb-3">Select Theme</h3>
        <div className="grid grid-cols-1 gap-2">
          {themes.map((theme) => {
            const isActive = currentTheme.id === theme.id;

            return (
              <button
                key={theme.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setThemeById(theme.id)}
                className={`flex items-center justify-between gap-3 p-2 rounded-md border text-left transition-colors ${
                  isActive
                    ? 'border-primary ring-2 ring-primary bg-muted'
                    : 'border-border hover:bg-muted'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex -space-x-1 shrink-0">
                    <span
                      className="h-4 w-4 rounded-full border border-black/20"
                      style={{ backgroundColor: theme.colors.weekLived }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-black/20"
                      style={{ backgroundColor: theme.colors.weekRemaining }}
                    />
                    <span
                      className="h-4 w-4 rounded-full border border-black/20"
                      style={{ backgroundColor: theme.colors.primary }}
                    />
                  </span>
                  <span className="text-sm truncate">{theme.name}</span>
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">
                    {theme.type}
                  </span>
                  {isActive && <Check size={16} className="text-primary" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-medium mb-2">Custom Accent Color</h3>
        <label
          htmlFor="custom-accent-color"
          className="block text-xs text-muted-foreground mb-2"
        >
          Custom accent color
        </label>
        <div className="flex items-center gap-2">
          <input
            id="custom-accent-color"
            type="color"
            value={accentValue}
            onChange={(e) => setCustomAccent(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded border border-border bg-transparent p-0.5"
          />
          <span className="text-xs font-mono text-muted-foreground">
            {accentValue}
          </span>
          <button
            type="button"
            onClick={() => setCustomAccent(null)}
            disabled={!customAccent}
            className="ml-auto inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCcw size={12} />
            Reset accent
          </button>
        </div>

        <div
          className="mt-2 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Accent color presets"
        >
          {ACCENT_PRESETS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Use accent ${color}`}
              title={color}
              onClick={() => setCustomAccent(color)}
              className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                customAccent === color
                  ? 'border-foreground ring-2 ring-primary'
                  : 'border-border'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </div>

      <fieldset className="border-t border-border pt-4">
        <legend className="text-sm font-medium mb-2">Theme schedule</legend>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="theme-schedule"
              value="manual"
              checked={schedule === 'manual'}
              onChange={() => setSchedule('manual')}
              className="accent-[var(--primary)]"
            />
            Manual
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="radio"
              name="theme-schedule"
              value="auto"
              checked={schedule === 'auto'}
              onChange={() => setSchedule('auto')}
              className="accent-[var(--primary)]"
            />
            Auto (day &amp; night)
          </label>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Auto uses the light theme from 7:00 to 18:59 local time and the dark
          theme otherwise. Picking a theme while Auto is on switches back to
          Manual.
        </p>
      </fieldset>
    </div>
  );
};

export default ThemeSelector;
