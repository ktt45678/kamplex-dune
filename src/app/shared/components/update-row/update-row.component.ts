import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Media } from '../../../core/models';
import { toHexColor } from '../../../core/utils';
import { DistanceDatePipe } from '../../pipes/date-time-pipe';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-update-row',
  templateUrl: './update-row.component.html',
  imports: [RouterLink, TranslocoDirective, ImageSrcDirective, DistanceDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' }
})
export class UpdateRowComponent {
  readonly media = input.required<Media>();
  private readonly freshMs = 3 * 24 * 60 * 60 * 1000;

  readonly fresh = computed(() => {
    const lastEpisodeAt = this.media().tv?.lastEpisodeAt;
    return !!lastEpisodeAt && Date.now() - new Date(lastEpisodeAt).getTime() < this.freshMs;
  });
  readonly episode = computed(() => this.media().tv?.pLastEpisode);
  readonly description = computed(() => this.episode()?.overview || this.media().overview);
  readonly tint = computed(() => toHexColor(this.media().poster?.color));
  readonly publishedAt = computed(() => this.media().tv?.lastEpisodeAt ?? this.media().updatedAt);
}
