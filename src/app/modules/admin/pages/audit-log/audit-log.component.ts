import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';
import { Avatar } from 'ashen-ui/avatar';
import { Button } from 'ashen-ui/button';
import { ListOption } from 'ashen-ui/listbox';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Select } from 'ashen-ui/select';
import { Tooltip } from 'ashen-ui/tooltip';

import { AuditLogType } from '../../../../core/enums';
import { AuditLog, AuditLogTargetRef, AuditLogValue, User } from '../../../../core/models';
import { AuditLogService } from '../../../../core/services';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { DateAltPipe, DistanceDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { UserPickerComponent } from '../../components/user-picker/user-picker.component';
import { UserAvatarComponent } from '../../../../shared/components/user-avatar';
import { withoutErrorToast } from '../../../../core/tokens';

interface LogEntry {
  log: AuditLog;
  open: boolean;
  action: string;
  link: string[] | null;
  changes: { key: string; oldValue: string | null; newValue: string | null }[];
}

interface LogDay {
  day: string;
  entries: LogEntry[];
}

@Component({
  standalone: true,
  selector: 'app-audit-log',
  templateUrl: './audit-log.component.html',
  imports: [Tooltip, UserAvatarComponent, TranslocoDirective, RouterLink, Avatar, Button, Select, ListOption,
    ProgressSpinner, ErrorStateComponent, UserPickerComponent, DateAltPipe, DistanceDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuditLogComponent implements OnInit {
  private readonly pageSize = 30;
  private readonly valueLimit = 160;
  readonly categories: AuditLogTargetRef[] = ['Media', 'TVEpisode', 'MediaStorage', 'Genre', 'Production',
    'MediaCollection', 'MediaTag', 'ChapterType', 'User', 'Role', 'Setting', 'ExternalStorage'];

  private readonly auditLogService = inject(AuditLogService);
  private readonly destroyRef = inject(DestroyRef);

  readonly logs = signal<AuditLog[]>([]);
  readonly nextPageToken = signal<string | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  readonly category = signal<AuditLogTargetRef | ''>('');
  readonly actor = signal<Pick<User, '_id' | 'username' | 'nickname' | 'thumbnailAvatarUrl'> | null>(null);
  readonly expanded = signal<ReadonlySet<string>>(new Set());

  readonly days = computed<LogDay[]>(() => {
    const days: LogDay[] = [];
    const expanded = this.expanded();
    for (const log of this.logs()) {
      const day = log.createdAt.slice(0, 10);
      const entry = this.toEntry(log, expanded.has(log._id));
      const last = days.at(-1);
      last?.day === day ? last.entries.push(entry) : days.push({ day, entries: [entry] });
    }
    return days;
  });

  ngOnInit(): void {
    this.load(true);
  }

  setCategory(category: AuditLogTargetRef | ''): void {
    this.category.set(category ?? '');
    this.load(true);
  }

  setActor(user: Pick<User, '_id' | 'username' | 'nickname' | 'thumbnailAvatarUrl'> | null): void {
    this.actor.set(user);
    this.load(true);
  }

  load(reset = false): void {
    this.loading.set(true);
    this.failed.set(false);
    this.auditLogService.findPage({
      limit: this.pageSize,
      pageToken: reset ? undefined : this.nextPageToken() ?? undefined,
      targetRef: this.category() || undefined,
      user: this.actor()?._id
    }, withoutErrorToast()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: page => {
        this.logs.update(list => reset ? page.results : [...list, ...page.results]);
        this.nextPageToken.set(page.nextPageToken);
      },
      error: () => this.failed.set(true)
    }).add(() => this.loading.set(false));
  }

  toggle(id: string): void {
    this.expanded.update(ids => {
      const next = new Set(ids);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  private toEntry(log: AuditLog, open: boolean): LogEntry {
    return {
      log,
      open,
      action: AuditLogType[log.type] ?? 'UNKNOWN',
      link: this.targetLink(log),
      changes: (log.changes ?? []).map(change => ({
        key: change.key,
        oldValue: this.formatValue(change.oldValue),
        newValue: this.formatValue(change.newValue)
      }))
    };
  }

  private targetLink(log: AuditLog): string[] | null {
    if (!log.targetName) return null;
    switch (log.targetRef) {
      case 'Media':
        return ['/details', log.target];
      case 'TVEpisode':
      case 'MediaStorage':
        return log.targetMedia ? ['/details', log.targetMedia] : null;
      case 'User':
        return ['/users', log.target];
      default:
        return null;
    }
  }

  private formatValue(value: AuditLogValue | undefined): string | null {
    if (value === undefined || value === null || value === '')
      return null;
    const text = typeof value === 'object' ? JSON.stringify(value) : String(value);
    return text.length > this.valueLimit ? text.slice(0, this.valueLimit) + '…' : text;
  }
}
