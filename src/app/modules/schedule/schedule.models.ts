import { ImageFile, Media } from '../../core/models';

export type ScheduleLane = 'anime' | 'tv';

export type ScheduleView = 'week' | 'seasons' | 'upcoming';

export type ScheduleType = 'all' | 'tv' | 'movie';

export interface ScheduleFilters {
  lane: ScheduleLane;
  type: ScheduleType;
  // Only titles that are on KamPlex
  ready: boolean;
}

export type ScheduleFormat = 'tv' | 'tvShort' | 'movie' | 'ona' | 'ova' | 'special';

export type SourceSite = 'anilist' | 'tvmaze' | 'tmdb';

export interface SourceLink {
  site: SourceSite;
  url: string;
}

export interface ScheduleShow {
  id: string;
  title: string;
  originalTitle: string | null;
  // The linked title's poster, or the schedule source's URL
  poster: ImageFile | string | null;
  type: 'tv' | 'movie';
  format: ScheduleFormat;
  anime: boolean;
  genres: string[];
  // Minutes
  runtime: number | null;
  episodes: number | null;
  studio: string | null;
  network: string | null;
  overview: string | null;
  tint: string | null;
  media: Media | null;
  links: SourceLink[];
}
