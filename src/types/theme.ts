export type ThemeType = 'light' | 'dark';

export type ThemeSchedule = 'manual' | 'auto';

export interface Theme {
  id: string;
  name: string;
  type: ThemeType;
  colors: {
    background: string;
    foreground: string;
    primary: string;
    primaryForeground: string;
    secondary: string;
    accent: string;
    muted: string;
    border: string;
    card: string;
    cardForeground: string;
    weekLived: string;
    weekRemaining: string;
    currentYear: string;
  };
}

export const themes: Theme[] = [
  // Light themes
  {
    id: 'light-default',
    name: 'Light',
    type: 'light',
    colors: {
      background: '#f8f9fa',
      foreground: '#1a1a1a',
      primary: '#0f766e',
      primaryForeground: '#ffffff',
      secondary: '#475569',
      accent: '#0ea5e9',
      muted: '#e2e8f0',
      border: '#cbd5e1',
      card: '#ffffff',
      cardForeground: '#1a1a1a',
      weekLived: '#059669',
      weekRemaining: '#94a3b8',
      currentYear: '#d97706',
    },
  },
  {
    id: 'light-sepia',
    name: 'Sepia',
    type: 'light',
    colors: {
      background: '#f5f0e8',
      foreground: '#3a2e20',
      primary: '#8a4b23',
      primaryForeground: '#ffffff',
      secondary: '#6b4f39',
      accent: '#b45309',
      muted: '#e7e0d0',
      border: '#d3c6b4',
      card: '#fffbf5',
      cardForeground: '#3a2e20',
      weekLived: '#4d7c0f',
      weekRemaining: '#857f7b',
      currentYear: '#b45309',
    },
  },
  {
    id: 'light-ocean',
    name: 'Ocean',
    type: 'light',
    colors: {
      background: '#f0f9ff',
      foreground: '#083a56',
      primary: '#0369a1',
      primaryForeground: '#ffffff',
      secondary: '#475569',
      accent: '#0284c7',
      muted: '#e0f2fe',
      border: '#bae6fd',
      card: '#ffffff',
      cardForeground: '#083a56',
      weekLived: '#0369a1',
      weekRemaining: '#64748b',
      currentYear: '#b45309',
    },
  },
  {
    id: 'light-solarized',
    name: 'Solarized',
    type: 'light',
    colors: {
      background: '#fdf6e3',
      foreground: '#073642',
      primary: '#268bd2',
      primaryForeground: '#001b21',
      secondary: '#586e75',
      accent: '#cb4b16',
      muted: '#eee8d5',
      border: '#d9d2c2',
      card: '#fffbf0',
      cardForeground: '#073642',
      weekLived: '#859900',
      weekRemaining: '#93a1a1',
      currentYear: '#b58900',
    },
  },
  {
    id: 'light-high-contrast',
    name: 'High Contrast',
    type: 'light',
    colors: {
      background: '#000000',
      foreground: '#ffffff',
      primary: '#ffff00',
      primaryForeground: '#000000',
      secondary: '#00ffff',
      accent: '#00ffff',
      muted: '#222222',
      border: '#ffffff',
      card: '#000000',
      cardForeground: '#ffffff',
      weekLived: '#00ff66',
      weekRemaining: '#66ccff',
      currentYear: '#ffcc00',
    },
  },
  // Dark themes
  {
    id: 'dark-default',
    name: 'Dark',
    type: 'dark',
    colors: {
      background: '#111827',
      foreground: '#f8fafc',
      primary: '#14b8a6',
      primaryForeground: '#04211f',
      secondary: '#64748b',
      accent: '#0ea5e9',
      muted: '#334155',
      border: '#475569',
      card: '#1e293b',
      cardForeground: '#f8fafc',
      weekLived: '#10b981',
      weekRemaining: '#64748b',
      currentYear: '#f59e0b',
    },
  },
  {
    id: 'dark-midnight',
    name: 'Midnight',
    type: 'dark',
    colors: {
      background: '#0f172a',
      foreground: '#e2e8f0',
      primary: '#4f46e5',
      primaryForeground: '#ffffff',
      secondary: '#94a3b8',
      accent: '#a78bfa',
      muted: '#1e293b',
      border: '#334155',
      card: '#1e293b',
      cardForeground: '#e2e8f0',
      weekLived: '#818cf8',
      weekRemaining: '#64748b',
      currentYear: '#c084fc',
    },
  },
  {
    id: 'dark-matrix',
    name: 'Matrix',
    type: 'dark',
    colors: {
      background: '#0c0c0c',
      foreground: '#d9ffd9',
      primary: '#00d95f',
      primaryForeground: '#04140a',
      secondary: '#3fae4f',
      accent: '#33ff33',
      muted: '#1a1a1a',
      border: '#1f5135',
      card: '#0f170f',
      cardForeground: '#d9ffd9',
      weekLived: '#00e04f',
      weekRemaining: '#2f6b3a',
      currentYear: '#a3e635',
    },
  },
  {
    id: 'dark-nord',
    name: 'Nord',
    type: 'dark',
    colors: {
      background: '#2e3440',
      foreground: '#eceff4',
      primary: '#88c0d0',
      primaryForeground: '#2e3440',
      secondary: '#81a1c1',
      accent: '#8fbcbb',
      muted: '#434c5e',
      border: '#4c566a',
      card: '#3b4252',
      cardForeground: '#eceff4',
      weekLived: '#a3be8c',
      weekRemaining: '#7e8aa0',
      currentYear: '#ebcb8b',
    },
  },
  {
    id: 'dark-rose',
    name: 'Rosé',
    type: 'dark',
    colors: {
      background: '#191724',
      foreground: '#e0def4',
      primary: '#ebbcba',
      primaryForeground: '#191724',
      secondary: '#9ccfd8',
      accent: '#c4a7e7',
      muted: '#26233a',
      border: '#403d52',
      card: '#1f1d2e',
      cardForeground: '#e0def4',
      weekLived: '#9ccfd8',
      weekRemaining: '#4f4b66',
      currentYear: '#f6c177',
    },
  },
  {
    id: 'dark-forest',
    name: 'Forest',
    type: 'dark',
    colors: {
      background: '#0b1a12',
      foreground: '#d1fae5',
      primary: '#34d399',
      primaryForeground: '#052e1b',
      secondary: '#6ee7b7',
      accent: '#34d399',
      muted: '#173a26',
      border: '#1f5135',
      card: '#10271a',
      cardForeground: '#d1fae5',
      weekLived: '#34d399',
      weekRemaining: '#2c7048',
      currentYear: '#fbbf24',
    },
  },
];

export const getThemeById = (id: string): Theme => {
  return (
    themes.find((theme) => theme.id === id) ||
    themes.find((theme) => theme.id === 'dark-default') ||
    themes[0]
  );
};
