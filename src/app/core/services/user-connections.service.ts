import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { UserConnection, UserConnectionProvider, UserConnectionProviderInfo, UserConnectionPublic, UserConnectionSync } from '../models';

export type UpdateUserConnectionDto = Partial<UserConnectionSync> & { showOnProfile?: boolean };

@Injectable({ providedIn: 'root' })
export class UserConnectionsService {
  private readonly http = inject(HttpClient);

  findProviders(context?: HttpContext) {
    return this.http.get<UserConnectionProviderInfo[]>('user-connections/providers', { context });
  }

  findAll(context?: HttpContext) {
    return this.http.get<UserConnection[]>('user-connections', { context });
  }

  findPublic(userId: string) {
    return this.http.get<UserConnectionPublic[]>(`user-connections/users/${userId}`);
  }

  authorize(provider: UserConnectionProvider) {
    return this.http.post<{ url: string }>(`user-connections/${provider}/authorize`, {});
  }

  connect(code: string, state: string) {
    return this.http.post<UserConnection>('user-connections/callback', { code, state });
  }

  update(id: string, updateUserConnectionDto: UpdateUserConnectionDto) {
    return this.http.patch<UserConnection>(`user-connections/${id}`, updateUserConnectionDto);
  }

  sync(id: string) {
    return this.http.post<void>(`user-connections/${id}/sync`, {});
  }

  remove(id: string) {
    return this.http.delete<void>(`user-connections/${id}`);
  }
}
