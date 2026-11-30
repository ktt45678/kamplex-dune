import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { CursorPageUpcomingDto, FindScheduleDto, FindSeasonDto, ScheduleFilterDto } from '../dto/schedule';
import { ScheduleList, ScheduleSeasonList, ScheduleSyncQueued, ScheduleSyncStatus, UpcomingReleaseList } from '../models';
import { SeasonName } from '../utils';

@Injectable({ providedIn: 'root' })
export class ScheduleService {
  private readonly http = inject(HttpClient);

  findRange(findScheduleDto: FindScheduleDto, context?: HttpContext) {
    const { from, to, tz, perDay, ...filters } = findScheduleDto;
    const params: Record<string, string | number | boolean> = { ...this.filterParams(filters), from, to, tz };
    perDay && (params['perDay'] = perDay);
    return this.http.get<ScheduleList>('release-schedule', { params, context });
  }

  findSeason(year: number, season: SeasonName, findSeasonDto: FindSeasonDto = {}, context?: HttpContext) {
    const { perGroup, group, limit, pageToken, ...filters } = findSeasonDto;
    const params = this.filterParams(filters);
    perGroup && (params['perGroup'] = perGroup);
    group && (params['group'] = group);
    limit && (params['limit'] = limit);
    pageToken && (params['pageToken'] = pageToken);
    return this.http.get<ScheduleSeasonList>(`release-schedule/seasons/${year}/${season}`, { params, context });
  }

  findUpcoming(cursorPageUpcomingDto: CursorPageUpcomingDto, context?: HttpContext) {
    const { pageToken, limit, ...filters } = cursorPageUpcomingDto;
    const params = this.filterParams(filters);
    pageToken && (params['pageToken'] = pageToken);
    limit && (params['limit'] = limit);
    return this.http.get<UpcomingReleaseList>('release-schedule/upcoming', { params, context });
  }

  findSyncStatus(context?: HttpContext) {
    return this.http.get<ScheduleSyncStatus>('release-schedule/sync', { context });
  }

  sync(job: 'all' | 'anilist') {
    return this.http.post<ScheduleSyncQueued>('release-schedule/sync', { job });
  }

  private filterParams(filters: ScheduleFilterDto) {
    const { type, anime, inLibrary, inHistory } = filters;
    const params: Record<string, string | number | boolean> = {};
    type && (params['type'] = type);
    anime != null && (params['anime'] = anime);
    inLibrary && (params['inLibrary'] = true);
    inHistory && (params['inHistory'] = true);
    return params;
  }
}
