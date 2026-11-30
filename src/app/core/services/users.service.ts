import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { PaginateUsersDto, UpdateUserDto, UpdateUserSettingsDto } from '../dto/users';
import { Paginated, User, UserDetails, UserSettings } from '../models';

@Injectable()
export class UsersService {

  constructor(private http: HttpClient) { }

  findPage(dto: PaginateUsersDto, context?: HttpContext) {
    const params: Record<string, string | number | boolean> = {};
    dto.page && (params['page'] = dto.page);
    dto.limit && (params['limit'] = dto.limit);
    dto.search && (params['search'] = dto.search);
    dto.sort && (params['sort'] = dto.sort);
    dto.banned != null && (params['banned'] = dto.banned);
    dto.role && (params['role'] = dto.role);
    return this.http.get<Paginated<UserDetails>>('users', { params, context });
  }

  findOne(id: string, context?: HttpContext) {
    return this.http.get<User | UserDetails>(`users/${id}`, { context });
  }

  update(id: string, updateUserDto: UpdateUserDto) {
    return this.http.patch<UserDetails>(`users/${id}`, updateUserDto);
  }

  uploadAvatar(id: string, avatar: File) {
    const data = new FormData();
    data.set('file', avatar);
    return this.http.patch<UserDetails>(`users/${id}/avatar`, data);
  }

  deleteAvatar(id: string) {
    return this.http.delete(`users/${id}/avatar`);
  }

  uploadBanner(id: string, banner: File) {
    const data = new FormData();
    data.set('file', banner);
    return this.http.patch<UserDetails>(`users/${id}/banner`, data);
  }

  deleteBanner(id: string) {
    return this.http.delete(`users/${id}/banner`);
  }

  updateSettings(id: string, updateUserSettingsDto: UpdateUserSettingsDto) {
    return this.http.patch<UserSettings>(`users/${id}/settings`, updateUserSettingsDto);
  }
}
