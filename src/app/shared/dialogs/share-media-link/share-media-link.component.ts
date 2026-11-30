import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { CdkCopyToClipboard } from '@angular/cdk/clipboard';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { InputText } from 'ashen-ui/input-text';

import { SharingOption } from './interfaces';

@Component({
  standalone: true,
  selector: 'app-share-media-link',
  templateUrl: './share-media-link.component.html',
  styleUrls: ['./share-media-link.component.scss'],
  imports: [NgClass, InputText, Button, CdkCopyToClipboard, TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShareMediaLinkComponent {
  options: SharingOption[];

  private data = inject<SharingOption[]>(SN_DIALOG_DATA);

  constructor() {
    this.options = this.data || [];
  }
}
