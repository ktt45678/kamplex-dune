import { History } from '../models';

const FINISHED_RATIO = 0.95;

export function isHistoryYearGroup(groupByDate: string): boolean {
  return !groupByDate.includes('-');
}

export function historyProgress(history: History): number | null {
  const runtime = history.episode?.runtime || history.media.runtime;
  return runtime ? Math.min(1, history.time / runtime) : null;
}

export function isHistoryFinished(history: History): boolean {
  const progress = historyProgress(history);
  return progress != null && progress >= FINISHED_RATIO;
}
