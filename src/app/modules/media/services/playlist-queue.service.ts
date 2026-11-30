import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { finalize, map, Observable, Subject, takeUntil } from 'rxjs';

import { CursorPagePlaylistItems, Media } from '../../../core/models';
import { PlaylistsService } from '../../../core/services';

export interface QueueEntry {
  id: string;
  media: Media;
  number: number;
}

@Injectable()
export class PlaylistQueueService {
  private readonly playlistsService = inject(PlaylistsService);
  private readonly route = inject(ActivatedRoute);
  private readonly pageSize = 50;

  readonly listId = toSignal(this.route.queryParamMap.pipe(map(params => params.get('list') || undefined)));
  private readonly mediaId = toSignal(this.route.paramMap.pipe(map(params => params.get('id')?.split('-')[0])));

  private readonly playlistResource = rxResource({
    params: () => this.listId(),
    stream: ({ params: id }) => this.playlistsService.findOne(id)
  });

  private readonly entriesState = signal<QueueEntry[]>([]);
  private readonly totalState = signal(0);
  private readonly start = signal(0); // Items before the first loaded one, hidden titles included
  private readonly hasNextPage = signal(false);
  private end = 0;
  private loadedListId?: string;
  private prevPageToken?: string;
  private nextPageToken?: string;
  private loadingPrevious = false;
  private loadingNext = false;
  private readonly cancelRequests = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);

  readonly entries = this.entriesState.asReadonly();
  readonly total = this.totalState.asReadonly();
  readonly playlist = computed(() => this.playlistResource.hasValue() ? this.playlistResource.value() : undefined);

  private readonly index = computed(() => this.entries().findIndex(entry => entry.media._id === this.mediaId()));
  readonly currentEntry = computed(() => this.entries()[this.index()] as QueueEntry | undefined);
  readonly active = computed(() => this.index() > -1);
  readonly previous = computed(() => this.index() > 0 ? this.entries()[this.index() - 1].media : undefined);
  readonly next = computed(() => this.index() > -1 ? this.entries()[this.index() + 1]?.media : undefined);

  constructor() {
    effect(() => {
      const listId = this.listId();
      const mediaId = this.mediaId();
      untracked(() => {
        if (!listId) {
          this.loadedListId && this.reset(undefined);
          return;
        }
        if (!mediaId || (listId === this.loadedListId && this.index() > -1)) return;
        this.loadAround(listId, mediaId);
      });
    });

    effect(() => {
      const index = this.index();
      const last = this.entries().length - 1;
      if (index < 0) return;
      untracked(() => {
        if (index === last) this.loadNext();
        if (index === 0) this.loadPrevious();
      });
    });
  }

  loadPrevious(): void {
    if (!this.loadedListId || !this.start() || this.loadingPrevious) return;
    this.loadingPrevious = true;
    this.request(this.loadedListId, this.prevPageToken).pipe(finalize(() => this.loadingPrevious = false)).subscribe(page => {
      // Items can be removed while the queue is open
      const first = page.results.length ? Math.max(this.start() - page.results.length, 0) : 0;
      const added = this.toEntries(page, first);
      this.prevPageToken = page.prevPageToken;
      this.entriesState.update(entries => [...added, ...entries]);
      this.totalState.set(page.totalResults);
      this.start.set(first);
      // A page of hidden titles adds no rows, nothing would scroll to ask for the next one
      if (!added.length)
        this.loadPrevious();
    });
  }

  loadNext(): void {
    if (!this.loadedListId || !this.hasNextPage() || this.loadingNext) return;
    this.loadingNext = true;
    this.request(this.loadedListId, this.nextPageToken).pipe(finalize(() => this.loadingNext = false)).subscribe(page => {
      const added = this.toEntries(page, this.end);
      this.end += page.results.length;
      this.nextPageToken = page.nextPageToken;
      this.entriesState.update(entries => [...entries, ...added]);
      this.totalState.set(page.totalResults);
      this.hasNextPage.set(page.hasNextPage);
      if (!added.length) this.loadNext();
    });
  }

  private loadAround(listId: string, mediaId: string): void {
    this.reset(listId);
    this.request(listId, undefined, mediaId).subscribe(page => {
      const offset = page.offset ?? 0;
      this.end = offset + page.results.length;
      this.prevPageToken = page.prevPageToken;
      this.nextPageToken = page.nextPageToken;
      this.entriesState.set(this.toEntries(page, offset));
      this.totalState.set(page.totalResults);
      this.start.set(offset);
      this.hasNextPage.set(page.hasNextPage);
    });
  }

  private reset(listId: string | undefined): void {
    this.cancelRequests.next();
    this.loadedListId = listId;
    this.loadingPrevious = false;
    this.loadingNext = false;
    this.prevPageToken = undefined;
    this.nextPageToken = undefined;
    this.end = 0;
    this.entriesState.set([]);
    this.totalState.set(0);
    this.start.set(0);
    this.hasNextPage.set(false);
  }

  private request(listId: string, pageToken: string | undefined, mediaId?: string): Observable<CursorPagePlaylistItems> {
    return this.playlistsService.findPageItems(listId, { pageToken, mediaId, limit: this.pageSize })
      .pipe(takeUntil(this.cancelRequests), takeUntilDestroyed(this.destroyRef));
  }

  private toEntries(page: CursorPagePlaylistItems, firstNumber: number): QueueEntry[] {
    // Titles hidden from the viewer have no media and are skipped, but keep their number
    return page.results.flatMap((item, i) => item.media ? [{ id: item._id, media: item.media, number: firstNumber + i + 1 }] : []);
  }
}
