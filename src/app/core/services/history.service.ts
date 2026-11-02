import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map } from 'rxjs';

import { CursorPageHistoryDto, FindWatchTimeDto, UpdateHistoryDto, UpdateWatchTimeDto } from '../dto/history';
import { CursorPageHistory, History, HistoryWatchTime } from '../models';
import { StorageKey } from '../enums';

@Injectable()
export class HistoryService {
  constructor(private http: HttpClient) { }

  findPage(cursorPageHistoryDto?: CursorPageHistoryDto) {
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
    return this.http.get<CursorPageHistory>('history', { params }).pipe(map(data => {
      data.results.forEach(result => {
        const mapMedia = data.mediaList.find(m => m._id === <string><unknown>result.media);
        if (mapMedia)
          result.media = mapMedia;
      });
      data.mediaList = [];
      return data;
    }));
  }

  update(id: string, updateHistoryDto: UpdateHistoryDto) {
    return this.http.patch<History>(`history/${id}`, updateHistoryDto);
  }

  findWatchTime(findWatchTimeDto: FindWatchTimeDto) {
    const params: { [key: string]: any } = { media: findWatchTimeDto.media };
    findWatchTimeDto.episode && (params['episode'] = findWatchTimeDto.episode);
    return this.http.get<HistoryWatchTime>('history/watch_time', { params });
  }

  updateWatchTime(updateWatchTimeDto: UpdateWatchTimeDto) {
    return this.http.patch<History>('history/watch_time', updateWatchTimeDto);
  }

  remove(id: string, date?: string) {
    const params: { [key: string]: any } = {};
    date && (params['date'] = date);
    return this.http.delete(`history/${id}`, { params });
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
}
