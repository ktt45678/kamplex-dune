import { inject, Injectable } from '@angular/core';
import { DialogService } from 'ashen-ui/dialog';
import { TranslocoService } from '@jsverse/transloco';
import { Observable, take } from 'rxjs';

import { Media } from '../../../core/models';
import { AddToPlaylistComponent } from '../../../shared/dialogs/add-to-playlist';

@Injectable()
export class LibraryDialogsService {
  private readonly dialogService = inject(DialogService);
  private readonly translocoService = inject(TranslocoService);

  addToPlaylist(media: Media): void {
    this.dialogService.open(AddToPlaylistComponent, {
      data: { ...media },
      header: this.translocoService.translate('media.playlists.addToPlaylists'),
      width: '320px'
    });
  }

  confirmDelete(header: string, message: string): Observable<boolean> {
    return this.dialogService.confirm({ header, message, icon: 'delete', severity: 'error' }).pipe(take(1));
  }
}
