import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

import { OffsetPaginateDto } from '../dto/common';
import { CreateRoleDto, UpdateRoleDto } from '../dto/roles';
import { Paginated, Role, RoleDetails, User } from '../models';

@Injectable({ providedIn: 'root' })
export class RolesService {
  private readonly http = inject(HttpClient);

  create(createRoleDto: CreateRoleDto) {
    return this.http.post<RoleDetails>('roles', createRoleDto);
  }

  findPage(paginateDto: OffsetPaginateDto, context?: HttpContext) {
    return this.http.get<Paginated<Role>>('roles', { params: this.toParams(paginateDto), context });
  }

  findAll(context?: HttpContext) {
    return this.http.get<Role[]>('roles/all', { context });
  }

  update(id: string, updateRoleDto: UpdateRoleDto) {
    return this.http.patch<RoleDetails>(`roles/${id}`, updateRoleDto);
  }

  remove(id: string) {
    return this.http.delete(`roles/${id}`);
  }

  findUsers(id: string, paginateDto: OffsetPaginateDto, context?: HttpContext) {
    return this.http.get<Paginated<User>>(`roles/${id}/users`, { params: this.toParams(paginateDto), context });
  }

  addUser(id: string, userId: string) {
    return this.http.put(`roles/${id}/users/${userId}`, null);
  }

  removeUser(id: string, userId: string) {
    return this.http.delete(`roles/${id}/users/${userId}`);
  }

  private toParams(dto: OffsetPaginateDto) {
    const params: Record<string, string | number> = {};
    dto.page && (params['page'] = dto.page);
    dto.limit && (params['limit'] = dto.limit);
    dto.search && (params['search'] = dto.search);
    dto.sort && (params['sort'] = dto.sort);
    return params;
  }
}
