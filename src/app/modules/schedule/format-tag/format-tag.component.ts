import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';
import { Tooltip } from 'ashen-ui/tooltip';

import { ScheduleFormat } from '../schedule.models';

@Component({
  standalone: true,
  selector: 'app-format-tag',
  imports: [Tooltip, TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  templateUrl: './format-tag.component.html',
  styleUrl: './format-tag.component.scss'
})
export class FormatTagComponent {
  private readonly icons: Record<ScheduleFormat, string> = {
    tv: 'tv',
    tvShort: 'tv',
    movie: 'movie',
    ona: 'language',
    ova: 'album',
    special: 'star'
  };
  private readonly hinted: ScheduleFormat[] = ['tvShort', 'ona', 'ova', 'special'];

  readonly format = input.required<ScheduleFormat>();

  readonly icon = computed(() => this.icons[this.format()]);
  readonly hint = computed(() => this.hinted.includes(this.format()));
}
