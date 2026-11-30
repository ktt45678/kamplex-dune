import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable } from '@angular/core';

import { CreateRatingDto, CursorPageRatingsDto, FindRatedMediaDto } from '../dto/ratings';
import { CursorPaginated, Rating, RatingDetails } from '../models';

@Injectable()
export class RatingsService {
  constructor(private http: HttpClient) { }

  create(createRatingDto: CreateRatingDto) {
    return this.http.post<Rating>('ratings', createRatingDto);
  }

  findPage(cursorPageRatingsDto?: CursorPageRatingsDto, context?: HttpContext) {
    const params: { [key: string]: any } = {};
    if (cursorPageRatingsDto) {
      const { pageToken, limit, sort, user } = cursorPageRatingsDto;
      pageToken && (params['pageToken'] = pageToken);
      limit && (params['limit'] = limit);
      sort && (params['sort'] = sort);
      user && (params['user'] = user);
    }
    return this.http.get<CursorPaginated<RatingDetails>>('ratings', { params, context });
  }

  remove(id: string) {
    return this.http.delete(`ratings/${id}`);
  }

  findMedia(findRatedMediaDto: FindRatedMediaDto) {
    return this.http.get<Rating | null>('ratings/find_media', { params: <{ [key: string]: any }>findRatedMediaDto });
  }
}
