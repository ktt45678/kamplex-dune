import { OffsetPaginateDto } from '../common';

export interface PaginateProductionsDto extends OffsetPaginateDto {
  role?: 'studio' | 'producer';
}
