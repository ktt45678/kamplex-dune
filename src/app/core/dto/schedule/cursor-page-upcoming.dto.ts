import { ScheduleFilterDto } from './schedule-filter.dto';

export interface CursorPageUpcomingDto extends ScheduleFilterDto {
  pageToken?: string;
  limit?: number;
}
