import { MediaType } from '../enums';
import { MediaDetails, WatchProgress } from '../models';

const FINISHED_RATIO = 0.9;

export interface ResumeState {
  kind: 'play' | 'continue' | 'next'; // Play from beginning, continue or next episode
  epNumber?: number;
  minutesLeft?: number;
  time?: number;
}

export function findResumeState(media: MediaDetails | undefined, records: WatchProgress[]): ResumeState {
  const latest = records[0];
  if (!media || !latest) return { kind: 'play' };
  if (media.type === MediaType.MOVIE) {
    const runtime = media.runtime;
    const finished = !runtime || latest.time >= runtime * FINISHED_RATIO;
    return finished || !latest.time ? { kind: 'play' } :
      { kind: 'continue', minutesLeft: Math.max(1, Math.round((runtime - latest.time) / 60)), time: latest.time };
  }
  const episodes = media.tv?.episodes ?? [];
  const episode = episodes.find(e => e._id === latest.episode);
  if (!episode) return { kind: 'play' };
  const runtime = episode.runtime;
  const finished = !runtime || latest.time >= runtime * FINISHED_RATIO;
  if (!finished)
    return {
      kind: 'continue', epNumber: episode.epNumber,
      minutesLeft: Math.max(1, Math.round((runtime - latest.time) / 60)), time: latest.time
    };
  const next = episodes.find(e => e.epNumber > episode.epNumber);
  return next ? { kind: 'next', epNumber: next.epNumber } : { kind: 'play' };
}
