import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { AuthService } from '../../../../core/services';

@Component({
  standalone: true,
  selector: 'app-settings-layout',
  templateUrl: './settings-layout.component.html',
  styleUrls: ['./settings-layout.component.scss'],
  imports: [TranslocoDirective, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SettingsLayoutComponent {
  private readonly accountPaths = ['account', 'profile', 'privacy', 'connections'];

  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });

  constructor() {
    effect(() => {
      if (this.currentUser()) return;
      const child = this.router.url.split(/[?#]/)[0].split('/')[3];
      if (this.accountPaths.includes(child))
        this.router.navigate(['/users/settings'], { replaceUrl: true });
    });
  }
}
