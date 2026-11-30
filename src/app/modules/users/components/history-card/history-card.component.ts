import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective } from '@jsverse/transloco';

import { HistoryGroupable, Media } from '../../../../core/models';
import { MediaType } from '../../../../core/enums';
import { historyProgress, isHistoryFinished, isHistoryYearGroup, toHexColor } from '../../../../core/utils';
import { DateAltPipe } from '../../../../shared/pipes/date-time-pipe';
import { MenuItemDirective, MenuDirective, MenuTriggerDirective, ContextMenuTriggerDirective } from '../../../../shared/directives/cdk-menu-custom';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';

@Component({
  standalone: true,
  selector: 'app-history-card',
  templateUrl: './history-card.component.html',
  styleUrls: ['./history-card.component.scss'],
  imports: [Tooltip, TranslocoDirective, RouterLink, ImageSrcDirective, Button, ContextMenuTriggerDirective,
    MenuTriggerDirective, MenuDirective, MenuItemDirective, DateAltPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' }
})
export class HistoryCardComponent {
  readonly history = input.required<HistoryGroupable>();
  readonly editable = input(false);
  readonly addToPlaylist = output<Media>();
  readonly togglePause = output<HistoryGroupable>();
  readonly remove = output<HistoryGroupable>();
  readonly removeGroup = output<HistoryGroupable>();

  readonly isYearGroup = computed(() => isHistoryYearGroup(this.history().groupByDate));
  readonly finished = computed(() => isHistoryFinished(this.history()));
  readonly progress = computed(() => {
    const progress = historyProgress(this.history());
    return progress == null ? null : Math.max(2, progress * 100);
  });

  readonly minutesLeft = computed(() => {
    const { media, episode, time } = this.history();
    const runtime = episode?.runtime || media.runtime || 0;
    return Math.max(1, Math.round((runtime - time) / 60));
  });

  readonly tint = computed(() => {
    const { media, episode } = this.history();
    return toHexColor(episode?.still?.color ?? media.backdrop?.color ?? media.poster?.color);
  });

  readonly isMovie = computed(() => this.history().media.type === MediaType.MOVIE);

  readonly image = computed(() => {
    const { media, episode } = this.history();
    return episode?.still ?? media.movie?.still ?? (this.isMovie() ? null : media.backdrop) ?? null;
  });

  readonly watchParams = computed(() => {
    // Finished items start over, others resume where they stopped
    const { episode, time } = this.history();
    return {
      ep: episode?.epNumber,
      t: this.finished() ? undefined : Math.floor(time) || undefined
    };
  });

  onAddToPlaylist(media: Media): void {
    this.addToPlaylist.emit(media);
  }

  onTogglePause(group: HistoryGroupable): void {
    this.togglePause.emit(group);
  }

  onRemoveGroup(group: HistoryGroupable): void {
    this.removeGroup.emit(group);
  }

  onRemove(group: HistoryGroupable): void {
    this.remove.emit(group);
  }
}
