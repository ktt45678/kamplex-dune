import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { StorageKey } from '../enums';

export interface AppSettings {
  language?: string;
  saveRecentSearches?: boolean;
}

@Injectable({ providedIn: 'root' })
export class AppSettingsService {
  private readonly document = inject(DOCUMENT);
  private readonly translocoService = inject(TranslocoService);
  private readonly settings = signal<AppSettings>(this.read());

  private readonly appLanguages = ['en', 'vi'];

  readonly languages = this.appLanguages;
  readonly language = signal(this.translocoService.getDefaultLang());
  readonly saveRecentSearches = signal(this.settings().saveRecentSearches ?? true);

  applyLanguage(): void {
    const saved = this.settings().language;
    const language = saved && this.appLanguages.includes(saved) ? saved : this.translocoService.getDefaultLang();
    this.translocoService.setActiveLang(language);
    this.language.set(language);
    this.document.documentElement.lang = language;
  }

  setLanguage(language: string): void {
    if (language === this.language() || !this.appLanguages.includes(language))
      return;
    this.update({ language });
    this.document.location.reload();
  }

  setSaveRecentSearches(value: boolean): void {
    this.saveRecentSearches.set(value);
    this.update({ saveRecentSearches: value });
  }

  private update(changes: Partial<AppSettings>): void {
    const settings = { ...this.settings(), ...changes };
    this.settings.set(settings);
    try {
      localStorage.setItem(StorageKey.LOCAL_APP_SETTINGS, JSON.stringify(settings));
    } catch { }
  }

  private read(): AppSettings {
    try {
      const value = JSON.parse(localStorage.getItem(StorageKey.LOCAL_APP_SETTINGS) || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch {
      return {};
    }
  }
}
