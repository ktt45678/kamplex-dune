import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { SelectButton, SelectOption } from 'ashen-ui/select-button';
import { TranslocoDirective } from '@jsverse/transloco';

import { AuthService } from '../../core/services';
import { ScheduleFiltersStore } from './schedule-filters.store';
import { ScheduleSeasonsComponent } from './schedule-seasons/schedule-seasons.component';
import { ScheduleUpcomingComponent } from './schedule-upcoming/schedule-upcoming.component';
import { ScheduleWeekComponent } from './schedule-week/schedule-week.component';
import { ScheduleFilters, ScheduleLane, ScheduleView } from './schedule.models';
import { ScheduleLanesService } from './services/schedule-lanes.service';

@Component({
  standalone: true,
  selector: 'app-schedule',
  templateUrl: './schedule.component.html',
  imports: [TranslocoDirective, RouterLink, SelectButton, SelectOption, ScheduleWeekComponent, ScheduleSeasonsComponent, ScheduleUpcomingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ScheduleComponent {
  private readonly lanesService = inject(ScheduleLanesService);
  private readonly viewIcons: Record<ScheduleView, string> = { week: 'view-week', seasons: 'date-range', upcoming: 'event-upcoming' };
  private readonly laneTints: Record<ScheduleLane, string> = { anime: '#e86fa8', tv: '#6c7dff' };
  private readonly authService = inject(AuthService);
  private readonly store = inject(ScheduleFiltersStore);
  private readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });

  readonly lane = input<ScheduleLane>('anime');
  readonly current = input<ScheduleView>(this.lanesService.defaultView, { alias: 'view' });

  readonly types = this.lanesService.types;
  readonly tintColor = computed(() => this.laneTints[this.lane()]);
  readonly views = computed(() => this.lanesService.laneViews[this.lane()].map(id => ({
    id,
    icon: this.viewIcons[id],
    link: this.lanesService.link(this.lane(), id)
  })));
  readonly laneLinks = computed(() => this.lanesService.lanes.map(id => ({ id, link: this.lanesService.link(id, this.lanesService.laneView(id, this.current())) })));

  readonly type = this.store.type;
  readonly toggles = this.store.toggles;
  readonly toggleOptions = computed(() => [
    { id: 'ready', icon: 'play-circle' },
    ...(this.currentUser() && this.current() === 'week' ? [{ id: 'mine', icon: 'bookmark' }] : [])
  ]);
  readonly ready = computed(() => this.toggles().includes('ready'));
  readonly mine = computed(() => !!this.currentUser() && this.toggles().includes('mine'));
  readonly filters = computed<ScheduleFilters>(() => ({ lane: this.lane(), type: this.type(), ready: this.ready() }));

  constructor() {
    effect(() => this.lanesService.saveLane(this.lane()));
  }

  setType(value: unknown): void {
    const type = this.lanesService.types.find(item => item === value);
    type && this.type.set(type);
  }

  setToggles(value: unknown): void {
    this.toggles.set(Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  }
}
