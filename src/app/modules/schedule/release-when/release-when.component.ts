import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { ScheduleReleaseWindow } from '../../../core/models';
import { SEASON_NAMES } from '../../../core/utils';

@Component({
  standalone: true,
  selector: 'app-release-when',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './release-when.component.html',
  styleUrl: './release-when.component.scss'
})
export class ReleaseWhenComponent {
  private readonly translocoService = inject(TranslocoService);
  private readonly lang = toSignal(this.translocoService.langChanges$, { initialValue: this.translocoService.getActiveLang() });

  readonly release = input.required<ScheduleReleaseWindow>();

  readonly when = computed(() => {
    const { precision, start: value, hasTime } = this.release();
    const lang = this.lang();
    const none = { text: null, season: null, year: null };
    if (!value || precision === 'tba') return none;
    const start = new Date(value);
    // Windows without a time are UTC calendar days, read them in UTC
    const timeZone = hasTime ? undefined : 'UTC';
    const year = hasTime ? start.getFullYear() : start.getUTCFullYear();
    switch (precision) {
      case 'day': {
        const withYear = year !== new Date().getFullYear();
        const format = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: withYear ? 'numeric' : undefined, timeZone });
        return { ...none, text: format.format(start) };
      }
      case 'month':
        return { ...none, text: new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone }).format(start) };
      case 'season':
        return { text: null, season: SEASON_NAMES[Math.floor((hasTime ? start.getMonth() : start.getUTCMonth()) / 3)], year };
      case 'year':
        return { ...none, text: String(year) };
    }
  });
}
