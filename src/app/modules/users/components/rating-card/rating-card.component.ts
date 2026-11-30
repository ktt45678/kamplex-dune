import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective } from '@jsverse/transloco';

import { Media, RatingDetails } from '../../../../core/models';
import { DistanceDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { MenuItemDirective, MenuDirective, MenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';

@Component({
  standalone: true,
  selector: 'app-rating-card',
  templateUrl: './rating-card.component.html',
  styleUrls: ['./rating-card.component.scss'],
  imports: [Tooltip, TranslocoDirective, RouterLink, ImageSrcDirective, Button, MenuTriggerDirective, MenuDirective,
    MenuItemDirective, DistanceDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'group/rating relative block min-w-0' }
})
export class RatingCardComponent {
  readonly rating = input.required<RatingDetails>();
  readonly editable = input(false);
  readonly addToPlaylist = output<Media>();
  readonly delete = output<RatingDetails>();

  onAddToPlaylist(media: Media): void {
    this.addToPlaylist.emit(media);
  }

  onDelete(rating: RatingDetails): void {
    this.delete.emit(rating);
  }
}
