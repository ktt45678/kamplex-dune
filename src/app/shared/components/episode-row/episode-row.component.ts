import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TRANSLOCO_SCOPE, TranslocoDirective } from '@jsverse/transloco';

import { TVEpisode } from '../../../core/models';
import { ShortDatePipe, TimePipe } from '../../pipes/date-time-pipe';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-episode-row',
  templateUrl: './episode-row.component.html',
  imports: [RouterLink, TranslocoDirective, ImageSrcDirective, ShortDatePipe, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  providers: [{ provide: TRANSLOCO_SCOPE, useValue: 'media' }]
})
export class EpisodeRowComponent {
  readonly mediaId = input.required<string>();
  readonly episode = input.required<TVEpisode>();
  readonly watchTime = input<number>();
  // Keeps the playlist queue when the row is opened from the watch page
  readonly listId = input<string>();
  readonly current = input(false);
  readonly currentLabel = input<string>();
  readonly compact = input(false);

  readonly progress = computed(() => {
    const time = this.watchTime();
    const runtime = this.episode().runtime;
    if (!time || !runtime) return 0;
    return Math.min(100, time / runtime * 100);
  });
  readonly finished = computed(() => this.progress() >= 90);
}
