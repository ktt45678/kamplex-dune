import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, NgZone, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { DialogService, SnDialogRef } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { fromEvent } from 'rxjs';

import { UserPermission } from '../../../core/enums';
import { AuthService } from '../../../core/services';
import { SearchOverlayComponent } from '../../dialogs/search-overlay';
import { IsGrantedPipe } from '../../pipes/permission-pipe';
import { UserAvatarComponent } from '../user-avatar';
import { MenuItemDirective, MenuDirective, MenuTriggerDirective } from '../../directives/cdk-menu-custom';
import { BottomNavComponent } from '../bottom-nav';

@Component({
  standalone: true,
  selector: 'app-home-header',
  templateUrl: './home-header.component.html',
  styleUrl: './home-header.component.scss',
  imports: [TranslocoDirective, Button, RouterLink, RouterLinkActive, MenuTriggerDirective, MenuDirective,
    MenuItemDirective, UserAvatarComponent, IsGrantedPipe, BottomNavComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HomeHeaderComponent {
  private readonly router = inject(Router);
  private readonly dialogService = inject(DialogService);
  private readonly authService = inject(AuthService);
  private readonly translocoService = inject(TranslocoService);
  private searchDialogRef?: SnDialogRef<unknown, SearchOverlayComponent>;

  readonly navbarSpacing = input(true);
  readonly UserPermission = UserPermission;
  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: this.authService.currentUser });
  readonly scrolled = signal(window.scrollY > 8);

  constructor() {
    const ngZone = inject(NgZone);
    const destroyRef = inject(DestroyRef);
    ngZone.runOutsideAngular(() => {
      fromEvent(window, 'scroll', { passive: true }).pipe(takeUntilDestroyed(destroyRef))
        .subscribe(() => this.scrolled.set(window.scrollY > 8));
      fromEvent<KeyboardEvent>(window, 'keydown').pipe(takeUntilDestroyed(destroyRef)).subscribe(event => {
        if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
          event.preventDefault();
          ngZone.run(() => this.showSearchDialog());
        }
      });
    });
  }

  showSearchDialog(): void {
    if (this.searchDialogRef) return;
    this.searchDialogRef = this.dialogService.open(SearchOverlayComponent, {
      width: '640px',
      closable: false,
      ariaLabel: this.translocoService.translate('homeHeader.search'),
      panelClass: 'self-start mt-16 bg-surface-1',
      bodyClass: 'p-0'
    });
    this.searchDialogRef.afterClosed().subscribe(() => this.searchDialogRef = undefined);
  }

  onSignOut(): void {
    this.authService.signOut().subscribe().add(() => {
      this.router.navigate(['/sign-in']);
    });
  }
}
