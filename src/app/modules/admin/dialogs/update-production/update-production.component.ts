import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { FormControl, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { SnDialogRef, SN_DIALOG_DATA } from 'ashen-ui/dialog';
import { Button } from 'ashen-ui/button';
import { Select } from 'ashen-ui/select';
import { ListOption } from 'ashen-ui/listbox';
import { InputText } from 'ashen-ui/input-text';
import { TranslocoDirective } from '@jsverse/transloco';
import { takeUntil } from 'rxjs';

import { DropdownOptionDto } from '../../../../core/dto/media';
import { Production } from '../../../../core/models';
import { DestroyService, ItemDataService, ProductionsService } from '../../../../core/services';
import { FirstErrorKeyPipe } from '../../../../shared/pipes/validation-pipe/first-error-key/first-error-key.pipe';
import { FormField, FormFieldError } from 'ashen-ui/form-field';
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
  imports: [TranslocoDirective, ReactiveFormsModule, FormHandlerDirective, DisabledControlDirective, InputText, FormField, FormFieldError, Select, ListOption, Button, FirstErrorKeyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ItemDataService, DestroyService]
})
export class UpdateProductionComponent implements OnInit {
  isUpdatingProduction: boolean = false;
  updateProductionForm: FormGroup<UpdateProductionForm>;
  countryOptions?: DropdownOptionDto[];

  private dialogRef = inject(SnDialogRef);
  private data = inject<Production>(SN_DIALOG_DATA);

  constructor(private ref: ChangeDetectorRef, private productionsService: ProductionsService, private itemDataService: ItemDataService,
    private destroyService: DestroyService) {
    this.updateProductionForm = new FormGroup<UpdateProductionForm>({
      name: new FormControl(this.data.name || '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(150)] }),
      country: new FormControl(this.data.country || null)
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
    this.productionsService.update(this.data._id, {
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
