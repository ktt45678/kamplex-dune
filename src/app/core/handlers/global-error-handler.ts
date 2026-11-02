import { ErrorHandler, Injectable, NgZone } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { ToastService } from 'ashen-ui/toast';

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {

  constructor(private toastService: ToastService, private zone: NgZone, private translocoService: TranslocoService) { }

  handleError(error: Error) {
    console.error(error);
    if (error.message.startsWith('appError:')) {
      const summary = this.translocoService.translate('errorMessagesHeader');
      const detail = this.translocoService.translate('errorMessages.' + error.message.substring(9));
      this.zone.run(() => this.toastService.show({
        severity: 'error', summary, detail, life: 10000
      }));
    }
  }
}
