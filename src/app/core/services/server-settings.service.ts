import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { UpdateServerSettingDto } from '../dto/server-settings';
import { ServerSetting } from '../models';

@Injectable({ providedIn: 'root' })
export class ServerSettingsService {
  private readonly http = inject(HttpClient);

  findOne(context?: HttpContext) {
    return this.http.get<ServerSetting>('settings', { context });
  }

  update(dto: UpdateServerSettingDto) {
    return this.http.patch<ServerSetting>('settings', dto);
  }
}
