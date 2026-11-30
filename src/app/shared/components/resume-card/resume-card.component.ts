import { ChangeDetectionStrategy, Component, computed, inject, input, OnDestroy, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Tooltip } from 'ashen-ui/tooltip';

import { History } from '../../../core/models';
import { MediaType } from '../../../core/enums';
import { HistoryService } from '../../../core/services';
import { toHexColor } from '../../../core/utils';
import { ImageSrcDirective } from '../../directives/image-src';

@Component({
  standalone: true,
  selector: 'app-resume-card',
  templateUrl: './resume-card.component.html',
  imports: [Tooltip, RouterLink, TranslocoDirective, ImageSrcDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'group/resume relative block min-w-0' }
})
export class ResumeCardComponent implements OnDestroy {
  private readonly undoSeconds = 10;

  private readonly historyService = inject(HistoryService);
  private undoTimer?: ReturnType<typeof setTimeout>;

  readonly history = input.required<History>();
  readonly removing = signal(false);
  readonly remove = output<History>();

  readonly tint = computed(() => {
    const { media, episode } = this.history();
    return toHexColor(episode?.still?.color ?? media.movie?.still?.color ?? media.backdrop?.color ??
      media.poster?.color);
  });

  readonly isMovie = computed(() => this.history().media.type === MediaType.MOVIE);

  readonly image = computed(() => {
    const { media, episode, progressStill } = this.history();
    const still = episode?.still ?? media.movie?.still ?? (this.isMovie() ? null : media.backdrop) ?? null;
    // Fallback to still's thumbhash when there's no progress stills
    return progressStill ? { ...progressStill,
      placeholder: progressStill.placeholder ?? still?.placeholder ?? media.backdrop?.placeholder } : still;
  });

  readonly runtime = computed(() => {
    const { media, episode } = this.history();
    return episode?.runtime || media.runtime || 0;
  });

  readonly progress = computed(() => {
    const runtime = this.runtime();
    return runtime ? Math.min(100, Math.max(2, this.history().time / runtime * 100)) : 0;
  });

  readonly minutesLeft = computed(() => Math.max(1, Math.round((this.runtime() - this.history().time) / 60)));

  readonly watchParams = computed(() => {
    const { episode, time, next } = this.history();
    return { ep: episode?.epNumber, t: next ? undefined : Math.floor(time) || undefined };
  });

  onRemove(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    const history = this.history();
    this.removing.set(true);
    this.undoTimer = setTimeout(() => this.remove.emit(history), this.undoSeconds * 1000);
    this.historyService.remove(history._id, undefined, this.undoSeconds).subscribe({
      error: () => this.cancelRemoving()
    });
  }

  hideNow(): void {
    const history = this.history();
    clearTimeout(this.undoTimer);
    this.remove.emit(history);
    this.historyService.remove(history._id).subscribe({ error: () => undefined });
  }

  undo(): void {
    const history = this.history();
    this.cancelRemoving();
    this.historyService.undoRemove(history._id).subscribe({ error: () => this.remove.emit(history) });
  }

  private cancelRemoving(): void {
    clearTimeout(this.undoTimer);
    this.removing.set(false);
  }

  ngOnDestroy(): void {
    clearTimeout(this.undoTimer);
  }
}
