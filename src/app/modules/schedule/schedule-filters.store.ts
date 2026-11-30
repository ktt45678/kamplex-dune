import { Injectable, signal } from '@angular/core';

import { ScheduleFilterDto } from '../../core/dto/schedule';
import { ScheduleFilters, ScheduleType } from './schedule.models';

@Injectable()
export class ScheduleFiltersStore {
  readonly type = signal<ScheduleType>('all');
  // 'ready': only titles that can be watched on KamPlex. 'mine': only shows in the account's history, week view only
  readonly toggles = signal<string[]>([]);

  toDto({ lane, type, ready }: ScheduleFilters): ScheduleFilterDto {
    const dto: ScheduleFilterDto = { inLibrary: ready, anime: lane === 'anime' };
    return type === 'all' ? dto : { ...dto, type };
  }
}
