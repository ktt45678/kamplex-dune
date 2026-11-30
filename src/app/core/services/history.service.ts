import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map } from 'rxjs';

import { CursorPageHistoryDto, FindWatchTimeDto, UpdateHistoryDto, UpdateWatchTimeDto } from '../dto/history';
import { CursorPageHistory, History, HistoryWatchTime, Media, MediaProgress } from '../models';
import { StorageKey } from '../enums';

@Injectable()
export class HistoryService {
  constructor(private http: HttpClient) { }

  findPage(cursorPageHistoryDto?: CursorPageHistoryDto, context?: HttpContext) {
    const params: { [key: string]: any } = {};
    if (cursorPageHistoryDto) {
      const { pageToken, limit, startDate, endDate, mediaIds, mediaType, mediaOriginalLanguage, mediaYear, mediaAdult, mediaGenres } = cursorPageHistoryDto;
      pageToken && (params['pageToken'] = pageToken);
      limit && (params['limit'] = limit);
      startDate && (params['startDate'] = startDate);
      endDate && (params['endDate'] = endDate);
      mediaIds && (params['mediaIds'] = mediaIds);
      mediaType && (params['mediaType'] = mediaType);
      mediaOriginalLanguage && (params['mediaOriginalLanguage'] = mediaOriginalLanguage);
      mediaYear && (params['mediaYear'] = mediaYear);
      mediaAdult && (params['mediaAdult'] = mediaAdult);
      mediaGenres && (params['mediaGenres'] = mediaGenres);
    }
    return this.http.get<CursorPageHistory>('history', { params, context }).pipe(map(data => this.attachMedia(data)));
  }

  findContinue(limit: number) {
    return this.http.get<ContinueWatching>('history/continue', { params: { limit } }).pipe(map(data => this.attachMedia(data).results));
  }

  update(id: string, updateHistoryDto: UpdateHistoryDto) {
    return this.http.patch<History>(`history/${id}`, updateHistoryDto);
  }

  findWatchTime(findWatchTimeDto: FindWatchTimeDto) {
    const params: { [key: string]: any } = { media: findWatchTimeDto.media };
    findWatchTimeDto.episode && (params['episode'] = findWatchTimeDto.episode);
    return this.http.get<HistoryWatchTime>('history/watch_time', { params });
  }

  findMediaProgress(mediaId: string) {
    return this.http.get<MediaProgress>(`history/media/${mediaId}`);
  }

  updateWatchTime(updateWatchTimeDto: UpdateWatchTimeDto) {
    return this.http.patch<History>('history/watch_time', updateWatchTimeDto);
  }

  remove(id: string, date?: string, delay?: number) {
    const params: { [key: string]: any } = {};
    date && (params['date'] = date);
    delay && (params['delay'] = delay);
    return this.http.delete(`history/${id}`, { params });
  }

  undoRemove(id: string) {
    return this.http.post(`history/${id}/undo-delete`, null);
  }

  updateLocal(updateHistoryDto: UpdateWatchTimeDto) {
    const historyList = this.getLocalHistory();
    const media = historyList.find(h => {
      return updateHistoryDto.episode ?
        h.media === updateHistoryDto.media && h.episode === updateHistoryDto.episode :
        h.media === updateHistoryDto.media
    });
    if (media) {
      if (media.time === updateHistoryDto.time) return;
      media.time = updateHistoryDto.time;
    } else {
      historyList.push(updateHistoryDto);
    }
    localStorage.setItem(StorageKey.LOCAL_HISTORY_STORE, JSON.stringify(historyList));
  }

  updateToServer() {
    const historyList = this.getLocalHistory();
    for (let i = 0; i < historyList.length; i++)
      this.updateWatchTime(historyList[i]).subscribe();
    localStorage.setItem(StorageKey.LOCAL_HISTORY_STORE, JSON.stringify([]));
  }

  private getLocalHistory() {
    const historyJson = localStorage.getItem(StorageKey.LOCAL_HISTORY_STORE);
    let historyList: UpdateWatchTimeDto[] = [];
    if (historyJson) {
      try {
        historyList = JSON.parse(historyJson);
      } catch { }
    }
    return historyList;
  }

  private attachMedia<T extends { results: History[], mediaList: Media[] }>(data: T): T {
    data.results.forEach(result => {
      const mapMedia = data.mediaList.find(m => m._id === <string><unknown>result.media);
      if (mapMedia)
        result.media = mapMedia;
    });
    data.mediaList = [];
    return data;
  }
}

interface ContinueWatching {
  results: History[];
  mediaList: Media[];
}
