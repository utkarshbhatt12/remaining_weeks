'use client';

import { Check } from 'lucide-react';
import type React from 'react';

import { themes } from '../types/theme';
import { useTheme } from './ThemeProvider';

const ThemeSelector: React.FC = () => {
  const { theme: currentTheme, setThemeById } = useTheme();

  return (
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
  );
};

export default ThemeSelector;
