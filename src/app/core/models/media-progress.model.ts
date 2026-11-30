import type { MediaType } from '../enums';

export interface WatchProgress {
  _id: string;
  episode?: string;
  time: number;
  watched: number;
  paused: boolean;
  date: string;
}

export interface MediaProgress {
  type: MediaType;
  progress?: WatchProgress | null;
  episodes?: WatchProgress[];
}
