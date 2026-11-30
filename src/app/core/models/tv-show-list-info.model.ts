import type { ShortDate } from './short-date.model';
import type { TVEpisode } from './tv-episode.model';

export interface TVShowListInfo {
  episodeCount?: number;
  lastAirDate?: ShortDate;
  lastEpisodeAt?: Date;
  pEpisodeCount?: number;
  lastEpisode?: TVEpisode;
  pLastEpisode?: TVEpisode;
}
