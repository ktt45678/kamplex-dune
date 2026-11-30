import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { DialogService } from 'ashen-ui/dialog';
import { ToastService } from 'ashen-ui/toast';
import { Toggle } from 'ashen-ui/toggle';
import { filter, finalize, forkJoin, switchMap, take } from 'rxjs';

import { UserConnectionStatus } from '../../../../../core/enums';
import { UserConnection, UserConnectionProvider, UserConnectionProviderInfo } from '../../../../../core/models';
import { UpdateUserConnectionDto, UserConnectionsService } from '../../../../../core/services';
import { translocoEscape } from '../../../../../core/utils';
import { PROVIDER_NAMES } from './provider-names.constants';
import { DistanceDatePipe } from '../../../../../shared/pipes/date-time-pipe';
import { ErrorStateComponent } from '../../../../../shared/components/error-state';
import { ImageSrcDirective } from '../../../../../shared/directives/image-src';
import { withoutErrorToast } from '../../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-connections-settings',
  templateUrl: './connections-settings.component.html',
  imports: [ErrorStateComponent, TranslocoDirective, Button, Toggle, DistanceDatePipe, ImageSrcDirective],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConnectionsSettingsComponent {
  private readonly document = inject(DOCUMENT);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogService = inject(DialogService);
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private readonly connectionsService = inject(UserConnectionsService);

  readonly names = PROVIDER_NAMES;
  readonly connectionStatus = UserConnectionStatus;
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly busyProvider = signal<UserConnectionProvider | null>(null);
  readonly syncing = signal<string | null>(null);
  private readonly providers = signal<UserConnectionProviderInfo[]>([]);
  private readonly connections = signal<UserConnection[]>([]);

  readonly groups = computed(() => this.providers()
    .map(info => ({ ...info, connections: this.connections().filter(c => c.provider === info.provider) }))
    .filter(group => group.enabled || group.connections.length));

  constructor() {
    const { code, state, error } = this.route.snapshot.queryParams;
    if (code && state) {
      this.finishConnecting(code, state);
    } else {
      error && this.toast('error', 'cancelled');
      error && this.clearCallbackParams();
      this.load();
    }
  }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({ providers: this.connectionsService.findProviders(withoutErrorToast()),
      connections: this.connectionsService.findAll(withoutErrorToast()) }).pipe(
      finalize(() => this.loading.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: ({ providers, connections }) => {
        this.providers.set(providers);
        this.connections.set(connections);
      },
      error: () => this.failed.set(true)
    });
  }

  connect(provider: UserConnectionProvider): void {
    this.busyProvider.set(provider);
    this.connectionsService.authorize(provider).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ url }) => this.document.location.assign(url),
      error: () => this.busyProvider.set(null)
    });
  }

  update(connection: UserConnection, changes: UpdateUserConnectionDto): void {
    const { showOnProfile = connection.showOnProfile, ...syncChanges } = changes;
    this.replace({ ...connection, showOnProfile, sync: connection.sync && { ...connection.sync, ...syncChanges } });
    this.connectionsService.update(connection._id, changes).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: updated => this.replace(updated),
      error: () => this.replace(connection)
    });
  }

  sync(connection: UserConnection): void {
    this.syncing.set(connection._id);
    this.connectionsService.sync(connection._id).pipe(
      finalize(() => this.syncing.set(null)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.toast('success', 'syncStarted'));
  }

  confirmDisconnect(connection: UserConnection): void {
    this.dialogService.confirm({
      header: this.translocoService.translate('users.connections.disconnectHeader'),
      message: this.translocoService.translate('users.connections.disconnectMessage', {
        name: translocoEscape(connection.username),
        provider: PROVIDER_NAMES[connection.provider]
      }),
      icon: 'link_off',
      severity: 'error'
    }).pipe(take(1), filter(Boolean), switchMap(() => this.connectionsService.remove(connection._id)))
      .subscribe(() => this.connections.update(list => list.filter(c => c._id !== connection._id)));
  }

  private finishConnecting(code: string, state: string): void {
    this.connectionsService.connect(code, state).pipe(
      finalize(() => {
        this.clearCallbackParams();
        this.load();
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(connection => this.toast('success', 'connected', { provider: PROVIDER_NAMES[connection.provider] }));
  }

  private clearCallbackParams(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  private replace(updated: UserConnection): void {
    this.connections.update(list => list.map(c => c._id === updated._id ? updated : c));
  }

  private toast(severity: 'success' | 'error', key: string, params?: Record<string, string>): void {
    this.toastService.show({ severity, summary: this.translocoService.translate(`users.connections.${key}`, params) });
  }
}
