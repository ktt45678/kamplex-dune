import type { ImageFile } from './image-file.model';
import type { Genre } from './genre.model';
import type { MovieStatus } from './movie-status.model';
import type { ShortDate } from './short-date.model';
import type { TVShowListInfo } from './tv-show-list-info.model';

export interface Media {
  _id: string;
  type: string;
  title: string;
  originalTitle?: string;
  slug: string;
  overview: string;
  runtime: number;
  genres: Genre[];
  originalLang?: string;
  adult: boolean;
  releaseDate: ShortDate;
  movie: MovieStatus;
  tv: TVShowListInfo;
  views: number;
  periodViews?: number;
  ratingCount: number;
  ratingAverage: number;
  posterUrl?: string;
  thumbnailPosterUrl?: string;
  poster?: ImageFile;
  backdropUrl?: string;
  thumbnailBackdropUrl?: string;
  backdrop?: ImageFile;
  pStatus?: number;
  createdAt: Date;
  updatedAt: Date;
  _translated?: boolean;
}
