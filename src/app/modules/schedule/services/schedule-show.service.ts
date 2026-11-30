import { Injectable } from '@angular/core';

import { Media, ScheduleTitle } from '../../../core/models';
import { toHexColor } from '../../../core/utils';
import { ScheduleFormat, ScheduleShow, SourceLink } from '../schedule.models';

@Injectable({ providedIn: 'root' })
export class ScheduleShowService {
  private readonly anilistFormats: Record<string, ScheduleFormat> = {
    TV: 'tv',
    TV_SHORT: 'tvShort',
    MOVIE: 'movie',
    ONA: 'ona',
    OVA: 'ova',
    SPECIAL: 'special'
  };

  toShow(title: ScheduleTitle, media: Media | null): ScheduleShow {
    return {
      id: title._id,
      title: media?.title ?? title.title,
      originalTitle: media?.originalTitle ?? title.originalTitle ?? null,
      poster: media?.poster ?? title.posterUrl ?? null,
      type: title.mediaType,
      format: (title.format && this.anilistFormats[title.format]) || title.mediaType,
      anime: title.anime,
      genres: media?.genres?.length ? media.genres.map(genre => genre.name) : title.genres ?? [],
      runtime: media?.runtime ? Math.round(media.runtime / 60) : title.runtime ?? null,
      episodes: title.episodes ?? media?.tv?.episodeCount ?? null,
      studio: title.studio ?? null,
      network: title.network ?? null,
      overview: media?.overview || null,
      tint: toHexColor(media?.poster?.color),
      media,
      links: this.sourceLinks(title)
    };
  }

  private sourceLinks(title: ScheduleTitle): SourceLink[] {
    const { aniList, tvmaze, tmdb } = title.externalIds ?? {};
    const links: SourceLink[] = [];
    if (aniList) links.push({ site: 'anilist', url: `https://anilist.co/anime/${aniList}` });
    if (tvmaze) links.push({ site: 'tvmaze', url: `https://www.tvmaze.com/shows/${tvmaze}` });
    if (tmdb) links.push({ site: 'tmdb', url: `https://www.themoviedb.org/${title.mediaType}/${tmdb}` });
    return links;
  }
}
