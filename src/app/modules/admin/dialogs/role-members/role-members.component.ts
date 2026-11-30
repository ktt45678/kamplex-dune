import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { SN_DIALOG_DATA, SnDialogRef } from 'ashen-ui/dialog';
import { InputText } from 'ashen-ui/input-text';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Tooltip } from 'ashen-ui/tooltip';
import { debounceTime, Subject } from 'rxjs';

import { Role, User } from '../../../../core/models';
import { RolesService } from '../../../../core/services';
import { roleColorHex } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { UserPickerComponent } from '../../components/user-picker/user-picker.component';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar';
import { withoutErrorToast } from '../../../../core/tokens';

export interface RoleMembersData {
  role: Role;
  canEdit: boolean;
}

@Component({
  standalone: true,
  selector: 'app-role-members',
  templateUrl: './role-members.component.html',
  imports: [UserAvatarComponent, TranslocoDirective, RouterLink, Button, InputText, ProgressSpinner, Tooltip,
    ErrorStateComponent, UserPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoleMembersComponent implements OnInit {
  private readonly pageSize = 20;

  private readonly dialogRef = inject(SnDialogRef);
  private readonly rolesService = inject(RolesService);
  private readonly destroyRef = inject(DestroyRef);
  readonly data = inject<RoleMembersData>(SN_DIALOG_DATA);
  readonly color = roleColorHex(this.data.role.color);

  readonly members = signal<User[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly busyIds = signal<ReadonlySet<string>>(new Set());
  readonly memberRows = computed(() => this.members().map(user => ({ ...user, busy: this.busyIds().has(user._id) })));
  readonly memberIds = computed(() => this.members().map(user => user._id));
  readonly hasMore = computed(() => this.members().length < this.total());
  private page = 0;
  private search = '';
  private changed = false;
  private readonly searchInput = new Subject<string>();

  ngOnInit(): void {
    this.searchInput.pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef)).subscribe(search => {
      this.search = search.trim();
      this.load(true);
    });
    this.load(true);
  }

  onSearch(value: string): void {
    this.searchInput.next(value);
  }

  load(reset = false): void {
    if (reset) this.page = 0;
    this.loading.set(true);
    this.failed.set(false);
    this.rolesService.findUsers(this.data.role._id,
      { page: this.page + 1, limit: this.pageSize, search: this.search || undefined, sort: 'asc(username)' },
      withoutErrorToast())
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: result => {
          this.page++;
          this.members.update(list => reset ? result.results : [...list, ...result.results]);
          this.total.set(result.totalResults);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        }
      });
  }

  add(user: User): void {
    if (this.memberIds().includes(user._id)) return;
    this.setBusy(user._id, true);
    this.rolesService.addUser(this.data.role._id, user._id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.changed = true;
        this.members.update(list => [user, ...list]);
        this.total.update(total => total + 1);
        this.setBusy(user._id, false);
      },
      error: () => this.setBusy(user._id, false)
    });
  }

  remove(user: User): void {
    this.setBusy(user._id, true);
    this.rolesService.removeUser(this.data.role._id, user._id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.changed = true;
        this.members.update(list => list.filter(member => member._id !== user._id));
        this.total.update(total => total - 1);
        this.setBusy(user._id, false);
      },
      error: () => this.setBusy(user._id, false)
    });
  }

  close(): void {
    this.dialogRef.close(this.changed);
  }

  private setBusy(id: string, busy: boolean): void {
    this.busyIds.update(ids => {
      const next = new Set(ids);
      busy ? next.add(id) : next.delete(id);
      return next;
    });
  }
}
