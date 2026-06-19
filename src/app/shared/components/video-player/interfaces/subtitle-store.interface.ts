import type { SubtitleOptions } from '../../../../core/dto/users';

export interface SubtitleStore {
  options: SubtitleOptions;
  dirty: boolean;
}
