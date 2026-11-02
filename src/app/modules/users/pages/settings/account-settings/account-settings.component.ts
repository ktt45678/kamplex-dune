import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Injector, OnDestroy, OnInit, ViewContainerRef } from '@angular/core';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { TranslocoDirective } from '@jsverse/transloco';
import { first, take, takeUntil } from 'rxjs';

import { UserDetails } from '../../../../../core/models';
import { AuthService, DestroyService, UsersService } from '../../../../../core/services';
import { ShortDatePipe } from '../../../../../shared/pipes/date-time-pipe/short-date/short-date.pipe';
import { UpdateBirthdateComponent } from '../../../dialogs/update-birthdate';
import { UpdateEmailComponent } from '../../../dialogs/update-email';
import { UpdatePasswordComponent } from '../../../dialogs/update-password';
import { UpdateUsernameComponent } from '../../../dialogs/update-username';

@Component({
  standalone: true,
  selector: 'app-account-settings',
  templateUrl: './account-settings.component.html',
  styleUrls: ['./account-settings.component.scss'],
  imports: [TranslocoDirective, Button, Tooltip, ShortDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [DialogService, DestroyService]
})
export class AccountSettingsComponent implements OnInit, OnDestroy {
  currentUser: UserDetails | null = null;

  constructor(private ref: ChangeDetectorRef, private dialogService: DialogService,
    private authService: AuthService, private usersService: UsersService, private destroyService: DestroyService) { }

  ngOnInit(): void {
    this.authService.currentUser$.pipe(takeUntil(this.destroyService)).subscribe((user) => {
      this.currentUser = user;
      this.ref.markForCheck();
    });
  }

  showUpdateUsernameDialog(): void {
    const dialogRef = this.dialogService.open(UpdateUsernameComponent, {
      data: { ...this.currentUser },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result || !this.currentUser) return;
      const updatedUser = { ...this.currentUser, username: result as string };
      this.authService.currentUser = updatedUser;
      this.ref.markForCheck();
    });
  }

  showUpdateEmailDialog(): void {
    const dialogRef = this.dialogService.open(UpdateEmailComponent, {
      data: { ...this.currentUser },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result || !this.currentUser) return;
      const updatedUser = { ...this.currentUser, email: result as string };
      this.authService.currentUser = updatedUser;
      this.ref.markForCheck();
    });
  }

  showUpdateBirthdateDialog(): void {
    const dialogRef = this.dialogService.open(UpdateBirthdateComponent, {
      data: { ...this.currentUser },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result || !this.currentUser) return;
      const updatedUser = { ...this.currentUser, birthdate: result as any };
      this.authService.currentUser = updatedUser;
      this.ref.markForCheck();
    });
  }

  showUpdatePasswordDialog(): void {
    const dialogRef = this.dialogService.open(UpdatePasswordComponent, {
      data: { ...this.currentUser },
      width: '500px',
    });
  }

  ngOnDestroy(): void {
  }
}
