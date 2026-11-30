import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, OnDestroy } from '@angular/core';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { DialogService } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { InputText } from 'ashen-ui/input-text';
import { Paginator, PaginatorReport } from 'ashen-ui/paginator';
import { Table as SnTable, TableColumn, TableCellDef, TableLoadEvent } from 'ashen-ui/table';
import { take } from 'rxjs';

import { PaginateGenresDto } from '../../../../core/dto/genres';
import { Genre, Paginated } from '../../../../core/models';
import { GenresService } from '../../../../core/services';
import { CreateGenreComponent } from '../../dialogs/create-genre';
import { UpdateGenreComponent } from '../../dialogs/update-genre';
import { translocoEscape } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-genres',
  templateUrl: './genres.component.html',
  styleUrls: ['./genres.component.scss'],
  imports: [ErrorStateComponent, TranslocoDirective, InputText, Button, SnTable, TableColumn, TableCellDef, Paginator,
    PaginatorReport],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GenresComponent implements OnInit, OnDestroy {
  loadingGenreList: boolean = false;
  rowsPerPage: number = 10;
  genreList?: Paginated<Genre>;
  selectedGenres: Genre[] = [];
  searchQuery = '';
  lastLoadEvent?: TableLoadEvent;
  readonly rowKey = (item: any) => item?._id;

  loadFailed = false;

  constructor(private ref: ChangeDetectorRef,
    public dialogService: DialogService, private genresService: GenresService,
    private translocoService: TranslocoService) { }

  ngOnInit(): void {
    this.loadGenres();
  }

  loadGenres(event?: TableLoadEvent): void {
    if (event) this.lastLoadEvent = event;
    const params: PaginateGenresDto = {};
    const e = this.lastLoadEvent;
    if (e) {
      params.limit = e.rows;
      params.page = e.page + 1;
      params.sort = e.sortField ? `${e.sortOrder || 'asc'}(${e.sortField})` : 'desc(createdAt)';
    } else {
      params.page = 1;
      params.limit = this.rowsPerPage;
      params.sort = 'desc(createdAt)';
    }
    if (this.searchQuery) params.search = this.searchQuery;
    this.loadingGenreList = true;
    this.genresService.findPage(params, withoutErrorToast()).subscribe({
      next: (genreList) => {
        this.genreList = genreList;
        this.loadFailed = false;
        this.ref.markForCheck();
      },
      error: () => {
        this.loadFailed = true;
        this.ref.markForCheck();
      }
    }).add(() => this.loadingGenreList = false);
  }

  showCreateGenreDialog(): void {
    const dialogRef = this.dialogService.open(CreateGenreComponent, {
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      this.loadGenres();
    });
  }

  showUpdateGenreDialog(genre: Genre): void {
    const dialogRef = this.dialogService.open(UpdateGenreComponent, {
      data: { ...genre },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      this.loadGenres();
    });
  }

  showDeleteGenreDialog(genre: Genre): void {
    const safeGenreName = translocoEscape(genre.name);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.genres.deleteConfirmation', { name: safeGenreName }),
      header: this.translocoService.translate('admin.genres.deleteConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      this.removeGenre(genre._id);
    })
  }

  removeGenre(id: string): void {
    this.genresService.remove(id).subscribe().add(() => this.loadGenres());
  }

  onSearch(query: string): void {
    this.searchQuery = query;
    this.lastLoadEvent = undefined;
    this.loadGenres();
  }

  ngOnDestroy(): void {
  }

}
