import { inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { ToastService } from 'ashen-ui/toast';

@Injectable({ providedIn: 'root' })
export class SettingsFeedbackService {
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);

  saved(): void {
    this.toastService.show({ severity: 'success', summary: this.translocoService.translate('users.settings.saved') });
  }
}
