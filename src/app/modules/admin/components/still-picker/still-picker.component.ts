import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, linkedSignal, OnInit, output, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { Checkbox } from 'ashen-ui/checkbox';
import { ToastService } from 'ashen-ui/toast';
import { filter, Subscription, timer } from 'rxjs';

import { SocketMessage } from '../../../../core/enums';
import { MediaService } from '../../../../core/services';
import { secondsToTimeString } from '../../../../core/utils';
import { WsService } from '../../../../shared/modules/ws';
import { ThumbhashUrlPipe } from '../../../../shared/pipes/placeholder-pipe';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../core/tokens';

interface StillRefresh {
  mediaId: string;
  episodeId?: string;
}

@Component({
  standalone: true,
  selector: 'app-still-picker',
  templateUrl: './still-picker.component.html',
  imports: [TranslocoDirective, NgTemplateOutlet, Button, Checkbox, ImageSrcDirective, ThumbhashUrlPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StillPickerComponent implements OnInit {
  private readonly extractTimeout = 180000;

  readonly mediaId = input.required<string>();
  readonly episodeId = input<string>();
  readonly currentUrl = input<string>();
  readonly currentPlaceholder = input<string>();
  readonly applied = output<void>();

  private readonly mediaService = inject(MediaService);
  private readonly wsService = inject(WsService);
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);
  private waitTimer?: Subscription;

  readonly framesResource = rxResource({
    params: () => ({ mediaId: this.mediaId(), episodeId: this.episodeId() }),
    stream: ({ params }) => this.mediaService.findStills(params.mediaId, params.episodeId, withoutErrorToast())
  });
  readonly frames = computed(() => {
    if (this.framesResource.error()) return [];
    return this.framesResource.value()?.thumbs.map((thumb,
      index) => ({ ...thumb, index, time: this.formatTime(thumb.time) })) ?? [];
  });
  readonly selectedIndex = linkedSignal<unknown, number | null>({ source: this.frames, computation: () => null });
  readonly selected = computed(() => {
    const index = this.selectedIndex();
    return index === null ? undefined : this.frames()[index];
  });
  readonly showSpoilers = signal(false);
  readonly submitting = signal(false);
  readonly waiting = signal(false);
  readonly timedOut = signal(false);
  readonly loading = computed(() => this.submitting() || this.waiting());

  ngOnInit(): void {
    const event = this.episodeId() ? SocketMessage.REFRESH_TV_EPISODE : SocketMessage.REFRESH_MEDIA;
    this.wsService.fromEvent<StillRefresh>(event).pipe(
      filter(data => data.mediaId === this.mediaId() && data.episodeId === this.episodeId() && this.waiting()),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.finish());
    this.destroyRef.onDestroy(() => this.waitTimer?.unsubscribe());
  }

  choose(): void {
    const index = this.selectedIndex();
    if (index === null || this.loading()) return;
    this.submitting.set(true);
    this.timedOut.set(false);
    this.mediaService.selectStill(this.mediaId(), index,
      this.episodeId()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          this.submitting.set(false);
          this.waiting.set(true);
          this.waitTimer = timer(this.extractTimeout).subscribe(() => {
            this.waiting.set(false);
            this.timedOut.set(true);
          });
        },
        error: () => this.submitting.set(false)
      });
  }

  private finish(): void {
    this.waitTimer?.unsubscribe();
    this.waiting.set(false);
    this.selectedIndex.set(null);
    this.toastService.show({ severity: 'success', summary: this.translocoService.translate('admin.stills.updated') });
    this.applied.emit();
  }

  private formatTime(seconds: number): string {
    return (secondsToTimeString(Math.round(seconds)) ?? '').replace(/^00:/, '');
  }
}
