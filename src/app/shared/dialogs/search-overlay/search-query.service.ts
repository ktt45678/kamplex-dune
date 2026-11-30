import { Injectable } from '@angular/core';

export type SearchFilterKey = 'type' | 'tag' | 'genre' | 'producer' | 'studio' | 'year' | 'language';

export interface SearchFilter {
  key: SearchFilterKey;
  value: string;
  label: string;
}

export interface ActiveToken {
  key: SearchFilterKey;
  partial: string;
  // Where the token starts in the input
  start: number;
}

@Injectable()
export class SearchQueryService {
  private readonly activeTokenPattern = /(?:^|\s)(type|tag|genre|producer|studio|year|language):([^:]*)$/i;

  readonly prefixes: { key: SearchFilterKey; icon: string }[] = [
    { key: 'type', icon: 'ms-movie' },
    { key: 'genre', icon: 'ms-category' },
    { key: 'tag', icon: 'ms-sell' },
    { key: 'studio', icon: 'ms-apartment' },
    { key: 'producer', icon: 'ms-badge' },
    { key: 'year', icon: 'ms-calendar-today' },
    { key: 'language', icon: 'ms-translate' }
  ];

  // Only accept one value for these keys
  readonly singleValueKeys: SearchFilterKey[] = ['type', 'year', 'language'];

  findActiveToken(text: string): ActiveToken | null {
    const match = this.activeTokenPattern.exec(text);
    if (!match) return null;
    const key = match[1].toLowerCase() as SearchFilterKey;
    return { key, partial: match[2].trim(), start: match.index + match[0].indexOf(match[1]) };
  }
}
