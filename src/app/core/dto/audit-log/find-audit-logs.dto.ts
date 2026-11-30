import type { AuditLogTargetRef } from '../../models';

export interface FindAuditLogsDto {
  pageToken?: string;
  limit?: number;
  type?: number[];
  targetRef?: AuditLogTargetRef;
  user?: string;
  target?: string;
}
