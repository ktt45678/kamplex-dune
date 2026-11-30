import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { InfiniteScrollDirective } from 'ngx-infinite-scroll';
import { EMPTY, first, map, Observable, of, takeUntil } from 'rxjs';

import { MediaType } from '../../../../core/enums';
import { CursorPaginated, Media } from '../../../../core/models';
import {
  CollectionService, DestroyService, GenresService, MediaService, ProductionsService, SeoService, TagsService
} from '../../../../core/services';
import { MediaListComponent } from '../../../../shared/components/media-list';

type ListPath = 'movie' | 'tv' | 'added' | 'updated' | 'newReleases' | 'mostViewed' | 'topRated' | 'genre' | 'studio' | 'producer'
  | 'tag' | 'collection' | 'year';

@Component({
  standalone: true,
  selector: 'app-list',
  templateUrl: './list.component.html',
  styleUrls: ['./list.component.scss'],
  imports: [TranslocoDirective, InfiniteScrollDirective, MediaListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DestroyService]
})
export class ListComponent implements OnInit {
  private readonly itemsPerPage = 30;

  private readonly route = inject(ActivatedRoute);
  private readonly seoService = inject(SeoService);
  private readonly translocoService = inject(TranslocoService);
  private readonly mediaService = inject(MediaService);
  private readonly genresService = inject(GenresService);
  private readonly productionsService = inject(ProductionsService);
  private readonly tagsService = inject(TagsService);
  private readonly collectionService = inject(CollectionService);
  private readonly destroyService = inject(DestroyService);

  readonly path = signal<ListPath | null>(null);
  readonly subPath = signal('');
  readonly subPathLabel = signal<string | null>(null);
  readonly mediaList = signal<CursorPaginated<Media> | null>(null);
  readonly loading = signal(false);
  readonly loadingMore = signal(false);
  private key = '';

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.destroyService)).subscribe(params => {
      const path: ListPath | undefined = params['path'];
      const subPath: string = params['sub_path'] ?? '';
      if (!path) return;
      const key = `${path}/${subPath}`;
      if (key === this.key && this.mediaList()) return;
      this.key = key;
      this.path.set(path);
      this.subPath.set(subPath);
      this.subPathLabel.set(null);
      this.mediaList.set(null);
      this.loadTitle(path, subPath);
      this.loadMedia(path, subPath);
    });
  }

  onScroll(): void {
    const path = this.path();
    const list = this.mediaList();
    if (!path || !list?.hasNextPage || this.loadingMore()) return;
    this.loadMedia(path, this.subPath(), list.nextPageToken);
  }

  private loadTitle(path: ListPath, subPath: string): void {
    const key = this.key;
    this.findName(path, subPath).subscribe(name => {
      if (key !== this.key) return;
      if (subPath) this.subPathLabel.set(name);
      this.translocoService.selectTranslate<string>('seo.list', { name }).pipe(first()).subscribe(description => {
        this.seoService.set({ title: name, description });
      });
    });
  }

  private findName(path: ListPath, subPath: string): Observable<string> {
    switch (path) {
      case 'genre':
        return this.genresService.findOne(subPath).pipe(map(genre => genre.name));
      case 'studio':
      case 'producer':
        return this.productionsService.findOne(subPath).pipe(map(production => production.name));
      case 'tag':
        return this.tagsService.findOne(subPath).pipe(map(tag => tag.name));
      case 'collection':
        return this.collectionService.findOne(subPath).pipe(map(collection => collection.name));
      case 'year':
        return of(subPath);
      default:
        return this.translocoService.selectTranslate<string>(`media.listPaths.${path}`).pipe(first());
    }
  }

  private loadMedia(path: ListPath, subPath: string, pageToken?: string): void {
    const key = this.key;
    const loading = pageToken ? this.loadingMore : this.loading;
    loading.set(true);
    this.findMedia(path, subPath, pageToken).subscribe(list => {
      if (key !== this.key) return;
      const current = this.mediaList();
      this.mediaList.set(pageToken && current ? { ...list, results: [...current.results, ...list.results] } : list);
    }).add(() => loading.set(false));
  }

  private findMedia(path: ListPath, subPath: string, pageToken?: string): Observable<CursorPaginated<Media>> {
    const limit = this.itemsPerPage;
    const sort = 'desc(_id)';
    switch (path) {
      case 'movie':
        return this.mediaService.findPageCursor({ type: MediaType.MOVIE, sort, limit, pageToken });
      case 'tv':
        return this.mediaService.findPageCursor({ type: MediaType.TV, sort, limit, pageToken });
      case 'added':
        return this.mediaService.findPageCursor({ sort, limit, pageToken });
      case 'updated':
        return this.mediaService.findPageCursor({ sort: 'desc(updatedAt)', limit, pageToken });
      case 'newReleases':
        return this.findOffsetPage('desc(releaseDate.year,releaseDate.month,releaseDate.day)', pageToken);
      case 'mostViewed':
        return this.findOffsetPage('desc(views)', pageToken);
      case 'topRated':
        return this.findOffsetPage('desc(ratingAverage)', pageToken);
      case 'year':
        return this.mediaService.findPageCursor({ year: +subPath, sort, limit, pageToken });
      case 'genre':
        return this.genresService.findAllMedia(subPath, { pageToken, sort, limit });
      case 'studio':
      case 'producer':
        return this.productionsService.findAllMedia(subPath, { type: path, pageToken, sort, limit });
      case 'tag':
        return this.tagsService.findAllMedia(subPath, { pageToken, sort, limit });
      case 'collection':
        return this.collectionService.findAllMedia(subPath, { pageToken, limit });
      default:
        return EMPTY;
    }
  }

  private findOffsetPage(sort: string, pageToken?: string): Observable<CursorPaginated<Media>> {
    const page = pageToken ? Number(pageToken) : 1;
    return this.mediaService.findPage({ sort, page, limit: this.itemsPerPage }).pipe(map(list => ({
      hasNextPage: list.page < list.totalPages,
      nextPageToken: String(list.page + 1),
      prevPageToken: list.page > 1 ? String(list.page - 1) : undefined,
      totalResults: list.totalResults,
      results: list.results
    })));
  }
}
