import { Injectable } from '@angular/core';

import { thumbHashToDataURL } from '../utils';

@Injectable({ providedIn: 'root' })
export class ImageCacheService {
  private readonly loadedLimit = 1000;
  private readonly placeholderLimit = 500;
  private readonly loaded = new Set<string>();
  private readonly placeholders = new Map<string, string>();

  isLoaded(key: string): boolean {
    return this.loaded.has(key);
  }

  markLoaded(key: string): void {
    if (this.loaded.has(key)) return;
    // The first entry is the oldest
    if (this.loaded.size >= this.loadedLimit)
      this.loaded.delete(this.loaded.values().next().value!);
    this.loaded.add(key);
  }

  getPlaceholderUrl(hash: string): string {
    let url = this.placeholders.get(hash);
    if (url) return url;
    url = thumbHashToDataURL(Uint8Array.from(atob(hash), char => char.charCodeAt(0)));
    if (this.placeholders.size >= this.placeholderLimit) this.placeholders.delete(this.placeholders.keys().next().value!);
    this.placeholders.set(hash, url);
    return url;
  }
}
