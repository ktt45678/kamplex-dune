export type ScheduleSyncJob = 'sync-all' | 'sync-anilist' | 'sync-media';

export type ScheduleSyncSource = 'anilist' | 'tvmaze' | 'tmdb' | 'local';

export interface ScheduleSyncStep {
  name: string;
  ok: boolean;
  count?: number;
  error?: string;
}

export interface ScheduleSyncRun {
  jobId: string;
  job: ScheduleSyncJob;
  media?: string;
  attempt: number;
  status: 'running' | 'done' | 'partial' | 'failed';
  step?: string;
  steps: ScheduleSyncStep[];
  syncedSources: ScheduleSyncSource[];
  failedSources: ScheduleSyncSource[];
  removedTitles?: number;
  libraryTitles?: number;
  error?: string;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
}

export interface ScheduleSyncStatus {
  running: ScheduleSyncRun | null;
  queued: number;
  last: ScheduleSyncRun | null;
  history: ScheduleSyncRun[];
  lastBySource: Partial<Record<ScheduleSyncSource, string>>;
  next: { daily?: string; anilist?: string };
  counts: { titles: number; entries: number; linked: number };
}

export type ScheduleSyncQueued = { queued: true; jobId: string } | { queued: false; reason: 'running' | 'queued'; jobId: string };

export interface ScheduleSyncEvent {
  event: 'start' | 'step' | 'finish';
  run: ScheduleSyncRun;
}
