import { booleanAttribute, ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, model, signal } from '@angular/core';
import { AutoComplete, AutoCompleteSummaryTemplate } from 'ashen-ui/autocomplete';
import { Chip } from 'ashen-ui/chip';
import { Observable, Subscription } from 'rxjs';

import { Paginated } from '../../../../core/models';

export interface RemoteFilterItem {
  _id: string;
  name: string;
}

export interface RemoteFilterQuery {
  search?: string;
  page: number;
  limit: number;
}

export interface RemoteFilterLabels {
  heading: string;
  placeholder: string;
  ariaLabel: string;
  empty: string;
  summary: (count: number) => string;
  removeAriaLabel: (name: string) => string;
}

export type RemoteFilterSource = (query: RemoteFilterQuery) => Observable<Paginated<RemoteFilterItem>>;

@Component({
  standalone: true,
  selector: 'app-remote-filter',
  templateUrl: './remote-filter.component.html',
  imports: [AutoComplete, AutoCompleteSummaryTemplate, Chip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' }
})
export class RemoteFilterComponent {
  private static nextId = 0;

  private readonly pageSize = 20;

  readonly labels = input.required<RemoteFilterLabels>();
  readonly source = input.required<RemoteFilterSource>();
  readonly compact = input(false, { transform: booleanAttribute });
  readonly values = model<RemoteFilterItem[]>([]);

  readonly summary = computed(() => this.labels().summary(this.values().length));
  readonly chips = computed(() => this.values().map(item => ({ item, removeLabel: this.labels().removeAriaLabel(item.name) })));
  readonly suggestions = signal<RemoteFilterItem[]>([]);
  readonly hasMore = signal(false);
  readonly headingId = `remote-filter-${RemoteFilterComponent.nextId++}`;
  readonly compareById = (a: RemoteFilterItem, b: RemoteFilterItem) => a._id === b._id;
  private query = { search: '', page: 1 };
  private request?: Subscription;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  setValues(values: readonly RemoteFilterItem[]): void {
    this.values.set([...values]);
  }

  remove(id: string): void {
    this.values.update(values => values.filter(v => v._id !== id));
  }

  search(search: string): void {
    this.query = { search: search.trim(), page: 1 };
    this.hasMore.set(false);
    this.fetch(false);
  }

  loadMore(): void {
    if (!this.hasMore() || (this.request && !this.request.closed)) return;
    this.query = { ...this.query, page: this.query.page + 1 };
    this.fetch(true);
  }

  private fetch(append: boolean): void {
    const { search, page } = this.query;
    this.request?.unsubscribe();
    this.request = this.source()({ search: search || undefined, page, limit: this.pageSize }).subscribe(result => {
      this.suggestions.update(items => append ? [...items, ...result.results] : result.results);
      this.hasMore.set(result.page < result.totalPages);
    });
  }
}
