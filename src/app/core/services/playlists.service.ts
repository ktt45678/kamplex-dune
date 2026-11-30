import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map } from 'rxjs';

import { AddPlaylistItemDto, CreatePlaylistDto, CursorPagePlaylistsDto, CursorPagePlaylistItemsDto, FindAddToPlaylistDto, UpdatePlaylistDto, DeletePlaylistItemDto, AddAllPlaylistItemsDto, UpdatePlaylistItemDto } from '../dto/playlists';
import { CursorPagePlaylistItems, CursorPaginated, Playlist, PlaylistDetails, PlaylistToAdd } from '../models';

@Injectable()
export class PlaylistsService {

  constructor(private http: HttpClient) { }

  create(createPlaylistDto: CreatePlaylistDto) {
    return this.http.post<PlaylistDetails>('playlists', createPlaylistDto);
  }

  findPage(cursorPageHistoryDto?: CursorPagePlaylistsDto, context?: HttpContext) {
    const params: { [key: string]: any } = {};
    if (cursorPageHistoryDto) {
      const { pageToken, limit, sort, author } = cursorPageHistoryDto;
      pageToken && (params['pageToken'] = pageToken);
      limit && (params['limit'] = limit);
      sort && (params['sort'] = sort);
      author && (params['author'] = author);
    }
    return this.http.get<CursorPaginated<Playlist>>('playlists', { params, context });
  }

  findOne(id: string, context?: HttpContext) {
    return this.http.get<PlaylistDetails>(`playlists/${id}`, { context });
  }

  update(id: string, updatePlaylistDto: UpdatePlaylistDto) {
    return this.http.patch<PlaylistDetails>(`playlists/${id}`, updatePlaylistDto);
  }

  remove(id: string) {
    return this.http.delete(`playlists/${id}`);
  }

  uploadThumbnail(id: string, thumbnail: File) {
    const data = new FormData();
    data.set('file', thumbnail);
    return this.http.patch<PlaylistDetails>(`playlists/${id}/thumbnail`, data);
  }

  deleteThumbnail(id: string) {
    return this.http.delete(`playlists/${id}/thumbnail`);
  }

  findAddToPlaylist(findAddToPlaylistDto: FindAddToPlaylistDto) {
    const params: { [key: string]: any } = { mediaId: findAddToPlaylistDto.mediaId };
    findAddToPlaylistDto.search && (params['search'] = findAddToPlaylistDto.search);
    return this.http.get<PlaylistToAdd[]>('playlists/add_to_playlist', { params });
  }

  addToPlaylist(id: string, addPlaylistItemDto: AddPlaylistItemDto) {
    return this.http.post<PlaylistDetails>(`playlists/${id}/items`, addPlaylistItemDto);
  }

  addAllToPlaylist(id: string, addAllPlaylistItemsDto: AddAllPlaylistItemsDto) {
    return this.http.post(`playlists/${id}/all_items`, addAllPlaylistItemsDto);
  }

  findPageItems(id: string, cursorPagePlaylistItemsDto: CursorPagePlaylistItemsDto, context?: HttpContext) {
    const params: { [key: string]: any } = {};
    if (cursorPagePlaylistItemsDto) {
      const { pageToken, limit, sort, mediaId } = cursorPagePlaylistItemsDto;
      pageToken && (params['pageToken'] = pageToken);
      limit && (params['limit'] = limit);
      sort && (params['sort'] = sort);
      mediaId && (params['mediaId'] = mediaId);
    }
    return this.http.get<CursorPagePlaylistItems>(`playlists/${id}/items`, { params, context }).pipe(map(data => {
      data.results.forEach(result => {
        const mapMedia = data.mediaList.find(m => m._id === <string><unknown>result.media);
        if (mapMedia)
          result.media = mapMedia;
      });
      data.mediaList = [];
      return data;
    }));
  }

  reorderItem(id: string, itemId: string, updatePlaylistItemDto: UpdatePlaylistItemDto) {
    return this.http.patch<void>(`playlists/${id}/items/${itemId}`, updatePlaylistItemDto);
  }

  removePlaylistItem(id: string, deletePlaylistItemDto: DeletePlaylistItemDto) {
    const params: { [key: string]: any } = {};
    const { itemId, mediaId } = deletePlaylistItemDto;
    itemId && (params['itemId'] = itemId);
    mediaId && (params['mediaId'] = mediaId);
    return this.http.delete(`playlists/${id}/items`, { params });
  }
}
