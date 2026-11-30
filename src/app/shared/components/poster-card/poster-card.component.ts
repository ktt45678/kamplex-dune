import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Media } from '../../../core/models';
import { MediaType } from '../../../core/enums';
import { toHexColor } from '../../../core/utils';
import { TimePipe } from '../../pipes/date-time-pipe';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-poster-card',
  templateUrl: './poster-card.component.html',
  imports: [RouterLink, TranslocoDirective, ImageSrcDirective, TimePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' }
})
export class PosterCardComponent {
  readonly MediaType = MediaType;
  readonly media = input.required<Media>();
  readonly badge = input<string>();
  readonly tint = computed(() => toHexColor(this.media().poster?.color));
}
