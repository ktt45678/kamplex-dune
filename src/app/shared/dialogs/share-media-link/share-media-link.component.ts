import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgFor, NgClass } from '@angular/common';
import { CdkCopyToClipboard } from '@angular/cdk/clipboard';
import { DynamicDialogConfig } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';

import { trackLabel } from '../../../core/utils';
import { SharingOption } from './interfaces';

@Component({
  selector: 'app-share-media-link',
  templateUrl: './share-media-link.component.html',
  styleUrls: ['./share-media-link.component.scss'],
  imports: [NgFor, NgClass, InputTextModule, ButtonModule, CdkCopyToClipboard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true
})
export class ShareMediaLinkComponent {
  trackLabel = trackLabel;
  options: SharingOption[];

  constructor(private config: DynamicDialogConfig<SharingOption[]>) {
    this.options = this.config.data || [];
  }
}
