import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import { RouterLinkActive, RouterLink } from '@angular/router';
import { TRANSLOCO_SCOPE, TranslocoDirective } from '@jsverse/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';

import { MediaDetails, TVEpisode } from '../../../core/models';
import { ThumbhashUrlPipe } from '../../pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { TimePipe } from '../../pipes/date-time-pipe/time/time.pipe';
import { ShortDatePipe } from '../../pipes/date-time-pipe/short-date/short-date.pipe';
import { SkeletonComponent } from '../skeleton/skeleton.component';

@Component({
  standalone: true,
  selector: 'app-episode-list',
  templateUrl: './episode-list.component.html',
  styleUrls: ['./episode-list.component.scss'],
  imports: [TranslocoDirective, RouterLinkActive, RouterLink, NgClass, LazyLoadImageModule, SkeletonComponent, ShortDatePipe, TimePipe, ThumbhashUrlPipe, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: TRANSLOCO_SCOPE,
      useValue: 'media'
    }
  ]
})
export class EpisodeListComponent implements OnInit {
  @Input() media?: MediaDetails;
  @Input() episodeList?: TVEpisode[];
  @Input() loading: boolean = false;
  @Input() stillStyleClass: string = 'w-full xs:w-28 sm:w-32 shrink-0';
  @Input() infoStyleClass: string = 'w-full xs:w-auto pl-2 py-1';
  @Input() dateAiredStyleClass: string = 'text-sm';
  skeletonArray: Array<any>;

  constructor() {
    this.skeletonArray = new Array(5);
  }

  ngOnInit(): void {
  }

}
