import type { CursorPaginated } from './cursor-paginated.model';
import type { HistoryGroupable } from './history-groupable.model';
import type { Media } from './media.model';

export interface CursorPageHistory extends CursorPaginated<HistoryGroupable> {
  mediaList: Media[];
}
