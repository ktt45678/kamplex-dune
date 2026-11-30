import { OffsetPaginateDto } from '../common';

export interface PaginateUsersDto extends OffsetPaginateDto {
  banned?: boolean;
  role?: string;
}
