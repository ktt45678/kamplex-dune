import { ScheduleFilterDto } from './schedule-filter.dto';

export interface FindSeasonDto extends ScheduleFilterDto {
  perGroup?: number;
  group?: 'new' | 'continuing' | 'movie';
  limit?: number;
  pageToken?: string;
}
