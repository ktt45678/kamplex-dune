import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, OnDestroy, HostListener } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Panel } from 'ashen-ui/panel';
import { TabLink, TabNav } from 'ashen-ui/tab-nav';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { Observable, takeUntil } from 'rxjs';

import { CanComponentDeactivate } from '../../../core/guards';
import { DestroyService, QueueUploadService } from '../../../core/services';
import { QueueUploadStatus } from '../../../core/enums';
import { FileUpload } from '../../../core/utils';
import { CircularProgressComponent } from '../../components/circular-progress/circular-progress.component';
import { TimePipe } from '../../pipes/date-time-pipe/time/time.pipe';

@Component({
  standalone: true,
  selector: 'app-admin-layout',
  templateUrl: './admin-layout.component.html',
  styleUrls: ['./admin-layout.component.scss'],
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TabNav, TabLink, TranslocoDirective, Panel, Button, CircularProgressComponent, AsyncPipe, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class AdminLayoutComponent implements OnInit, OnDestroy, CanComponentDeactivate {
  uploadQueue: FileUpload[] = [];
  displayQueue: Observable<boolean>;
  timeRemaining: Observable<number>;
  totalUploading: number = 0;
  percent: number = 10;

  constructor(private ref: ChangeDetectorRef, private queueUploadService: QueueUploadService,
    private translocoService: TranslocoService, private destroyService: DestroyService) {
    this.displayQueue = this.queueUploadService.displayQueue;
    this.timeRemaining = this.queueUploadService.timeRemaining;
  }

  ngOnInit(): void {
    this.queueUploadService.uploadQueue.pipe(takeUntil(this.destroyService)).subscribe({
      next: queue => {
        this.uploadQueue = queue;
        this.totalUploading = queue.filter(u => u.status === QueueUploadStatus.UPLOADING).length;
        this.ref.markForCheck();
      }
    });
  }

  hideUploadQueue(): void {
    this.queueUploadService.hideQueue();
  }

  cancelUpload(upload: FileUpload): void {
    upload.cancel();
    this.queueUploadService.removeFromQueue(upload);
  }

  ngOnDestroy(): void {
    this.uploadQueue.forEach(upload => {
      upload.cancel();
    });
  }

  canDeactivate(): boolean {
    if (this.totalUploading > 0)
      return window.confirm(this.translocoService.translate('window.leaveSite'));
    return true
  }

  @HostListener('window:beforeunload', ['$event'])
  handleClose($event: BeforeUnloadEvent) {
    if (this.totalUploading > 0)
      $event.returnValue = window.confirm();
  }

}
