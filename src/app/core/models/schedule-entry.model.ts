import type { Media } from './media.model';
import type { ScheduleTitle } from './schedule-title.model';

export interface ScheduleEntry {
  _id: string;
  title: string;
  mediaType: 'tv' | 'movie';
  season?: number;
  epNumber?: number;
  name?: string;
  runtime?: number;
  airAt: string;
  precision: 1 | 2; // 1: date only with midnight UTC time. 2: exact time
  releaseType?: number;
  source: NonNullable<ScheduleTitle['source']>;
  country?: string;
  media?: string;
  episode?: string;
}

export interface ScheduleDay {
  date: string;
  titles: number;
  episodes: number;
  premieres: number;
}

export interface ScheduleList {
  results: ScheduleEntry[];
  titles: ScheduleTitle[];
  mediaList: Media[];
  hasMore: boolean;
  days?: ScheduleDay[];
  totals?: { episodes: number; shows: number; premieres: number };
}
