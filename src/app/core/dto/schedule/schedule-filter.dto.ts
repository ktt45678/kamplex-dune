export interface ScheduleFilterDto {
  type?: 'tv' | 'movie';
  anime?: boolean;
  inLibrary?: boolean;
  inHistory?: boolean;
}
