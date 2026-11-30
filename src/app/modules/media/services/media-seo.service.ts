import { inject, Injectable } from '@angular/core';
import { Meta } from '@angular/platform-browser';

import { SITE_THEME_COLOR } from '../../../../environments/config';
import { MediaType } from '../../../core/enums';
import type { MediaDetails, ShortDate, TVEpisode } from '../../../core/models';
import { SeoService } from '../../../core/services';
import { toHexColor } from '../../../core/utils';

@Injectable({ providedIn: 'root' })
export class MediaSeoService {
  private readonly seoService = inject(SeoService);
  private readonly meta = inject(Meta);

  setDetails(media: MediaDetails): string {
    const canonicalPath = `/details/${media._id}-${media.slug.substring(0, 100)}`;
    const image = media.backdropUrl || media.posterUrl;
    this.seoService.set({
      title: media.title,
      description: media.overview,
      image,
      imageAlt: image && media.title,
      type: media.type === MediaType.MOVIE ? 'video.movie' : 'video.tv_show',
      canonicalPath,
      jsonLd: this.mediaData(media, this.seoService.absoluteUrl(canonicalPath))
    });
    this.setThemeColor(media);
    // Returns the canonical path, the page uses it to fix the address bar
    return canonicalPath;
  }

  setWatch(media: MediaDetails, title: string, epNumber?: number): void {
    const episode = epNumber !== undefined ? media.tv?.episodes?.find(e => e.epNumber === epNumber) : undefined;
    const canonicalPath = episode ? `/watch/${media._id}?ep=${episode.epNumber}` : `/watch/${media._id}`;
    const image = episode?.stillUrl || media.backdropUrl || media.posterUrl;
    this.seoService.set({
      title,
      description: episode?.overview || media.overview,
      image,
      imageAlt: image && title,
      type: episode ? 'video.episode' : 'video.movie',
      canonicalPath,
      jsonLd: episode && this.episodeData(media, episode, this.seoService.absoluteUrl(canonicalPath))
    });
    this.setThemeColor(media);
  }

  resetThemeColor(): void {
    this.meta.updateTag({ name: 'theme-color', content: SITE_THEME_COLOR });
  }

  private setThemeColor(media: MediaDetails): void {
    const color = toHexColor(media.poster?.color);
    color && this.meta.updateTag({ name: 'theme-color', content: color });
  }

  private mediaData(media: MediaDetails, url: string): Record<string, unknown> {
    const isMovie = media.type === MediaType.MOVIE;
    const data: Record<string, unknown> = {
      '@type': isMovie ? 'Movie' : 'TVSeries',
      name: media.title,
      url
    };
    if (media.originalTitle && media.originalTitle !== media.title)
      data['alternateName'] = media.originalTitle;
    if (media.overview)
      data['description'] = media.overview;
    if (media.posterUrl)
      data['image'] = media.posterUrl;
    const released = this.isoDate(media.releaseDate);
    if (released)
      data[isMovie ? 'datePublished' : 'startDate'] = released;
    if (!isMovie && media.tv?.lastAirDate) {
      const lastAired = this.isoDate(media.tv.lastAirDate);
      lastAired && (data['endDate'] = lastAired);
    }
    if (media.genres?.length)
      data['genre'] = media.genres.map(g => g.name);
    if (media.originalLang)
      data['inLanguage'] = media.originalLang;
    if (media.studios?.length)
      data['productionCompany'] = media.studios.map(s => ({ '@type': 'Organization', name: s.name }));
    if (isMovie && media.runtime)
      data['duration'] = this.isoDuration(media.runtime);
    if (!isMovie) {
      const episodeCount = media.tv?.episodes?.length || media.tv?.episodeCount;
      episodeCount && (data['numberOfEpisodes'] = episodeCount);
    }
    if (media.ratingCount > 0) {
      data['aggregateRating'] = {
        '@type': 'AggregateRating',
        ratingValue: Math.round(media.ratingAverage * 10) / 10,
        bestRating: 10,
        worstRating: 1,
        ratingCount: media.ratingCount
      };
    }
    return data;
  }

  private episodeData(media: MediaDetails, episode: TVEpisode, url: string): Record<string, unknown> {
    const data: Record<string, unknown> = {
      '@type': 'TVEpisode',
      episodeNumber: episode.epNumber,
      url,
      partOfSeries: { '@type': 'TVSeries', name: media.title }
    };
    if (episode.name)
      data['name'] = episode.name;
    if (episode.overview)
      data['description'] = episode.overview;
    if (episode.stillUrl)
      data['image'] = episode.stillUrl;
    const aired = episode.airDate && this.isoDate(episode.airDate);
    if (aired)
      data['datePublished'] = aired;
    if (episode.runtime)
      data['duration'] = this.isoDuration(episode.runtime);
    return data;
  }

  private isoDate(date: ShortDate | undefined): string | undefined {
    if (!date?.year) return undefined;
    if (!date.month) return String(date.year);
    const pad = (n: number) => String(n).padStart(2, '0');
    return date.day ? `${date.year}-${pad(date.month)}-${pad(date.day)}` : `${date.year}-${pad(date.month)}`;
  }

  private isoDuration(runtime: number): string {
    const total = Math.max(1, Math.round(runtime));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const seconds = total % 60;
    return `PT${hours ? hours + 'H' : ''}${minutes ? minutes + 'M' : ''}${seconds ? seconds + 'S' : ''}`;
  }
}
