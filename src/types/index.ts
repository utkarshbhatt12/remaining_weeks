export interface Site {
  url: string;
  title: string;
}

export interface Milestone {
  id: string;
  title: string;
  /** `YYYY-MM-DD` or an ISO date string. */
  date: string;
  description?: string;
  /** Hex color, e.g. `#4fa0b8`. */
  color?: string;
}
