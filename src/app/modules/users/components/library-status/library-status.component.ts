import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { ErrorStateComponent } from '../../../../shared/components/error-state';

@Component({
  standalone: true,
  selector: 'app-library-status',
  templateUrl: './library-status.component.html',
  styleUrls: ['./library-status.component.scss'],
  imports: [ErrorStateComponent, TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block py-16 text-center' }
})
export class LibraryStatusComponent {
  readonly error = input(false);
  readonly icon = input<string>();
  readonly heading = input<string>();
  readonly hint = input<string>();
  readonly retry = output<void>();

  onRetry(): void {
    this.retry.emit();
  }
}
