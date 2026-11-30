import type { Media } from './media.model';
import type { ScheduleTitle } from './schedule-title.model';

export type ScheduleReleasePrecision = 'day' | 'month' | 'season' | 'year' | 'tba';

export interface ScheduleReleaseWindow {
  start?: string;
  end?: string;
  precision: ScheduleReleasePrecision;
  hasTime?: boolean;
  season?: number;
  epNumber?: number;
}

export interface ScheduleAiring {
  epNumber: number;
  airAt: string;
}

export interface ScheduleSeasonTitle extends ScheduleTitle {
  group: 'new' | 'continuing' | 'movie';
  popularity: number;
  premiere?: ScheduleReleaseWindow;
  endsAt?: string;
  nextAiring?: ScheduleAiring;
  lastAiring?: ScheduleAiring;
  media?: string;
}

export interface ScheduleSeasonGroup {
  group: ScheduleSeasonTitle['group'];
  count: number;
  nextPageToken?: string;
}

export interface ScheduleSeasonList {
  season: ScheduleSeason;
  results: ScheduleSeasonTitle[];
  mediaList: Media[];
  groups?: ScheduleSeasonGroup[];
  nextPageToken?: string;
}

export interface ScheduleSeason {
  name: string;
  year: number;
  start: string;
  end: string;
}

export interface UpcomingRelease extends ScheduleTitle {
  release: ScheduleReleaseWindow;
  media?: string;
}

export interface UpcomingReleaseList {
  results: UpcomingRelease[];
  mediaList: Media[];
  nextPageToken?: string;
}
