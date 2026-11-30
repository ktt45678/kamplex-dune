import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { FormatTagComponent } from '../format-tag/format-tag.component';
import { ScheduleShow } from '../schedule.models';
import { ScheduleDatesService } from '../services/schedule-dates.service';

@Component({
  standalone: true,
  selector: 'app-soon-row',
  imports: [TranslocoDirective, RouterLink, NgTemplateOutlet, FormatTagComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  templateUrl: './soon-row.component.html',
  styleUrl: './soon-row.component.scss'
})
export class SoonRowComponent {
  private readonly scheduleDates = inject(ScheduleDatesService);
  private readonly translocoService = inject(TranslocoService);
  private readonly lang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });

  readonly show = input.required<ScheduleShow>();
  // Local release date
  readonly date = input.required<Date>();
  // Days until the release
  readonly days = input.required<number>();

  readonly rowClass = 'grid grid-cols-soon items-center gap-3 rounded-md p-2 transition-colors duration-160';
  readonly month = computed(() => new Intl.DateTimeFormat(this.lang(), { day: 'numeric', month: 'short' })
    .formatToParts(this.date()).find(part => part.type === 'month')!.value);
  readonly dayOfMonth = computed(() => this.date().getDate());
  readonly until = computed(() => this.scheduleDates.countdown(this.days()));
}
