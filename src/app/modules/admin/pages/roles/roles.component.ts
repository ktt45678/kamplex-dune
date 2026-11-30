import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { DialogService } from 'ashen-ui/dialog';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Tooltip } from 'ashen-ui/tooltip';
import { take } from 'rxjs';

import { UserPermission } from '../../../../core/enums';
import { Role } from '../../../../core/models';
import { AuthService, RolesService } from '../../../../core/services';
import { canEditRole, highestRolePosition, roleColorHex, translocoEscape } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { RoleEditorComponent, RoleEditorData } from '../../dialogs/role-editor/role-editor.component';
import { RoleMembersComponent, RoleMembersData } from '../../dialogs/role-members/role-members.component';
import { withoutErrorToast } from '../../../../core/tokens';

interface RoleRow {
  role: Role;
  color: string | null;
  permissions: string[];
  canEdit: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
}

@Component({
  standalone: true,
  selector: 'app-roles',
  templateUrl: './roles.component.html',
  imports: [TranslocoDirective, Button, ProgressSpinner, Tooltip, ErrorStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RolesComponent {
  private readonly permissionKeys: [UserPermission, string][] = [
    [UserPermission.ADMINISTRATOR, 'administrator'],
    [UserPermission.MANAGE_MEDIA, 'manageMedia'],
    [UserPermission.MANAGE_USERS, 'manageUsers'],
    [UserPermission.MANAGE_ROLES, 'manageRoles']
  ];

  private readonly rolesService = inject(RolesService);
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUser = toSignal(inject(AuthService).currentUser$);

  readonly roles = rxResource({ stream: () => this.rolesService.findAll(withoutErrorToast()) });
  // Role being moved or deleted
  readonly busyId = signal<string | null>(null);

  readonly rows = computed<RoleRow[]>(() => {
    const roles = this.roles.hasValue() ? [...this.roles.value()].sort((a, b) => a.position - b.position) : [];
    const user = this.currentUser();
    const top = highestRolePosition(user);
    const last = roles.at(-1)?.position ?? 0;
    return roles.map(role => {
      const canEdit = canEditRole(user, role);
      return {
        role,
        color: roleColorHex(role.color),
        permissions: this.permissionKeys.filter(([bit]) => role.permissions & bit).map(([, key]) => key),
        canEdit,
        // Cannot move a role to or above the editor's own highest role
        canMoveUp: canEdit && role.position - 1 > top && role.position > 1,
        canMoveDown: canEdit && role.position < last
      };
    });
  });

  create(): void {
    this.openEditor({});
  }

  edit(role: Role): void {
    this.openEditor({ role });
  }

  members(row: RoleRow): void {
    const data: RoleMembersData = { role: row.role, canEdit: row.canEdit };
    this.dialogService.open(RoleMembersComponent,
      { data, width: '560px' }).afterClosed().pipe(take(1)).subscribe(changed => {
        changed && this.roles.reload();
      });
  }

  move(role: Role, offset: -1 | 1): void {
    this.busyId.set(role._id);
    this.rolesService.update(role._id, { position: role.position + offset }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.roles.reload()).add(() => this.busyId.set(null));
  }

  remove(role: Role): void {
    const t = (key: string, params?: object) => this.translocoService.translate('admin.roles.' + key, params);
    this.dialogService.confirm({
      header: t('deleteHeader'),
      message: t(role.userCount ? 'deleteMessageMembers' : 'deleteMessage', {
        name: translocoEscape(role.name),
        count: role.userCount
      }),
      icon: 'delete',
      severity: 'error'
    }).subscribe(accepted => {
      if (!accepted) return;
      this.busyId.set(role._id);
      this.rolesService.remove(role._id).pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.roles.reload()).add(() => this.busyId.set(null));
    });
  }

  private openEditor(data: RoleEditorData): void {
    this.dialogService.open(RoleEditorComponent, { data, width: '520px' })
      .afterClosed().pipe(take(1)).subscribe(saved => {
        saved && this.roles.reload();
      });
  }
}
