import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { Carousel, CarouselItem, SnCarouselOptions } from 'ashen-ui/carousel';

import { Media } from '../../../../core/models';
import { MediaType } from '../../../../core/enums';
import { AuthService } from '../../../../core/services';
import { toHexColor } from '../../../../core/utils';
import { AddToPlaylistComponent } from '../../../../shared/dialogs/add-to-playlist';
import { TimePipe } from '../../../../shared/pipes/date-time-pipe';
import { ImageSrcDirective } from '../../../../shared/directives/image-src';

@Component({
  standalone: true,
  selector: 'app-spotlight',
  templateUrl: './spotlight.component.html',
  styleUrl: './spotlight.component.scss',
  imports: [NgTemplateOutlet, Carousel, CarouselItem, TranslocoDirective, RouterLink, ImageSrcDirective, Button,
    TimePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' }
})
export class SpotlightComponent {
  private readonly rotateMs = 8000;
  private readonly swipePx = 40;
  private readonly railSize = 5;

  private readonly router = inject(Router);
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);
  private readonly authService = inject(AuthService);
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private touchStartX: number | null = null;
  private readonly timerRef = viewChild<ElementRef<HTMLElement>>('timer');

  readonly MediaType = MediaType;
  readonly items = input<Media[]>([]);
  readonly loading = input(false);
  readonly index = signal(0);
  readonly paused = signal(false);
  readonly current = computed<Media | undefined>(() => this.items()[this.index()]);
  readonly genres = computed(() => this.current()?.genres.slice(0, 3) ?? []);
  readonly tint = computed(() => {
    const media = this.current();
    return media ? toHexColor(media.backdrop?.color ?? media.poster?.color) : null;
  });
  readonly railCount = computed(() => Math.min(this.railSize, this.items().length));
  // Repeat short lists so the carousel can loop
  readonly railTiles = computed(() => {
    const items = this.items();
    const copies = items.length > this.railCount() ? 1 : 2;
    return Array.from({ length: items.length * copies }, (_, tile) => ({
      media: items[tile % items.length],
      index: tile % items.length,
      key: tile
    }));
  });
  readonly railOptions = computed<SnCarouselOptions>(() => ({
    loop: true, slidesPerView: this.railCount(), slidesPerGroup: 1, spaceBetween: 10, navigation: false,
    pagination: false, allowTouchMove: false
  }));
  // Moves by the shortest step, wrapping forward
  readonly activeTile = linkedSignal<{ index: number; count: number; tiles: number }, number>({
    source: () => ({ index: this.index(), count: this.items().length, tiles: this.railTiles().length }),
    computation: (source, previous) => {
      if (!previous || previous.source.tiles !== source.tiles || !source.count) return source.index;
      let delta = (source.index - previous.source.index + source.count) % source.count;
      if (delta > source.count / 2) delta -= source.count;
      return (previous.value + delta + source.tiles) % source.tiles;
    }
  });
  // Leftmost tile in the rail, placed to keep the active one in the middle slot
  readonly railStart = computed(() => {
    const tiles = this.railTiles().length;
    return tiles ? (this.activeTile() - Math.floor(this.railCount() / 2) + tiles) % tiles : 0;
  });
  // Tiles outside the rail stay out of the tab order and the accessibility tree
  readonly railRows = computed(() => {
    const tiles = this.railTiles();
    const start = this.railStart();
    const count = this.railCount();
    return tiles.map((tile, position) => ({
      ...tile,
      inRail: (position - start + tiles.length) % tiles.length < count
    }));
  });
  // Keeps the active dot centered except near either end
  readonly dots = computed(() => {
    const items = this.items();
    const size = this.railCount();
    const start = Math.min(Math.max(this.index() - Math.floor(size / 2), 0), items.length - size);
    return Array.from({ length: size }, (_, dot) => {
      const target = start + dot;
      return { index: target, title: items[target].title, active: target === this.index() };
    });
  });
  readonly rotating = computed(() => !this.reducedMotion && !this.paused() && this.items().length > 1);

  constructor() {
    effect(onCleanup => {
      if (!this.rotating()) return;
      const next = (this.index() + 1) % this.items().length;
      const timer = setTimeout(() => this.index.set(next), this.rotateMs);
      onCleanup(() => clearTimeout(timer));
    });

    // Restarts the current segment of the progress bar on every slide, and empties it while paused
    effect(onCleanup => {
      const timer = this.timerRef()?.nativeElement;
      this.index();
      if (!timer || !this.rotating()) return;
      const animation = timer.animate([{ width: '0%' }, { width: '100%' }], {
        duration: this.rotateMs,
        easing: 'linear',
        fill: 'forwards'
      });
      onCleanup(() => animation.cancel());
    });
  }

  select(index: number): void {
    this.index.set(index);
  }

  step(delta: number): void {
    const count = this.items().length;
    if (count) this.index.set((this.index() + delta + count) % count);
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches[0].clientX;
  }

  onTouchEnd(event: TouchEvent): void {
    if (this.touchStartX === null) return;
    const dx = event.changedTouches[0].clientX - this.touchStartX;
    this.touchStartX = null;
    if (Math.abs(dx) > this.swipePx) this.step(dx < 0 ? 1 : -1);
  }

  onFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) this.paused.set(false);
  }

  showAddToPlaylistDialog(media: Media): void {
    if (!this.authService.currentUser) {
      this.router.navigate(['/sign-in']);
      return;
    }
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px'
    });
  }
}
