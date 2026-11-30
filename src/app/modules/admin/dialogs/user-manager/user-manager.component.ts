import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, WritableSignal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { Checkbox } from 'ashen-ui/checkbox';
import { DialogService, SN_DIALOG_DATA, SnDialogRef } from 'ashen-ui/dialog';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { InputText } from 'ashen-ui/input-text';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Tag } from 'ashen-ui/tag';
import { ToastService } from 'ashen-ui/toast';
import { of } from 'rxjs';

import { UpdateUserDto } from '../../../../core/dto/users';
import { Role, UserDetails } from '../../../../core/models';
import { AuthService, RolesService, UsersService } from '../../../../core/services';
import { canEditRole, roleColorHex, translocoEscape } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive';
import { DateAltPipe, DistanceDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe';
import { withoutErrorToast } from '../../../../core/tokens';

export interface UserManagerData {
  user: UserDetails;
  canManageUser: boolean;
  canManageRoles: boolean;
}

@Component({
  standalone: true,
  selector: 'app-user-manager',
  templateUrl: './user-manager.component.html',
  styleUrl: './user-manager.component.scss',
  imports: [TranslocoDirective, ReactiveFormsModule, RouterLink, FormHandlerDirective, FormField, FormFieldError,
    InputText, Checkbox, Button, ProgressSpinner, Tag, ErrorStateComponent, UserAvatarComponent, DateAltPipe,
    DistanceDatePipe, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserManagerComponent {
  private readonly dialogRef = inject(SnDialogRef);
  private readonly dialogService = inject(DialogService);
  private readonly usersService = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUser = inject(AuthService).currentUser;
  private readonly data = inject<UserManagerData>(SN_DIALOG_DATA);
  readonly canManageUser = this.data.canManageUser;
  readonly canManageRoles = this.data.canManageRoles;

  readonly user = signal(this.data.user);
  readonly form = new FormGroup({
    username: new FormControl(this.data.user.username, {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3), Validators.maxLength(32)]
    }),
    nickname: new FormControl(this.data.user.nickname ?? '', {
      nonNullable: true,
      validators: [Validators.maxLength(32)]
    }),
    email: new FormControl(this.data.user.email ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    })
  });
  readonly saving = signal(false);
  readonly banning = signal(false);
  readonly restoring = signal(false);

  readonly roles = rxResource({
    stream: () => this.canManageRoles ? this.rolesService.findAll(withoutErrorToast()) : of([])
  });
  readonly memberOf = signal<ReadonlySet<string>>(new Set(this.data.user.roles?.map(role => role._id)));
  readonly busyRoleIds = signal<ReadonlySet<string>>(new Set());
  readonly roleRows = computed(() => (this.roles.hasValue() ? this.roles.value() : []).map(role => ({
    role,
    color: roleColorHex(role.color),
    canEdit: canEditRole(this.currentUser, role),
    member: this.memberOf().has(role._id),
    busy: this.busyRoleIds().has(role._id)
  })));
  private changed = false;

  constructor() {
    if (!this.canManageUser)
      this.form.disable();
  }

  save(): void {
    const user = this.user();
    if (!this.canManageUser || this.form.invalid || this.saving()) return;
    const value = this.form.getRawValue();
    const username = value.username.trim();
    const nickname = value.nickname.trim();
    const email = value.email.trim();
    const changes: UpdateUserDto = {
      ...(username !== user.username && { username }),
      ...(nickname !== (user.nickname ?? '') && { nickname: nickname || null }),
      ...(email !== (user.email ?? '') && { email })
    };
    if (!Object.keys(changes).length) {
      this.form.markAsPristine();
      return;
    }
    this.saving.set(true);
    this.form.disable({ emitEvent: false });
    this.usersService.update(user._id, changes).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.changed = true;
        this.user.update(current => ({
          ...current, username, nickname: nickname || undefined, email,
          ...(changes.email && { verified: false })
        }));
        this.form.markAsPristine();
        this.toastService.show({
          severity: 'success',
          summary: this.translocoService.translate('admin.users.saved', { name: username })
        });
      }
    }).add(() => {
      this.saving.set(false);
      this.form.enable({ emitEvent: false });
    });
  }

  resetForm(): void {
    const user = this.user();
    this.form.reset({ username: user.username, nickname: user.nickname ?? '', email: user.email ?? '' });
  }

  toggleRole(role: Role, add: boolean): void {
    const userId = this.user()._id;
    this.updateIdList(this.busyRoleIds, role._id, true);
    this.updateIdList(this.memberOf, role._id, add);
    const request = add ? this.rolesService.addUser(role._id, userId) : this.rolesService.removeUser(role._id, userId);
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.changed = true,
      error: () => this.updateIdList(this.memberOf, role._id, !add)
    }).add(() => this.updateIdList(this.busyRoleIds, role._id, false));
  }

  restore(): void {
    const user = this.user();
    this.dialogService.confirm({
      header: this.translocoService.translate('admin.users.restoreHeader'),
      message: this.translocoService.translate('admin.users.restoreMessage', {
        name: translocoEscape(user.username),
        email: translocoEscape(user.email ?? '')
      }),
      icon: 'lock_reset',
      severity: 'warning'
    }).subscribe(accepted => {
      if (!accepted) return;
      this.restoring.set(true);
      this.usersService.update(user._id,
        { restoreAccount: true }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
          this.toastService.show({
            severity: 'success',
            summary: this.translocoService.translate('admin.users.restoredToast', { name: user.username })
          });
        }).add(() => this.restoring.set(false));
    });
  }

  toggleBan(): void {
    const user = this.user();
    const banned = !user.banned;
    const key = banned ? 'ban' : 'unban';
    this.dialogService.confirm({
      header: this.translocoService.translate(`admin.users.${key}Header`),
      message: this.translocoService.translate(`admin.users.${key}Message`, { name: translocoEscape(user.username) }),
      icon: banned ? 'block' : 'check_circle',
      severity: banned ? 'error' : 'primary'
    }).subscribe(accepted => {
      if (!accepted) return;
      this.banning.set(true);
      this.usersService.update(user._id, { banned }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        this.changed = true;
        this.user.update(current => ({ ...current, banned }));
        this.toastService.show({
          severity: 'success',
          summary: this.translocoService.translate(banned ? 'admin.users.bannedToast' : 'admin.users.unbannedToast', {
            name: user.username
          })
        });
      }).add(() => this.banning.set(false));
    });
  }

  close(): void {
    this.dialogRef.close(this.changed);
  }

  private updateIdList(target: WritableSignal<ReadonlySet<string>>, id: string, add: boolean): void {
    target.update(ids => {
      const next = new Set(ids);
      add ? next.add(id) : next.delete(id);
      return next;
    });
  }
}
