import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { Media } from '../../../core/models';
import { toHexColor } from '../../../core/utils';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-rank-row',
  templateUrl: './rank-row.component.html',
  imports: [RouterLink, ImageSrcDirective, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' }
})
export class RankRowComponent {
  readonly media = input.required<Media>();
  readonly rank = input.required<number>();
  // View count or anything else
  readonly detail = input<string>();

  readonly tint = computed(() => toHexColor(this.media().poster?.color));
}
