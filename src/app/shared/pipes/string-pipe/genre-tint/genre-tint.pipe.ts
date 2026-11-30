import { Pipe, PipeTransform } from '@angular/core';

import { GENRE_PALETTE } from '../../../../../environments/config';

@Pipe({
  name: 'genreTint',
  standalone: true
})
export class GenreTintPipe implements PipeTransform {
  transform(id: string): string {
    let hash = 0;
    for (const char of id)
      hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return GENRE_PALETTE[hash % GENRE_PALETTE.length];
  }
}
