import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { DropdownOptionDto } from '../../../../core/dto/media';
import { Production } from '../../../../core/models';
import { DestroyService, ItemDataService, ProductionsService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { InvalidControlDirective } from '../../../../shared/directives/form-directive/invalid-control/invalid-control.directive';
import { DisabledControlDirective } from '../../../../shared/directives/form-directive/disabled-control/disabled-control.directive';
import { FormHandlerDirective } from '../../../../shared/directives/form-directive/form-handler/form-handler.directive';

interface UpdateProductionForm {
  name: FormControl<string>;
  country: FormControl<string | null>;
}

@Component({
  standalone: true,
  selector: 'app-update-production',
  templateUrl: './update-production.component.html',
  styleUrls: ['./update-production.component.scss'],
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputTextModule, InvalidControlDirective, DropdownModule, ButtonModule, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ItemDataService, DestroyService]
})
export class UpdateProductionComponent implements OnInit {
  isUpdatingProduction: boolean = false;
  updateProductionForm: FormGroup<UpdateProductionForm>;
  countryOptions?: DropdownOptionDto[];

  constructor(private ref: ChangeDetectorRef, private dialogRef: DynamicDialogRef, private config: DynamicDialogConfig<Production>,
    private productionsService: ProductionsService, private itemDataService: ItemDataService,
    private destroyService: DestroyService) {
    this.updateProductionForm = new FormGroup<UpdateProductionForm>({
      name: new FormControl(this.config.data!.name || '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(150)] }),
      country: new FormControl(this.config.data!.country || null)
    }, { updateOn: 'change' });
  }

  ngOnInit(): void {
    this.itemDataService.createCountryList().subscribe({
      next: countries => this.countryOptions = countries
    });
  }

  onUpdateProductionFormSubmit(): void {
    if (this.updateProductionForm.invalid) return;
    this.isUpdatingProduction = true;
    const formValue = this.updateProductionForm.getRawValue();
    this.productionsService.update(this.config.data!._id, {
      name: formValue.name,
      country: formValue.country
    }).pipe(takeUntil(this.destroyService)).subscribe({
      next: () => this.dialogRef.close(true),
      error: () => {
        this.isUpdatingProduction = false;
        this.ref.markForCheck();
      }
    });
  }

  onUpdateProductionFormCancel(): void {
    this.dialogRef.close(false);
  }

}
