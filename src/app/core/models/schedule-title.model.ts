export interface ScheduleTitleExternalIds {
  aniList?: number;
  mal?: number;
  tmdb?: number;
  imdb?: string;
  tvmaze?: number;
  tvdb?: number;
}

export interface ScheduleTitle {
  _id: string;
  source?: 'anilist' | 'tvmaze' | 'tmdb' | 'local';
  sourceId?: string;
  mediaType: 'tv' | 'movie';
  title: string;
  originalTitle?: string;
  posterUrl?: string;
  externalIds: ScheduleTitleExternalIds;
  country?: string;
  network?: string;
  anime: boolean;
  genres?: string[];
  runtime?: number;
  episodes?: number;
  studio?: string;
  format?: string;
  status?: 'upcoming' | 'airing' | 'ended' | 'hiatus' | 'cancelled';
}
