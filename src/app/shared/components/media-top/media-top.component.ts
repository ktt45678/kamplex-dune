import { Component, OnInit, ChangeDetectionStrategy, Input } from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TRANSLOCO_SCOPE, TranslocoDirective } from '@jsverse/transloco';

import { MediaType } from '../../../core/enums';
import { Media } from '../../../core/models';
import { SkeletonComponent } from '../skeleton';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-media-top',
  templateUrl: './media-top.component.html',
  styleUrls: ['./media-top.component.scss'],
  imports: [TranslocoDirective, RouterLink, ImageSrcDirective, SkeletonComponent, DecimalPipe, NgTemplateOutlet],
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

  skeletonArray: Array<any>;

  constructor() {
    this.skeletonArray = new Array(this.itemLimit);
  }

  ngOnInit(): void {
  }

}
