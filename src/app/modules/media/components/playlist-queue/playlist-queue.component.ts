import { afterNextRender, ChangeDetectionStrategy, Component, effect, ElementRef, inject, Injector, output, viewChild, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';

import { MediaType } from '../../../../core/enums';
import { TimePipe } from '../../../../shared/pipes/date-time-pipe';
import { PlaylistQueueService } from '../../services/playlist-queue.service';

@Component({
  standalone: true,
  selector: 'app-playlist-queue',
  templateUrl: './playlist-queue.component.html',
  imports: [Tooltip, TranslocoDirective, RouterLink, Button, InfiniteScrollDirective, TimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlaylistQueueComponent {
  private readonly injector = inject(Injector);
  private readonly listElement = viewChild<ElementRef<HTMLElement>>('list');
  private readonly rows = viewChildren<ElementRef<HTMLElement>>('row');
  private firstEntryId?: string;

  readonly MediaType = MediaType;
  readonly queue = inject(PlaylistQueueService);
  readonly playPrevious = output<void>();
  readonly playNext = output<void>();

  constructor() {
    effect(() => {
      const entries = this.queue.entries();
      const previousFirstId = this.firstEntryId;
      this.firstEntryId = entries[0]?.id;
      if (previousFirstId && entries[0]?.id !== previousFirstId && entries.some(entry => entry.id === previousFirstId))
        afterNextRender(() => this.keepScrollAfterPrepend(previousFirstId), { injector: this.injector });
    });
    effect(() => {
      this.queue.currentEntry();
      afterNextRender(() => this.scrollCurrentIntoView(), { injector: this.injector });
    });
  }

  private keepScrollAfterPrepend(previousFirstId: string): void {
    // Keeps the visible rows in place when earlier titles are added above them
    const list = this.listElement()?.nativeElement;
    const rows = this.rows();
    const first = rows[0]?.nativeElement;
    const previousFirst = rows[this.queue.entries().findIndex(entry => entry.id === previousFirstId)]?.nativeElement;
    if (!list || !first || !previousFirst) return;
    list.scrollTop += previousFirst.offsetTop - first.offsetTop;
  }

  private scrollCurrentIntoView(): void {
    // Scrolls only the panel
    const list = this.listElement()?.nativeElement;
    const currentEntry = this.queue.currentEntry();
    const current = this.rows()[this.queue.entries().findIndex(entry => entry === currentEntry)]?.nativeElement;
    if (!list || !current) return;
    list.scrollTop = current.offsetTop - list.offsetTop - list.clientHeight / 2 + current.clientHeight / 2;
  }

  onPlayPrevious(): void {
    this.playPrevious.emit();
  }

  onPlayNext(): void {
    this.playNext.emit();
  }
}
