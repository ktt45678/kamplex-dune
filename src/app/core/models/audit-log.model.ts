import type { User } from './user.model';

export type AuditLogTargetRef = 'ExternalStorage' | 'Genre' | 'Production' | 'MediaCollection' | 'MediaTag' | 'ChapterType' | 'Media'
  | 'MediaStorage' | 'TVEpisode' | 'Role' | 'Setting' | 'User';

export type AuditLogValue = string | number | boolean | null | Record<string, string | number | boolean | null>;

export interface AuditLogChange {
  key: string;
  oldValue?: AuditLogValue;
  newValue?: AuditLogValue;
}

export interface AuditLogPage {
  results: AuditLog[];
  nextPageToken: string | null;
}

export interface AuditLog {
  _id: string;
  user: Pick<User, '_id' | 'username' | 'nickname' | 'thumbnailAvatarUrl' | 'avatar'> | null;
  target: string;
  targetRef: AuditLogTargetRef;
  targetName?: string | null;
  targetMedia?: string | null;
  episodeNumber?: number | null;
  type: number;
  changes: AuditLogChange[];
  createdAt: string;
}
