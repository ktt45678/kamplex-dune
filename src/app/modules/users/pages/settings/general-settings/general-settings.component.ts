import { ChangeDetectionStrategy, Component, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Button } from 'ashen-ui/button';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { Toggle } from 'ashen-ui/toggle';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { first, map } from 'rxjs';

import { AppSettingsService, AuthService, RecentSearchesService, UsersService } from '../../../../../core/services';
import { SettingsFeedbackService } from '../../../services/settings-feedback.service';

@Component({
  standalone: true,
  selector: 'app-general-settings',
  templateUrl: './general-settings.component.html',
  styleUrls: ['./general-settings.component.scss'],
  imports: [TranslocoDirective, RouterLink, Button, Select, ListOption, Toggle],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GeneralSettingsComponent {
  readonly appSettings = inject(AppSettingsService);
  readonly recentSearches = inject(RecentSearchesService);
  private readonly authService = inject(AuthService);
  private readonly usersService = inject(UsersService);
  private readonly settingsFeedback = inject(SettingsFeedbackService);
  private readonly translocoService = inject(TranslocoService);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });

  readonly languages = toSignal(this.translocoService.selectTranslation('languages').pipe(
    first(),
    map(t => this.appSettings.languages.map(code => ({ code, label: t[code] || code })))
  ), { initialValue: [] });

  readonly hideContinueWatching = linkedSignal(() => !!this.currentUser()?.settings?.home?.hideContinueWatching);

  onHideContinueWatchingChange(value: boolean): void {
    const user = this.authService.currentUser;
    if (!user) return;
    this.hideContinueWatching.set(value);
    this.usersService.updateSettings(user._id, { home: { hideContinueWatching: value } }).subscribe({
      next: settings => {
        this.authService.currentUser = { ...this.authService.currentUser!, settings: { ...settings } };
        this.settingsFeedback.saved();
      },
      error: () => this.hideContinueWatching.set(!value)
    });
  }

  onLanguageChange(value: unknown): void {
    if (typeof value === 'string') this.appSettings.setLanguage(value);
  }

  onSaveRecentSearchesChange(value: boolean): void {
    this.appSettings.setSaveRecentSearches(value);
    if (!value)
      this.recentSearches.clear();
  }
}
