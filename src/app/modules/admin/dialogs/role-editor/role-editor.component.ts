import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { Checkbox } from 'ashen-ui/checkbox';
import { SN_DIALOG_DATA, SnDialogRef } from 'ashen-ui/dialog';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
import { InputText } from 'ashen-ui/input-text';
import { map } from 'rxjs';

import { UserPermission } from '../../../../core/enums';
import { Role } from '../../../../core/models';
import { AuthService, RolesService } from '../../../../core/services';
import { editablePermissionBits, roleColorHex } from '../../../../core/utils';
import { ColorPickerComponent } from '../../../../shared/components/color-picker';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe';

export interface RoleEditorData {
  role?: Role;
}

@Component({
  standalone: true,
  selector: 'app-role-editor',
  templateUrl: './role-editor.component.html',
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, FormField, FormFieldError, InputText,
    Checkbox, Button, ColorPickerComponent, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleEditorComponent {
  readonly permissionList = [
    { value: UserPermission.ADMINISTRATOR, key: 'administrator' },
    { value: UserPermission.MANAGE_MEDIA, key: 'manageMedia' },
    { value: UserPermission.MANAGE_USERS, key: 'manageUsers' },
    { value: UserPermission.MANAGE_ROLES, key: 'manageRoles' }
  ];

  private readonly dialogRef = inject(SnDialogRef);
  private readonly rolesService = inject(RolesService);
  private readonly destroyRef = inject(DestroyRef);
  readonly role = inject<RoleEditorData>(SN_DIALOG_DATA, { optional: true })?.role;
  readonly editableBits = editablePermissionBits(inject(AuthService).currentUser);
  readonly allLocked = !!((this.role?.permissions ?? 0) & ~this.editableBits);
  readonly lockedKeys = new Set(this.permissionList.filter(p => this.allLocked ||
    !(this.editableBits & p.value)).map(p => p.key));

  readonly form = new FormGroup({
    name: new FormControl(this.role?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    color: new FormControl<string | null>(roleColorHex(this.role?.color)),
    permissions: new FormGroup(Object.fromEntries(this.permissionList.map(p => [p.key, new FormControl(
      { value: !!((this.role?.permissions ?? 0) & p.value), disabled: this.lockedKeys.has(p.key) },
      { nonNullable: true })])))
  });
  readonly saving = signal(false);
  private readonly rawValue = toSignal(this.form.valueChanges.pipe(map(() => this.form.getRawValue())), {
    initialValue: this.form.getRawValue()
  });
  readonly administrator = computed(() => this.rawValue().permissions['administrator']);

  submit(): void {
    if (this.form.invalid || this.saving()) return;
    const value = this.form.getRawValue();
    const color = value.color ? parseInt(value.color.slice(1), 16) : 0;
    const permissions = this.permissionList.reduce((bits, p) => value.permissions[p.key] ? bits | p.value : bits, 0);
    const name = value.name.trim();
    const changes = this.role ? {
      ...(name !== this.role.name && { name }),
      ...(color !== (this.role.color ?? 0) && { color }),
      ...(permissions !== this.role.permissions && { permissions })
    } : null;
    if (changes && !Object.keys(changes).length) {
      this.dialogRef.close(false);
      return;
    }
    const request = this.role && changes ? this.rolesService.update(this.role._id, changes) : this.rolesService.create({
      name,
      color,
      permissions
    });
    this.saving.set(true);
    this.form.disable({ emitEvent: false });
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: role => this.dialogRef.close(role),
      error: () => {
        this.saving.set(false);
        this.form.enable({ emitEvent: false });
        this.lockedKeys.forEach(key => this.form.controls.permissions.get(key)?.disable({ emitEvent: false }));
      }
    });
  }

  cancel(): void {
    this.dialogRef.close(false);
  }
}
