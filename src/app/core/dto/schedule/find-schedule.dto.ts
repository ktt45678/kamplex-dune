import { ScheduleFilterDto } from './schedule-filter.dto';

export interface FindScheduleDto extends ScheduleFilterDto {
  from: string;
  to: string;
  tz: string;
  perDay?: number;
}
