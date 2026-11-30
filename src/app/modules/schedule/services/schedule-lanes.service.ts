import { Injectable } from '@angular/core';

import { StorageKey } from '../../../core/enums';
import { ScheduleLane, ScheduleType, ScheduleView } from '../schedule.models';

@Injectable({ providedIn: 'root' })
export class ScheduleLanesService {
  readonly lanes: ScheduleLane[] = ['anime', 'tv'];
  readonly laneViews: Record<ScheduleLane, ScheduleView[]> = {
    anime: ['week', 'seasons', 'upcoming'],
    tv: ['week', 'upcoming']
  };
  readonly defaultView: ScheduleView = 'week';
  readonly types: ScheduleType[] = ['all', 'tv', 'movie'];

  laneView(lane: ScheduleLane, value: unknown): ScheduleView | undefined {
    return this.laneViews[lane].find(view => view === value);
  }

  link(lane: ScheduleLane, view: ScheduleView = this.defaultView): string[] {
    return ['/schedule', lane, ...(view === this.defaultView ? [] : [view])];
  }

  savedLane(): ScheduleLane {
    try {
      const value = localStorage.getItem(StorageKey.SELECTED_SCHEDULE_LANE);
      return this.lanes.find(lane => lane === value) ?? 'anime';
    } catch {
      return 'anime';
    }
  }

  saveLane(lane: ScheduleLane): void {
    try {
      localStorage.setItem(StorageKey.SELECTED_SCHEDULE_LANE, lane);
    } catch { }
  }
}
