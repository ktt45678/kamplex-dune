import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ErrorStateComponent } from '../../../../shared/components/error-state';

@Component({
  standalone: true,
  selector: 'app-not-found',
  imports: [ErrorStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'grid min-h-screen place-items-center pt-header' },
  templateUrl: './not-found.component.html',
  styleUrl: './not-found.component.scss'
})
export class NotFoundComponent { }
