// Base Event Type (from Eventernote crawling)
export interface Event {
  readonly name: string;
  readonly href: string;
  readonly date: string; // ISO format "YYYY-MM-DD"
  readonly place: string;
  readonly venueHref?: string;
}

// Enhanced Event (with parsed artists and date info)
export interface EnhancedEvent extends Event {
  artists: string[];
  attendees?: number;
  detailsMissing?: boolean;
  description?: string;
  imageUrl?: string;
  parsedDate: Date;
  dayOfWeek: string; // 'Monday', 'Tuesday', etc.
  month: string; // 'January', 'February', etc.
  year: number;
}

export interface AttendedList {
  events: EnhancedEvent[];
  /** Counted by Eventernote, but not in the list. */
  missing: number;
  /** The events of `missing` and `unverified` that another try can still load. Eventernote does not show the others. */
  unread?: number;
  unverified: number;
}

// Date Range for filtering
export interface DateRange {
  startDate: Date | null; // null = no start limit
  endDate: Date | null; // null = no end limit
}

// Preset Period Types
export type PresetPeriod =
  | 'last_30_days'
  | 'last_3_months'
  | 'last_6_months'
  | 'last_12_months'
  | 'this_year'
  | 'last_year'
  | 'all_time';
