import { computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription } from 'rxjs';

import { CursorPaginated } from '../models';

export function createCursorPaginationList<T>(fetchPage: (pageToken?: string) => Observable<CursorPaginated<T>>, getId?: (item: T) => string) {
  const destroyRef = inject(DestroyRef);
  const items = signal<T[]>([]);
  const loading = signal(false);
  const loadingMore = signal(false);
  const error = signal(false);
  const nextPageToken = signal<string | undefined>(undefined);
  const hasNextPage = signal(false);
  const loaded = signal(false);
  let request: Subscription | undefined;

  function withoutLoaded(current: T[], results: T[]): T[] {
    if (!getId) return results;
    // Pass `getId` when items can move between pages, to skip duplicates
    const loadedIds = new Set(current.map(getId));
    return results.filter(item => !loadedIds.has(getId(item)));
  }

  function load(pageToken?: string): void {
    request?.unsubscribe();
    const first = !pageToken;
    (first ? loading : loadingMore).set(true);
    error.set(false);
    request = fetchPage(pageToken).pipe(takeUntilDestroyed(destroyRef)).subscribe({
      next: page => {
        items.update(current => first ? page.results : [...current, ...withoutLoaded(current, page.results)]);
        nextPageToken.set(page.nextPageToken);
        hasNextPage.set(page.hasNextPage);
        loaded.set(true);
      },
      error: () => {
        error.set(true);
        loading.set(false);
        loadingMore.set(false);
      },
      complete: () => {
        loading.set(false);
        loadingMore.set(false);
      }
    });
  }

  return {
    items: items.asReadonly(),
    loading: loading.asReadonly(),
    loadingMore: loadingMore.asReadonly(),
    error: error.asReadonly(),
    hasNextPage: hasNextPage.asReadonly(),
    isEmpty: computed(() => loaded() && !loading() && !items().length),
    reload: () => load(),
    loadMore: () => {
      if (loading() || loadingMore() || !hasNextPage()) return;
      load(nextPageToken());
    },
    // Local edits after the API confirms an update or delete
    update: (fn: (items: T[]) => T[]) => items.update(fn)
  };
}

export type CursorPaginationList<T> = ReturnType<typeof createCursorPaginationList<T>>;
