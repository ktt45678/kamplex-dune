import { afterNextRender, ChangeDetectionStrategy, Component, computed, contentChild, DestroyRef, ElementRef, inject, input, signal, TemplateRef, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { Params, RouterLink } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { TranslocoDirective } from '@jsverse/transloco';
import { Observable, Subscription, map } from 'rxjs';

@Component({
  standalone: true,
  selector: 'app-expandable-grid',
  imports: [NgTemplateOutlet, RouterLink, TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './expandable-grid.component.html',
  styleUrl: './expandable-grid.component.scss',
  host: { class: 'block scroll-mt-title' }
})
export class ExpandableGridComponent<T> {
  private readonly phoneQuery = '(max-width: 639px)';

  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly isPhone = toSignal(inject(BreakpointObserver).observe(this.phoneQuery).pipe(map(state => state.matches)),
    { initialValue: false });

  readonly gridClass = input.required<string>();
  // First page, or no data
  readonly items = input.required<T[] | null>();
  readonly pageSize = input(0);
  readonly loadPage = input<(page: number, limit: number) => Observable<T[]>>();
  readonly rows = input(1);
  readonly step = input(2);
  readonly phoneRows = input<number>();
  readonly phoneStep = input<number>();
  readonly count = input<number>();
  readonly countStep = input<number>();
  readonly maxLoads = input(3);
  readonly allLink = input<string | unknown[]>();
  readonly allParams = input<Params>();
  readonly allLabel = input<string>();

  readonly itemTemplate = contentChild.required<TemplateRef<{ $implicit: T }>>('item');
  readonly skeletonTemplate = contentChild.required<TemplateRef<unknown>>('skeleton');
  private readonly gridRef = viewChild.required<ElementRef<HTMLElement>>('grid');

  readonly columns = signal(0);
  readonly loads = signal(0);
  readonly loading = signal(false);
  private readonly extraItems = signal<T[]>([]);
  private readonly nextPage = signal(2);
  private readonly exhausted = signal(false);
  private pageSubscription?: Subscription;

  private readonly allItems = computed(() => [...(this.items() || []), ...this.extraItems()]);
  private readonly hasMorePages = computed(() => {
    const firstPage = this.items();
    return !!this.loadPage() && !!firstPage && firstPage.length >= this.pageSize() && !this.exhausted();
  });
  private readonly visibleRows = computed(() => {
    const phone = this.isPhone();
    const rows = (phone ? this.phoneRows() : undefined) ?? this.rows();
    const step = (phone ? this.phoneStep() : undefined) ?? this.step();
    return rows + this.loads() * step;
  });
  private readonly visibleCount = computed(() => {
    const count = this.count();
    return count ? count + this.loads() * (this.countStep() ?? count) : this.columns() * this.visibleRows();
  });

  readonly visibleItems = computed(() => this.allItems().slice(0, this.visibleCount()));
  readonly skeletons = computed(() => {
    const count = this.items() ? (this.loading() ? this.visibleCount() - this.allItems().length : 0) : this.count() ??
      this.columns() * this.rows();
    return Array.from({ length: Math.max(0, count) }, (_, i) => i);
  });
  readonly canShowMore = computed(() => this.loads() < this.maxLoads()
    && (this.allItems().length > this.visibleCount() || this.hasMorePages()));
  readonly canShowLess = computed(() => this.loads() > 0);
  readonly showAllLink = computed(() => !!this.allLink() && (this.loads() > 0 || this.hasMorePages()
    || this.allItems().length > this.visibleCount()));

  constructor() {
    afterNextRender(() => {
      const grid = this.gridRef().nativeElement;
      const measure = () => this.columns.set(getComputedStyle(grid).gridTemplateColumns.split(' ').length);
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(grid);
      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        this.pageSubscription?.unsubscribe();
      });
    });
  }

  showMore(): void {
    this.loads.update(loads => loads + 1);
    this.fillVisibleRows();
  }

  showLess(): void {
    this.loads.set(0);
    const host = this.host.nativeElement;
    if (host.getBoundingClientRect().top < 0)
      host.scrollIntoView({ block: 'start' });
  }

  private fillVisibleRows(): void {
    const loadPage = this.loadPage();
    if (!loadPage || this.loading() || !this.hasMorePages() || this.allItems().length >= this.visibleCount())
      return;
    this.loading.set(true);
    const pageSize = this.pageSize();
    this.pageSubscription = loadPage(this.nextPage(), pageSize).subscribe({
      next: results => {
        this.extraItems.update(items => [...items, ...results]);
        this.nextPage.update(page => page + 1);
        results.length < pageSize && this.exhausted.set(true);
        this.loading.set(false);
        this.fillVisibleRows();
      },
      error: () => {
        this.exhausted.set(true);
        this.loading.set(false);
      }
    });
  }
}
