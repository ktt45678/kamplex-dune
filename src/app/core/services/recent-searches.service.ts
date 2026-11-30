import { computed, inject, Injectable, signal } from '@angular/core';

import { StorageKey } from '../enums';
import { AppSettingsService } from './app-settings.service';

@Injectable({ providedIn: 'root' })
export class RecentSearchesService {
  private readonly maxItems = 8;
  private readonly appSettingsService = inject(AppSettingsService);
  private readonly items = signal<string[]>(this.read());

  readonly list = computed(() => this.appSettingsService.saveRecentSearches() ? this.items() : []);

  add(query: string): void {
    const value = query.trim();
    if (!value || !this.appSettingsService.saveRecentSearches()) return;
    const lowerValue = value.toLowerCase();
    this.write([value, ...this.items().filter(q => q.toLowerCase() !== lowerValue)].slice(0, this.maxItems));
  }

  remove(query: string): void {
    this.write(this.items().filter(q => q !== query));
  }

  clear(): void {
    this.write([]);
  }

  private write(list: string[]): void {
    this.items.set(list);
    try {
      localStorage.setItem(StorageKey.RECENT_SEARCHES, JSON.stringify(list));
    } catch { }
  }

  private read(): string[] {
    try {
      const value = JSON.parse(localStorage.getItem(StorageKey.RECENT_SEARCHES) || '[]');
      return Array.isArray(value) ? value.filter(q => typeof q === 'string').slice(0, this.maxItems) : [];
    } catch {
      return [];
    }
  }
}
