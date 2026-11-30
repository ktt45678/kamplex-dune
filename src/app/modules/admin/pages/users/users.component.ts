import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { DialogService } from 'ashen-ui/dialog';
import { InputText } from 'ashen-ui/input-text';
import { ListOption } from 'ashen-ui/listbox';
import { Paginator, PaginatorReport } from 'ashen-ui/paginator';
import { Select } from 'ashen-ui/select';
import { Table as SnTable, TableCellDef, TableColumn, TableLoadEvent } from 'ashen-ui/table';
import { Tag } from 'ashen-ui/tag';
import { Tooltip } from 'ashen-ui/tooltip';
import { debounceTime, of, Subject, take } from 'rxjs';

import { UserPermission } from '../../../../core/enums';
import { Paginated, UserDetails } from '../../../../core/models';
import { AuthService, RolesService, UsersService } from '../../../../core/services';
import { hasGrantedPermission, highestRolePosition } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { DateAltPipe, DistanceDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { HexColorPipe } from '../../../../shared/pipes/number-pipe';
import { UserManagerComponent, UserManagerData } from '../../dialogs/user-manager/user-manager.component';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar';
import { withoutErrorToast } from '../../../../core/tokens';

type StatusFilter = 'all' | 'active' | 'banned';

@Component({
  standalone: true,
  selector: 'app-users',
  templateUrl: './users.component.html',
  imports: [UserAvatarComponent, TranslocoDirective, RouterLink, Button, InputText, Select, ListOption, SnTable,
    TableColumn, TableCellDef, Paginator, PaginatorReport, Tag, Tooltip, ErrorStateComponent, DateAltPipe,
    DistanceDatePipe, HexColorPipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UsersComponent implements OnInit {
  readonly statusOptions: StatusFilter[] = ['all', 'active', 'banned'];

  private readonly usersService = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly dialogService = inject(DialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUser = toSignal(inject(AuthService).currentUser$);
  // Roles can only be listed and assigned with Manage roles
  readonly canManageRoles = computed(() => hasGrantedPermission(this.currentUser(), UserPermission.MANAGE_ROLES));
  readonly roleList = rxResource({
    params: () => this.canManageRoles() || undefined,
    stream: ({ params }) => params ? this.rolesService.findAll() : of([])
  });

  readonly page = signal<Paginated<UserDetails> | undefined>(undefined);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly status = signal<StatusFilter>('all');
  readonly role = signal<string>('');
  rowsPerPage = 25;
  readonly rowKey = (user: UserDetails) => user._id;
  private readonly table = viewChild<SnTable<UserDetails>>('tableRef');
  private search = '';
  private lastLoadEvent?: TableLoadEvent;
  private readonly searchInput = new Subject<string>();

  ngOnInit(): void {
    this.searchInput.pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef)).subscribe(search => {
      this.search = search.trim();
      this.reset();
    });
    this.load();
  }

  onSearch(value: string): void {
    this.searchInput.next(value);
  }

  setStatus(status: StatusFilter): void {
    this.status.set(status);
    this.reset();
  }

  setRole(role: string): void {
    this.role.set(role ?? '');
    this.reset();
  }

  load(event?: TableLoadEvent): void {
    if (event) this.lastLoadEvent = event;
    const e = this.lastLoadEvent;
    const status = this.status();
    this.loading.set(true);
    this.usersService.findPage({
      page: e ? e.page + 1 : 1,
      limit: e?.rows ?? this.rowsPerPage,
      sort: e?.sortField ? `${e.sortOrder || 'asc'}(${e.sortField})` : 'desc(createdAt)',
      search: this.search || undefined,
      banned: status === 'all' ? undefined : status === 'banned',
      role: this.role() || undefined
    }, withoutErrorToast()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => {
        this.page.set(page);
        this.failed.set(false);
      },
      error: () => this.failed.set(true)
    }).add(() => this.loading.set(false));
  }

  canManageUser(user: UserDetails): boolean {
    const me = this.currentUser();
    // Not self and owner
    if (!me || user._id === me._id || user.owner) return false;
    if (!user.roles?.length) return true;
    // Roles must be below yours
    return highestRolePosition(me) < Math.min(...user.roles.map(role => role.position));
  }

  manage(user: UserDetails): void {
    const data: UserManagerData = { user, canManageUser: this.canManageUser(user),
      canManageRoles: this.canManageRoles() };
    this.dialogService.open(UserManagerComponent, { data, width: '760px' })
      .afterClosed().pipe(take(1)).subscribe(changed => {
        changed && this.load();
      });
  }

  private reset(): void {
    if (this.lastLoadEvent) this.lastLoadEvent = { ...this.lastLoadEvent, first: 0, page: 0 };
    this.table()?.page.set(0);
    this.load();
  }
}
