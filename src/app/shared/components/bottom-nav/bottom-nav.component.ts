import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { UserDetails } from '../../../core/models';

@Component({
  standalone: true,
  selector: 'app-bottom-nav',
  templateUrl: './bottom-nav.component.html',
  imports: [RouterLink, RouterLinkActive, TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' }
})
export class BottomNavComponent {
  readonly user = input<UserDetails | null>();
}
