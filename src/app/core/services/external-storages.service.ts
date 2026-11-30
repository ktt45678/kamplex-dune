import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { SaveExternalStorageDto } from '../dto/external-storages';
import { ExternalStorageSummary } from '../models';

@Injectable({ providedIn: 'root' })
export class ExternalStoragesService {
  private readonly http = inject(HttpClient);

  findAll(context?: HttpContext) {
    return this.http.get<ExternalStorageSummary[]>('external-storages', { context });
  }

  create(dto: SaveExternalStorageDto) {
    return this.http.post<ExternalStorageSummary>('external-storages', dto);
  }

  update(id: string, dto: SaveExternalStorageDto) {
    return this.http.patch<ExternalStorageSummary>(`external-storages/${id}`, dto);
  }

  remove(id: string) {
    return this.http.delete<void>(`external-storages/${id}`);
  }
}
