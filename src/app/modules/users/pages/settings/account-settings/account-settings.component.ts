import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { Tooltip } from 'ashen-ui/tooltip';
import { ToastService } from 'ashen-ui/toast';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { take, takeUntil } from 'rxjs';

import { UserDetails } from '../../../../../core/models';
import { AuthService, DestroyService, UsersService } from '../../../../../core/services';
import { ShortDatePipe } from '../../../../../shared/pipes/date-time-pipe';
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
  private readonly verificationCooldownMs = 120000;

  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private cooldownTimer?: ReturnType<typeof setTimeout>;

  currentUser: UserDetails | null = null;
  readonly sendingVerification = signal(false);
  readonly verificationCooldown = signal(false);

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

  sendVerificationEmail(): void {
    if (this.sendingVerification() || this.verificationCooldown()) return;
    this.sendingVerification.set(true);
    this.authService.sendConfirmEmail().pipe(takeUntil(this.destroyService)).subscribe({
      next: () => {
        this.sendingVerification.set(false);
        this.verificationCooldown.set(true);
        this.cooldownTimer = setTimeout(() => this.verificationCooldown.set(false), this.verificationCooldownMs);
        this.toastService.show({
          severity: 'success',
          summary: this.translocoService.translate('users.accountSettings.verificationSentSummary'),
          detail: this.translocoService.translate('users.accountSettings.verificationSentDetail', {
            email: this.currentUser?.email
          })
        });
      },
      error: () => this.sendingVerification.set(false)
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.cooldownTimer);
  }
}
