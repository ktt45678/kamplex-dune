import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { TranslocoService, TranslocoDirective } from '@jsverse/transloco';
import { DialogService } from 'ashen-ui/dialog';
import { Table as SnTable, TableColumn, TableCellDef, TableLoadEvent } from 'ashen-ui/table';
import { Button } from 'ashen-ui/button';
import { InputText } from 'ashen-ui/input-text';
import { Paginator, PaginatorReport } from 'ashen-ui/paginator';
import { take } from 'rxjs';

import { ProductionsService } from '../../../../core/services';
import { Paginated, Production } from '../../../../core/models';
import { PaginateProductionsDto } from '../../../../core/dto/productions';
import { CreateProductionComponent } from '../../dialogs/create-production';
import { UpdateProductionComponent } from '../../dialogs/update-production';
import { translocoEscape } from '../../../../core/utils';
import { ErrorStateComponent } from '../../../../shared/components/error-state';
import { withoutErrorToast } from '../../../../core/tokens';

@Component({
  standalone: true,
  selector: 'app-productions',
  templateUrl: './productions.component.html',
  styleUrls: ['./productions.component.scss'],
  imports: [ErrorStateComponent, TranslocoDirective, InputText, Button, SnTable, TableColumn, TableCellDef, Paginator,
    PaginatorReport],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProductionsComponent implements OnInit, OnDestroy {
  loadingProductionList: boolean = false;
  rowsPerPage: number = 10;
  productionList?: Paginated<Production>;
  selectedProductions: Production[] = [];
  searchQuery = '';
  lastLoadEvent?: TableLoadEvent;
  readonly rowKey = (item: any) => item?._id;

  loadFailed = false;

  constructor(private ref: ChangeDetectorRef,
    public dialogService: DialogService, private productionsService: ProductionsService,
    private translocoService: TranslocoService) { }

  ngOnInit(): void {
    this.loadProductions();
  }

  loadProductions(event?: TableLoadEvent): void {
    if (event) this.lastLoadEvent = event;
    const params: PaginateProductionsDto = {};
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
    this.loadingProductionList = true;
    this.productionsService.findPage(params, withoutErrorToast()).subscribe({
      next: (productionList) => {
        this.productionList = productionList;
        this.loadFailed = false;
        this.ref.markForCheck();
      },
      error: () => {
        this.loadFailed = true;
        this.ref.markForCheck();
      }
    }).add(() => this.loadingProductionList = false);
  }

  showCreateProductionDialog(): void {
    const dialogRef = this.dialogService.open(CreateProductionComponent, {
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      this.loadProductions();
    });
  }

  showUpdateProductionDialog(production: Production): void {
    const dialogRef = this.dialogService.open(UpdateProductionComponent, {
      data: { ...production },
      width: '500px',
    });
    dialogRef.afterClosed().pipe(take(1)).subscribe((result: any) => {
      if (!result) return;
      this.loadProductions();
    });
  }

  showDeleteProductionDialog(production: Production): void {
    const safeProductionName = translocoEscape(production.name);
    this.dialogService.confirm({
      message: this.translocoService.translate('admin.productions.deleteConfirmation', { name: safeProductionName }),
      header: this.translocoService.translate('admin.productions.deleteConfirmationHeader'),
      icon: 'delete',
      severity: 'error'
    }).subscribe((accepted: boolean) => {
      if (!accepted) return;
      this.removeProduction(production._id);
    })
  }

  removeProduction(id: string): void {
    this.productionsService.remove(id).subscribe().add(() => this.loadProductions());
  }

  onSearch(query: string): void {
    this.searchQuery = query;
    this.lastLoadEvent = undefined;
    this.loadProductions();
  }

  ngOnDestroy(): void {
  }

}
