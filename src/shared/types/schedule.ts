import type { Event } from './event';

export interface ScheduleSnapshot {
  userId: string;
  month: string;
  missing: number;
  events: Event[];
  loadedAt: string;
  expiresAt: string;
}

export interface ScheduleResponse {
  success: boolean;
  data: ScheduleSnapshot;
}
