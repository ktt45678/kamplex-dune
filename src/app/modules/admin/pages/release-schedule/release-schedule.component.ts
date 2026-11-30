import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, linkedSignal, OnInit, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { Button } from 'ashen-ui/button';
import { ProgressSpinner } from 'ashen-ui/progress-spinner';
import { Tag } from 'ashen-ui/tag';
import { ToastService } from 'ashen-ui/toast';
import { Tooltip } from 'ashen-ui/tooltip';
import { interval, map } from 'rxjs';

import { SocketMessage, SocketRoom } from '../../../../core/enums';
import { ScheduleSyncEvent, ScheduleSyncJob, ScheduleSyncRun, ScheduleSyncSource } from '../../../../core/models';
import { ScheduleService } from '../../../../core/services';
import { secondsToTimeString } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { DistanceDatePipe } from '../../../../shared/pipes/date-time-pipe';
import { WsService } from '../../../../shared/modules/ws';
import { withoutErrorToast } from '../../../../core/tokens';

type StepState = 'done' | 'failed' | 'current' | 'pending';

@Component({
  standalone: true,
  selector: 'app-release-schedule',
  templateUrl: './release-schedule.component.html',
  imports: [Tooltip, TranslocoDirective, Button, ProgressSpinner, Tag, ErrorStateComponent, DistanceDatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReleaseScheduleComponent implements OnInit {
  // Stale source timeout
  private readonly staleMs = 2 * 86_400_000;
  private readonly jobSteps: Record<ScheduleSyncJob, string[]> = {
    'sync-all': ['anilist episodes', 'tvmaze', 'tmdb movies', 'anilist upcoming', 'tmdb upcoming', 'tmdb ids',
      'anime matches', 'library', 'remove unseen', 'anilist seasons', 'remove orphans', 'scores', 'link library'],
    'sync-anilist': ['anilist episodes', 'remove unseen', 'scores'],
    'sync-media': ['library', 'link library']
  };
  private readonly stepKeys: Record<string, string> = {
    'anilist episodes': 'anilistEpisodes',
    'tvmaze': 'tvmaze',
    'tmdb movies': 'tmdbMovies',
    'anilist upcoming': 'anilistUpcoming',
    'tmdb upcoming': 'tmdbUpcoming',
    'tmdb ids': 'tmdbIds',
    'anime matches': 'animeMatches',
    'library': 'library',
    'remove unseen': 'removeUnseen',
    'anilist seasons': 'anilistSeasons',
    'remove orphans': 'removeOrphans',
    'scores': 'scores',
    'link library': 'linkLibrary'
  };
  readonly sources: ScheduleSyncSource[] = ['anilist', 'tvmaze', 'tmdb', 'local'];
  readonly statusSeverity = { running: 'info', done: 'success', partial: 'warning', failed: 'error' } as const;

  private readonly scheduleService = inject(ScheduleService);
  private readonly wsService = inject(WsService);
  private readonly toastService = inject(ToastService);
  private readonly translocoService = inject(TranslocoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly lang = toSignal(this.translocoService.langChanges$, {
    initialValue: this.translocoService.getActiveLang()
  });
  // Update every second while syncing
  readonly now = toSignal(interval(1000).pipe(map(() => Date.now())), { initialValue: Date.now() });

  readonly status = rxResource({ stream: () => this.scheduleService.findSyncStatus(withoutErrorToast()) });
  // A failed resource throws on value()
  readonly statusValue = computed(() => this.status.hasValue() ? this.status.value() : undefined);
  // The running sync
  readonly running = linkedSignal(() => this.statusValue()?.running ?? null);
  readonly starting = signal<'all' | 'anilist' | null>(null);

  readonly progress = computed(() => {
    const run = this.running();
    return run ? { run, steps: this.stepList(run),
      elapsed: this.duration(this.now() - new Date(run.startedAt).getTime()) } : null;
  });

  readonly sourceRows = computed(() => {
    const lastBySource = this.statusValue()?.lastBySource ?? {};
    const now = this.now();
    return this.sources.map(source => {
      const at = lastBySource[source] ?? null;
      return { source, at, stale: !at || now - new Date(at).getTime() > this.staleMs };
    });
  });

  readonly history = computed(() => {
    const format = new Intl.DateTimeFormat(this.lang(), { dateStyle: 'medium', timeStyle: 'short' });
    return (this.statusValue()?.history ?? []).map(run => ({
      run,
      started: format.format(new Date(run.startedAt)),
      duration: run.durationMs != null ? this.duration(run.durationMs) : null,
      failedSources: run.failedSources.join(', '),
      steps: run.steps.map(step => ({ ...step, key: this.stepKeys[step.name] ?? null }))
    }));
  });

  readonly next = computed(() => {
    const next = this.statusValue()?.next ?? {};
    const format = new Intl.DateTimeFormat(this.lang(), { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    return {
      daily: next.daily ? { at: next.daily, text: format.format(new Date(next.daily)) } : null,
      anilist: next.anilist ? { at: next.anilist, text: format.format(new Date(next.anilist)) } : null
    };
  });

  ngOnInit(): void {
    this.wsService.fromEvent('connect').pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.wsService.joinRoom(SocketRoom.ADMIN_RELEASE_SCHEDULE);
      // Anything that happened while disconnected
      this.status.reload();
    });
    this.wsService.fromEvent<ScheduleSyncEvent>(SocketMessage.RELEASE_SCHEDULE_SYNC).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ event,
      run }) => {
      if (event === 'step')
        return this.running.set(run);
      this.running.set(event === 'start' ? run : null);
      this.status.reload();
    });
    this.destroyRef.onDestroy(() => this.wsService.leaveRoom(SocketRoom.ADMIN_RELEASE_SCHEDULE));
  }

  sync(job: 'all' | 'anilist'): void {
    if (this.starting()) return;
    this.starting.set(job);
    this.scheduleService.sync(job).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.starting.set(null);
        const t = (key: string) => this.translocoService.translate(`admin.releaseSchedule.${key}`);
        if (!result.queued) {
          this.toastService.show({
            severity: 'info',
            summary: t(result.reason === 'running' ? 'alreadyRunning' : 'alreadyQueued')
          });
        }
        this.status.reload();
      },
      error: () => this.starting.set(null)
    });
  }

  private stepList(run: ScheduleSyncRun): { name: string; key: string | null; state: StepState; count?: number; error?: string }[] {
    const finished = new Map(run.steps.map(step => [step.name, step]));
    const names = [...new Set([...this.jobSteps[run.job], ...run.steps.map(step => step.name)])];
    return names.map(name => {
      const step = finished.get(name);
      const state: StepState = step ? (step.ok ? 'done' : 'failed') : name === run.step ? 'current' : 'pending';
      return { name, key: this.stepKeys[name] ?? null, state, count: step?.count, error: step?.error };
    });
  }

  private duration(ms: number): string {
    return (secondsToTimeString(Math.max(0, Math.round(ms / 1000))) ?? '').replace(/^00:/, '');
  }
}
