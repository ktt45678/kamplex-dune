import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { FindAuditLogsDto } from '../dto/audit-log';
import { AuditLogPage } from '../models';

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly http = inject(HttpClient);

  findPage(dto: FindAuditLogsDto, context?: HttpContext) {
    const params: Record<string, string | number> = {};
    dto.pageToken && (params['pageToken'] = dto.pageToken);
    dto.limit && (params['limit'] = dto.limit);
    dto.type?.length && (params['type'] = dto.type.join(','));
    dto.targetRef && (params['targetRef'] = dto.targetRef);
    dto.user && (params['user'] = dto.user);
    dto.target && (params['target'] = dto.target);
    return this.http.get<AuditLogPage>('audit-log', { params, context });
  }
}
