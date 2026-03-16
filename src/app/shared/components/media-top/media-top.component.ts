import { Component, OnInit, ChangeDetectionStrategy, Input } from '@angular/core';
import { NgIf, NgFor, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TRANSLOCO_SCOPE, TranslocoDirective } from '@ngneat/transloco';
import { LazyLoadImageModule } from 'ng-lazyload-image';

import { MediaType } from '../../../core/enums';
import { Media, Paginated } from '../../../core/models';
import { track_Id } from '../../../core/utils';
import { ThumbhashUrlPipe } from '../../pipes/placeholder-pipe/thumbhash-url/thumbhash-url.pipe';
import { SkeletonComponent } from '../skeleton/skeleton.component';

@Component({
    selector: 'app-media-top',
    templateUrl: './media-top.component.html',
    styleUrls: ['./media-top.component.scss'],
    imports: [TranslocoDirective, NgIf, NgFor, RouterLink, LazyLoadImageModule, SkeletonComponent, DecimalPipe, ThumbhashUrlPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: TRANSLOCO_SCOPE,
            useValue: 'media'
        }
    ]
})
export class MediaTopComponent implements OnInit {
  MediaType = MediaType;
  @Input() loading: boolean = false;
  @Input() mediaList?: Media[];
  @Input() itemLimit: number = 5;
  @Input() elements: string[] = [];
  track_Id = track_Id;

  skeletonArray: Array<any>;

  constructor() {
    this.skeletonArray = new Array(this.itemLimit);
  }

  ngOnInit(): void {
  }

}
