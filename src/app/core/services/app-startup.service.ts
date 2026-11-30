import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { SnIntlService } from 'ashen-ui/core';
import { firstValueFrom } from 'rxjs';

import { ashenIntl } from '../intl/ashen-intl';
import { AppPlatformService } from './app-platform.service';
import { AppSettingsService } from './app-settings.service';

@Injectable({ providedIn: 'root' })
export class AppStartupService {
  private readonly document = inject(DOCUMENT);
  private readonly appSettingsService = inject(AppSettingsService);
  private readonly translocoService = inject(TranslocoService);
  private readonly snIntlService = inject(SnIntlService);
  private readonly appPlatformService = inject(AppPlatformService);

  async run(): Promise<void> {
    this.document.documentElement.setAttribute('data-theme', 'kamplex');
    this.appSettingsService.applyLanguage();
    await Promise.all([
      this.applyTranslations(),
      this.appPlatformService.detect()
    ]);
  }

  private async applyTranslations(): Promise<void> {
    await firstValueFrom(this.translocoService.load(this.translocoService.getActiveLang()));
    this.snIntlService.patch(ashenIntl(this.translocoService));
  }
}
