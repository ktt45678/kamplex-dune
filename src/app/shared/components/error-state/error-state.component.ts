import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';

@Component({
  standalone: true,
  selector: 'app-error-state',
  imports: [TranslocoDirective, RouterLink, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './error-state.component.html',
  styleUrl: './error-state.component.scss',
  host: {
    class: 'flex flex-col items-center px-gutter py-16 text-center'
  },
})
export class ErrorStateComponent {
  readonly variant = input<'error' | 'not-found'>('error');
  readonly retry = output<void>();

  onRetry(): void {
    this.retry.emit();
  }
}
